import type { Request, Response } from 'express';
import { platformService } from '../services/platform.service';
import { appearanceService } from '../services/appearance.service';

const uid = (req: Request) => req.auth!.userId;
const id = (req: Request) => req.params.id as string;

export const platformController = {
  getAppearance: async (_req: Request, res: Response) => res.json(await appearanceService.get()),
  setLoginImage: async (req: Request, res: Response) => res.json(await appearanceService.setLoginImage(req.body, uid(req), req.ip)),
  removeLoginImage: async (req: Request, res: Response) => res.json(await appearanceService.removeLoginImage(uid(req), req.ip)),
  dashboard: async (_req: Request, res: Response) => res.json(await platformService.dashboard()),
  listTenants: async (req: Request, res: Response) => res.json(await platformService.listTenants(req.query as never)),
  getTenant: async (req: Request, res: Response) => res.json(await platformService.getTenant(id(req))),
  createTenant: async (req: Request, res: Response) => res.status(201).json(await platformService.createTenant(req.body, uid(req))),
  updateTenant: async (req: Request, res: Response) => res.json(await platformService.updateTenant(id(req), req.body, uid(req))),
  tenantStatus: async (req: Request, res: Response) => res.json(await platformService.setTenantStatus(id(req), req.body.status, req.body.reason, uid(req))),
  assignSubscription: async (req: Request, res: Response) => res.status(201).json(await platformService.assignSubscription(id(req), req.body, uid(req))),
  updateSubscription: async (req: Request, res: Response) => res.json(await platformService.updateSubscription(id(req), req.body, uid(req))),
  listPlans: async (_req: Request, res: Response) => res.json({ plans: await platformService.listPlans(true), features: platformService.featureCatalog() }),
  createPlan: async (req: Request, res: Response) => res.status(201).json(await platformService.createPlan(req.body, uid(req))),
  updatePlan: async (req: Request, res: Response) => res.json(await platformService.updatePlan(id(req), req.body, uid(req))),
  listPayments: async (req: Request, res: Response) => res.json(await platformService.listPayments(req.query as never)),
  recordPayment: async (req: Request, res: Response) => res.status(201).json(await platformService.recordPayment(id(req), req.body, uid(req))),
  listDemoRequests: async (req: Request, res: Response) => res.json(await platformService.listDemoRequests(req.query as never)),
  updateDemoRequest: async (req: Request, res: Response) => res.json(await platformService.updateDemoRequest(id(req), req.body.status, uid(req))),
  auditLogs: async (req: Request, res: Response) => res.json(await platformService.auditLogs(req.query as never)),
};
