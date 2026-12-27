import type { NextFunction, Request, Response } from 'express';
import { User, type IUser } from '@twiggy/models';
import { verifyToken } from '@twiggy/lib';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request { user?: IUser }
  }
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return res.status(401).json({ status: 401, code: 'UNAUTHORIZED', msg: 'Missing bearer token' });
  try {
    const { userId } = verifyToken(token);
    const user = await User.findById(userId).lean<IUser>();
    if (!user) return res.status(401).json({ status: 401, code: 'UNAUTHORIZED', msg: 'User not found' });
    req.user = user;
    return next();
  } catch {
    return res.status(401).json({ status: 401, code: 'UNAUTHORIZED', msg: 'Invalid or expired token' });
  }
}
