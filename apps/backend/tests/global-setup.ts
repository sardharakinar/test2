import EmbeddedPostgres from 'embedded-postgres';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const PORT = 54330;
const root = path.resolve(__dirname, '..');
const dataDir = path.join(root, '.pgdata-test');
const storageDir = path.join(root, '.test-storage');

export default async function setup() {
  fs.rmSync(dataDir, { recursive: true, force: true });
  fs.rmSync(storageDir, { recursive: true, force: true });
  const pg = new EmbeddedPostgres({ databaseDir: dataDir, user: 'postgres', password: 'postgres', port: PORT, persistent: false, initdbFlags: ['--encoding=UTF8', '--locale=C'], onLog: () => undefined });
  await pg.initialise();
  await pg.start();
  await pg.createDatabase('jewelryhub_test');
  const env = {
    ...process.env,
    NODE_ENV: 'test',
    DATABASE_URL: `postgresql://postgres:postgres@localhost:${PORT}/jewelryhub_test`,
    JWT_ACCESS_SECRET: 'test-access-secret-0123456789-0123456789-abcdef',
    JWT_REFRESH_SECRET: 'test-refresh-secret-0123456789-0123456789-abcdef',
    MEDIA_SIGNING_SECRET: 'test-media-secret-0123456789-0123456789-abcdef',
    LOCAL_STORAGE_DIR: './.test-storage',
    STORAGE_DRIVER: 'local',
    ALLOW_LOCAL_DEMO_DOMAINS: 'true',
  };
  execSync('npx prisma migrate deploy', { cwd: root, env, stdio: 'pipe' });
  execSync('npx tsx prisma/seed.ts', { cwd: root, env, stdio: 'pipe' });
  return async () => {
    await pg.stop();
    fs.rmSync(storageDir, { recursive: true, force: true });
  };
}
