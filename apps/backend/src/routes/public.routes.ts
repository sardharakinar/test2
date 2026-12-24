import { Router } from 'express';
import { z } from 'zod';
import { publicController as c } from '../controllers/public.controller';
import { validate } from '../middleware/validate';
import { publicReadLimiter, publicWriteLimiter } from '../middleware/security';
import { demoRequestSchema } from '../validators/platform.schemas';
import { domainResolutionQuery, publicBranchQuery, publicCatalogueQuery, publicEnquirySchema, publicProductsQuery } from '../validators/misc.schemas';

export const publicRoutes = Router();
const r = publicRoutes;
const storeParam = validate(z.object({ tenantSlug: z.string().trim().toLowerCase().regex(/^[a-z0-9-]{1,80}$/) }).passthrough(), 'params');

r.use(publicReadLimiter);
r.get('/plans', c.plans);
r.get('/login-appearance', c.loginAppearance);
r.post('/demo-requests', publicWriteLimiter, validate(demoRequestSchema), c.demoRequest);
r.get('/storefront/domain-resolution', validate(domainResolutionQuery, 'query'), c.resolveDomain);
r.get('/store/:tenantSlug', storeParam, c.store);
r.get('/store/:tenantSlug/branches', storeParam, c.branches);
r.get('/store/:tenantSlug/categories', storeParam, validate(publicBranchQuery, 'query'), c.categories);
r.get('/store/:tenantSlug/products', storeParam, validate(publicProductsQuery, 'query'), c.products);
r.get('/store/:tenantSlug/products/:product', storeParam, validate(publicBranchQuery, 'query'), c.product);
r.get('/store/:tenantSlug/catalogues', storeParam, validate(publicBranchQuery, 'query'), c.catalogues);
r.get('/store/:tenantSlug/catalogues/:catalogue', storeParam, validate(publicCatalogueQuery, 'query'), c.catalogue);
r.get('/store/:tenantSlug/sitemap-data', storeParam, c.sitemap);
r.post('/store/:tenantSlug/enquiries', publicWriteLimiter, storeParam, validate(publicEnquirySchema), c.enquiry);
