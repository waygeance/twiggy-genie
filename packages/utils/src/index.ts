import { isDomainError } from '@twiggy/lib';

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Maps DomainError -> { status, body }. Anything else is a 500. */
export function toErrorResponse(error: unknown): { status: number; body: { status: number; code: string; msg: string; details?: unknown } } {
  if (isDomainError(error)) {
    return { status: error.status, body: { status: error.status, code: error.code, msg: error.message, details: error.details } };
  }
  const anyErr = error as any;
  if (anyErr?.name === 'ZodError') {
    return { status: 400, body: { status: 400, code: 'VALIDATION', msg: 'Invalid request', details: anyErr.issues } };
  }
  if (anyErr?.code === 11000) return { status: 409, body: { status: 409, code: 'CONFLICT', msg: 'Already exists' } };
  return { status: 500, body: { status: 500, code: 'INTERNAL', msg: 'Internal server error.' } };
}

export function globalErrorHandler(_req: unknown, res: any, error: unknown) {
  const { status, body } = toErrorResponse(error);
  if (status >= 500) console.error(error);
  if (!res.headersSent) res.status(status).json(body);
}
