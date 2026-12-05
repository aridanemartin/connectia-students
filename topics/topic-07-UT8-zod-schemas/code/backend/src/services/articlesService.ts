// Services layer: business logic and data. Plain TypeScript — it never
// imports Express. Since Topic 07 it receives whole objects whose types come
// from the zod schemas (z.infer), instead of loose fields.

import { randomUUID } from 'node:crypto';

import type { CreateArticleInput, UpdateArticleInput } from '../schemas/articles.schemas.js';

export interface Article {
  id: string;
  title: string;
  description: string;
  createdAt: string;
}

const articles: Article[] = [];

export function list(page: number, limit: number) {
  const start = (page - 1) * limit;
  return {
    data: articles.slice(start, start + limit),
    pagination: { page, limit, total: articles.length },
  };
}

export function getById(id: string): Article | undefined {
  return articles.find((article) => article.id === id);
}

export function create(input: CreateArticleInput): Article {
  const article: Article = {
    id: randomUUID(),
    title: input.title,
    description: input.description ?? '',
    createdAt: new Date().toISOString(),
  };
  articles.push(article);
  return article;
}

export function update(id: string, input: UpdateArticleInput): Article | undefined {
  const article = getById(id);
  if (!article) {
    return undefined;
  }
  Object.assign(article, input);
  return article;
}
