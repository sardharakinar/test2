import express, { Router } from 'express';
import { platformController as c } from '../controllers/platform.controller';
import { LOGIN_IMAGE_MAX_BYTES } from '../services/appearance.service';
import { requireSuperAdmin } from '../middleware/authenticate';
import { validate } from '../middleware/validate';
import { idParam } from '../validators/common';
import { pageQuery } from '../validators/misc.schemas';
import {
  assignSubscriptionSchema,
  demoRequestUpdateSchema,
  paymentSchema,
  planSchema,
  planUpdateSchema,
  subscriptionUpdateSchema,
  tenantCreateSchema,
  tenantListQuery,
  tenantStatusSchema,
  tenantUpdateSchema,
} from '../validators/platform.schemas';

export const platformRoutes = Router();
const r = platformRoutes;
const pid = validate(idParam, 'params');

r.use(requireSuperAdmin);
r.get('/dashboard', c.dashboard);
r.get('/tenants', validate(tenantListQuery, 'query'), c.listTenants);
r.post('/tenants', validate(tenantCreateSchema), c.createTenant);
r.get('/tenants/:id', pid, c.getTenant);
r.patch('/tenants/:id', pid, validate(tenantUpdateSchema), c.updateTenant);
r.post('/tenants/:id/status', pid, validate(tenantStatusSchema), c.tenantStatus);
r.post('/tenants/:id/subscription', pid, validate(assignSubscriptionSchema), c.assignSubscription);
r.post('/tenants/:id/payments', pid, validate(paymentSchema), c.recordPayment);
r.patch('/subscriptions/:id', pid, validate(subscriptionUpdateSchema), c.updateSubscription);
r.get('/plans', c.listPlans);
r.post('/plans', validate(planSchema), c.createPlan);
r.patch('/plans/:id', pid, validate(planUpdateSchema), c.updatePlan);
r.get('/payments', validate(pageQuery, 'query'), c.listPayments);
r.get('/demo-requests', validate(pageQuery, 'query'), c.listDemoRequests);
r.patch('/demo-requests/:id', pid, validate(demoRequestUpdateSchema), c.updateDemoRequest);
r.get('/audit-logs', validate(pageQuery, 'query'), c.auditLogs);
r.get('/appearance', c.getAppearance);
r.put('/appearance/login-image', express.raw({ type: () => true, limit: LOGIN_IMAGE_MAX_BYTES + 1024 }), c.setLoginImage);
r.delete('/appearance/login-image', c.removeLoginImage);
