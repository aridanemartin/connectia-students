# Actividad 03 — Configuración que falla pronto (fail-fast)

## Objetivo

Copiar un `env.ts` que valida las variables de entorno con `zod`, para que el
servidor **se niegue a arrancar** si el `.env` está mal, y probarlo
rompiéndolo a propósito.

> **Dónde trabajas**: en el **repositorio del backend** de tu equipo;
> `src/config/env.ts` (el fichero que creaste en el Topic 03).

## El problema

Tu `src/config/env.ts` del Topic 03 se parece a esto:

```ts
process.loadEnvFile();

export const env = {
  PORT: Number(process.env.PORT ?? 3000),
  NODE_ENV: process.env.NODE_ENV ?? 'development',
};
```

| En el `.env` pone… | ¿Qué hace este código? |
|--------------------|------------------------|
| `PORT=3000` | `3000` ✅ |
| `PORT=abc` | `NaN` 😬 — nadie avisa |
| `NODE_ENV=prod` (en vez de `production`) | Lo acepta 😬 — y cualquier `if (NODE_ENV === 'production')` nunca se cumple |

Las variables de entorno vienen **de fuera del programa**, igual que el body
de una petición. Así que les ponemos **un esquema**.

## Paso 1: copia el nuevo `env.ts`

Sustituye **todo** el contenido de `src/config/env.ts` por esto:

```ts
import { z } from 'zod';

// Lee el fichero .env (Node >= 20.12). Si no existe, lanza un error ENOENT.
process.loadEnvFile();

const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
});

const result = envSchema.safeParse(process.env);

if (!result.success) {
  console.error('❌ Configuración inválida:');
  for (const issue of result.error.issues) {
    console.error(`   - ${issue.path.join('.')}: ${issue.message}`);
  }
  process.exit(1);
}

export const env = result.data;
```

> Si vuestro proyecto usa más variables, añádelas al esquema.

## Paso 2: entiéndelo línea a línea

| Línea | Qué hace |
|-------|----------|
| `process.loadEnvFile();` | Lee el `.env` y mete sus valores en `process.env` (igual que en el Topic 03). |
| `PORT: z.coerce.number()` | Todo lo que hay en `process.env` es **texto**. `coerce` lo convierte a número (`"3000"` → `3000`). Si no puede (`"abc"`), falla. |
| `.int().min(1).max(65535)` | Tiene que ser un entero entre 1 y 65535 (los puertos que existen). |
| `.default(3000)` | Si `PORT` no está en el `.env`, usa `3000`. |
| `z.enum(['development', 'test', 'production'])` | Solo acepta **uno de esos tres** valores exactos. |
| `envSchema.safeParse(process.env)` | Compara todas las variables con el esquema (como en las actividades anteriores). |
| `if (!result.success) { ... }` | Si algo está mal, escribe en la terminal qué variable falla y por qué… |
| `process.exit(1);` | …y **termina el programa**. El `1` significa "he terminado con error". |
| `export const env = result.data;` | Si todo va bien, exporta la configuración **ya comprobada y convertida**. |

Como `server.ts` importa `env` antes de llamar a `app.listen(...)`, si la
configuración está mal el servidor **ni siquiera llega a arrancar**.

## Paso 3: comprueba que sigue funcionando

```bash
npm run typecheck
npm run dev
```

Debe arrancar como siempre.

## Paso 4: experimentos

Para cada fila: cambia **solo** esa línea del `.env`, arranca con
`npm run dev`, anota lo que sale y **deja el `.env` como estaba**.

| # | Cambio en el `.env` | Tu predicción | Lo que ha pasado |
|---|---------------------|---------------|------------------|
| 1 | `NODE_ENV=prod` | | |
| 2 | `PORT=abc` | | |
| 3 | `PORT=99999` | | |
| 4 | Borra la línea `PORT` | | |
| 5 | Renombra el fichero `.env` a `.env.bak` (y luego devuélvelo a su nombre) | | |

Con el experimento 1 deberías ver algo así:

```text
❌ Configuración inválida:
   - NODE_ENV: Invalid enum value. Expected 'development' | 'test' | 'production', received 'prod'
```

> Con `npm run dev`, `tsx watch` muestra el error y se queda **esperando
> cambios** en lugar de cerrarse. Es normal: arregla el `.env`, guarda
> cualquier fichero y volverá a intentarlo.

Para ver el **código de salida** del proceso, arranca **sin** modo watch:

```bash
NODE_ENV=prod npx tsx src/server.ts; echo "Código de salida: $?"
```

> Las variables que pones delante del comando (`NODE_ENV=prod ...`) tienen
> prioridad sobre las del `.env`. Así puedes probar sin tocar el fichero.

## Dos tipos de fallo, dos reacciones

| Qué está mal | Cuándo lo descubrimos | Qué hacemos |
|--------------|-----------------------|-------------|
| Una **petición** (`body`, `params`, `query`) | Al atender esa petición | `400` y el servidor **sigue funcionando** |
| La **configuración** (`.env`) | Al **arrancar** | El servidor **no arranca** (fail-fast) |

## Preguntas

1. En el experimento 1, ¿te dice `zod` qué valores **sí** son válidos?
2. ¿Por qué hace falta `z.coerce.number()` y no basta con `z.number()`?
3. En el experimento 4, ¿arrancó el servidor? ¿En qué puerto? ¿Qué línea del
   esquema lo explica?
4. ¿Por qué una configuración mala **para el servidor**, pero una petición
   mala solo devuelve un `400`?
5. ¿Qué código de salida obtuviste con `NODE_ENV=prod`? ¿Quién podría usar ese
   número? (Piensa en Docker o en un servidor de despliegue.)

## Entrega

- La tabla de experimentos rellena.
- Captura del arranque fallido con `NODE_ENV=prod` y su código de salida.
- Las respuestas a las preguntas.
