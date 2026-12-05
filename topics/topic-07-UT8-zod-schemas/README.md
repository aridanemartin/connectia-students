# Topic 07 — Esquemas y validación con zod

## Lo que asumimos de los Topics 03–06

Antes de empezar este topic, deberías tener:

- Un backend Node.js + TypeScript + Express con `"strict": true` y
  `npm run typecheck` en verde (Topic 03).
- `src/config/env.ts` leyendo `PORT` y `NODE_ENV` con valores por defecto,
  **sin validar** todavía (Topic 03).
- Los cinco endpoints de Connectia en memoria, con alguna comprobación a mano
  del tipo `if (!title) ...` (Topic 04).
- Arquitectura `routes → controllers → services` para `documents` y
  `questions`, los middlewares `requestId` y `logger`, y un `errorHandler`
  centralizado que responde `{ error, message }` (Topic 05).
- `GET /health/live` respondiendo desde el Topic 03.
- El contrato de vuestra API escrito en `openapi.yaml`: qué campos acepta
  cada endpoint, con qué límites y qué `400` devuelve (Topic 06).

En el Topic 06 **escribisteis las reglas en papel**. En este topic hacemos que
el servidor **las cumpla de verdad**.

> **Idioma**: las explicaciones están en español. Los identificadores técnicos
> (`zod`, `z.object`, `safeParse`, `NODE_ENV`, etc.) van en inglés.

## Objetivos de aprendizaje

Al completar este topic, serás capaz de:

1. Explicar con tus palabras **qué es un esquema** y por qué TypeScript, por sí
   solo, no protege a tu servidor de datos incorrectos.
2. **Leer** un esquema `zod` línea a línea y predecir qué datos acepta y cuáles
   rechaza.
3. Integrar en tu proyecto unos esquemas y un middleware `validate` **dados**,
   y comprobar con `curl` que la API responde `400` a datos mal formados.
4. Explicar qué hace cada línea del middleware `validate` modificándola a
   propósito y observando el resultado.
5. Validar la configuración (`process.env`) para que el servidor **no arranque**
   si está mal (*fail-fast*).

> **Enfoque del topic**: el código se os da **hecho**. No se trata de
> escribirlo desde cero, sino de copiarlo en vuestro proyecto, ejecutarlo y
> **romperlo a propósito** (quitar una línea, cambiar un límite) para entender
> qué hace cada parte.

## Empecemos por el problema

En el Topic 04 escribisteis algo así para crear un documento (y en el
Topic 05 lo movisteis, casi igual, al controlador):

```ts
documentsRouter.post('/', (req, res) => {
  const { title } = req.body;

  if (!title) {
    return res.status(400).json({ error: 'MISSING_TITLE' });
  }
  // ...
});
```

Funciona para el caso más obvio (no envían `title`). Pero piensa en todo lo
que un cliente **podría** enviar:

| El cliente envía | ¿Lo para nuestro `if`? | ¿Qué pasa después? |
|------------------|------------------------|--------------------|
| `{}` | ✅ Sí | `400`, bien |
| `{"title": 42}` | ❌ No (`42` es "verdadero") | Guardamos un número donde esperábamos texto |
| `{"title": "   "}` | ❌ No | Guardamos un título que son solo espacios |
| `{"title": "aaaa…"}` (1 MB) | ❌ No | Guardamos un título gigante |
| `{"title": "Guía", "admin": true}` | ❌ No | Aceptamos un campo que no existe en el contrato |

Para cubrir todos esos casos a mano necesitaríamos algo como:

```ts
if (typeof title !== 'string') { /* 400 */ }
if (title.trim().length === 0) { /* 400 */ }
if (title.length > 120) { /* 400 */ }
if (Object.keys(req.body).some((key) => key !== 'title' && key !== 'description')) { /* 400 */ }
// ...y lo mismo para description, para el id de la URL, para ?page=...
```

Y repetirlo en **cada** ruta. Es largo, es fácil olvidarse de un caso y cada
persona del equipo acabaría escribiendo los mensajes de error a su manera.

### «Pero si uso TypeScript, ¿no me avisa?»

No. Esta es la idea más importante del topic:

> **TypeScript comprueba tu código mientras lo escribes. No comprueba los datos
> que llegan cuando el servidor ya está funcionando.**

Cuando ejecutas `npm run dev`, TypeScript ya ha terminado su trabajo y los
tipos **desaparecen**: lo que corre es JavaScript. Si escribes:

```ts
const body = req.body as { title: string };
```

no estás comprobando nada; le estás **prometiendo** a TypeScript que el dato
será así. Si el cliente envía `{"title": 42}`, la promesa se rompe y nadie se
entera hasta que algo falla más adelante.

## ¿Qué es un esquema?

Un **esquema** es una **descripción de cómo debe ser un dato**, escrita en
código, que se puede usar para **comprobar** datos reales mientras el servidor
está funcionando.

Piensa en el **portero de una discoteca** con una lista de normas: "mayor de
edad, con entrada, sin bebidas de fuera". No le importa quién eres: comprueba
las normas en la puerta y, si no las cumples, no pasas. El esquema es esa lista
de normas, y la validación es el portero aplicándolas.

Con `zod`, las normas del título de antes se escriben así:

```ts
import { z } from 'zod';

const createDocumentSchema = z
  .object({
    title: z.string().trim().min(1).max(120),
    description: z.string().max(500).optional(),
  })
  .strict();
```

Se lee casi como una frase:

> "Un **objeto** con `title` (un **texto**, sin espacios sobrantes, de **1 a
> 120** caracteres) y, **opcionalmente**, `description` (texto de hasta 500).
> **Nada más**."

Y para usarlo:

```ts
const result = createDocumentSchema.safeParse(req.body);

if (!result.success) {
  // result.error.issues dice QUÉ campo falló y POR QUÉ
  return res.status(400).json({ error: result.error.issues });
}

// result.data ya es un dato comprobado y con su tipo correcto
```

Todos los casos de la tabla anterior quedan cubiertos con esas pocas líneas.

## ¿Qué nos aporta usar esquemas?

| Ventaja | Qué significa en la práctica |
|---------|------------------------------|
| **Protección real** | Los datos se comprueban **mientras el servidor funciona**, no solo al compilar. Lo que no cumple, no entra. |
| **Las reglas en un solo sitio** | Las normas de un recurso viven en un fichero (`src/schemas/`), no repartidas en `if` por los controladores. |
| **Tipos gratis** | `z.infer` saca el tipo TypeScript del esquema. Cambias el esquema y el tipo cambia solo. |
| **Errores claros** | `zod` dice qué campo falló y por qué (`"title: String must contain at least 1 character(s)"`). El cliente sabe qué corregir. |
| **Controladores más limpios** | El controlador recibe el dato **ya comprobado**. Se dedica a su trabajo, no a desconfiar de la entrada. |
| **El contrato se cumple** | Los límites que pusisteis en `openapi.yaml` (Topic 06) pasan a ser reglas que el servidor **hace cumplir**. |

### ¿Y por qué `zod`?

Hay varias librerías de validación (`joi`, `yup`, `valibot`…). Usamos `zod`
porque está pensada para TypeScript: **el mismo esquema** sirve para validar y
para obtener el tipo. Es muy usada en el ecosistema y su sintaxis se lee bien.

## Conceptos del topic

### Las piezas de un esquema

Un esquema se construye encadenando reglas, como piezas de LEGO:

| Pieza | Qué comprueba | Ejemplo |
|-------|---------------|---------|
| `z.string()` | Que sea texto | `"hola"` ✅ · `42` ❌ |
| `z.number()` | Que sea número | `3` ✅ · `"3"` ❌ |
| `z.boolean()` | Que sea `true`/`false` | `true` ✅ · `"true"` ❌ |
| `z.enum([...])` | Que sea uno de una lista cerrada | `z.enum(['draft', 'published'])` |
| `z.string().uuid()` | Que sea texto con forma de UUID | `"1111…-1111"` ✅ · `"abc"` ❌ |
| `z.array(...)` | Que sea una lista de algo | `z.array(z.string())` |
| `z.object({...})` | Que sea un objeto con esas claves | `z.object({ title: z.string() })` |
| `.min(n)` / `.max(n)` | Longitud (texto) o valor (número) | `z.string().max(120)` |
| `.trim()` | Quita espacios de los extremos **antes** de seguir comprobando | `"  hola "` → `"hola"` |
| `.optional()` | Que el campo pueda no venir | `description: z.string().optional()` |
| `.default(v)` | Si no viene, usa `v` | `page: z.number().default(1)` |
| `.strict()` | En un objeto, rechaza claves que no estén en el esquema | `{"title":"x","admin":true}` ❌ |

### `safeParse`: preguntar si un dato cumple el esquema

```ts
const result = createDocumentSchema.safeParse(dato);
```

| Si el dato… | `result` es… |
|-------------|--------------|
| cumple el esquema | `{ success: true, data }` — `data` es el dato ya limpio |
| no lo cumple | `{ success: false, error }` — `error.issues` dice qué falló |

`safeParse` **nunca lanza un error**: siempre te devuelve el resultado y tú
decides qué hacer (en una petición, responder `400`).

### Un tipo, una sola fuente de verdad: `z.infer`

Sin `zod` escribirías la forma del dato **dos veces**: una como tipo y otra
como comprobaciones. Con `z.infer` la escribes una vez:

```ts
export const questionBodySchema = z.object({ question: z.string() });
export type QuestionBody = z.infer<typeof questionBodySchema>;
// QuestionBody es { question: string }
```

Si mañana añades un campo al esquema, el tipo lo tiene automáticamente.

### De dónde vienen los datos: `body`, `params` y `query`

Todo lo que llega en una petición es **entrada externa** y hay que comprobarlo:

| Ubicación | Ejemplo | Ojo con… |
|-----------|---------|----------|
| `body` | `{"title":"Guía"}` | Puede traer cualquier forma |
| `params` | `/documents/:documentId` | Siempre llega como **texto** |
| `query` | `?page=2` | Siempre llega como **texto**, aunque parezca un número |

Como `params` y `query` son siempre texto, `z.coerce.number()` **convierte**
antes de comprobar: `"2"` → `2`.

### La configuración también es entrada externa (fail-fast)

`process.env` viene de fuera del programa, igual que un `body`. Si alguien
escribe `PORT=abc` o `NODE_ENV=prod` en el `.env`, preferimos enterarnos **al
arrancar** que a mitad de una petición:

```ts
const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
});
```

Si el entorno no cumple el esquema, el proceso **se para al arrancar** con un
mensaje claro. A esto se le llama *fail-fast* ("falla pronto").

## Ejemplo guiado

El proyecto de referencia vive en [`code/backend/`](./code/backend/): es el
proyecto del Topic 06 (recurso de práctica `articles`) con **exactamente el
mismo patrón** que las actividades os dan para `documents` y `questions`. El
`validate.ts` y el `env.ts` son idénticos a los de las actividades. El
profesorado recorre:

1. `src/schemas/articles.schemas.ts` — los esquemas y sus tipos con
   `z.infer`.
2. `src/middlewares/validate.ts` — `safeParse` + `400` + `next`.
3. `src/routes/articles.ts` — cómo se monta el middleware.
4. `src/controllers/articlesController.ts` — el controlador lee de
   `res.locals` datos ya **validados y tipados**.
5. `src/config/env.ts` — el esquema del entorno y el `process.exit(1)` al
   arrancar.

Consulta [`code/README.md`](./code/README.md) para ejecutarlo.

## Actividades del alumnado

Las actividades viven en [`./exercises/`](./exercises/). Se completan en orden.

| # | Actividad | Plantilla |
|---|-----------|-----------|
| 1 | Romper vuestra API y copiar los primeros esquemas | [`01-first-schema.md`](./exercises/01-first-schema.md) |
| 2 | Middleware `validate`: conectar los esquemas y ver los `400` | [`02-validate-middleware.md`](./exercises/02-validate-middleware.md) |
| 3 | Entorno fail-fast con zod | [`03-env-fail-fast.md`](./exercises/03-env-fail-fast.md) |
| 4 | Evidencia de validación (capturas `400`/`404` y fail-fast) | [`04-validation-evidence.md`](./exercises/04-validation-evidence.md) |
| 5 | El mock determinista de preguntas | [`05-question-mock.md`](./exercises/05-question-mock.md) |

Todas siguen el mismo esquema: **copiar** el código dado, **ejecutarlo**,
hacer **experimentos** (cambiar una línea, predecir, probar, deshacer) y
**responder** unas preguntas cortas.

## Incremento del topic en el proyecto

Al final del topic cada equipo incorpora a su backend:

- `src/config/env.ts` con esquema `zod` *fail-fast* (el proceso muere si
  `NODE_ENV` es inválido o falta `PORT`).
- `src/schemas/*.schemas.ts` con las formas de vuestros recursos
  (`documents`, `questions`), con los mismos límites que vuestro
  `openapi.yaml`.
- `src/middlewares/validate.ts`: un middleware reutilizable que comprueba
  `body`, `params` y `query` y responde `400` con la envoltura de error del
  proyecto (`error`, `message`, `issues`), montado en `src/routes/documents.ts`
  y `src/routes/questions.ts`.
- Controladores que leen de `res.locals` y sin `if` de validación a mano.
- Tipos derivados con `z.infer`, sin duplicar la fuente de verdad.

No se introduce IA, persistencia, subida de ficheros ni autenticación.

## Criterios de aceptación

- [ ] `npm run typecheck` pasa en estricto.
- [ ] Un body inválido devuelve `400` con `issues` por campo.
- [ ] Un `params`/`query` inválido devuelve `400` (nunca `500`).
- [ ] `NODE_ENV=prod` (valor no permitido) mata el proceso al arrancar con un
      mensaje que lista los valores aceptados.
- [ ] Existe al menos un tipo derivado con `z.infer` y no se repite la forma
      a mano.
- [ ] El middleware `validate` es reutilizable: la misma función sirve para
      `body`, `params` y `query`.
- [ ] Las actividades 01–05 están entregadas.

## Errores comunes y depuración

- **«Si TypeScript compila, los datos son válidos»** — no: los tipos
  desaparecen en ejecución. Valida siempre en la frontera.
- **Seguir leyendo `req.body` en el controlador** — el dato limpio está en
  `res.locals.body` (y `res.locals.params`, `res.locals.query`).
- **Olvidar el `return` o el `next()` del middleware** — sin `return`, el
  controlador se ejecuta igualmente; sin `next()`, la petición se queda
  colgada.
- **Creer que `query.page` es número** — llega como `string`. Convierte con
  `z.coerce.number().int()`.
- **Validar solo el `body`** — `params` y `query` también son entrada externa.
- **Duplicar el tipo y el esquema** — deriva el tipo con `z.infer`.
- **Un esquema que acepta todo** — un `z.object({})` sin reglas no valida
  nada. Sé explícito con los límites.

## Resultados de aprendizaje DSW

> ⚠️ Los identificadores siguen el patrón `RAX.CE-pending-N` mientras
> `references/dsw-learning-outcomes.md` no tenga el texto oficial.

| RA | Criterio de evaluación | Evidencia este topic |
|----|------------------------|----------------------|
| RA5 | `RA5.CE-pending-1` — *pendiente texto oficial* | Esquemas `zod` tipados y middleware `validate` reutilizable (Actividades 1–3, 5). |
| RA7 | `RA7.CE-pending-1` — *pendiente texto oficial* | Contrato de error `400` con `issues` y validación fail-fast del entorno (Actividades 3–4). |

## Autoevaluación

Responde **sí / con dudas / no**:

- ¿Puedo explicar por qué TypeScript no basta para validar datos de red?
- ¿Puedo leer un esquema `zod` en voz alta y decir qué rechaza?
- ¿Sé qué pasa si quito `.strict()` o `.trim()` de un esquema?
- ¿Sé explicar qué hace cada línea del middleware `validate`?
- ¿Sé por qué el controlador lee de `res.locals` y no de `req.body`?
- ¿Puedo hacer que el proceso muera al arrancar con un entorno inválido?

## Notas de sesión para el profesorado

Guía operativa para impartir el Topic 07. El material para el alumnado está
en las secciones anteriores; los apuntes pedagógicos de cada actividad viven
en sus plantillas de [`exercises/`](./exercises/).

### Distribución de las 7 horas

| Bloque | Tiempo | Descripción |
|--------|--------|-------------|
| Instrucción directa | 0,5 h | Por qué TypeScript no basta, qué es un esquema y cómo se lee. |
| Demostración guiada | 1 h | Romper la API en vivo y arreglarla con el código de referencia. |
| Práctica supervisada | 3 h | Actividades 1–2: copiar, ejecutar y experimentar línea a línea. |
| Trabajo de proyecto | 1,5 h | Actividades 3–5: entorno fail-fast, evidencias y mock de preguntas. |
| Revisión | 0,5 h | Revisión cruzada de esquemas y del contrato de error. |
| Evaluación | 0,5 h | Comprobación con checklist y recogida de evidencias. |

**Total: 7 horas.**

### Preparación previa

- [ ] `cd code/backend && npm install && npm run typecheck && npm run dev`.
- [ ] Preparar un `.env` inválido (`NODE_ENV=prod`) para la demo fail-fast.
- [ ] Tener a mano ejemplos de body inválido (`{}`, texto vacío, campo extra).
- [ ] Revisar que cada equipo trae el Topic 06 completado.

### Guión de demostración

1. **El problema** (~10 min): partir del `if (!title)` del Topic 04 y
   enviarle los casos de la tabla de «Empecemos por el problema»
   (`{"title":42}`, `"   "`, campo extra). Preguntar a la clase cuántos `if`
   harían falta. Rematar con `req.body as { title: string }`: el tipo es una
   promesa, no una comprobación.
2. **El esquema** (~15 min): abrir `createDocumentSchema` (Actividad 01) o
   `createArticleSchema` (referencia) y leerlo en voz alta como una frase. Ejecutar el script de la Actividad 01 y quitar
   `.strict()` en vivo.
3. **`z.infer`** (~5 min): pasar el ratón por encima de
   `CreateArticleInput` y renombrar un campo para ver que el typecheck falla.
4. **Middleware** (~20 min): montar `validate('body', ...)` en la ruta,
   repetir las peticiones malas y ver el `400`. Quitar `next()` en vivo para
   que vean la petición colgada.
5. **Entorno fail-fast** (~10 min): `NODE_ENV=prod npm run dev` → proceso
   muerto con la lista de valores aceptados.

### Conceptos erróneos esperados

- «zod sustituye a TypeScript» — no: se complementan; el esquema es la
  versión en ejecución del tipo.
- «Sin `.strict()` la clave extra da error» — no: `zod` la **quita** en
  silencio. Por eso usamos `.strict()`, para que el cliente se entere.
- «Con validar el body basta» — faltan `params` y `query`.
- «El esquema es solo para el cliente» — protege al servidor y a la base de
  datos de datos con forma inesperada.

### Evidencias de evaluación (recogida por equipo)

- [ ] `01-first-schema.md` con la tabla "sin zod", la salida del script y
      la tabla de experimentos.
- [ ] `02-validate-middleware.md` con la tabla "con zod", los casos 1–9 y la
      tabla de experimentos.
- [ ] `03-env-fail-fast.md` con los experimentos del `.env` y el arranque
      rechazado.
- [ ] `04-validation-evidence.md` con capturas `400` de `body`/`query`/`params`,
      un `404` y los arranques fallidos.
- [ ] `05-question-mock.md` con el mock determinista de preguntas y su
      declaración de alcance.

Consultar [`syllabus/README.md`](./syllabus/README.md) para los items que el
alumnado debe dominar al superar este topic.
