# Actividad 05 — El mock determinista de preguntas

## Objetivo

Dejar el endpoint `POST /api/v1/questions` funcionando como un **mock
determinista** (sin IA, sin guardar nada) y seguir el recorrido de una
petición por todas las piezas: ruta → validación → controlador → servicio.

> **Dónde trabajas**: en el **repositorio del backend** de tu equipo.

## ¿Qué es un mock determinista?

El endpoint de preguntas es el corazón de Connectia, pero **todavía no hay
IA**: llegará en topics posteriores. Mientras tanto, el servicio devuelve
**siempre la misma respuesta fija**. Eso es un *mock*.

**Determinista** significa: misma entrada → misma salida. No depende del azar,
del reloj, de la red ni de una base de datos. Gracias a eso:

- Sabéis de antemano qué tiene que devolver, así que es fácil comprobarlo.
- El resto de piezas (ruta, validación, controlador, errores) funcionan **de
  verdad** desde hoy.
- Cuando llegue la IA, solo cambiará **una función**: la del servicio. La
  ruta, el esquema y las respuestas seguirán igual.

## Paso 1: copia las piezas que te falten

La ruta ya la montaste en la Actividad 02 y el esquema en la Actividad 01.
El controlador y el servicio los creaste en el Topic 05; ahora el controlador
lee de `res.locals` (sin `if` a mano) y el servicio recibe el body validado
(`QuestionBody`) en lugar del texto suelto. Compáralos con estos y
actualízalos:

**`src/controllers/questionsController.ts`**

```ts
import type { NextFunction, Request, Response } from 'express';
import { answerQuestion } from '../services/questionsService.js';
import type { QuestionBody } from '../schemas/questions.schemas.js';

export function ask(_req: Request, res: Response, next: NextFunction): void {
  try {
    const body = res.locals.body as QuestionBody;
    res.status(200).json({ data: answerQuestion(body) });
  } catch (err) {
    next(err);
  }
}
```

**`src/services/questionsService.ts`**

```ts
import type { QuestionBody } from '../schemas/questions.schemas.js';

// Mock determinista: misma entrada válida → misma respuesta. Sin IA, sin red.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function answerQuestion(_input: QuestionBody) {
  return {
    answer: 'Respuesta simulada: consulta la documentación pública del centro.',
    citations: [
      {
        documentId: '11111111-1111-4111-8111-111111111111',
        title: 'Guía pública del centro',
        excerpt: 'La información actualizada está disponible en los canales oficiales.',
      },
    ],
  };
}
```

> ¿Por qué `200` y no `201`? Porque preguntar **no crea** ningún recurso que
> luego se pueda consultar: el servidor procesa y devuelve un resultado.

> ¿Por qué `_input` con guion bajo? El servicio recibe la pregunta (así la
> firma ya es la definitiva), pero **todavía no la usa**: la respuesta es
> fija. El `_` le dice a quien lea el código que es a propósito, y el
> comentario `eslint-disable-next-line` evita que `npm run lint` lo marque
> como error (es el mismo truco que el `_next` del `errorHandler` del
> Topic 05). En el Topic 05 vuestro `answerQuestion()` no recibía nada:
> añádele ahora el parámetro.

## Paso 2: sigue el viaje de una petición

```bash
curl -i -X POST http://localhost:3000/api/v1/questions \
  -H 'Content-Type: application/json' \
  -d '{"question":"¿Cuál es el horario de atención?"}'
```

Rellena la tabla con los ficheros y funciones **de tu proyecto**:

| Paso | Qué hace | Fichero | Función |
|------|----------|---------|---------|
| Ruta | Conecta `POST /` con la validación y el controlador | | |
| Validación | Comprueba el body con `questionBodySchema` | | |
| Controlador | Lee `res.locals.body`, llama al servicio y responde `200` | | |
| Servicio | Devuelve la respuesta fija | | |
| Manejador de errores | No interviene si todo va bien | | |

Respuesta esperada (`200`):

```json
{
  "data": {
    "answer": "Respuesta simulada: consulta la documentación pública del centro.",
    "citations": [
      {
        "documentId": "11111111-1111-4111-8111-111111111111",
        "title": "Guía pública del centro",
        "excerpt": "La información actualizada está disponible en los canales oficiales."
      }
    ]
  }
}
```

Ahora envía `{"question":"   "}`. ¿En qué paso de la tabla se para la
petición? ¿Llega a ejecutarse el servicio?

## Paso 3: comprueba que es determinista y que no hay IA

1. Envía **dos preguntas distintas**. ¿La respuesta cambia?
2. Abre `questionsService.ts` y marca:
   - [ ] no hay `fetch`, `axios` ni ningún cliente HTTP;
   - [ ] no hay `import` de un SDK de IA ni de una base de datos;
   - [ ] no hay `async` ni `await`;
   - [ ] no se guarda la pregunta en ningún sitio.

## Declaración de alcance

Completa esta frase **con una razón**, no solo con una negación:

> El mock es determinista. No guarda preguntas y no contiene llamadas de red,
> prompts ni ningún otro trabajo de IA porque: [...]

*Ejemplo de buena razón: la respuesta inteligente la dará el servicio de IA
del profesorado en topics posteriores; en este topic solo construimos el
contrato HTTP para poder probar el resto del sistema.*

## Entrega

- La tabla del Paso 2 con tus ficheros y funciones.
- La respuesta `200` y la respuesta `400` (comando, estado y JSON).
- Las comprobaciones del Paso 3.
- La declaración de alcance completa.
