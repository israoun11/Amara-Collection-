import { NextFunction, Request, RequestHandler, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env, isProd } from '../config/env';
import { User } from '../models/User';
import { AppError } from '../utils/helpers';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: { id: string; role: 'customer' | 'admin'; email: string };
    }
  }
}

export const COOKIE = 'amara_token';
const maxAgeMs = 7 * 24 * 60 * 60 * 1000;

export const signToken = (id: string, role: string) => jwt.sign({ sub: id, role }, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN as any });

const cookieOpts = () => ({ httpOnly: true, secure: isProd || env.COOKIE_SAMESITE === 'none', sameSite: env.COOKIE_SAMESITE, maxAge: maxAgeMs, path: '/' }) as const;
export const setAuthCookie = (res: Response, token: string) => res.cookie(COOKIE, token, cookieOpts());
export const clearAuthCookie = (res: Response) => res.clearCookie(COOKIE, { ...cookieOpts(), maxAge: undefined });

async function resolveUser(req: Request) {
  const header = req.headers.authorization;
  const token = req.cookies?.[COOKIE] || (header?.startsWith('Bearer ') ? header.slice(7) : undefined);
  if (!token) return { state: 'none' as const };
  try {
    const payload = jwt.verify(token, env.JWT_SECRET) as { sub: string };
    const user = await User.findById(payload.sub).select('role isActive email');
    if (!user || !user.isActive) return { state: 'invalid' as const };
    req.user = { id: String(user._id), role: user.role as 'customer' | 'admin', email: user.email };
    return { state: 'ok' as const };
  } catch {
    return { state: 'invalid' as const };
  }
}

export const optionalAuth: RequestHandler = async (req, _res, next) => {
  await resolveUser(req);
  next();
};

export const requireAuth: RequestHandler = async (req, _res, next) => {
  const r = await resolveUser(req);
  if (r.state === 'ok') return next();
  next(new AppError(401, r.state === 'invalid' ? 'Your session has expired. Please sign in again.' : 'Authentication required'));
};

export const requireAdmin: RequestHandler = async (req, _res, next) => {
  const r = await resolveUser(req);
  if (r.state !== 'ok') return next(new AppError(401, r.state === 'invalid' ? 'Your session has expired. Please sign in again.' : 'Authentication required'));
  if (req.user!.role !== 'admin') return next(new AppError(403, 'Administrator access required'));
  next();
};

/** Cookie-authenticated state-changing requests must carry a custom header (blocks cross-site form posts). */
export const csrfGuard: RequestHandler = (req: Request, _res: Response, next: NextFunction) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (req.headers['x-requested-with'] !== 'amara') return next(new AppError(403, 'Missing or invalid request header'));
  next();
};
