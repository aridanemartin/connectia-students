# Topic 07 — Syllabus

- Explicar por qué TypeScript no valida los datos en tiempo de ejecución y
  qué aporta un esquema de validación.
- Leer un esquema `zod` (objetos, textos, UUIDs, enums, números con
  `z.coerce`, `.trim()`, `.min()`, `.max()`, `.optional()`, `.default()`,
  `.strict()`) y predecir qué datos acepta y cuáles rechaza.
- Usar `safeParse` para comprobar un dato e interpretar `error.issues`
  (`path` y `message`).
- Obtener tipos TypeScript con `z.infer` sin duplicar la forma.
- Integrar en el proyecto un middleware `validate` dado para `body`, `params`
  y `query`, y explicar qué hace cada una de sus líneas.
- Validar la configuración del proceso (`process.env`) de forma fail-fast.
