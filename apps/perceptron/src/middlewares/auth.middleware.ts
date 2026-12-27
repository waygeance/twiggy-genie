import type { NextFunction, Request, Response } from 'express';
import { verifyToken } from '@twiggy/lib';
import { User } from '@twiggy/models';
import type { GenieUser } from '../services/genie/tools.js';

declare global {
  namespace Express {
    interface Request {
      user?: GenieUser;
    }
  }
}

// Resolves a bearer JWT (or ?token= for EventSource) to the user document; null when missing or invalid.
export async function userFromRequest(req: Request): Promise<GenieUser | null> {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7) : typeof req.query.token === 'string' ? req.query.token : undefined;
  if (!token) return null;
  try {
    const { userId } = verifyToken(token);
    return ((await User.findById(userId)) as unknown as GenieUser) ?? null;
  } catch {
    return null;
  }
}

export async function requireUser(req: Request, res: Response, next: NextFunction) {
  const user = await userFromRequest(req);
  if (!user) return res.status(401).json({ status: 401, msg: 'Missing or invalid bearer token.' });
  req.user = user;
  return next();
}
