// Controllers layer: the data is read from res.locals, where the validate
// middleware left it already checked, cleaned and typed. The hand-written
// `if` checks from Topic 05 are gone; 404 is still the controller's job.

import type { NextFunction, Request, Response } from 'express';

import { AppError } from '../errors/AppError.js';
import type {
  ArticleParams,
  CreateArticleInput,
  ListArticlesQuery,
  UpdateArticleInput,
} from '../schemas/articles.schemas.js';
import * as articlesService from '../services/articlesService.js';

export function list(_req: Request, res: Response, next: NextFunction): void {
  try {
    const query = res.locals.query as ListArticlesQuery;
    res.json(articlesService.list(query.page, query.limit));
  } catch (err) {
    next(err);
  }
}

export function getById(_req: Request, res: Response, next: NextFunction): void {
  try {
    const params = res.locals.params as ArticleParams;
    const article = articlesService.getById(params.articleId);
    if (!article) {
      throw new AppError(404, `Article with id '${params.articleId}' not found`, 'NOT_FOUND');
    }
    res.json({ data: article });
  } catch (err) {
    next(err);
  }
}

export function create(_req: Request, res: Response, next: NextFunction): void {
  try {
    const body = res.locals.body as CreateArticleInput;
    const article = articlesService.create(body);
    res.status(201).json({ data: article });
  } catch (err) {
    next(err);
  }
}

export function update(_req: Request, res: Response, next: NextFunction): void {
  try {
    const params = res.locals.params as ArticleParams;
    const body = res.locals.body as UpdateArticleInput;
    const article = articlesService.update(params.articleId, body);
    if (!article) {
      throw new AppError(404, `Article with id '${params.articleId}' not found`, 'NOT_FOUND');
    }
    res.json({ data: article });
  } catch (err) {
    next(err);
  }
}
