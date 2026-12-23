import 'dotenv/config';
import { z } from 'zod';

const bool = z
  .string()
  .optional()
  .transform((v) => v === 'true' || v === '1');

const list = z
  .string()
  .optional()
  .transform((v) =>
    (v ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  );

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().min(1),
  API_PUBLIC_URL: z.string().url().default('http://localhost:4000'),
  ADMIN_APP_URL: z.string().url().default('http://localhost:4200'),
  STOREFRONT_URL: z.string().url().default('http://localhost:3000'),
  CORS_ORIGINS: list,
  TRUST_PROXY: z.string().default('1'),
  JWT_ACCESS_SECRET: z.string().min(32),
  JWT_REFRESH_SECRET: z.string().min(32),
  MEDIA_SIGNING_SECRET: z.string().min(32),
  ACCESS_TOKEN_TTL_MINUTES: z.coerce.number().int().positive().default(15),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(7),
  COOKIE_DOMAIN: z.string().optional().transform((v) => v || undefined),
  COOKIE_SECURE: bool,
  COOKIE_SAMESITE: z.enum(['lax', 'strict', 'none']).default('lax'),
  STORAGE_DRIVER: z.enum(['local', 'r2']).default('local'),
  LOCAL_STORAGE_DIR: z.string().default('./storage'),
  R2_ACCOUNT_ID: z.string().optional(),
  R2_ACCESS_KEY_ID: z.string().optional(),
  R2_SECRET_ACCESS_KEY: z.string().optional(),
  R2_BUCKET: z.string().optional(),
  R2_PUBLIC_BASE_URL: z.string().optional(),
  IMAGE_PROCESSING: bool,
  HOSTING_PROVIDER: z.enum(['manual', 'vercel']).default('manual'),
  VERCEL_API_TOKEN: z.string().optional(),
  VERCEL_PROJECT_ID: z.string().optional(),
  VERCEL_TEAM_ID: z.string().optional(),
  MANUAL_DNS_A_RECORD: z.string().optional(),
  MANUAL_DNS_CNAME_TARGET: z.string().optional(),
  DOMAIN_VERIFICATION_PREFIX: z.string().default('_jewelryhub-challenge'),
  DNS_RESOLVERS: list,
  ALLOW_LOCAL_DEMO_DOMAINS: bool,
  PLATFORM_HOSTS: list,
  STOREFRONT_PROXY_SECRET: z.string().optional().transform((v) => (v && v.length >= 24 ? v : undefined)),
  MAIL_FROM: z.string().default('JewelleryHub <no-reply@jewelryhub.com>'),
  SUPER_ADMIN_LOGIN_KEY: z
    .string()
    .optional()
    .transform((v) => v || undefined)
    .refine((v) => !v || v.length >= 24, 'SUPER_ADMIN_LOGIN_KEY must be at least 24 characters'),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:', z.treeifyError(parsed.error));
  process.exit(1);
}

const e = parsed.data;

if (e.NODE_ENV === 'production') {
  if (e.ALLOW_LOCAL_DEMO_DOMAINS) {
    console.error('ALLOW_LOCAL_DEMO_DOMAINS must be false in production');
    process.exit(1);
  }
  if (!e.SUPER_ADMIN_LOGIN_KEY) {
    console.error('SUPER_ADMIN_LOGIN_KEY is required in production (at least 24 characters)');
    process.exit(1);
  }
  if (e.STORAGE_DRIVER === 'r2' && !(e.R2_ACCOUNT_ID && e.R2_ACCESS_KEY_ID && e.R2_SECRET_ACCESS_KEY && e.R2_BUCKET)) {
    console.error('R2 storage selected but R2 credentials are incomplete');
    process.exit(1);
  }
}

export const env = {
  ...e,
  isProd: e.NODE_ENV === 'production',
  isTest: e.NODE_ENV === 'test',
  corsOrigins: e.CORS_ORIGINS.length ? e.CORS_ORIGINS : [e.ADMIN_APP_URL, e.STOREFRONT_URL],
  dnsResolvers: e.DNS_RESOLVERS.length ? e.DNS_RESOLVERS : ['1.1.1.1', '8.8.8.8'],
  platformHosts: e.PLATFORM_HOSTS.length ? e.PLATFORM_HOSTS : ['localhost'],
};
