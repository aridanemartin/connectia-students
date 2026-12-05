# Actividad 01 — Tus primeros esquemas

## Paso 1: Rompe tu API (todavía sin zod)

Con el servidor arrancado, envía estas peticiones a **tu** endpoint de crear
documentos:

```bash
# 1. Correcta ✅
curl -i -X POST http://localhost:3000/api/v1/admin/documents \
  -H 'Content-Type: application/json' \
  -d '{"title":"Normas de convivencia","description":"Versión 2025"}'

# 2. title es un número ❌
curl -i -X POST http://localhost:3000/api/v1/admin/documents \
  -H 'Content-Type: application/json' \
  -d '{"title":42}'

# 3. title son solo espacios ❌
curl -i -X POST http://localhost:3000/api/v1/admin/documents \
  -H 'Content-Type: application/json' \
  -d '{"title":"   "}'

# 4. Un campo que no existe en el contrato ❌
curl -i -X POST http://localhost:3000/api/v1/admin/documents \
  -H 'Content-Type: application/json' \
  -d '{"title":"Guía","admin":true}'

# 5. Body vacío ❌
curl -i -X POST http://localhost:3000/api/v1/admin/documents \
  -H 'Content-Type: application/json' \
  -d '{}'
```

Ahora pide el listado y mira **qué se ha guardado**:

```bash
curl -s http://localhost:3000/api/v1/admin/documents
```

Rellenando la siguiente tabla explica por qué tu API **ha aceptado datos que no cumplen el contrato**:

| # | Body enviado | Debería ser | Qué devuelve tu API |
|---|--------------|-------------|-------------------------------|
| 1 | `{"title":"Normas de convivencia",...}` | `201` | |
| 2 | `{"title":42}` | `400` | |
| 3 | `{"title":"   "}` | `400` | |
| 4 | `{"title":"Guía","admin":true}` | `400` | |
| 5 | `{}` | `400` | |

> Según las comprobaciones a mano que escribisteis en el Topic 05, varias
> filas devolverán `201`: en el listado aparecerá un documento con un título
> en blanco, o habréis aceptado un campo `admin` que no existe en el contrato
> (y si solo comprobáis `if (!title)`, hasta un título `42`). **La API se ha
> tragado datos que no cumplen vuestro propio `openapi.yaml`.** Eso es lo que
> vamos a arreglar.

## Paso 2: instala zod

```bash
npm install zod@3
```

> Es una dependencia normal (no de desarrollo): el servidor la necesita
> **mientras funciona**, no solo al compilar.

## Paso 3: copia los esquemas

Un **esquema** es una **lista de normas que un dato tiene que cumplir**. No
crea datos: solo dice si un dato que llega cumple las normas o no.

Crea la carpeta `src/schemas/` y copia estos dos ficheros **tal cual**.

**`src/schemas/documents.schemas.ts`**

```ts
import { z } from 'zod';

// Body de POST /api/v1/admin/documents
export const createDocumentSchema = z
  .object({
    title: z.string().trim().min(1).max(120),
    description: z.string().trim().max(500).optional(),
  })
  .strict();

// Body de PATCH /api/v1/admin/documents/:documentId
export const updateDocumentSchema = z
  .object({
    title: z.string().trim().min(1).max(120).optional(),
    description: z.string().trim().max(500).optional(),
  })
  .strict()
  .refine((body) => Object.keys(body).length > 0, {
    message: 'Envía al menos un campo para actualizar.',
  });

// Parámetro de la URL: /api/v1/admin/documents/:documentId
export const documentParamsSchema = z.object({
  documentId: z.string().uuid(),
});

// Query del listado: /api/v1/admin/documents?page=2&limit=10
export const listDocumentsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

// Tipos sacados de los esquemas: no se escriben a mano.
export type CreateDocumentInput = z.infer<typeof createDocumentSchema>;
export type UpdateDocumentInput = z.infer<typeof updateDocumentSchema>;
export type DocumentParams = z.infer<typeof documentParamsSchema>;
export type ListDocumentsQuery = z.infer<typeof listDocumentsQuerySchema>;
```

**`src/schemas/questions.schemas.ts`**

```ts
import { z } from 'zod';

// Body de POST /api/v1/questions
export const questionBodySchema = z
  .object({
    question: z.string().trim().min(1).max(1000),
  })
  .strict();

export type QuestionBody = z.infer<typeof questionBodySchema>;
```

> Si en vuestro `openapi.yaml` el documento tiene otros campos u otros
> límites, cámbialos aquí para que **coincidan**. El resto del código no
> cambia.

Comprueba que compila:

```bash
npm run typecheck
```

## Paso 4: lee el esquema línea a línea

Un esquema se lee casi como una frase. Este es `createDocumentSchema`:

| Código | Se lee así |
|--------|------------|
| `z.object({ ... })` | "Tiene que ser un **objeto** con estas claves." |
| `title: z.string()` | "`title` tiene que ser un **texto**." |
| `.trim()` | "Quítale los espacios del principio y del final **antes** de seguir comprobando." |
| `.min(1)` | "Tiene que tener **al menos 1** carácter." |
| `.max(120)` | "Y **como mucho 120**." |
| `description: ... .optional()` | "`description` **puede no venir**." |
| `.strict()` | "No puede llegar ningún campo extra y debe ser un objeto con exactamente las claves que se especifican (Modo estricto), si no estuviera en modo estricto no consideraría como error los campos extra." |

Y los otros esquemas añaden tres piezas nuevas:

| Código | Se lee así | Dónde aparece |
|--------|------------|---------------|
| `z.string().uuid()` | "Un texto con forma de **UUID**." | `documentParamsSchema` |
| `z.coerce.number()` | "**Convierte** a número antes de comprobar (`"2"` → `2`)." | `listDocumentsQuerySchema` |
| `.default(1)` | "Si no viene, usa `1`." | `listDocumentsQuerySchema` |
| `.refine(...)` | "Además, comprueba esta regla que escribo yo: que el objeto no venga vacío." | `updateDocumentSchema` |

> ¿Por qué `z.coerce` en la query? Porque todo lo que va en la URL
> (`?page=2`) llega al servidor como **texto** (`"2"`), aunque parezca un
> número.

Por último, las líneas `export type ... = z.infer<typeof ...>`: le piden a
TypeScript que **calcule el tipo a partir del esquema**. Pasa el ratón por
encima de `CreateDocumentInput` en tu editor y verás:

```ts
{ title: string; description?: string | undefined }
```

No lo has escrito tú: sale del esquema. Si mañana cambias el esquema, el tipo
cambia solo.

## Paso 5: prueba el esquema con un script

Antes de conectarlo a la API, vamos a probar el esquema **solo**. Crea
`src/playground/schemas.ts` (lo borrarás al terminar el topic):

```ts
import { createDocumentSchema } from '../schemas/documents.schemas.js';

const pruebas = [
  { title: 'Normas de convivencia', description: 'Versión 2025' },
  { title: '  Horario  ' },
  { title: 42 },
  { title: '   ' },
  { title: 'Guía', admin: true },
  {},
];

for (const dato of pruebas) {
  const result = createDocumentSchema.safeParse(dato);

  if (result.success) {
    console.log('✅', JSON.stringify(dato), '→', JSON.stringify(result.data));
  } else {
    console.log('❌', JSON.stringify(dato), '→', result.error.issues.map((issue) => issue.message));
  }
}
```

Ejecútalo:

```bash
npx tsx src/playground/schemas.ts
```

Deberías ver esto:

```text
✅ {"title":"Normas de convivencia","description":"Versión 2025"} → {"title":"Normas de convivencia","description":"Versión 2025"}
✅ {"title":"  Horario  "} → {"title":"Horario"}
❌ {"title":42} → [ 'Expected string, received number' ]
❌ {"title":"   "} → [ 'String must contain at least 1 character(s)' ]
❌ {"title":"Guía","admin":true} → [ "Unrecognized key(s) in object: 'admin'" ]
❌ {} → [ 'Required' ]
```

Qué hace el script:

- `createDocumentSchema.safeParse(dato)` compara el dato con el esquema y
  **nunca lanza un error**: devuelve un objeto `result`.
- Si el dato cumple, `result.success` es `true` y `result.data` tiene el dato
  **ya limpio** (fíjate en `"  Horario  "` → `"Horario"`).
- Si no cumple, `result.success` es `false` y `result.error.issues` es la
  lista de problemas: **qué** campo falló (`path`) y **por qué** (`message`).

## Paso 6: Repaso

A continuación vamos a hacer el experimento de ir desmontando el esquema para ver qué pasa si quitamos normas. Rellena la siguiente tabla para ver que has entendido qué hace cada línea del esquema:

| # | Cambio en `createDocumentSchema` | Qué sucede |
|---|----------------------------------|------------------|
| 1 | Borra `.strict()` |  |
| 2 | Borra `.trim()` de `title` |  |
| 3 | Cambia `.max(120)` por `.max(5)` |  |
| 4 | Borra `.optional()` de `description` |  |
| 5 | Añade tu propia prueba a la lista `pruebas` (por ejemplo, un `title` de 200 caracteres) |  |

> Pista para el experimento 1: sin `.strict()`, `zod` **no** da error con
> `admin`, pero tampoco lo deja pasar. Mira bien qué hay en `result.data`.

## Y la API, ¿ya rechaza los datos malos?

**No.** Repite la petición 2 del Paso 1: sigue devolviendo lo mismo que
antes. Los esquemas existen, pero **nadie los usa todavía**. En la
Actividad 02 los conectaremos a las rutas con un middleware.

## Preguntas

1. Explica con tus palabras qué es un esquema.
2. Imagina un controlador que solo comprueba `if (!title)`. ¿Por qué
   TypeScript no impediría guardar un documento con `title: 42`, si `title`
   está tipado como `string` en vuestra interfaz `Document`?
3. ¿Por qué `page` usa `z.coerce.number()` y `title` usa `z.string()`?