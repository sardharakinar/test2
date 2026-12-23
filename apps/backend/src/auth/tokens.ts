import jwt from 'jsonwebtoken';
import type { Response, CookieOptions } from 'express';
import { env } from '../config/env';

export const ACCESS_COOKIE = 'jh_at';
export const REFRESH_COOKIE = 'jh_rt';

export interface AccessPayload {
  sub: string;
  sid: string;
  sa: boolean;
}

export function signAccessToken(payload: AccessPayload) {
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    expiresIn: `${env.ACCESS_TOKEN_TTL_MINUTES}m`,
    issuer: 'jewelryhub-api',
    audience: 'jewelryhub-admin',
  });
}

export function verifyAccessToken(token: string): AccessPayload {
  return jwt.verify(token, env.JWT_ACCESS_SECRET, {
    issuer: 'jewelryhub-api',
    audience: 'jewelryhub-admin',
  }) as AccessPayload;
}

function baseCookie(): CookieOptions {
  return {
    httpOnly: true,
    secure: env.COOKIE_SECURE || env.COOKIE_SAMESITE === 'none',
    sameSite: env.COOKIE_SAMESITE,
    domain: env.COOKIE_DOMAIN,
  };
}

export const SESSION_ONLY_COOKIE = 'jh_rs';

export function setAuthCookies(res: Response, accessToken: string, refreshToken: string, persistent = true) {
  res.cookie(ACCESS_COOKIE, accessToken, {
    ...baseCookie(),
    path: '/api',
    maxAge: env.ACCESS_TOKEN_TTL_MINUTES * 60 * 1000,
  });
  res.cookie(REFRESH_COOKIE, refreshToken, {
    ...baseCookie(),
    path: '/api/auth',
    ...(persistent ? { maxAge: env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000 } : {}),
  });
  if (persistent) res.clearCookie(SESSION_ONLY_COOKIE, { ...baseCookie(), path: '/api/auth' });
  else res.cookie(SESSION_ONLY_COOKIE, '1', { ...baseCookie(), path: '/api/auth' });
}

export function clearAuthCookies(res: Response) {
  res.clearCookie(ACCESS_COOKIE, { ...baseCookie(), path: '/api' });
  res.clearCookie(REFRESH_COOKIE, { ...baseCookie(), path: '/api/auth' });
  res.clearCookie(SESSION_ONLY_COOKIE, { ...baseCookie(), path: '/api/auth' });
}
