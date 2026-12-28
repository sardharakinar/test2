import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { app, login, request, tenant, prisma, uniq, productByCode } from './helpers';

async function jpeg() {
  return sharp({ create: { width: 640, height: 640, channels: 3, background: '#d9b25a' } }).jpeg().toBuffer();
}

async function upload(agent: Awaited<ReturnType<typeof login>>, productId: string, body: Buffer, mimeType = 'image/jpeg') {
  const auth = await agent.post('/api/admin/media/upload-url').send({ purpose: 'PRODUCT', productId, mimeType, sizeBytes: body.length, fileName: 'photo.jpg' });
  expect(auth.status).toBe(201);
  const url = new URL(auth.body.upload.url);
  const put = await request(app).put(url.pathname + url.search).set('Content-Type', auth.body.upload.headers['Content-Type']).send(body);
  expect(put.status).toBe(200);
  return auth.body.mediaId as string;
}

describe('product management', () => {
  it('creates a product with variants, initial stock and validates SKUs', async () => {
    const owner = await login('owner@surana.demo');
    const surat = (await prisma.branch.findFirstOrThrow({ where: { slug: 'surat', tenant: { slug: 'surana' } } })).id;
    const code = uniq('P');
    const res = await owner.post('/api/admin/products').send({
      code,
      name: 'Test Ring',
      basePrice: 10000,
      status: 'DRAFT',
      variantAttributes: [{ name: 'Size', values: ['7', '8'] }],
      variants: [
        { sku: `${code}-7`, attributes: { Size: '7' } },
        { sku: `${code}-8`, attributes: { Size: '8' }, price: 11000 },
      ],
      initialStock: [{ branchId: surat, sku: `${code}-8`, quantity: 4 }],
    });
    expect(res.status).toBe(201);
    expect(res.body.variants).toHaveLength(2);
    expect(res.body.variants[1].effectiveCentralPrice).toBe(11000);
    const suratRow = res.body.branches.find((b: { id: string }) => b.id === surat);
    expect(suratRow.variants.find((v: { variantId: string }) => v.variantId === res.body.variants[1].id).quantity).toBe(4);

    const dup = await owner.post('/api/admin/products').send({ code, name: 'Duplicate' });
    expect(dup.status).toBe(409);
    const bad = await owner.post('/api/admin/products').send({ code: uniq('P'), name: 'Bad', variantAttributes: [{ name: 'Size', values: ['7'] }], variants: [{ sku: 'A', attributes: { Size: '9' } }] });
    expect(bad.status).toBe(400);
  });

  it('updates and publishes a product so it appears on the storefront', async () => {
    const owner = await login('owner@surana.demo');
    const code = uniq('PUB');
    const created = await owner.post('/api/admin/products').send({ code, name: 'Publish Me Pendant', basePrice: 5000 });
    expect(created.body.status).toBe('DRAFT');
    expect((await request(app).get(`/api/public/store/surana/products/${created.body.slug}`)).status).toBe(404);
    const upd = await owner.patch(`/api/admin/products/${created.body.id}`).send({ name: 'Published Pendant', description: 'Now live' });
    expect(upd.body.name).toBe('Published Pendant');
    const pub = await owner.post(`/api/admin/products/${created.body.id}/publish`).send({ publish: true });
    expect(pub.body.status).toBe('PUBLISHED');
    const pubRes = await request(app).get(`/api/public/store/surana/products/${created.body.slug}`);
    expect(pubRes.status).toBe(200);
    expect(pubRes.body.product.name).toBe('Published Pendant');
  });

  it('soft-deletes products and frees the code for reuse', async () => {
    const owner = await login('owner@surana.demo');
    const code = uniq('DEL');
    const p = await owner.post('/api/admin/products').send({ code, name: 'Delete Me' });
    expect((await owner.delete(`/api/admin/products/${p.body.id}`)).status).toBe(204);
    expect((await owner.get(`/api/admin/products/${p.body.id}`)).status).toBe(404);
    expect((await owner.post('/api/admin/products').send({ code, name: 'Again' })).status).toBe(201);
  });
});

describe('media uploads', () => {
  it('authorises, uploads, verifies and records image metadata with a thumbnail', async () => {
    const owner = await login('owner@surana.demo');
    const p = await productByCode('surana', 'RING003');
    const t = await tenant('surana');
    const before = (await tenant('surana')).storageUsedBytes;
    const body = await jpeg();
    const id = await upload(owner, p.id, body);
    const confirm = await owner.post(`/api/admin/media/${id}/confirm`);
    expect(confirm.status).toBe(200);
    expect(confirm.body.status).toBe('READY');
    expect(confirm.body.width).toBe(640);
    expect(confirm.body.thumbUrl).toContain('/thumbs/');
    const asset = await prisma.mediaAsset.findUniqueOrThrow({ where: { id } });
    expect(asset.fileKey.startsWith(`tenants/${t.id}/products/${p.id}/images/`)).toBe(true);
    const after = (await tenant('surana')).storageUsedBytes;
    expect(after - before).toBe(asset.sizeBytes + asset.thumbSizeBytes);
    expect((await owner.post(`/api/admin/media/${id}/confirm`)).status).toBe(200);
    expect((await tenant('surana')).storageUsedBytes).toBe(after);
  });

  it('rejects unsupported types and oversize files before upload', async () => {
    const owner = await login('owner@surana.demo');
    const p = await productByCode('surana', 'RING003');
    const exe = await owner.post('/api/admin/media/upload-url').send({ purpose: 'PRODUCT', productId: p.id, mimeType: 'application/x-msdownload', sizeBytes: 100 });
    expect(exe.body.error.code).toBe('UNSUPPORTED_FILE_TYPE');
    const big = await owner.post('/api/admin/media/upload-url').send({ purpose: 'PRODUCT', productId: p.id, mimeType: 'image/jpeg', sizeBytes: 50 * 1024 * 1024 });
    expect(big.body.error.code).toBe('FILE_TOO_LARGE');
  });

  it('rejects a file whose content does not match its declared type', async () => {
    const owner = await login('owner@surana.demo');
    const p = await productByCode('surana', 'RING003');
    const fake = Buffer.from('%PDF-1.4 this is not an image at all, just pretending'.padEnd(200, '.'));
    const id = await upload(owner, p.id, fake, 'image/jpeg');
    const confirm = await owner.post(`/api/admin/media/${id}/confirm`);
    expect(confirm.status).toBe(400);
    expect(confirm.body.error.code).toBe('UPLOAD_MISMATCH');
    expect(await prisma.mediaAsset.findUnique({ where: { id } })).toBeNull();
  });

  it('rejects tampered upload tokens', async () => {
    const res = await request(app).put('/api/media/local-upload?token=abc.def').set('Content-Type', 'image/jpeg').send(Buffer.from('x'));
    expect(res.status).toBe(403);
  });

  it('prevents another tenant from deleting or confirming media', async () => {
    const owner = await login('owner@surana.demo');
    const abc = await login('owner@abc.demo');
    const p = await productByCode('surana', 'RING003');
    const id = await upload(owner, p.id, await jpeg());
    await owner.post(`/api/admin/media/${id}/confirm`);
    expect((await abc.delete(`/api/admin/media/${id}`)).status).toBe(404);
    expect((await abc.post(`/api/admin/media/${id}/confirm`)).status).toBe(404);
    expect((await abc.post('/api/admin/media/upload-url').send({ purpose: 'PRODUCT', productId: p.id, mimeType: 'image/jpeg', sizeBytes: 100 })).status).toBe(404);
    const before = (await tenant('surana')).storageUsedBytes;
    expect((await owner.delete(`/api/admin/media/${id}`)).status).toBe(204);
    expect((await tenant('surana')).storageUsedBytes).toBe(before);
  });

  it('branch staff without upload permission cannot request uploads', async () => {
    const staff = await login('staff.ahmedabad@surana.demo');
    const p = await productByCode('surana', 'RING003');
    expect((await staff.post('/api/admin/media/upload-url').send({ purpose: 'PRODUCT', productId: p.id, mimeType: 'image/jpeg', sizeBytes: 100 })).status).toBe(403);
  });
});

describe('per-wholesaler media limits', () => {
  it('enforces size, per-product count and manual storage limits set by super admin', async () => {
    const abc = await tenant('abc-jewellers');
    const owner = await login('owner@abc.demo');
    const p = await productByCode('abc-jewellers', 'ABC-R1');
    const ask = (mimeType: string, sizeBytes: number) => owner.post('/api/admin/media/upload-url').send({ purpose: 'PRODUCT', productId: p.id, mimeType, sizeBytes });
    try {
      await prisma.tenant.update({ where: { id: abc.id }, data: { maxImageMb: 1 } });
      const big = await ask('image/jpeg', 2 * 1024 * 1024);
      expect(big.status).toBe(400);
      expect(big.body.error.message).toContain('Max image size is 1 MB');

      const images = await prisma.mediaAsset.count({ where: { productId: p.id, kind: 'IMAGE', status: { in: ['READY', 'HIDDEN'] } } });
      await prisma.tenant.update({ where: { id: abc.id }, data: { maxImageMb: null, maxImagesPerProduct: images } });
      const full = await ask('image/jpeg', 1000);
      expect(full.status).toBe(400);
      expect(full.body.error.code).toBe('PRODUCT_MEDIA_LIMIT');
      expect(full.body.error.message).toContain(`Max ${images} images per product`);

      await prisma.tenant.update({ where: { id: abc.id }, data: { maxImagesPerProduct: null, storageLimitMb: 0 } });
      const over = await ask('image/jpeg', 1000);
      expect(over.status).toBe(402);
      expect(over.body.error.code).toBe('STORAGE_LIMIT_REACHED');
      expect(over.body.error.message).toContain('Please contact the admin');

      const detail = await owner.get(`/api/admin/products/${p.id}`);
      expect(detail.body.mediaLimits).toMatchObject({ imagesPerProduct: 10, videosPerProduct: 5, maxImageBytes: 10 * 1024 * 1024 });
    } finally {
      await prisma.tenant.update({ where: { id: abc.id }, data: { storageLimitMb: null, maxImageMb: null, maxVideoMb: null, maxImagesPerProduct: null, maxVideosPerProduct: null } });
    }
  });
});

describe('deactivate and activate products', () => {
  it('hides a deactivated product from the website and lists it under deactivated until activated', async () => {
    const owner = await login('owner@abc.demo');
    const p = await productByCode('abc-jewellers', 'ABC-E2');
    const onSite = async () => (await request(app).get(`/api/public/store/abc-jewellers/products/${p.slug}`)).status;
    expect(await onSite()).toBe(200);
    try {
      expect((await owner.post('/api/admin/products/bulk').send({ ids: [p.id], action: 'archive' })).status).toBe(200);
      expect(await onSite()).toBe(404);
      const active = await owner.get('/api/admin/products').query({ view: 'active', pageSize: 100 });
      expect(active.body.items.some((x: { id: string }) => x.id === p.id)).toBe(false);
      const off = await owner.get('/api/admin/products').query({ view: 'deactivated', pageSize: 100 });
      expect(off.body.items.map((x: { id: string }) => x.id)).toContain(p.id);
      expect((await owner.post('/api/admin/products/bulk').send({ ids: [p.id], action: 'activate' })).status).toBe(200);
      expect(await onSite()).toBe(200);
    } finally {
      await prisma.product.update({ where: { id: p.id }, data: { status: p.status } });
    }
  });
});

describe('restore deleted products', () => {
  it('lists deleted products and restores them to the deactivated list, refusing a code clash', async () => {
    const owner = await login('owner@abc.demo');
    const code = uniq('RS');
    const made = await owner.post('/api/admin/products').send({ code, name: 'Restore Test', basePrice: 5000, status: 'PUBLISHED' });
    expect(made.status).toBe(201);
    const id = made.body.id as string;
    expect((await owner.delete(`/api/admin/products/${id}`)).status).toBe(204);

    const gone = await owner.get('/api/admin/products').query({ view: 'deleted', pageSize: 100 });
    const row = gone.body.items.find((x: { id: string }) => x.id === id);
    expect(row.code).toBe(code);

    const clash = await owner.post('/api/admin/products').send({ code, name: 'Clash', basePrice: 1 });
    expect(clash.status).toBe(201);
    const refused = await owner.post(`/api/admin/products/${id}/restore`);
    expect(refused.status).toBe(409);
    expect((await owner.delete(`/api/admin/products/${clash.body.id}`)).status).toBe(204);

    const ok = await owner.post(`/api/admin/products/${id}/restore`);
    expect(ok.status).toBe(200);
    const p = await prisma.product.findUniqueOrThrow({ where: { id }, include: { variants: true } });
    expect(p.deletedAt).toBeNull();
    expect(p.code).toBe(code);
    expect(p.status).toBe('ARCHIVED');
    expect(p.variants.every((v) => !v.sku.includes('~DEL-') && v.isActive)).toBe(true);
    expect((await owner.post(`/api/admin/products/${id}/restore`)).status).toBe(404);
    await owner.delete(`/api/admin/products/${id}`);
  });
});
