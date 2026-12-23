import bcrypt from 'bcryptjs';
import { createHash, timingSafeEqual } from 'node:crypto';
import { prisma } from '../lib/prisma';
import { env } from '../config/env';
import { AppError, badRequest, unauthorized } from '../lib/errors';
import { randomToken, sha256 } from '../lib/crypto';
import { signAccessToken } from '../auth/tokens';
import { resolvePermissions, BRANCH_SCOPED_ROLES } from '../auth/permissions';
import { mailer } from '../integrations/mail/mailer';
import { audit } from '../lib/audit';

const MAX_FAILED = 5;
const LOCK_MINUTES = 15;
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password-0', 10);

export const hashPassword = (plain: string) => bcrypt.hash(plain, 12);

function superAdminKeyOk(given: string | undefined) {
  const expected = env.SUPER_ADMIN_LOGIN_KEY;
  if (!expected) return !env.isProd;
  if (!given) return false;
  const a = createHash('sha256').update(given).digest();
  const b = createHash('sha256').update(expected).digest();
  return timingSafeEqual(a, b);
}

interface ClientInfo {
  ip?: string;
  userAgent?: string;
}

async function issueSession(user: { id: string; isSuperAdmin: boolean }, client: ClientInfo) {
  const refreshToken = randomToken(48);
  const session = await prisma.session.create({
    data: {
      userId: user.id,
      refreshTokenHash: sha256(refreshToken),
      ipAddress: client.ip,
      userAgent: client.userAgent?.slice(0, 300),
      expiresAt: new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 86400_000),
    },
  });
  const accessToken = signAccessToken({ sub: user.id, sid: session.id, sa: user.isSuperAdmin });
  return { accessToken, refreshToken, sessionId: session.id };
}

export const authService = {
  async login(email: string, password: string, client: ClientInfo, adminKey?: string) {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      await bcrypt.compare(password, DUMMY_HASH);
      throw unauthorized('Incorrect email or password.', 'INVALID_CREDENTIALS');
    }
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      throw new AppError(429, 'ACCOUNT_LOCKED', 'Too many failed attempts. Please try again in a few minutes or reset your password.');
    }
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) {
      const failed = user.failedLoginCount + 1;
      await prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginCount: failed >= MAX_FAILED ? 0 : failed,
          lockedUntil: failed >= MAX_FAILED ? new Date(Date.now() + LOCK_MINUTES * 60_000) : null,
        },
      });
      throw unauthorized('Incorrect email or password.', 'INVALID_CREDENTIALS');
    }
    if (user.isSuperAdmin && !superAdminKeyOk(adminKey)) {
      throw unauthorized('Incorrect email or password.', 'INVALID_CREDENTIALS');
    }
    if (!user.isActive) throw unauthorized('This account has been deactivated.', 'ACCOUNT_DISABLED');

    const memberships = await prisma.tenantMembership.findMany({
      where: { userId: user.id, isActive: true },
      include: { tenant: { select: { status: true } } },
    });
    if (!user.isSuperAdmin && memberships.length === 0) {
      throw new AppError(403, 'NO_TENANT_ACCESS', 'Your account is not linked to any active wholesaler.');
    }
    if (!user.isSuperAdmin && memberships.every((m) => m.tenant.status !== 'ACTIVE')) {
      throw new AppError(403, 'TENANT_SUSPENDED', 'Your business account is suspended. Please contact JewelleryHub support.');
    }

    await prisma.user.update({ where: { id: user.id }, data: { failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date() } });
    const tokens = await issueSession(user, client);
    await audit({ userId: user.id, action: 'auth.login', entityType: 'user', entityId: user.id, ip: client.ip });
    return { ...tokens, userId: user.id };
  },

  async refresh(refreshToken: string | undefined, client: ClientInfo) {
    if (!refreshToken) throw unauthorized('Please sign in again.', 'SESSION_EXPIRED');
    const session = await prisma.session.findUnique({ where: { refreshTokenHash: sha256(refreshToken) }, include: { user: true } });
    if (!session || session.expiresAt < new Date() || !session.user.isActive) {
      throw unauthorized('Please sign in again.', 'SESSION_EXPIRED');
    }
    if (session.revokedAt) {
      await prisma.session.updateMany({ where: { userId: session.userId, revokedAt: null }, data: { revokedAt: new Date() } });
      throw unauthorized('Please sign in again.', 'SESSION_EXPIRED');
    }
    const next = randomToken(48);
    await prisma.session.update({
      where: { id: session.id },
      data: { refreshTokenHash: sha256(next), lastUsedAt: new Date(), ipAddress: client.ip },
    });
    const accessToken = signAccessToken({ sub: session.userId, sid: session.id, sa: session.user.isSuperAdmin });
    return { accessToken, refreshToken: next };
  },

  async logout(sessionId: string | undefined, refreshToken: string | undefined) {
    if (sessionId) {
      await prisma.session.updateMany({ where: { id: sessionId, revokedAt: null }, data: { revokedAt: new Date() } });
    } else if (refreshToken) {
      await prisma.session.updateMany({ where: { refreshTokenHash: sha256(refreshToken), revokedAt: null }, data: { revokedAt: new Date() } });
    }
  },

  async profile(userId: string) {
    const user = await prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { id: true, name: true, email: true, phone: true, isSuperAdmin: true, lastLoginAt: true },
    });
    const memberships = await prisma.tenantMembership.findMany({
      where: { userId, isActive: true },
      include: {
        tenant: { select: { id: true, slug: true, name: true, status: true, logoUrl: true } },
        branches: { include: { branch: { select: { id: true, name: true, slug: true, isActive: true } } } },
      },
      orderBy: { createdAt: 'asc' },
    });
    const result = [];
    for (const m of memberships) {
      const scoped = BRANCH_SCOPED_ROLES.includes(m.role);
      const branches = scoped
        ? m.branches.map((b) => b.branch)
        : await prisma.branch.findMany({
            where: { tenantId: m.tenantId },
            select: { id: true, name: true, slug: true, isActive: true },
            orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }, { name: 'asc' }],
          });
      result.push({
        membershipId: m.id,
        tenantId: m.tenantId,
        tenantSlug: m.tenant.slug,
        tenantName: m.tenant.name,
        tenantStatus: m.tenant.status,
        tenantLogoUrl: m.tenant.logoUrl,
        role: m.role,
        permissions: [...resolvePermissions(m.role, m.permissions)],
        branchScoped: scoped,
        branches,
      });
    }
    return { user, memberships: result };
  },

  async forgotPassword(email: string) {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !user.isActive) return { devResetUrl: undefined };
    const token = randomToken(32);
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordResetTokenHash: sha256(token), passwordResetExpiresAt: new Date(Date.now() + 30 * 60_000) },
    });
    const url = `${env.ADMIN_APP_URL}/reset-password?token=${encodeURIComponent(token)}`;
    await mailer.send({
      to: user.email,
      subject: 'Reset your JewelleryHub password',
      text: `Hello ${user.name},\n\nUse this link within 30 minutes to reset your password:\n${url}\n\nIf you did not request this, you can ignore this email.`,
    });
    await audit({ userId: user.id, action: 'auth.password_reset_requested', entityType: 'user', entityId: user.id });
    return { devResetUrl: env.isProd ? undefined : url };
  },

  async resetPassword(token: string, password: string) {
    const user = await prisma.user.findUnique({ where: { passwordResetTokenHash: sha256(token) } });
    if (!user || !user.passwordResetExpiresAt || user.passwordResetExpiresAt < new Date()) {
      throw badRequest('This reset link is invalid or has expired. Please request a new one.', undefined, 'RESET_TOKEN_INVALID');
    }
    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: {
          passwordHash: await hashPassword(password),
          passwordResetTokenHash: null,
          passwordResetExpiresAt: null,
          passwordChangedAt: new Date(),
          failedLoginCount: 0,
          lockedUntil: null,
        },
      }),
      prisma.session.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: new Date() } }),
    ]);
    await audit({ userId: user.id, action: 'auth.password_reset', entityType: 'user', entityId: user.id });
  },

  async changePassword(userId: string, sessionId: string, current: string, next: string) {
    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!(await bcrypt.compare(current, user.passwordHash))) throw badRequest('Current password is incorrect.', undefined, 'INVALID_CREDENTIALS');
    await prisma.$transaction([
      prisma.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(next), passwordChangedAt: new Date() } }),
      prisma.session.updateMany({ where: { userId, revokedAt: null, id: { not: sessionId } }, data: { revokedAt: new Date() } }),
    ]);
    await audit({ userId, action: 'auth.password_changed', entityType: 'user', entityId: userId });
  },
};
