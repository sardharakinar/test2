import type { NextFunction, Request, Response } from 'express';
import { isIP } from 'node:net';
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import { env } from '../config/env';
import { forbidden } from '../lib/errors';
import { safeEqual } from '../lib/crypto';

const SAFE = new Set(['GET', 'HEAD', 'OPTIONS']);

export function originCheck(req: Request, _res: Response, next: NextFunction) {
  if (SAFE.has(req.method)) return next();
  const origin = req.headers.origin;
  if (!origin) return next();
  if (env.corsOrigins.includes(origin)) return next();
  throw forbidden('Request origin is not allowed', 'ORIGIN_NOT_ALLOWED');
}

const skip = () => env.isTest;

export function clientKey(req: Request) {
  const secret = env.STOREFRONT_PROXY_SECRET;
  const presented = req.header('x-storefront-key');
  const client = req.header('x-client-ip');
  if (secret && presented && client && presented.length === secret.length && safeEqual(presented, secret)) {
    const ip = client.split(',')[0].trim();
    if (isIP(ip)) return `sf:${ipKeyGenerator(ip)}`;
  }
  return req.ip ? ipKeyGenerator(req.ip) : 'unknown';
}

export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip,
  message: { error: { code: 'RATE_LIMITED', message: 'Too many sign-in attempts. Please wait a few minutes.' } },
});

export const publicWriteLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip,
  keyGenerator: clientKey,
  message: { error: { code: 'RATE_LIMITED', message: 'Too many requests. Please try again shortly.' } },
});

export const publicReadLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 600,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip,
});

export const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 300,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip,
});
