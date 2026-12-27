import type { NextFunction, Request, Response } from 'express';
import type { z } from 'zod';

export const validateBody = (schema: z.ZodType) => (req: Request, res: Response, next: NextFunction) => {
  const parsed = schema.safeParse(req.body ?? {});
  if (!parsed.success) return res.status(400).json({ status: 400, code: 'VALIDATION', msg: 'Invalid request', details: parsed.error.issues });
  req.body = parsed.data;
  return next();
};
