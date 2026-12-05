# Código de referencia — Topic 07

Es el proyecto del Topic 06 (recurso de práctica `articles` en rutas →
controladores → servicios, con middlewares y `errorHandler`) con la
validación de `zod` aplicada. Las actividades os dan el mismo patrón ya
escrito para `documents` y `questions`; aquí lo veis aplicado a `articles`:

| Fichero | Equivalente en vuestro backend | Actividad |
|---------|--------------------------------|-----------|
| `src/schemas/articles.schemas.ts` | `src/schemas/documents.schemas.ts`, `src/schemas/questions.schemas.ts` | 01 |
| `src/middlewares/validate.ts` | idéntico | 02 |
| `src/routes/articles.ts` | `src/routes/documents.ts`, `src/routes/questions.ts` | 02 |
| `src/controllers/articlesController.ts` | `src/controllers/documentsController.ts`, `src/controllers/questionsController.ts` | 02, 05 |
| `src/services/articlesService.ts` | `src/services/documentsService.ts`, `src/services/questionsService.ts` | 02, 05 |
| `src/config/env.ts` | idéntico | 03 |

El resto (`app.ts`, `server.ts`, `routes/health.ts`, `errors/AppError.ts`,
`middlewares/requestId.ts`, `logger.ts`, `notFound.ts` y `errorHandler.ts`)
no cambia desde el Topic 05. Los artículos se guardan en memoria.

## Ejecutarlo

```bash
cd topics/topic-07-UT8-zod-schemas/code/backend
cp .env.example .env
npm install
npm run dev
```

En otra terminal:

```bash
# 201 — body válido (fíjate en que el título llega sin espacios sobrantes)
curl -i -X POST http://localhost:3000/api/v1/articles \
  -H 'Content-Type: application/json' \
  -d '{"title":"  Primer artículo  ","description":"Ejemplo"}'

# 400 — body inválido (title vacío + campo extra): dos issues
curl -i -X POST http://localhost:3000/api/v1/articles \
  -H 'Content-Type: application/json' \
  -d '{"title":"","extra":true}'

# 400 — query inválida
curl -i 'http://localhost:3000/api/v1/articles?page=0'

# 400 — params inválido (no UUID)
curl -i http://localhost:3000/api/v1/articles/not-a-uuid

# 404 — UUID bien formado que no existe
curl -i http://localhost:3000/api/v1/articles/99999999-9999-4999-8999-999999999999
```

## Fallo honesto: entorno inválido

```bash
NODE_ENV=prod npx tsx src/server.ts; echo "Código de salida: $?"
# → ❌ Configuración inválida: ... y código de salida 1
```

## Scripts

| Script | Descripción |
|--------|-------------|
| `dev` | Arranca con recarga (`tsx watch`) |
| `build` | Compila `src/` a `dist/` |
| `start` | Ejecuta el JavaScript compilado |
| `typecheck` | Comprueba tipos sin emitir |
| `lint` | Ejecuta ESLint |
| `format` | Formatea el código con Prettier |
| `format:check` | Verifica el formato sin modificar |
