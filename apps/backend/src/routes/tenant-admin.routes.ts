import express, { Router } from 'express';
import { tenantAdminController as c } from '../controllers/tenant-admin.controller';
import { requirePermission as can, tenantContext } from '../middleware/tenant-context';
import { validate } from '../middleware/validate';
import { PERMISSIONS as P } from '../auth/permissions';
import { idParam } from '../validators/common';
import { branchCreateSchema, branchStatusSchema, branchUpdateSchema } from '../validators/branch.schemas';
import { categoryCreateSchema, categoryUpdateSchema } from '../validators/category.schemas';
import { productFieldCreateSchema, productFieldReorderSchema, productFieldUpdateSchema } from '../validators/product-field.schemas';
import { branchVisibilitySchema, bulkSchema, productCreateSchema, productListQuery, productUpdateSchema, publishSchema, variantsReplaceSchema } from '../validators/product.schemas';
import { adjustSchema, decisionSchema, historyQuery, inventoryListQuery, lowStockQuery, matrixQuery, overridesSchema, transferCreateSchema, transferListQuery } from '../validators/inventory.schemas';
import { catalogueCreateSchema, catalogueListQuery, catalogueProductsSchema, catalogueReorderSchema, catalogueShareSchema, catalogueUpdateSchema } from '../validators/catalogue.schemas';
import { staffCreateSchema, staffStatusSchema, staffUpdateSchema } from '../validators/staff.schemas';
import { tenantSettingsSchema } from '../validators/settings.schemas';
import { branchQuery, enquiryListQuery, enquiryUpdateSchema, mediaListQuery, mediaReorderSchema, mediaUpdateSchema, mediaUploadSchema, pageQuery } from '../validators/misc.schemas';

export const tenantAdminRoutes = Router();
const r = tenantAdminRoutes;
const pid = validate(idParam, 'params');

r.use(tenantContext);

r.get('/context', c.context);
r.get('/dashboard', can(P.DASHBOARD_VIEW), c.dashboard);
r.get('/settings', can(P.DASHBOARD_VIEW), c.getSettings);
r.patch('/settings', can(P.SETTINGS_MANAGE), validate(tenantSettingsSchema), c.updateSettings);
r.get('/subscription', can(P.SUBSCRIPTION_VIEW), c.subscription);
r.get('/audit-logs', can(P.AUDIT_VIEW), validate(pageQuery, 'query'), c.auditLogs);

r.get('/branches', can(P.BRANCHES_VIEW), c.listBranches);
r.get('/branches/options', can(P.INVENTORY_VIEW), c.branchOptions);
r.post('/branches', can(P.BRANCHES_MANAGE), validate(branchCreateSchema), c.createBranch);
r.get('/branches/:id', can(P.BRANCHES_VIEW), pid, c.getBranch);
r.patch('/branches/:id', can(P.BRANCHES_MANAGE), pid, validate(branchUpdateSchema), c.updateBranch);
r.post('/branches/:id/status', can(P.BRANCHES_MANAGE), pid, validate(branchStatusSchema), c.branchStatus);
r.post('/branches/:id/set-primary', can(P.BRANCHES_MANAGE), pid, c.branchPrimary);
r.get('/branches/:id/report', can(P.REPORTS_VIEW), pid, c.branchReport);
r.get('/reports/branches', can(P.REPORTS_VIEW), c.branchesReport);

r.get('/categories', can(P.PRODUCTS_VIEW), c.listCategories);
r.post('/categories', can(P.CATEGORIES_MANAGE), validate(categoryCreateSchema), c.createCategory);
r.patch('/categories/:id', can(P.CATEGORIES_MANAGE), pid, validate(categoryUpdateSchema), c.updateCategory);
r.delete('/categories/:id', can(P.CATEGORIES_MANAGE), pid, c.deleteCategory);

r.get('/product-fields', can(P.PRODUCTS_VIEW), c.listProductFields);
r.post('/product-fields', can(P.CATEGORIES_MANAGE), validate(productFieldCreateSchema), c.createProductField);
r.post('/product-fields/reorder', can(P.CATEGORIES_MANAGE), validate(productFieldReorderSchema), c.reorderProductFields);
r.patch('/product-fields/:id', can(P.CATEGORIES_MANAGE), pid, validate(productFieldUpdateSchema), c.updateProductField);
r.delete('/product-fields/:id', can(P.CATEGORIES_MANAGE), pid, c.deleteProductField);

r.get('/products', can(P.PRODUCTS_VIEW), validate(productListQuery, 'query'), c.listProducts);
r.get('/products/export', can(P.PRODUCTS_VIEW), c.exportProducts);
r.post(
  '/products/import',
  can(P.PRODUCTS_MANAGE),
  express.raw({ type: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/octet-stream'], limit: '10mb' }),
  c.importProducts,
);
r.post('/products/bulk', can(P.PRODUCTS_MANAGE), validate(bulkSchema), c.bulkProducts);
r.post('/products', can(P.PRODUCTS_MANAGE), validate(productCreateSchema), c.createProduct);
r.get('/products/:id', can(P.PRODUCTS_VIEW), pid, c.getProduct);
r.patch('/products/:id', can(P.PRODUCTS_MANAGE), pid, validate(productUpdateSchema), c.updateProduct);
r.put('/products/:id/variants', can(P.PRODUCTS_MANAGE), pid, validate(variantsReplaceSchema), c.replaceVariants);
r.post('/products/:id/publish', can(P.PRODUCTS_PUBLISH), pid, validate(publishSchema), c.publishProduct);
r.put('/products/:id/branch-visibility', can(P.PRODUCTS_MANAGE), pid, validate(branchVisibilitySchema), c.productVisibility);
r.put('/products/:id/media-order', can(P.PRODUCTS_MANAGE), pid, validate(mediaReorderSchema), c.reorderProductMedia);
r.delete('/products/:id', can(P.PRODUCTS_MANAGE), pid, c.deleteProduct);
r.post('/products/:id/restore', can(P.PRODUCTS_MANAGE), pid, c.restoreProduct);

r.get('/inventory', can(P.INVENTORY_VIEW), validate(inventoryListQuery, 'query'), c.inventory);
r.get('/inventory/matrix', can(P.INVENTORY_VIEW), validate(matrixQuery, 'query'), c.inventoryMatrix);
r.post('/inventory/adjust', can(P.INVENTORY_ADJUST), validate(adjustSchema), c.adjustStock);
r.get('/inventory/history', can(P.INVENTORY_VIEW), validate(historyQuery, 'query'), c.stockHistory);
r.get('/inventory/low-stock', can(P.INVENTORY_VIEW), validate(lowStockQuery, 'query'), c.lowStock);
r.put('/pricing/overrides', can(P.PRICING_MANAGE), validate(overridesSchema), c.setOverrides);

r.get('/transfers', can(P.INVENTORY_VIEW), validate(transferListQuery, 'query'), c.listTransfers);
r.post('/transfers', can(P.TRANSFER_REQUEST), validate(transferCreateSchema), c.createTransfer);
r.get('/transfers/:id', can(P.INVENTORY_VIEW), pid, c.getTransfer);
r.post('/transfers/:id/approve', can(P.TRANSFER_APPROVE), pid, validate(decisionSchema), c.approveTransfer);
r.post('/transfers/:id/reject', can(P.TRANSFER_APPROVE), pid, validate(decisionSchema), c.rejectTransfer);
r.post('/transfers/:id/cancel', can(P.TRANSFER_REQUEST), pid, c.cancelTransfer);

r.get('/catalogues', can(P.CATALOGUES_VIEW), validate(catalogueListQuery, 'query'), c.listCatalogues);
r.post('/catalogues', can(P.CATALOGUES_MANAGE), validate(catalogueCreateSchema), c.createCatalogue);
r.get('/catalogues/:id', can(P.CATALOGUES_VIEW), pid, c.getCatalogue);
r.patch('/catalogues/:id', can(P.CATALOGUES_MANAGE), pid, validate(catalogueUpdateSchema), c.updateCatalogue);
r.delete('/catalogues/:id', can(P.CATALOGUES_MANAGE), pid, c.deleteCatalogue);
r.post('/catalogues/:id/products', can(P.CATALOGUES_MANAGE), pid, validate(catalogueProductsSchema), c.addCatalogueProducts);
r.put('/catalogues/:id/products/order', can(P.CATALOGUES_MANAGE), pid, validate(catalogueReorderSchema), c.reorderCatalogue);
r.delete('/catalogues/:id/products/:productId', can(P.CATALOGUES_MANAGE), c.removeCatalogueProduct);
r.post('/catalogues/:id/duplicate', can(P.CATALOGUES_MANAGE), pid, c.duplicateCatalogue);
r.post('/catalogues/:id/share', can(P.CATALOGUES_VIEW), pid, validate(catalogueShareSchema), c.shareCatalogue);
r.get('/catalogues/:id/pdf', can(P.CATALOGUES_VIEW), pid, validate(branchQuery, 'query'), c.cataloguePdf);

r.get('/enquiries', can(P.ENQUIRIES_VIEW), validate(enquiryListQuery, 'query'), c.listEnquiries);
r.get('/enquiries/:id', can(P.ENQUIRIES_VIEW), pid, c.getEnquiry);
r.patch('/enquiries/:id', can(P.ENQUIRIES_MANAGE), pid, validate(enquiryUpdateSchema), c.updateEnquiry);

r.get('/staff/permission-catalog', can(P.STAFF_MANAGE), c.staffCatalog);
r.get('/staff', can(P.STAFF_MANAGE), c.listStaff);
r.post('/staff', can(P.STAFF_MANAGE), validate(staffCreateSchema), c.createStaff);
r.patch('/staff/:id', can(P.STAFF_MANAGE), pid, validate(staffUpdateSchema), c.updateStaff);
r.post('/staff/:id/status', can(P.STAFF_MANAGE), pid, validate(staffStatusSchema), c.staffStatus);

r.post('/media/upload-url', can(P.MEDIA_UPLOAD), validate(mediaUploadSchema), c.createUpload);
r.post('/media/:id/confirm', can(P.MEDIA_UPLOAD), pid, c.confirmUpload);
r.get('/media', can(P.PRODUCTS_VIEW), validate(mediaListQuery, 'query'), c.listMedia);
r.patch('/media/:id', can(P.MEDIA_UPLOAD), pid, validate(mediaUpdateSchema), c.updateMedia);
r.delete('/media/:id', can(P.MEDIA_DELETE), pid, c.deleteMedia);
