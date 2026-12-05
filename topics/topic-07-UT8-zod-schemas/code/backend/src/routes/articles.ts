// Routes layer: method + path → validate (Topic 07) → controller.
// Same URLs as in Topics 04–06; validate() checks the input before the
// controller runs and answers 400 if it does not match the schema.

import { Router } from 'express';

import * as articlesController from '../controllers/articlesController.js';
import { validate } from '../middlewares/validate.js';
import {
  articleParamsSchema,
  createArticleSchema,
  listArticlesQuerySchema,
  updateArticleSchema,
} from '../schemas/articles.schemas.js';

export const articlesRouter = Router();

articlesRouter.get('/', validate('query', listArticlesQuerySchema), articlesController.list);

articlesRouter.post('/', validate('body', createArticleSchema), articlesController.create);

articlesRouter.get(
  '/:articleId',
  validate('params', articleParamsSchema),
  articlesController.getById,
);

articlesRouter.patch(
  '/:articleId',
  validate('params', articleParamsSchema),
  validate('body', updateArticleSchema),
  articlesController.update,
);
