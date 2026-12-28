import crypto from 'node:crypto';
import sharp from 'sharp';
import type { MediaKind, MediaPurpose } from '../generated/prisma/client';
import { prisma } from '../lib/prisma';
import type { TenantContext } from '../types/express';
import { AppError, badRequest, notFound } from '../lib/errors';
import { env } from '../config/env';
import { audit } from '../lib/audit';
import { logger } from '../lib/logger';
import { serializeMedia } from '../lib/media-view';
import { storage, storageFor, mediaUrl } from '../integrations/storage';
import { assertFeature, assertStorageAvailable, getEntitlements, FEATURES } from './plan.service';

export const MIME_RULES: Record<string, { kind: MediaKind; ext: string; maxBytes: number }> = {
  'image/jpeg': { kind: 'IMAGE', ext: 'jpg', maxBytes: 10 * 1024 * 1024 },
  'image/png': { kind: 'IMAGE', ext: 'png', maxBytes: 10 * 1024 * 1024 },
  'image/webp': { kind: 'IMAGE', ext: 'webp', maxBytes: 10 * 1024 * 1024 },
  'image/avif': { kind: 'IMAGE', ext: 'avif', maxBytes: 10 * 1024 * 1024 },
  'video/mp4': { kind: 'VIDEO', ext: 'mp4', maxBytes: 100 * 1024 * 1024 },
  'application/pdf': { kind: 'PDF', ext: 'pdf', maxBytes: 25 * 1024 * 1024 },
};

const PURPOSE_KINDS: Record<MediaPurpose, MediaKind[]> = {
  PRODUCT: ['IMAGE', 'VIDEO'],
  CATALOGUE_COVER: ['IMAGE'],
  CATALOGUE_PDF: ['PDF'],
  TENANT_LOGO: ['IMAGE'],
  CATEGORY: ['IMAGE'],
};

const UPLOAD_TTL_SECONDS = 15 * 60;

export function sniffMime(buf: Buffer): string | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.length >= 12 && buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') return 'image/webp';
  if (buf.length >= 12 && buf.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brand = buf.subarray(8, 12).toString('ascii');
    if (brand === 'avif' || brand === 'avis') return 'image/avif';
    return 'video/mp4';
  }
  if (buf.length >= 5 && buf.subarray(0, 5).toString('ascii') === '%PDF-') return 'application/pdf';
  return null;
}

function buildKey(tenantId: string, purpose: MediaPurpose, kind: MediaKind, ext: string, refs: { productId?: string; catalogueId?: string }) {
  const id = crypto.randomUUID();
  switch (purpose) {
    case 'PRODUCT':
      return `tenants/${tenantId}/products/${refs.productId}/${kind === 'VIDEO' ? 'videos' : 'images'}/${id}.${ext}`;
    case 'CATALOGUE_COVER':
    case 'CATALOGUE_PDF':
      return `tenants/${tenantId}/catalogues/${refs.catalogueId}/${id}.${ext}`;
    case 'TENANT_LOGO':
      return `tenants/${tenantId}/branding/${id}.${ext}`;
    case 'CATEGORY':
      return `tenants/${tenantId}/categories/${id}.${ext}`;
  }
}

function thumbKeyFor(fileKey: string) {
  const i = fileKey.lastIndexOf('/');
  const name = fileKey.slice(i + 1).replace(/\.[^.]+$/, '');
  return `${fileKey.slice(0, i)}/thumbs/${name}.webp`;
}

export async function processImage(fileKey: string, driverName: string, body?: Buffer) {
  const driver = storageFor(driverName);
  const buf = body ?? (await driver.get(fileKey));
  const meta = await sharp(buf).metadata();
  const thumb = await sharp(buf).rotate().resize({ width: 480, height: 480, fit: 'inside', withoutEnlargement: true }).webp({ quality: 78 }).toBuffer();
  const thumbKey = thumbKeyFor(fileKey);
  await driver.put(thumbKey, thumb, 'image/webp');
  return { width: meta.width ?? null, height: meta.height ?? null, thumbKey, thumbSize: thumb.length };
}

export const mediaService = {
  async createUpload(
    ctx: TenantContext,
    input: { purpose: MediaPurpose; mimeType: string; sizeBytes: number; fileName?: string; productId?: string; catalogueId?: string; altText?: string | null },
    actorId: string,
  ) {
    const rule = MIME_RULES[input.mimeType];
    if (!rule) throw badRequest('Unsupported file type. Allowed: JPEG, PNG, WebP, AVIF images, MP4 videos and PDF documents.', undefined, 'UNSUPPORTED_FILE_TYPE');
    if (!PURPOSE_KINDS[input.purpose].includes(rule.kind)) throw badRequest(`A ${rule.kind.toLowerCase()} cannot be used for ${input.purpose.toLowerCase().replace('_', ' ')}.`, undefined, 'UNSUPPORTED_FILE_TYPE');
    const limits = (await getEntitlements(ctx.tenantId)).limits;
    const kindMax = rule.kind === 'IMAGE' ? limits.maxImageBytes : rule.kind === 'VIDEO' ? limits.maxVideoBytes : rule.maxBytes;
    const maxBytes = input.purpose === 'TENANT_LOGO' ? Math.min(2 * 1024 * 1024, kindMax) : kindMax;
    if (input.sizeBytes <= 0 || input.sizeBytes > maxBytes) {
      const label = rule.kind === 'IMAGE' ? 'image' : rule.kind === 'VIDEO' ? 'video' : 'file';
      throw badRequest(`Max ${label} size is ${Math.round(maxBytes / 1024 / 1024)} MB. This file is too large.`, { maxBytes }, 'FILE_TOO_LARGE');
    }
    if (rule.kind === 'VIDEO') await assertFeature(ctx.tenantId, FEATURES.VIDEO_UPLOADS);
    if (input.purpose === 'PRODUCT') {
      if (!input.productId) throw badRequest('productId is required for product media.');
      const p = await prisma.product.findFirst({ where: { id: input.productId, tenantId: ctx.tenantId, deletedAt: null } });
      if (!p) throw notFound('Product');
      const kind = rule.kind as 'IMAGE' | 'VIDEO';
      const limit = kind === 'IMAGE' ? limits.imagesPerProduct : limits.videosPerProduct;
      const used = await prisma.mediaAsset.count({
        where: {
          productId: input.productId,
          kind,
          OR: [{ status: { in: ['READY', 'HIDDEN'] } }, { status: 'PENDING', createdAt: { gt: new Date(Date.now() - UPLOAD_TTL_SECONDS * 1000) } }],
        },
      });
      if (used >= limit) {
        const label = kind === 'IMAGE' ? 'images' : 'videos';
        throw badRequest(`Max ${limit} ${label} per product. Delete one to upload another.`, { limit, used }, 'PRODUCT_MEDIA_LIMIT');
      }
    }
    if (input.purpose === 'CATALOGUE_COVER' || input.purpose === 'CATALOGUE_PDF') {
      if (!input.catalogueId) throw badRequest('catalogueId is required for catalogue media.');
      const c = await prisma.catalogue.findFirst({ where: { id: input.catalogueId, tenantId: ctx.tenantId } });
      if (!c) throw notFound('Catalogue');
    }
    await assertStorageAvailable(ctx.tenantId, input.sizeBytes);
    const driver = storage();
    const fileKey = buildKey(ctx.tenantId, input.purpose, rule.kind, rule.ext, input);
    const maxSort = input.productId
      ? await prisma.mediaAsset.aggregate({ where: { productId: input.productId }, _max: { sortOrder: true } })
      : null;
    const asset = await prisma.mediaAsset.create({
      data: {
        tenantId: ctx.tenantId,
        productId: input.purpose === 'PRODUCT' ? input.productId : null,
        catalogueId: input.purpose.startsWith('CATALOGUE') ? input.catalogueId : null,
        kind: rule.kind,
        purpose: input.purpose,
        status: 'PENDING',
        storageDriver: driver.name,
        fileKey,
        originalName: input.fileName?.slice(0, 200),
        mimeType: input.mimeType,
        sizeBytes: BigInt(input.sizeBytes),
        altText: input.altText ?? null,
        sortOrder: (maxSort?._max.sortOrder ?? -1) + 1,
        uploadedById: actorId,
      },
    });
    const upload = await driver.createUploadTarget(fileKey, input.mimeType, input.sizeBytes, UPLOAD_TTL_SECONDS);
    return { mediaId: asset.id, upload };
  },

  async confirm(ctx: TenantContext, mediaId: string, actorId: string) {
    const asset = await prisma.mediaAsset.findFirst({ where: { id: mediaId, tenantId: ctx.tenantId } });
    if (!asset) throw notFound('Media');
    if (asset.status !== 'PENDING') return serializeMedia(asset);
    const driver = storageFor(asset.storageDriver);
    const head = await driver.head(asset.fileKey);
    if (!head) throw new AppError(409, 'UPLOAD_NOT_FOUND', 'The file has not been uploaded yet. Please upload it and try again.');
    if (head.size !== Number(asset.sizeBytes)) {
      await driver.remove([asset.fileKey]);
      await prisma.mediaAsset.delete({ where: { id: asset.id } });
      throw badRequest('Uploaded file size does not match the authorised size.', undefined, 'UPLOAD_MISMATCH');
    }
    let width: number | null = null;
    let height: number | null = null;
    let thumbKey: string | null = null;
    let thumbSize = 0;
    const needsBody = asset.kind !== 'VIDEO' || driver.name === 'local';
    if (needsBody) {
      const body = await driver.get(asset.fileKey);
      const sniffed = sniffMime(body.subarray(0, 64));
      const compatible = sniffed === asset.mimeType || (asset.kind === 'VIDEO' && sniffed === 'video/mp4');
      if (!compatible) {
        await driver.remove([asset.fileKey]);
        await prisma.mediaAsset.delete({ where: { id: asset.id } });
        throw badRequest('The uploaded file content does not match its declared type.', undefined, 'UPLOAD_MISMATCH');
      }
      if (asset.kind === 'IMAGE' && env.IMAGE_PROCESSING) {
        try {
          const processed = await processImage(asset.fileKey, asset.storageDriver, body);
          ({ width, height, thumbKey, thumbSize } = processed);
        } catch (err) {
          logger.warn({ err, mediaId }, 'image processing failed; serving original');
        }
      }
    }
    const total = BigInt(Number(asset.sizeBytes) + thumbSize);
    const updated = await prisma.$transaction(async (tx) => {
      const r = await tx.mediaAsset.updateMany({
        where: { id: asset.id, status: 'PENDING' },
        data: { status: 'READY', width, height, thumbKey, thumbSizeBytes: BigInt(thumbSize), uploadedAt: new Date() },
      });
      if (r.count === 1) await tx.tenant.update({ where: { id: ctx.tenantId }, data: { storageUsedBytes: { increment: total } } });
      return tx.mediaAsset.findUniqueOrThrow({ where: { id: asset.id } });
    });
    if (asset.purpose === 'TENANT_LOGO') await prisma.tenant.update({ where: { id: ctx.tenantId }, data: { logoUrl: mediaUrl(updated) } });
    if (asset.purpose === 'CATALOGUE_COVER' && asset.catalogueId) await prisma.catalogue.update({ where: { id: asset.catalogueId }, data: { coverMediaId: asset.id } });
    await audit({ tenantId: ctx.tenantId, userId: actorId, action: 'media.uploaded', entityType: 'media', entityId: asset.id, metadata: { kind: asset.kind, purpose: asset.purpose, sizeBytes: Number(asset.sizeBytes) } });
    return serializeMedia(updated);
  },

  async list(ctx: TenantContext, q: { productId?: string; catalogueId?: string; kind?: MediaKind; purpose?: MediaPurpose }) {
    const rows = await prisma.mediaAsset.findMany({
      where: {
        tenantId: ctx.tenantId,
        status: { in: ['READY', 'HIDDEN'] },
        ...(q.productId ? { productId: q.productId } : {}),
        ...(q.catalogueId ? { catalogueId: q.catalogueId } : {}),
        ...(q.kind ? { kind: q.kind } : {}),
        ...(q.purpose ? { purpose: q.purpose } : {}),
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      take: 500,
    });
    return rows.map(serializeMedia);
  },

  async update(ctx: TenantContext, id: string, input: { altText?: string | null; sortOrder?: number; status?: 'READY' | 'HIDDEN' }) {
    const asset = await prisma.mediaAsset.findFirst({ where: { id, tenantId: ctx.tenantId, status: { in: ['READY', 'HIDDEN'] } } });
    if (!asset) throw notFound('Media');
    return serializeMedia(await prisma.mediaAsset.update({ where: { id }, data: input }));
  },

  async reorder(ctx: TenantContext, productId: string, ids: string[]) {
    const owned = await prisma.mediaAsset.findMany({ where: { id: { in: ids }, tenantId: ctx.tenantId, productId } });
    if (owned.length !== ids.length) throw badRequest('Media list does not match this product.');
    await prisma.$transaction(ids.map((id, i) => prisma.mediaAsset.update({ where: { id }, data: { sortOrder: i } })));
    return this.list(ctx, { productId });
  },

  async remove(ctx: TenantContext, id: string, actorId: string) {
    const asset = await prisma.mediaAsset.findFirst({ where: { id, tenantId: ctx.tenantId } });
    if (!asset) throw notFound('Media');
    const driver = storageFor(asset.storageDriver);
    await driver.remove([asset.fileKey, ...(asset.thumbKey ? [asset.thumbKey] : [])]);
    await prisma.$transaction(async (tx) => {
      await tx.mediaAsset.delete({ where: { id } });
      if (asset.purpose === 'TENANT_LOGO') {
        const t = await tx.tenant.findUniqueOrThrow({ where: { id: ctx.tenantId } });
        if (t.logoUrl === mediaUrl(asset)) await tx.tenant.update({ where: { id: ctx.tenantId }, data: { logoUrl: null } });
      }
    });
    await audit({ tenantId: ctx.tenantId, userId: actorId, action: 'media.deleted', entityType: 'media', entityId: id, metadata: { fileKey: asset.fileKey } });
  },
};
