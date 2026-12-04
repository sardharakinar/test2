import type { NextFunction, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { forbidden, unauthorized } from '../lib/errors';
import { ACCESS_COOKIE, verifyAccessToken } from '../auth/tokens';

function readToken(req: Request): string | undefined {
  const cookie = req.cookies?.[ACCESS_COOKIE];
  if (cookie) return cookie;
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) return header.slice(7);
  return undefined;
}

export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  const token = readToken(req);
  if (!token) throw unauthorized();
  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch {
    throw unauthorized('Your session has expired. Please sign in again.', 'SESSION_EXPIRED');
  }
  const session = await prisma.session.findUnique({
    where: { id: payload.sid },
    include: { user: { select: { id: true, email: true, name: true, isSuperAdmin: true, isActive: true } } },
  });
  if (!session || session.revokedAt || session.expiresAt < new Date() || session.userId !== payload.sub) {
    throw unauthorized('Your session has ended. Please sign in again.', 'SESSION_EXPIRED');
  }
  if (!session.user.isActive) throw unauthorized('This account has been deactivated.', 'ACCOUNT_DISABLED');
  req.auth = {
    userId: session.user.id,
    sessionId: session.id,
    isSuperAdmin: session.user.isSuperAdmin,
    email: session.user.email,
    name: session.user.name,
  };
  next();
}

export function requireSuperAdmin(req: Request, _res: Response, next: NextFunction) {
  if (!req.auth?.isSuperAdmin) throw forbidden('Super Admin access is required.');
  next();
}
