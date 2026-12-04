import type { NextFunction, Request, Response } from 'express';
import { domainService } from '../services/domain.service';
import { buildTenantContext } from '../middleware/tenant-context';
import { forbidden } from '../lib/errors';
import { PERMISSIONS } from '../auth/permissions';

const actor = (req: Request) => ({ userId: req.auth!.userId, isSuperAdmin: req.auth!.isSuperAdmin, ip: req.ip });

async function assertTenantDomainAccess(req: Request, tenantId: string) {
  if (req.auth!.isSuperAdmin) return;
  const ctx = await buildTenantContext(req.auth!.userId, false, tenantId).catch(() => null);
  if (!ctx || !ctx.permissions.has(PERMISSIONS.DOMAINS_MANAGE)) throw forbidden('You do not have permission to manage domains for this business.', 'PERMISSION_DENIED');
}

export const domainController = {
  guardTenantParam: async (req: Request, _res: Response, next: NextFunction) => {
    await assertTenantDomainAccess(req, req.params.tenantId as string);
    next();
  },
  guardDomainParam: async (req: Request, _res: Response, next: NextFunction) => {
    const tenantId = await domainService.tenantIdOf(req.params.domainId as string);
    await assertTenantDomainAccess(req, tenantId);
    next();
  },
  listAll: async (req: Request, res: Response) => {
    const query = req.query as { tenantId?: string; status?: never; search?: string };
    if (req.auth!.isSuperAdmin) return res.json(await domainService.list(query));
    const ctx = await buildTenantContext(req.auth!.userId, false, req.header('x-tenant-id') || undefined);
    if (!ctx.permissions.has(PERMISSIONS.DOMAINS_MANAGE)) throw forbidden('You do not have permission to manage domains.', 'PERMISSION_DENIED');
    res.json(await domainService.list({ ...query, tenantId: ctx.tenantId }));
  },
  listForTenant: async (req: Request, res: Response) => res.json(await domainService.list({ tenantId: req.params.tenantId as string })),
  create: async (req: Request, res: Response) => res.status(201).json(await domainService.create(req.params.tenantId as string, req.body, actor(req))),
  get: async (req: Request, res: Response) => res.json(await domainService.get(req.params.domainId as string)),
  update: async (req: Request, res: Response) => res.json(await domainService.updateSettings(req.params.domainId as string, req.body, actor(req))),
  remove: async (req: Request, res: Response) => {
    await domainService.remove(req.params.domainId as string, actor(req));
    res.status(204).end();
  },
  verify: async (req: Request, res: Response) => res.json(await domainService.verify(req.params.domainId as string, actor(req))),
  connect: async (req: Request, res: Response) => res.json(await domainService.connect(req.params.domainId as string, actor(req))),
  setPrimary: async (req: Request, res: Response) => res.json(await domainService.setPrimary(req.params.domainId as string, actor(req))),
  status: async (req: Request, res: Response) => res.json(await domainService.refreshStatus(req.params.domainId as string, actor(req))),
  history: async (req: Request, res: Response) => res.json(await domainService.history(req.params.domainId as string)),
};
