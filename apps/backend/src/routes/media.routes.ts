import express, { Router } from 'express';
import { verifyLocalUpload, LocalStorage } from '../integrations/storage/local.storage';
import { badRequest, forbidden } from '../lib/errors';

export const mediaUploadRoutes = Router();
const local = new LocalStorage();

mediaUploadRoutes.put('/local-upload', express.raw({ type: () => true, limit: '1050mb' }), async (req, res) => {
  const token = String(req.query.token ?? '');
  const claims = verifyLocalUpload(token);
  if (!claims) throw forbidden('Upload link is invalid or has expired.', 'UPLOAD_LINK_INVALID');
  if ((req.headers['content-type'] ?? '').split(';')[0] !== claims.contentType) throw badRequest('Content-Type does not match the authorised upload.', undefined, 'UPLOAD_MISMATCH');
  const body = req.body as Buffer;
  if (!Buffer.isBuffer(body) || body.length !== claims.size) throw badRequest('File size does not match the authorised upload.', undefined, 'UPLOAD_MISMATCH');
  await local.put(claims.key, body);
  res.status(200).json({ ok: true });
});
