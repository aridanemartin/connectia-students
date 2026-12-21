import { z } from 'zod';

// Body de POST /api/v1/articles
export const createArticleSchema = z
  .object({
    title: z.string().trim().min(1).max(120),
    description: z.string().trim().max(500).optional(),
  })
  .strict();

// Body de PATCH /api/v1/articles/:articleId
export const updateArticleSchema = z
  .object({
    title: z.string().trim().min(1).max(120).optional(),
    description: z.string().trim().max(500).optional(),
  })
  .strict()
  .refine((body) => Object.keys(body).length > 0, {
    message: 'Envía al menos un campo para actualizar.',
  });

// Parámetro de la URL: /api/v1/articles/:articleId
export const articleParamsSchema = z.object({
  articleId: z.string().uuid(),
});

// Query del listado: /api/v1/articles?page=2&limit=10
export const listArticlesQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

// Tipos sacados de los esquemas: no se escriben a mano.
export type CreateArticleInput = z.infer<typeof createArticleSchema>;
export type UpdateArticleInput = z.infer<typeof updateArticleSchema>;
export type ArticleParams = z.infer<typeof articleParamsSchema>;
export type ListArticlesQuery = z.infer<typeof listArticlesQuerySchema>;
