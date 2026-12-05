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
