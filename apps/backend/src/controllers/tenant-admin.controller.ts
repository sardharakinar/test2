import type { Request, Response } from 'express';
import { tenantService } from '../services/tenant.service';
import { branchService } from '../services/branch.service';
import { categoryService } from '../services/category.service';
import { productFieldService } from '../services/product-field.service';
import { productService } from '../services/product.service';
import { inventoryService } from '../services/inventory.service';
import { catalogueService } from '../services/catalogue.service';
import { enquiryService } from '../services/enquiry.service';
import { staffService } from '../services/staff.service';
import { mediaService } from '../services/media.service';
import { excelService } from '../services/excel.service';
import { badRequest } from '../lib/errors';

const ctx = (req: Request) => req.tenantCtx!;
const uid = (req: Request) => req.auth!.userId;
const id = (req: Request) => req.params.id as string;
const q = <T>(req: Request) => req.query as unknown as T;

export const tenantAdminController = {
  context: (req: Request, res: Response) => {
    const c = ctx(req);
    res.json({ tenantId: c.tenantId, tenantSlug: c.tenantSlug, tenantName: c.tenantName, role: c.role, permissions: [...c.permissions], branchIds: c.branchIds, isSupportAccess: c.isSupportAccess });
  },
  dashboard: async (req: Request, res: Response) => res.json(await tenantService.dashboard(ctx(req))),
  getSettings: async (req: Request, res: Response) => res.json(await tenantService.getSettings(ctx(req))),
  updateSettings: async (req: Request, res: Response) => res.json(await tenantService.updateSettings(ctx(req), req.body, uid(req))),
  subscription: async (req: Request, res: Response) => res.json(await tenantService.subscription(ctx(req).tenantId)),
  auditLogs: async (req: Request, res: Response) => res.json(await tenantService.auditLogs(ctx(req), q(req))),

  listBranches: async (req: Request, res: Response) => res.json(await branchService.list(ctx(req))),
  branchOptions: async (req: Request, res: Response) => res.json(await branchService.options(ctx(req))),
  getBranch: async (req: Request, res: Response) => res.json(await branchService.get(ctx(req), id(req))),
  createBranch: async (req: Request, res: Response) => res.status(201).json(await branchService.create(ctx(req), req.body, uid(req))),
  updateBranch: async (req: Request, res: Response) => res.json(await branchService.update(ctx(req), id(req), req.body, uid(req))),
  branchStatus: async (req: Request, res: Response) => res.json(await branchService.setStatus(ctx(req), id(req), req.body.isActive, uid(req))),
  branchPrimary: async (req: Request, res: Response) => res.json(await branchService.setPrimary(ctx(req), id(req), uid(req))),
  branchReport: async (req: Request, res: Response) => res.json(await branchService.report(ctx(req), id(req))),
  branchesReport: async (req: Request, res: Response) => res.json(await branchService.report(ctx(req))),

  listProductFields: async (req: Request, res: Response) => res.json(await productFieldService.list(ctx(req))),
  createProductField: async (req: Request, res: Response) => res.status(201).json(await productFieldService.create(ctx(req), req.body, uid(req))),
  updateProductField: async (req: Request, res: Response) => res.json(await productFieldService.update(ctx(req), id(req), req.body, uid(req))),
  reorderProductFields: async (req: Request, res: Response) => res.json(await productFieldService.reorder(ctx(req), req.body.ids, uid(req))),
  deleteProductField: async (req: Request, res: Response) => {
    await productFieldService.remove(ctx(req), id(req), uid(req));
    res.status(204).end();
  },
  listCategories: async (req: Request, res: Response) => res.json(await categoryService.list(ctx(req))),
  createCategory: async (req: Request, res: Response) => res.status(201).json(await categoryService.create(ctx(req), req.body)),
  updateCategory: async (req: Request, res: Response) => res.json(await categoryService.update(ctx(req), id(req), req.body)),
  deleteCategory: async (req: Request, res: Response) => {
    await categoryService.remove(ctx(req), id(req));
    res.status(204).end();
  },

  listProducts: async (req: Request, res: Response) => res.json(await productService.list(ctx(req), q(req))),
  getProduct: async (req: Request, res: Response) => res.json(await productService.get(ctx(req), id(req))),
  createProduct: async (req: Request, res: Response) => res.status(201).json(await productService.create(ctx(req), req.body, uid(req))),
  updateProduct: async (req: Request, res: Response) => res.json(await productService.update(ctx(req), id(req), req.body, uid(req))),
  replaceVariants: async (req: Request, res: Response) => res.json(await productService.replaceVariants(ctx(req), id(req), req.body.variantAttributes, req.body.variants, uid(req))),
  publishProduct: async (req: Request, res: Response) => res.json(await productService.setPublished(ctx(req), id(req), req.body.publish, uid(req))),
  restoreProduct: async (req: Request, res: Response) => res.json(await productService.restore(ctx(req), id(req), uid(req))),
  deleteProduct: async (req: Request, res: Response) => {
    await productService.remove(ctx(req), id(req), uid(req));
    res.status(204).end();
  },
  bulkProducts: async (req: Request, res: Response) => res.json(await productService.bulk(ctx(req), req.body, uid(req))),
  productVisibility: async (req: Request, res: Response) => res.json(await productService.setBranchVisibility(ctx(req), id(req), req.body.settings, uid(req))),
  reorderProductMedia: async (req: Request, res: Response) => res.json(await mediaService.reorder(ctx(req), id(req), req.body.mediaIds)),
  exportProducts: async (req: Request, res: Response) => {
    const buf = await excelService.exportProducts(ctx(req));
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${ctx(req).tenantSlug}-products-${new Date().toISOString().slice(0, 10)}.xlsx"`);
    res.send(buf);
  },
  importProducts: async (req: Request, res: Response) => {
    if (!Buffer.isBuffer(req.body) || !req.body.length) throw badRequest('Upload an .xlsx file as the request body.');
    res.json(await excelService.importProducts(ctx(req), req.body, uid(req)));
  },

  inventory: async (req: Request, res: Response) => res.json(await inventoryService.list(ctx(req), q(req))),
  inventoryMatrix: async (req: Request, res: Response) => res.json(await inventoryService.matrix(ctx(req), q(req))),
  adjustStock: async (req: Request, res: Response) => res.json(await inventoryService.adjust(ctx(req), req.body, uid(req))),
  stockHistory: async (req: Request, res: Response) => res.json(await inventoryService.history(ctx(req), q(req))),
  lowStock: async (req: Request, res: Response) => res.json(await inventoryService.lowStock(ctx(req), q<{ branchId?: string }>(req).branchId)),
  setOverrides: async (req: Request, res: Response) => res.json(await inventoryService.setOverrides(ctx(req), req.body, uid(req))),
  listTransfers: async (req: Request, res: Response) => res.json(await inventoryService.listTransfers(ctx(req), q(req))),
  getTransfer: async (req: Request, res: Response) => res.json(await inventoryService.getTransfer(ctx(req), id(req))),
  createTransfer: async (req: Request, res: Response) => res.status(201).json(await inventoryService.createTransfer(ctx(req), req.body, uid(req))),
  approveTransfer: async (req: Request, res: Response) => res.json(await inventoryService.approveTransfer(ctx(req), id(req), uid(req), req.body?.note)),
  rejectTransfer: async (req: Request, res: Response) => res.json(await inventoryService.rejectTransfer(ctx(req), id(req), uid(req), req.body?.note)),
  cancelTransfer: async (req: Request, res: Response) => res.json(await inventoryService.cancelTransfer(ctx(req), id(req), uid(req))),

  listCatalogues: async (req: Request, res: Response) => res.json(await catalogueService.list(ctx(req), q(req))),
  getCatalogue: async (req: Request, res: Response) => res.json(await catalogueService.get(ctx(req), id(req))),
  createCatalogue: async (req: Request, res: Response) => res.status(201).json(await catalogueService.create(ctx(req), req.body, uid(req))),
  updateCatalogue: async (req: Request, res: Response) => res.json(await catalogueService.update(ctx(req), id(req), req.body, uid(req))),
  deleteCatalogue: async (req: Request, res: Response) => {
    await catalogueService.remove(ctx(req), id(req), uid(req));
    res.status(204).end();
  },
  addCatalogueProducts: async (req: Request, res: Response) => res.json(await catalogueService.addProducts(ctx(req), id(req), req.body.productIds, uid(req))),
  removeCatalogueProduct: async (req: Request, res: Response) => res.json(await catalogueService.removeProduct(ctx(req), id(req), req.params.productId as string, uid(req))),
  reorderCatalogue: async (req: Request, res: Response) => res.json(await catalogueService.reorder(ctx(req), id(req), req.body.productIds)),
  duplicateCatalogue: async (req: Request, res: Response) => res.status(201).json(await catalogueService.duplicate(ctx(req), id(req), uid(req))),
  shareCatalogue: async (req: Request, res: Response) => res.json(await catalogueService.share(ctx(req), id(req), req.body ?? {}, uid(req))),
  cataloguePdf: async (req: Request, res: Response) => {
    const { buffer, filename } = await catalogueService.pdf(ctx(req), id(req), q<{ branchId?: string }>(req).branchId);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(buffer);
  },

  listEnquiries: async (req: Request, res: Response) => res.json(await enquiryService.list(ctx(req), q(req))),
  getEnquiry: async (req: Request, res: Response) => res.json(await enquiryService.get(ctx(req), id(req))),
  updateEnquiry: async (req: Request, res: Response) => res.json(await enquiryService.update(ctx(req), id(req), req.body, uid(req))),

  staffCatalog: (_req: Request, res: Response) => res.json(staffService.catalog()),
  listStaff: async (req: Request, res: Response) => res.json(await staffService.list(ctx(req))),
  createStaff: async (req: Request, res: Response) => res.status(201).json(await staffService.create(ctx(req), req.body, uid(req))),
  updateStaff: async (req: Request, res: Response) => res.json(await staffService.update(ctx(req), id(req), req.body, uid(req))),
  staffStatus: async (req: Request, res: Response) => res.json(await staffService.setStatus(ctx(req), id(req), req.body.isActive, uid(req))),

  createUpload: async (req: Request, res: Response) => res.status(201).json(await mediaService.createUpload(ctx(req), req.body, uid(req))),
  confirmUpload: async (req: Request, res: Response) => res.json(await mediaService.confirm(ctx(req), id(req), uid(req))),
  listMedia: async (req: Request, res: Response) => res.json(await mediaService.list(ctx(req), q(req))),
  updateMedia: async (req: Request, res: Response) => res.json(await mediaService.update(ctx(req), id(req), req.body)),
  deleteMedia: async (req: Request, res: Response) => {
    await mediaService.remove(ctx(req), id(req), uid(req));
    res.status(204).end();
  },
};
