import { Router } from 'express';
import { z } from 'zod';
import { domainController as c } from '../controllers/domain.controller';
import { validate } from '../middleware/validate';
import { domainCreateSchema, domainListQuery, domainUpdateSchema } from '../validators/misc.schemas';

export const domainRoutes = Router();
const tenantParam = validate(z.object({ tenantId: z.string().uuid() }), 'params');
const domainParam = validate(z.object({ domainId: z.string().uuid() }), 'params');

domainRoutes.get('/domains', validate(domainListQuery, 'query'), c.listAll);
domainRoutes.get('/tenants/:tenantId/domains', tenantParam, c.guardTenantParam, c.listForTenant);
domainRoutes.post('/tenants/:tenantId/domains', tenantParam, c.guardTenantParam, validate(domainCreateSchema), c.create);
domainRoutes.get('/domains/:domainId', domainParam, c.guardDomainParam, c.get);
domainRoutes.patch('/domains/:domainId', domainParam, c.guardDomainParam, validate(domainUpdateSchema), c.update);
domainRoutes.delete('/domains/:domainId', domainParam, c.guardDomainParam, c.remove);
domainRoutes.post('/domains/:domainId/verify', domainParam, c.guardDomainParam, c.verify);
domainRoutes.post('/domains/:domainId/connect', domainParam, c.guardDomainParam, c.connect);
domainRoutes.post('/domains/:domainId/set-primary', domainParam, c.guardDomainParam, c.setPrimary);
domainRoutes.get('/domains/:domainId/status', domainParam, c.guardDomainParam, c.status);
domainRoutes.get('/domains/:domainId/history', domainParam, c.guardDomainParam, c.history);
