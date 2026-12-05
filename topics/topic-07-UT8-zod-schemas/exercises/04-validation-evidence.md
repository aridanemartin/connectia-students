# Actividad 04 — Evidencia de validación

## Objetivo

Reunir en un solo documento las **capturas** que demuestran que vuestra API
hace cumplir el contrato: los `400` de `body`, `query` y `params`, un `404` y
los arranques fallidos por configuración.

> **Dónde trabajas**: contra **vuestro** backend arrancado. Ya has hecho
> todas estas peticiones en las Actividades 02 y 03: aquí se trata de
> **recogerlas ordenadas**.

## Lo que tienes que entregar

Para cada caso: el **comando**, el **código de estado** y el **JSON** (o la
salida de la terminal).

### 1. Petición válida → `200`

```bash
curl -i -X POST http://localhost:3000/api/v1/questions \
  -H 'Content-Type: application/json' \
  -d '{"question":"¿Cuál es el horario de atención?"}'
```

### 2. `body` inválido → `400`

```bash
curl -i -X POST http://localhost:3000/api/v1/questions \
  -H 'Content-Type: application/json' \
  -d '{"question":"   "}'
```

*Esperado: `400`, `error: "VALIDATION_ERROR"` y un issue con
`location: "body"` y `path: ["question"]`.*

### 3. `query` inválida → `400`

```bash
curl -i 'http://localhost:3000/api/v1/admin/documents?page=0'
```

*Esperado: `400` con un issue en `query` → `page`.*

### 4. `params` mal formado → `400`

```bash
curl -i http://localhost:3000/api/v1/admin/documents/not-a-uuid
```

*Esperado: `400` con un issue en `params` → `documentId`.*

### 5. UUID bien escrito que no existe → `404`

```bash
curl -i http://localhost:3000/api/v1/admin/documents/99999999-9999-4999-8999-999999999999
```

*Esperado: `404` con `error: "NOT_FOUND"`.*

### 6. Arranque con `NODE_ENV` inválido

```bash
NODE_ENV=prod npx tsx src/server.ts; echo "Código de salida: $?"
```

*Esperado: `❌ Configuración inválida:` con la lista de valores aceptados y
código de salida `1`.*

### 7. Arranque sin `.env`

```bash
mv .env .env.bak
npx tsx src/server.ts; echo "Código de salida: $?"
mv .env.bak .env     # ¡no te olvides de devolverlo!
```

*Esperado: un error `ENOENT` de `process.loadEnvFile()` y código de salida
distinto de `0`.*

## `400` y `404` son dos puertas distintas

Los casos 4 y 5 se parecen, pero no son lo mismo:

```text
¿El dato tiene la forma correcta?  ── no ──▶ 400 (lo para validate)
        │ sí
        ▼
¿Existe el recurso?                ── no ──▶ 404 (lo decide el controlador)
        │ sí
        ▼
       200
```

## Preguntas

Responde en una frase cada una:

1. ¿Por qué TypeScript no puede validar una petición que llega por la red?
2. ¿Por qué el caso 4 es `400` y el caso 5 es `404`?
3. ¿Por qué una configuración inválida para el servidor, mientras que una
   petición inválida solo produce un `400`?

## Autocomprobación

- [ ] ¿Tengo un `400` de `body`, otro de `query` y otro de `params`?
- [ ] ¿Se ve la diferencia entre UUID mal formado (`400`) y UUID que no existe
      (`404`)?
- [ ] ¿He capturado los dos arranques fallidos?
- [ ] ¿Todos mis `400` tienen la misma forma (`error`, `message`, `issues`)?
- [ ] ¿Los límites de mis esquemas coinciden con los de mi `openapi.yaml`?
