import type { Db } from './prisma';
import { prisma } from './prisma';
import { logger } from './logger';

export interface AuditInput {
  tenantId?: string | null;
  userId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Record<string, unknown>;
  ip?: string | null;
}

export async function audit(input: AuditInput, db: Db = prisma) {
  try {
    await db.auditLog.create({
      data: {
        tenantId: input.tenantId ?? null,
        userId: input.userId ?? null,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId ?? null,
        metadata: (input.metadata ?? undefined) as object | undefined,
        ipAddress: input.ip ?? null,
      },
    });
  } catch (err) {
    logger.error({ err }, 'audit log write failed');
  }
}
