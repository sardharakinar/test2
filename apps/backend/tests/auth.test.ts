import { describe, expect, it } from 'vitest';
import jwt from 'jsonwebtoken';
import { app, login, prisma, request, uniq, PASSWORD } from './helpers';
import { hashPassword } from '../src/services/auth.service';

describe('authentication', () => {
  it('logs in with valid credentials and returns memberships with permissions', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'owner@surana.demo', password: PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe('owner@surana.demo');
    expect(res.body.memberships[0].role).toBe('OWNER');
    expect(res.body.memberships[0].permissions).toContain('domains.manage');
    const cookies = res.headers['set-cookie'] as unknown as string[];
    expect(cookies.some((c) => c.startsWith('jh_at=') && /HttpOnly/i.test(c))).toBe(true);
    expect(cookies.some((c) => c.startsWith('jh_rt=') && /HttpOnly/i.test(c))).toBe(true);
    expect(JSON.stringify(res.body)).not.toContain('passwordHash');
  });

  it('rejects invalid credentials with a generic message', async () => {
    const wrong = await request(app).post('/api/auth/login').send({ email: 'owner@surana.demo', password: 'nope-1234' });
    expect(wrong.status).toBe(401);
    expect(wrong.body.error.code).toBe('INVALID_CREDENTIALS');
    const unknown = await request(app).post('/api/auth/login').send({ email: 'nobody@nowhere.demo', password: 'nope-1234' });
    expect(unknown.status).toBe(401);
    expect(unknown.body.error.message).toBe(wrong.body.error.message);
  });

  it('requires authentication for admin APIs', async () => {
    const res = await request(app).get('/api/admin/dashboard');
    expect(res.status).toBe(401);
  });

  it('rejects an expired access token', async () => {
    const user = await prisma.user.findUniqueOrThrow({ where: { email: 'owner@surana.demo' } });
    const session = await prisma.session.create({ data: { userId: user.id, refreshTokenHash: uniq('h'), expiresAt: new Date(Date.now() + 3600_000) } });
    const token = jwt.sign({ sub: user.id, sid: session.id, sa: false }, process.env.JWT_ACCESS_SECRET!, { expiresIn: -10, issuer: 'jewelryhub-api', audience: 'jewelryhub-admin' });
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('SESSION_EXPIRED');
  });

  it('logout revokes the session so the old cookie stops working', async () => {
    const agent = await login('admin@surana.demo');
    expect((await agent.get('/api/auth/me')).status).toBe(200);
    expect((await agent.post('/api/auth/logout')).status).toBe(200);
    const after = await agent.get('/api/auth/me');
    expect(after.status).toBe(401);
  });

  it('rotates refresh tokens and detects reuse', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'surat.manager@surana.demo', password: PASSWORD });
    const cookies = res.headers['set-cookie'] as unknown as string[];
    const rt = cookies.find((c) => c.startsWith('jh_rt='))!.split(';')[0]!;
    const first = await request(app).post('/api/auth/refresh').set('Cookie', rt);
    expect(first.status).toBe(200);
    const reuse = await request(app).post('/api/auth/refresh').set('Cookie', rt);
    expect(reuse.status).toBe(401);
  });

  it('locks the account after repeated failures', async () => {
    const email = `${uniq('lock').toLowerCase()}@test.demo`;
    await prisma.user.create({ data: { email, name: 'Lock Test', passwordHash: await hashPassword(PASSWORD), isSuperAdmin: true } });
    for (let i = 0; i < 5; i++) await request(app).post('/api/auth/login').send({ email, password: 'wrong-pass-1' });
    const res = await request(app).post('/api/auth/login').send({ email, password: PASSWORD });
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('ACCOUNT_LOCKED');
  });

  it('resets a password with a one-time token', async () => {
    const email = `${uniq('reset').toLowerCase()}@test.demo`;
    await prisma.user.create({ data: { email, name: 'Reset Test', passwordHash: await hashPassword(PASSWORD), isSuperAdmin: true } });
    const forgot = await request(app).post('/api/auth/forgot-password').send({ email });
    expect(forgot.status).toBe(200);
    const token = new URL(forgot.body.devResetUrl).searchParams.get('token')!;
    expect((await request(app).post('/api/auth/reset-password').send({ token, password: 'NewPass123' })).status).toBe(200);
    expect((await request(app).post('/api/auth/reset-password').send({ token, password: 'NewPass456' })).status).toBe(400);
    expect((await request(app).post('/api/auth/login').send({ email, password: 'NewPass123', adminKey: process.env.SUPER_ADMIN_LOGIN_KEY })).status).toBe(200);
  });

  it('blocks cross-site state-changing requests from untrusted origins', async () => {
    const res = await request(app).post('/api/auth/login').set('Origin', 'https://evil.example').send({ email: 'owner@surana.demo', password: PASSWORD });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('ORIGIN_NOT_ALLOWED');
  });
});

describe('super admin login key', () => {
  const email = 'superadmin@jewelryhub.demo';
  const key = process.env.SUPER_ADMIN_LOGIN_KEY!;

  it('rejects the super admin without the key, like a wrong password', async () => {
    const res = await request(app).post('/api/auth/login').send({ email, password: PASSWORD });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('rejects the super admin with a wrong key', async () => {
    const res = await request(app).post('/api/auth/login').send({ email, password: PASSWORD, adminKey: 'wrong-key-0123456789-0123456789' });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('does not lock the account after attempts without the key', async () => {
    for (let i = 0; i < 6; i++) await request(app).post('/api/auth/login').send({ email, password: PASSWORD });
    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    expect(user.lockedUntil).toBeNull();
    const ok = await request(app).post('/api/auth/login').send({ email, password: PASSWORD, adminKey: key });
    expect(ok.status).toBe(200);
  });

  it('signs in the super admin with the right key', async () => {
    const res = await request(app).post('/api/auth/login').send({ email, password: PASSWORD, adminKey: key });
    expect(res.status).toBe(200);
  });

  it('lets wholesaler users sign in without any key', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'owner@surana.demo', password: PASSWORD });
    expect(res.status).toBe(200);
  });
});

describe('remember me', () => {
  const rt = (res: { headers: Record<string, unknown> }) => ([] as string[]).concat((res.headers['set-cookie'] as string[]) ?? []).find((c) => c.startsWith('jh_rt='))!;

  it('keeps the refresh cookie for days by default', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'owner@surana.demo', password: PASSWORD });
    expect(res.status).toBe(200);
    expect(rt(res)).toMatch(/Max-Age=\d+/);
  });

  it('uses a browser-session cookie when remember is false, also after refresh', async () => {
    const agent = request.agent(app);
    const res = await agent.post('/api/auth/login').send({ email: 'owner@surana.demo', password: PASSWORD, remember: false });
    expect(res.status).toBe(200);
    expect(rt(res)).not.toMatch(/Max-Age|Expires=(?!Thu, 01 Jan 1970)/);
    const refreshed = await agent.post('/api/auth/refresh').send({});
    expect(refreshed.status).toBe(200);
    expect(rt(refreshed)).not.toMatch(/Max-Age|Expires=(?!Thu, 01 Jan 1970)/);
  });
});
