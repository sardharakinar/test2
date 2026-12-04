import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import pinoHttp from 'pino-http';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env';
import { logger } from './lib/logger';
import { prisma } from './lib/prisma';
import { authenticate } from './middleware/authenticate';
import { originCheck, apiLimiter } from './middleware/security';
import { errorHandler, notFoundHandler } from './middleware/error-handler';
import { authRoutes } from './routes/auth.routes';
import { platformRoutes } from './routes/platform.routes';
import { domainRoutes } from './routes/domain.routes';
import { tenantAdminRoutes } from './routes/tenant-admin.routes';
import { publicRoutes } from './routes/public.routes';
import { mediaUploadRoutes } from './routes/media.routes';
import { localStorageRoot } from './integrations/storage/local.storage';
import { buildOpenApi } from './docs/openapi';

export function createApp() {
  const app = express();
  app.set('trust proxy', /^\d+$/.test(env.TRUST_PROXY) ? Number(env.TRUST_PROXY) : env.TRUST_PROXY);
  app.disable('x-powered-by');
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(
    cors({
      origin: (origin, cb) => cb(null, !origin || env.corsOrigins.includes(origin)),
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'X-Tenant-Id', 'Authorization'],
      maxAge: 600,
    }),
  );
  if (!env.isTest) app.use(pinoHttp({ logger, autoLogging: { ignore: (req) => req.url === '/api/health' } }));
  app.use(cookieParser());

  app.use('/media', express.static(localStorageRoot, { maxAge: '7d', immutable: true, fallthrough: false, dotfiles: 'deny', setHeaders: (res) => res.setHeader('X-Content-Type-Options', 'nosniff') }));
  app.use('/api/media', mediaUploadRoutes);

  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({ status: 'ok', db: 'ok', time: new Date().toISOString() });
    } catch {
      res.status(503).json({ status: 'degraded', db: 'unreachable' });
    }
  });

  const openapi = buildOpenApi(env.API_PUBLIC_URL);
  app.get('/api/docs.json', (_req, res) => res.json(openapi));
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openapi, { customSiteTitle: 'JewelleryHub API' }));

  app.use('/api/public', publicRoutes);
  app.use('/api/auth', originCheck, authRoutes);
  app.use('/api/admin', apiLimiter, originCheck, authenticate);
  app.use('/api/admin/platform', platformRoutes);
  app.use('/api/admin', domainRoutes);
  app.use('/api/admin', tenantAdminRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
