import type { NextFunction, Request, Response } from 'express';
import { z, type ZodType } from 'zod';
import { badRequest } from '../lib/errors';

type Part = 'body' | 'query' | 'params';

export function validate<T extends ZodType>(schema: T, part: Part = 'body') {
  return (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(req[part]);
    if (!result.success) {
      const fields = result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
      throw badRequest(fields[0]?.message ? `${fields[0].path ? fields[0].path + ': ' : ''}${fields[0].message}` : 'Invalid request', { fields }, 'VALIDATION_ERROR');
    }
    if (part === 'query') {
      Object.defineProperty(req, 'query', { value: result.data, writable: true, configurable: true });
    } else {
      (req as unknown as Record<Part, unknown>)[part] = result.data;
    }
    next();
  };
}

export function parse<T extends ZodType>(schema: T, data: unknown): z.infer<T> {
  const result = schema.safeParse(data);
  if (!result.success) {
    const fields = result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
    throw badRequest(`${fields[0]?.path ? fields[0].path + ': ' : ''}${fields[0]?.message ?? 'Invalid request'}`, { fields }, 'VALIDATION_ERROR');
  }
  return result.data;
}
