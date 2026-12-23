import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { app, login, request, SUPER_ADMIN } from './helpers';

const png = (w: number, h: number) => sharp({ create: { width: w, height: h, channels: 3, background: '#22273d' } }).png().toBuffer();

describe('login appearance', () => {
  it('returns no custom image by default', async () => {
    const res = await request(app).get('/api/public/login-appearance');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ loginImageUrl: null });
  });

  it('lets only the super admin upload a login image', async () => {
    const owner = await login('owner@surana.demo');
    const denied = await owner.put('/api/admin/platform/appearance/login-image').set('Content-Type', 'image/png').send(await png(800, 1000));
    expect(denied.status).toBe(403);
  });

  it('rejects files that are not images or are too small', async () => {
    const admin = await login(SUPER_ADMIN);
    const text = await admin.put('/api/admin/platform/appearance/login-image').set('Content-Type', 'image/png').send(Buffer.from('not an image at all'));
    expect(text.status).toBe(400);
    expect(text.body.error.code).toBe('UNSUPPORTED_FILE_TYPE');
    const small = await admin.put('/api/admin/platform/appearance/login-image').set('Content-Type', 'image/png').send(await png(300, 300));
    expect(small.status).toBe(400);
    expect(small.body.error.code).toBe('IMAGE_TOO_SMALL');
  });

  it('uploads, replaces and removes the login image', async () => {
    const admin = await login(SUPER_ADMIN);
    const first = await admin.put('/api/admin/platform/appearance/login-image').set('Content-Type', 'image/png').send(await png(2400, 3000));
    expect(first.status).toBe(200);
    expect(first.body.loginImageUrl).toMatch(/\/media\/platform\/login\/.+\.webp$/);
    expect(first.body.width).toBe(1600);
    expect((await request(app).get('/api/public/login-appearance')).body.loginImageUrl).toBe(first.body.loginImageUrl);

    const second = await admin.put('/api/admin/platform/appearance/login-image').set('Content-Type', 'image/png').send(await png(900, 1200));
    expect(second.status).toBe(200);
    expect(second.body.loginImageUrl).not.toBe(first.body.loginImageUrl);
    expect(second.body.width).toBe(900);

    const removed = await admin.delete('/api/admin/platform/appearance/login-image');
    expect(removed.status).toBe(200);
    expect(removed.body.loginImageUrl).toBeNull();
    expect((await request(app).get('/api/public/login-appearance')).body.loginImageUrl).toBeNull();
  });
});
