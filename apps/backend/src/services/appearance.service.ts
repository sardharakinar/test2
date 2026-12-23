import crypto from 'node:crypto';
import sharp from 'sharp';
import { prisma } from '../lib/prisma';
import { AppError, badRequest } from '../lib/errors';
import { audit } from '../lib/audit';
import { logger } from '../lib/logger';
import { storage, storageFor } from '../integrations/storage';
import { sniffMime } from './media.service';

const LOGIN_IMAGE = 'login_image';
const ALLOWED = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
export const LOGIN_IMAGE_MAX_BYTES = 8 * 1024 * 1024;

interface StoredImage {
  driver: string;
  key: string;
  width: number;
  height: number;
}

async function current(): Promise<StoredImage | null> {
  const row = await prisma.platformSetting.findUnique({ where: { key: LOGIN_IMAGE } });
  return (row?.value as StoredImage | null) ?? null;
}

function view(img: StoredImage | null, updatedAt?: Date) {
  return {
    loginImageUrl: img ? storageFor(img.driver).publicUrl(img.key) : null,
    width: img?.width ?? null,
    height: img?.height ?? null,
    updatedAt: img && updatedAt ? updatedAt.toISOString() : null,
  };
}

async function removeStored(img: StoredImage | null) {
  if (!img) return;
  try {
    await storageFor(img.driver).remove([img.key]);
  } catch (err) {
    logger.warn({ err, key: img.key }, 'could not remove old login image');
  }
}

export const appearanceService = {
  async get() {
    const row = await prisma.platformSetting.findUnique({ where: { key: LOGIN_IMAGE } });
    return view((row?.value as StoredImage | null) ?? null, row?.updatedAt);
  },

  async setLoginImage(body: unknown, actorId: string, ip?: string) {
    if (!Buffer.isBuffer(body) || body.length === 0) throw badRequest('Choose an image to upload.', undefined, 'FILE_REQUIRED');
    if (body.length > LOGIN_IMAGE_MAX_BYTES) throw badRequest('File is too large. Maximum size is 8 MB.', { maxBytes: LOGIN_IMAGE_MAX_BYTES }, 'FILE_TOO_LARGE');
    const mime = sniffMime(body);
    if (!mime || !ALLOWED.includes(mime)) throw badRequest('Unsupported file type. Use a JPEG, PNG, WebP or AVIF image.', undefined, 'UNSUPPORTED_FILE_TYPE');
    let out: { data: Buffer; info: sharp.OutputInfo };
    try {
      const meta = await sharp(body).metadata();
      if ((meta.width ?? 0) < 600 || (meta.height ?? 0) < 600) throw badRequest('Image is too small. Use at least 600 × 600 pixels.', undefined, 'IMAGE_TOO_SMALL');
      out = await sharp(body).rotate().resize({ width: 1600, height: 2000, fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toBuffer({ resolveWithObject: true });
    } catch (err) {
      if (err instanceof AppError) throw err;
      throw badRequest('This image could not be read. Try another file.', undefined, 'INVALID_IMAGE');
    }
    const driver = storage();
    const key = `platform/login/${crypto.randomUUID()}.webp`;
    await driver.put(key, out.data, 'image/webp');
    const next: StoredImage = { driver: driver.name, key, width: out.info.width, height: out.info.height };
    const previous = await current();
    const row = await prisma.platformSetting.upsert({
      where: { key: LOGIN_IMAGE },
      create: { key: LOGIN_IMAGE, value: next as object, updatedById: actorId },
      update: { value: next as object, updatedById: actorId },
    });
    await removeStored(previous);
    await audit({ userId: actorId, action: 'platform.login_image.updated', entityType: 'PlatformSetting', entityId: LOGIN_IMAGE, metadata: { width: next.width, height: next.height }, ip });
    return view(next, row.updatedAt);
  },

  async removeLoginImage(actorId: string, ip?: string) {
    const previous = await current();
    if (!previous) return view(null);
    await prisma.platformSetting.delete({ where: { key: LOGIN_IMAGE } });
    await removeStored(previous);
    await audit({ userId: actorId, action: 'platform.login_image.removed', entityType: 'PlatformSetting', entityId: LOGIN_IMAGE, ip });
    return view(null);
  },
};
