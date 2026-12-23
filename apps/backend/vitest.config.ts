import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globalSetup: ['./tests/global-setup.ts'],
    fileParallelism: false,
    testTimeout: 30000,
    hookTimeout: 120000,
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: 'postgresql://postgres:postgres@localhost:54330/jewelryhub_test',
      JWT_ACCESS_SECRET: 'test-access-secret-0123456789-0123456789-abcdef',
      JWT_REFRESH_SECRET: 'test-refresh-secret-0123456789-0123456789-abcdef',
      MEDIA_SIGNING_SECRET: 'test-media-secret-0123456789-0123456789-abcdef',
      LOCAL_STORAGE_DIR: './.test-storage',
      STORAGE_DRIVER: 'local',
      IMAGE_PROCESSING: 'true',
      ALLOW_LOCAL_DEMO_DOMAINS: 'true',
      HOSTING_PROVIDER: 'manual',
      MANUAL_DNS_A_RECORD: '203.0.113.10',
      MANUAL_DNS_CNAME_TARGET: 'stores.jewelryhub.test',
      API_PUBLIC_URL: 'http://localhost:4000',
      CORS_ORIGINS: 'http://localhost:4200,http://localhost:3000',
      PLATFORM_HOSTS: 'localhost,jewelryhub.com',
      SUPER_ADMIN_LOGIN_KEY: 'test-super-admin-key-0123456789-abcdef',
    },
  },
});
