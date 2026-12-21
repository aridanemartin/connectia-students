# Actividad 02 — El middleware `validate`

## Objetivo

Conectar los esquemas de la Actividad 01 a vuestras rutas con **un único
middleware** ya hecho, y comprobar que la API responde `400` cuando le envías
un dato con una forma incorrecta.

> **Dónde trabajas**: en el **repositorio del backend** de tu equipo. Vas a
> crear `src/middlewares/validate.ts` y a tocar vuestras rutas y
> controladores de `documents` y `questions`.

## La idea en un dibujo

En el Topic 05 visteis que un middleware es "algo que se ejecuta **antes** del
controlador". Vamos a usar uno como **portero**:

```text
Petición ──▶ validate ──┬── ✅ cumple el esquema ──▶ controlador ──▶ 201
                        │
                        └── ❌ no cumple ──▶ 400 (el controlador ni se entera)
```

Así el controlador puede confiar en que **todo lo que le llega ya está
comprobado**, y podéis borrar los `if` de validación a mano.

## Paso 1: copia el middleware

**`src/middlewares/validate.ts`**

```ts
import type { RequestHandler } from 'express';
import type { ZodTypeAny } from 'zod';

type Location = 'body' | 'params' | 'query';

// Uso: validate('body', createDocumentSchema)
export function validate(location: Location, schema: ZodTypeAny): RequestHandler {
  return (req, res, next) => {
    const result = schema.safeParse(req[location]);

    if (!result.success) {
      res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'La solicitud contiene datos no válidos.',
        issues: result.error.issues.map((issue) => ({
          location,
          path: issue.path,
          message: issue.message,
        })),
      });
      return;
    }

    res.locals[location] = result.data;
    next();
  };
}
```

## Paso 2: entiéndelo línea a línea

| Línea | Qué hace |
|-------|----------|
| `type Location = 'body' \| 'params' \| 'query';` | Las tres partes de una petición que podemos comprobar: el body, los parámetros de la URL (`/:documentId`) y la query (`?page=2`). |
| `validate(location, schema)` | Le dices **qué parte** comprobar y **con qué esquema**. |
| `return (req, res, next) => { ... }` | `validate` **devuelve** un middleware. Por eso sirve para cualquier ruta: cada vez que lo llamas, te fabrica un portero distinto. |
| `schema.safeParse(req[location])` | Compara esa parte de la petición con el esquema. Es lo mismo que hacía tu script de la Actividad 01. |
| `if (!result.success)` | Si el dato **no** cumple el esquema… |
| `res.status(400).json({ ... })` | …responde `400` con la misma forma de error que el resto de vuestra API (`error` + `message`) y la lista de `issues`. |
| `issues: ....map(...)` | Para cada problema, dice **dónde** estaba (`location`), **qué campo** (`path`) y **por qué** (`message`). |
| `return;` | Y **para aquí**: no sigue hacia el controlador. |
| `res.locals[location] = result.data;` | Si el dato es válido, guarda la versión **ya limpia** (sin espacios sobrantes, con `"2"` convertido en `2`…) donde el controlador la pueda leer. |
| `next();` | Deja pasar la petición al siguiente paso: el controlador. |

> ¿Por qué `res.locals` y no `req.body`? Porque `zod` ha **transformado** el
> dato (`.trim()`, `z.coerce`, `.default()`…). `res.locals` es un objeto de
> Express pensado para pasar datos entre middlewares y controladores.

## Paso 3: móntalo en tus rutas

Pon `validate(...)` **entre la ruta y el controlador**, en los routers que
tienes desde el Topic 04. Así quedan las rutas de documentos (el proyecto de
referencia hace lo mismo con `articles`); **adapta los nombres** de las
funciones a los de tus controladores:

**`src/routes/documents.ts`**

```ts
import { Router } from 'express';
import { validate } from '../middlewares/validate.js';
import * as documentsController from '../controllers/documentsController.js';
import {
  createDocumentSchema,
  documentParamsSchema,
  listDocumentsQuerySchema,
  updateDocumentSchema,
} from '../schemas/documents.schemas.js';

export const documentsRouter = Router();

documentsRouter.get('/', validate('query', listDocumentsQuerySchema), documentsController.list);

documentsRouter.post('/', validate('body', createDocumentSchema), documentsController.create);

documentsRouter.get(
  '/:documentId',
  validate('params', documentParamsSchema),
  documentsController.getById,
);

documentsRouter.patch(
  '/:documentId',
  validate('params', documentParamsSchema),
  validate('body', updateDocumentSchema),
  documentsController.update,
);
```

**`src/routes/questions.ts`**

```ts
import { Router } from 'express';
import { validate } from '../middlewares/validate.js';
import * as questionsController from '../controllers/questionsController.js';
import { questionBodySchema } from '../schemas/questions.schemas.js';

export const questionsRouter = Router();

questionsRouter.post('/', validate('body', questionBodySchema), questionsController.ask);
```

> Fíjate en el `PATCH`: lleva **dos** porteros seguidos, uno para el
> `documentId` de la URL y otro para el body.

## Paso 4: los controladores leen de `res.locals`

En cada controlador, cambia `req.body` / `req.params` / `req.query` por
`res.locals` y **borra los `if` de validación a mano**. Por ejemplo, el de
crear documento:

**Antes** (Topic 05):

```ts
export function create(req: Request, res: Response, next: NextFunction): void {
  try {
    const { title, description } = req.body;
    if (!title || typeof title !== 'string') {
      throw new AppError(400, 'Missing required field: title', 'BAD_REQUEST');
    }
    const document = documentsService.create(
      title.trim(),
      typeof description === 'string' ? description.trim() : '',
    );
    res.status(201).json({ data: document });
  } catch (err) {
    next(err);
  }
}
```

**Después**:

```ts
import type { CreateDocumentInput } from '../schemas/documents.schemas.js';

export function create(_req: Request, res: Response, next: NextFunction): void {
  try {
    const body = res.locals.body as CreateDocumentInput;
    const document = documentsService.create(body);
    res.status(201).json({ data: document });
  } catch (err) {
    next(err);
  }
}
```

El `try/catch` + `next(err)` se queda igual que en el Topic 05: lo que
desaparece es el `if` de validación a mano. El `404` (documento que no
existe) **sigue siendo trabajo del controlador**: `validate` solo comprueba la
forma del dato, no si existe.

Los demás siguen el mismo patrón:

| Controlador | Lee de… | Con el tipo… |
|-------------|---------|--------------|
| Listar documentos | `res.locals.query` | `ListDocumentsQuery` |
| Consultar un documento | `res.locals.params` | `DocumentParams` |
| Crear documento | `res.locals.body` | `CreateDocumentInput` |
| Actualizar documento | `res.locals.params` **y** `res.locals.body` | `DocumentParams` y `UpdateDocumentInput` |
| Preguntar | `res.locals.body` | `QuestionBody` |

> Tu servicio del Topic 05 recibía los campos sueltos
> (`create(title, description)`). Cámbialo para que reciba el objeto entero
> con su tipo: `create(input: CreateDocumentInput)` y
> `update(id: string, input: UpdateDocumentInput)`. El proyecto de referencia
> ([`code/backend/`](../code/backend/)) hace exactamente lo mismo con
> `articlesService`, por si quieres comparar.

Comprueba que compila:

```bash
npm run typecheck
```

## Paso 5: vuelve a romper tu API

Repite **las cinco peticiones del Paso 1 de la Actividad 01** y añade la
columna "Con zod" a aquella tabla. Ahora deberías ver, por ejemplo:

```bash
curl -i -X POST http://localhost:3000/api/v1/admin/documents \
  -H 'Content-Type: application/json' \
  -d '{"title":42}'
```

```http
HTTP/1.1 400 Bad Request

{
  "error": "VALIDATION_ERROR",
  "message": "La solicitud contiene datos no válidos.",
  "issues": [
    { "location": "body", "path": ["title"], "message": "Expected string, received number" }
  ]
}
```

Y después prueba el resto de casos:

| # | Petición | Esperado |
|---|----------|----------|
| 1 | `POST /api/v1/admin/documents` con `{"title":"","extra":true}` | `400` con **dos** `issues` |
| 2 | `GET /api/v1/admin/documents` | `200` con `page: 1` y `limit: 20` (los `default`) |
| 3 | `GET /api/v1/admin/documents?page=0` | `400`, issue en `query` → `page` |
| 4 | `GET /api/v1/admin/documents?page=abc&limit=500` | `400` con **dos** `issues` |
| 5 | `GET /api/v1/admin/documents/not-a-uuid` | `400`, issue en `params` → `documentId` |
| 6 | `GET /api/v1/admin/documents/99999999-9999-4999-8999-999999999999` | `404` (forma correcta, pero no existe) |
| 7 | `PATCH /api/v1/admin/documents/<un id que exista>` con `{}` | `400` "Envía al menos un campo para actualizar." |
| 8 | `POST /api/v1/questions` con `{"question":"¿Cuál es el horario?"}` | `200` |
| 9 | `POST /api/v1/questions` con `{"pregunta":"¿Cuál es el horario?"}` | `400` con **dos** `issues` |

```bash
curl -i 'http://localhost:3000/api/v1/admin/documents?page=abc&limit=500'

curl -i -X POST http://localhost:3000/api/v1/questions \
  -H 'Content-Type: application/json' \
  -d '{"pregunta":"¿Cuál es el horario?"}'
```

## Paso 6: experimentos

Igual que en la Actividad 01: **un cambio cada vez**, predice, prueba con la
petición indicada y **deshaz el cambio**.

| # | Cambio en `validate.ts` | Petición para probarlo | Tu predicción | Lo que ha pasado |
|---|-------------------------|------------------------|---------------|------------------|
| 1 | Borra la línea `return;` | `POST` documento con `{"title":42}` | | |
| 2 | Borra la línea `res.locals[location] = result.data;` | `POST` documento con `{"title":"Guía"}` | | |
| 3 | Borra la línea `next();` | `POST` documento con `{"title":"Guía"}` | | |
| 4 | En `documents.schemas.ts`, cambia `page: z.coerce.number()` por `page: z.number()` | `GET /api/v1/admin/documents?page=2` | | |

> Pistas: en los experimentos 1 y 2 **mira la terminal del servidor**, no solo
> la respuesta. En el 3, si `curl` se queda esperando, córtalo con `Ctrl+C`
> (o usa `curl -m 5 ...`, que se rinde a los 5 segundos).

## Preguntas

1. Cuando la validación falla, ¿se ejecuta el controlador? ¿Qué línea del
   middleware lo impide?
2. ¿Por qué `GET /api/v1/admin/documents/not-a-uuid` devuelve `400` y no
   `404`?
3. Con `{"title":"","extra":true}`, ¿cuántos `issues` recibes? ¿Por qué es útil
   recibirlos todos a la vez?
4. ¿Qué pasó en el experimento 3 (sin `next()`)? ¿Por qué?
5. ¿Qué `if` de validación a mano habéis podido borrar de vuestros
   controladores?

## Entrega

- La tabla de la Actividad 01 con la columna "Con zod" rellena.
- Las respuestas (estado + JSON) de los casos 1–9 del Paso 5.
- La tabla de experimentos del Paso 6 rellena.
- Las respuestas a las preguntas.
