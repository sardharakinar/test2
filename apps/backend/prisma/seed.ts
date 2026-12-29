import crypto from 'node:crypto';
import sharp from 'sharp';
import bcrypt from 'bcryptjs';
import { prisma } from '../src/lib/prisma';
import { env } from '../src/config/env';
import { storage } from '../src/integrations/storage';
import { processImage } from '../src/services/media.service';
import { mediaUrl } from '../src/integrations/storage';
import { FEATURES } from '../src/services/plan.service';
import { ensureDefaultFields, loadFields } from '../src/services/product-field.service';
import { jewelleryArt, logoArt, coverArt, type ArtKind, type ArtOptions } from './demo-art';
import type { MembershipRole } from '../src/generated/prisma/client';

export const DEMO_PASSWORD = 'Demo@12345';

const F = FEATURES;
const PLAN_DEFS = [
  {
    code: 'starter',
    name: 'Starter',
    description: 'For a single-showroom wholesaler starting online.',
    priceMonthly: 1999,
    priceAnnual: 19990,
    productLimit: 500,
    branchLimit: 1,
    staffLimit: 1,
    storageLimitMb: 10 * 1024,
    domainLimit: 1,
    sortOrder: 1,
    features: [F.CUSTOM_DOMAIN],
  },
  {
    code: 'professional',
    name: 'Professional',
    description: 'For growing wholesalers with a few branches.',
    priceMonthly: 2999,
    priceAnnual: 29990,
    productLimit: 2000,
    branchLimit: 3,
    staffLimit: 3,
    storageLimitMb: 25 * 1024,
    domainLimit: 2,
    sortOrder: 2,
    features: [F.CUSTOM_DOMAIN, F.VARIANTS, F.EXCEL_IMPORT_EXPORT, F.CATALOGUE_MANAGEMENT, F.ENQUIRY_MANAGEMENT, F.BRANCH_PRICING, F.VIDEO_UPLOADS],
  },
  {
    code: 'premium',
    name: 'Premium',
    description: 'For multi-city wholesalers that need full control.',
    priceMonthly: 4999,
    priceAnnual: 49990,
    productLimit: 10000,
    branchLimit: 10,
    staffLimit: 10,
    storageLimitMb: 100 * 1024,
    domainLimit: 5,
    sortOrder: 3,
    features: Object.values(F),
  },
];

async function seedPlans() {
  const ids: Record<string, string> = {};
  for (const p of PLAN_DEFS) {
    const { features, ...data } = p;
    const plan = await prisma.plan.upsert({ where: { code: p.code }, create: data, update: {} });
    for (const key of Object.values(F)) {
      await prisma.planFeature.upsert({
        where: { planId_featureKey: { planId: plan.id, featureKey: key } },
        create: { planId: plan.id, featureKey: key, enabled: (features as string[]).includes(key) },
        update: {},
      });
    }
    ids[p.code] = plan.id;
  }
  return ids;
}

const pwHash = () => bcrypt.hashSync(DEMO_PASSWORD, 10);

async function putImage(tenantId: string, key: string, svg: string, purpose: 'PRODUCT' | 'TENANT_LOGO' | 'CATALOGUE_COVER', refs: { productId?: string; catalogueId?: string; sortOrder?: number; alt?: string }) {
  const driver = storage();
  const isLogo = purpose === 'TENANT_LOGO';
  const buf = isLogo ? await sharp(Buffer.from(svg)).png().toBuffer() : await sharp(Buffer.from(svg)).jpeg({ quality: 84, mozjpeg: true }).toBuffer();
  await driver.put(key, buf, isLogo ? 'image/png' : 'image/jpeg');
  const processed = await processImage(key, driver.name, buf);
  const asset = await prisma.mediaAsset.create({
    data: {
      tenantId,
      productId: refs.productId ?? null,
      catalogueId: refs.catalogueId ?? null,
      kind: 'IMAGE',
      purpose,
      status: 'READY',
      storageDriver: driver.name,
      fileKey: key,
      thumbKey: processed.thumbKey,
      mimeType: isLogo ? 'image/png' : 'image/jpeg',
      sizeBytes: BigInt(buf.length),
      thumbSizeBytes: BigInt(processed.thumbSize),
      width: processed.width,
      height: processed.height,
      altText: refs.alt ?? null,
      sortOrder: refs.sortOrder ?? 0,
      uploadedAt: new Date(),
    },
  });
  await prisma.tenant.update({ where: { id: tenantId }, data: { storageUsedBytes: { increment: BigInt(buf.length + processed.thumbSize) } } });
  return asset;
}

interface ProductDef {
  code: string;
  name: string;
  cat: string;
  art: ArtKind;
  metal: ArtOptions['metal'];
  gem: ArtOptions['gem'];
  price: number;
  material: string;
  purity: string;
  weight: number;
  description: string;
  featured?: boolean;
  attrs?: { name: string; values: string[] }[];
  priceBy?: (attrs: Record<string, string>) => number | null;
  stock: Record<string, number | number[]>;
  hiddenAt?: string[];
  overrides?: Record<string, number>;
  status?: 'PUBLISHED' | 'DRAFT';
  specs?: [string, string][];
}

function combos(attrs: { name: string; values: string[] }[]): Record<string, string>[] {
  return attrs.reduce<Record<string, string>[]>((acc, a) => acc.flatMap((c) => a.values.map((v) => ({ ...c, [a.name]: v }))), [{}]);
}

async function seedTenant(args: {
  slug: string;
  name: string;
  tagline: string;
  description: string;
  city: string;
  state: string;
  whatsapp: string;
  phone: string;
  email: string;
  initials: string;
  planId: string;
  stockDisplayMode: 'EXACT' | 'STATUS_ONLY';
  branches: { slug: string; code: string; name: string; city: string; state: string; address: string; pincode: string; whatsapp: string; phone: string; primary?: boolean; threshold?: number }[];
  categories: { slug: string; name: string; description: string }[];
  products: ProductDef[];
  users: { email: string; name: string; role: MembershipRole; branches?: string[]; permissions?: string[] }[];
  domain: string;
}) {
  const existing = await prisma.tenant.findUnique({ where: { slug: args.slug } });
  if (existing) {
    console.log(`  ${args.name} already exists, skipping`);
    return existing;
  }
  const tenant = await prisma.tenant.create({
    data: {
      slug: args.slug,
      name: args.name,
      tagline: args.tagline,
      description: args.description,
      city: args.city,
      state: args.state,
      whatsapp: args.whatsapp,
      phone: args.phone,
      email: args.email,
      addressLine: args.branches[0]!.address,
      stockDisplayMode: args.stockDisplayMode,
      seoTitle: `${args.name} — Wholesale Jewellery`,
      seoDescription: args.tagline,
      isDemo: true,
      themeAccent: '#C48C1F',
    },
  });
  const logo = await putImage(tenant.id, `tenants/${tenant.id}/branding/logo.png`, logoArt(args.initials, args.name), 'TENANT_LOGO', {});
  await prisma.tenant.update({ where: { id: tenant.id }, data: { logoUrl: mediaUrl(logo) } });

  const start = new Date();
  start.setDate(start.getDate() - 20);
  const end = new Date(start);
  end.setFullYear(end.getFullYear() + 1);
  const plan = await prisma.plan.findUniqueOrThrow({ where: { id: args.planId } });
  const sub = await prisma.tenantSubscription.create({
    data: { tenantId: tenant.id, planId: plan.id, billingCycle: 'ANNUAL', startDate: start, endDate: end, price: plan.priceAnnual ?? plan.priceMonthly, notes: 'Demo subscription' },
  });
  await prisma.subscriptionPayment.create({
    data: { tenantId: tenant.id, subscriptionId: sub.id, amount: plan.priceAnnual ?? plan.priceMonthly, method: 'BANK_TRANSFER', status: 'PAID', reference: 'DEMO-NEFT-0001', paidAt: start, periodStart: start, periodEnd: end, notes: 'Demo payment record' },
  });

  const branchIds: Record<string, string> = {};
  for (const [i, b] of args.branches.entries()) {
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
    const branch = await prisma.branch.create({
      data: {
        tenantId: tenant.id,
        slug: b.slug,
        code: b.code,
        name: b.name,
        isPrimary: Boolean(b.primary),
        addressLine: b.address,
        city: b.city,
        state: b.state,
        pincode: b.pincode,
        phone: b.phone,
        whatsapp: b.whatsapp,
        email: `${b.slug}@${args.slug}.demo`,
        sortOrder: i,
        openingHours: days.map((d) => (d === 'Sun' ? { day: d, closed: true } : { day: d, open: '10:30', close: '19:30', closed: false })),
        settings: { create: { lowStockThreshold: b.threshold ?? 5 } },
      },
    });
    branchIds[b.slug] = branch.id;
  }

  await ensureDefaultFields(prisma, tenant.id);
  const fieldDefs = await loadFields(tenant.id);
  const fieldValuesFor = (p: ProductDef) => {
    const out: Record<string, string | number> = {};
    for (const f of fieldDefs) {
      if (f.label === 'Gross weight') out[f.id] = p.weight;
      const text = f.label === 'Material' ? p.material : f.label === 'Purity' ? p.purity : null;
      const opt = text ? f.options.find((o) => o.label.toLowerCase() === text.toLowerCase()) : null;
      if (opt) out[f.id] = opt.id;
    }
    return out;
  };

  const catIds: Record<string, string> = {};
  for (const [i, c] of args.categories.entries()) {
    const cat = await prisma.category.create({ data: { tenantId: tenant.id, slug: c.slug, name: c.name, description: c.description, sortOrder: i } });
    catIds[c.slug] = cat.id;
  }

  const userIds: Record<string, string> = {};
  for (const u of args.users) {
    const user = await prisma.user.create({ data: { email: u.email, name: u.name, passwordHash: pwHash() } });
    userIds[u.email] = user.id;
    await prisma.tenantMembership.create({
      data: {
        tenantId: tenant.id,
        userId: user.id,
        role: u.role,
        permissions: u.permissions ?? [],
        branches: u.branches ? { create: u.branches.map((s) => ({ branchId: branchIds[s]!, tenantId: tenant.id })) } : undefined,
      },
    });
  }
  const owner = args.users.find((u) => u.role === 'OWNER')!;
  const ownerId = userIds[owner.email]!;

  const productIds: Record<string, { id: string; variants: { id: string; attrs: Record<string, string> }[] }> = {};
  for (const [pi, p] of args.products.entries()) {
    const attrs = p.attrs ?? [];
    const list = attrs.length ? combos(attrs) : [{}];
    const published = (p.status ?? 'PUBLISHED') === 'PUBLISHED';
    const product = await prisma.product.create({
      data: {
        tenantId: tenant.id,
        categoryId: catIds[p.cat],
        code: p.code,
        name: p.name,
        slug: `${p.name}-${p.code}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
        description: p.description,
        basePrice: p.price,
        fieldValues: fieldValuesFor(p) as never,
        specifications: (p.specs ?? []).map(([label, value]) => ({ label, value })) as never,
        variantAttributes: attrs as never,
        hasVariants: attrs.length > 0,
        status: p.status ?? 'PUBLISHED',
        publishedAt: published ? new Date(Date.now() - (args.products.length - pi) * 3600_000) : null,
        isFeatured: Boolean(p.featured),
        tags: [p.cat, p.material.toLowerCase()],
        variants: {
          create: list.map((a, i) => ({
            tenantId: tenant.id,
            sku: attrs.length ? `${p.code}-${Object.values(a).map((v) => v.replace(/[^A-Za-z0-9]/g, '')).join('-')}`.toUpperCase() : p.code,
            title: attrs.length ? Object.values(a).join(' / ') : 'Standard',
            attributes: a as never,
            price: p.priceBy ? p.priceBy(a) : null,
            isDefault: i === 0,
            sortOrder: i,
          })),
        },
      },
      include: { variants: { orderBy: { sortOrder: 'asc' } } },
    });
    productIds[p.code] = { id: product.id, variants: product.variants.map((v) => ({ id: v.id, attrs: v.attributes as Record<string, string> })) };

    for (let k = 0; k < 2; k++) {
      const art = jewelleryArt({ kind: p.art, metal: p.metal, gem: p.gem, variant: k as 0 | 1, seed: pi }, p.name);
      await putImage(tenant.id, `tenants/${tenant.id}/products/${product.id}/images/${crypto.randomUUID()}.jpg`, art, 'PRODUCT', {
        productId: product.id,
        sortOrder: k,
        alt: `${p.name} — demo illustration ${k + 1}`,
      });
    }

    for (const [bSlug, qty] of Object.entries(p.stock)) {
      const branchId = branchIds[bSlug];
      if (!branchId) continue;
      const perVariant = Array.isArray(qty) ? qty : product.variants.map((_, i) => Math.floor(qty / product.variants.length) + (i < qty % product.variants.length ? 1 : 0));
      for (const [vi, v] of product.variants.entries()) {
        const q = perVariant[vi] ?? 0;
        await prisma.branchInventory.create({ data: { tenantId: tenant.id, branchId, productId: product.id, variantId: v.id, quantity: q } });
        if (q > 0) {
          await prisma.stockTransaction.create({
            data: { tenantId: tenant.id, branchId, productId: product.id, variantId: v.id, type: 'INITIAL', quantityChange: q, quantityAfter: q, reason: 'Opening stock (demo)', userId: ownerId, createdAt: new Date(Date.now() - 15 * 86400_000) },
          });
        }
      }
    }
    for (const bSlug of p.hiddenAt ?? []) {
      await prisma.branchProductSetting.create({ data: { tenantId: tenant.id, branchId: branchIds[bSlug]!, productId: product.id, isVisible: false } });
    }
    for (const [bSlug, factor] of Object.entries(p.overrides ?? {})) {
      for (const v of product.variants) {
        const central = Number(v.price ?? p.price);
        await prisma.branchPriceOverride.create({ data: { tenantId: tenant.id, branchId: branchIds[bSlug]!, variantId: v.id, price: Math.round(central * factor) } });
      }
    }
  }

  await prisma.tenantDomain.create({
    data: {
      tenantId: tenant.id,
      hostname: args.domain,
      domainType: 'SUBDOMAIN',
      isPrimary: true,
      includeWww: false,
      status: 'ACTIVE',
      verificationMethod: 'LOCAL_DEMO',
      verificationToken: crypto.randomBytes(24).toString('base64url'),
      verificationRecordName: `${env.DOMAIN_VERIFICATION_PREFIX}.${args.domain}`,
      hostingProvider: 'local',
      sslStatus: 'NOT_APPLICABLE_LOCAL',
      dnsVerifiedAt: new Date(),
      connectedAt: new Date(),
      activatedAt: new Date(),
      description: 'Local demo hostname (add to your hosts file). Not publicly verified.',
      createdById: ownerId,
    },
  });

  return { tenant, branchIds, productIds, userIds, ownerId, catIds };
}

async function main() {
  if (env.isProd && process.env.ALLOW_DEMO_SEED !== 'true') {
    console.error('Refusing to seed demo data in production. Set ALLOW_DEMO_SEED=true to override.');
    process.exit(1);
  }
  console.log('Seeding plans…');
  const plans = await seedPlans();

  console.log('Seeding Super Admin…');
  await prisma.user.upsert({
    where: { email: 'superadmin@jewelryhub.demo' },
    create: { email: 'superadmin@jewelryhub.demo', name: 'Platform Admin', isSuperAdmin: true, passwordHash: pwHash() },
    update: {},
  });

  console.log('Seeding Surana Jewellery…');
  const ring = (code: string, name: string, metal: ArtOptions['metal'], gem: ArtOptions['gem'], price: number, stock: ProductDef['stock'], extra: Partial<ProductDef> = {}): ProductDef => ({
    code,
    name,
    cat: 'rings',
    art: 'ring',
    metal,
    gem,
    price,
    material: metal === 'white' ? 'White gold' : metal === 'rose' ? 'Rose gold' : 'Yellow gold',
    purity: '18K',
    weight: 4.2,
    description: `${name} crafted for retail display collections. Demo product for the JewelleryHub showcase.`,
    attrs: [{ name: 'Size', values: ['6', '7', '8', '9', '10'] }],
    stock,
    ...extra,
  });

  const surana = await seedTenant({
    slug: 'surana',
    name: 'Surana Jewellery',
    tagline: 'Wholesale gold & diamond jewellery for retailers across India',
    description:
      'Surana Jewellery (demo) supplies hallmarked gold, diamond and bridal jewellery to retailers from four branches in Gujarat and Maharashtra. This is a fictional demo business created to showcase JewelleryHub.',
    city: 'Surat',
    state: 'Gujarat',
    whatsapp: '+91 90000 00001',
    phone: '+91 90000 00001',
    email: 'hello@surana.demo',
    initials: 'SJ',
    planId: plans.premium!,
    stockDisplayMode: 'EXACT',
    branches: [
      { slug: 'surat', code: 'SUR', name: 'Surat Branch', city: 'Surat', state: 'Gujarat', address: '12, Ring Road Jewellery Market', pincode: '395002', whatsapp: '+91 90000 00011', phone: '+91 90000 00011', primary: true },
      { slug: 'mumbai', code: 'MUM', name: 'Mumbai Branch', city: 'Mumbai', state: 'Maharashtra', address: '45, Zaveri Bazaar, Kalbadevi', pincode: '400002', whatsapp: '+91 90000 00012', phone: '+91 90000 00012' },
      { slug: 'ahmedabad', code: 'AMD', name: 'Ahmedabad Branch', city: 'Ahmedabad', state: 'Gujarat', address: '8, Manek Chowk', pincode: '380001', whatsapp: '+91 90000 00013', phone: '+91 90000 00013', threshold: 3 },
      { slug: 'rajkot', code: 'RJT', name: 'Rajkot Branch', city: 'Rajkot', state: 'Gujarat', address: '21, Soni Bazaar', pincode: '360001', whatsapp: '+91 90000 00014', phone: '+91 90000 00014' },
    ],
    categories: [
      { slug: 'rings', name: 'Rings', description: 'Solitaires, bands and cocktail rings' },
      { slug: 'necklaces', name: 'Necklaces', description: 'Bridal sets, chokers and chains' },
      { slug: 'earrings', name: 'Earrings', description: 'Studs, jhumkas and drops' },
      { slug: 'bangles', name: 'Bangles & Bracelets', description: 'Kadas, bangles and bracelets' },
      { slug: 'pendants', name: 'Pendants', description: 'Pendants and mangalsutras' },
      { slug: 'nose-pins', name: 'Nose Pins', description: 'Diamond and gold nose pins' },
    ],
    products: [
      ring('RING001', 'Diamond Ring', 'yellow', 'diamond', 45000, { surat: [10, 12, 14, 8, 6], mumbai: [5, 6, 6, 5, 3], ahmedabad: [2, 3, 0, 3, 2], rajkot: [3, 4, 4, 2, 2] }, {
        featured: true,
        overrides: { mumbai: 1.04 },
        priceBy: (a) => (a.Size === '10' ? 47500 : null),
        specs: [['Diamond', '0.30 ct, VS-GH'], ['Certification', 'BIS Hallmark (demo)']],
      }),
      ring('RING002', 'Classic Solitaire Ring', 'white', 'diamond', 82000, { surat: 9, mumbai: 6, ahmedabad: 2, rajkot: 0 }, { featured: true, overrides: { mumbai: 1.05 }, specs: [['Diamond', '0.50 ct, VVS-FG']] }),
      ring('RING003', 'Rose Gold Eternity Band', 'rose', 'diamond', 38500, { surat: 14, mumbai: 10, ahmedabad: 5, rajkot: 6 }),
      ring('RING004', 'Ruby Cocktail Ring', 'yellow', 'ruby', 56000, { surat: 4, mumbai: 3, ahmedabad: 0, rajkot: 2 }, { attrs: [{ name: 'Size', values: ['7', '8', '9'] }] }),
      ring('RING005', 'Plain Gold Band', 'yellow', 'none', 18500, { surat: 40, mumbai: 25, ahmedabad: 20, rajkot: 18 }, {
        purity: '22K',
        material: 'Yellow gold',
        attrs: [{ name: 'Size', values: ['8', '10', '12'] }, { name: 'Purity', values: ['18K', '22K'] }],
        priceBy: (a) => (a.Purity === '22K' ? 21500 : 18500),
      }),
      {
        code: 'NECK001', name: 'Kundan Bridal Necklace Set', cat: 'necklaces', art: 'necklace', metal: 'yellow', gem: 'emerald', price: 245000, material: 'Yellow gold', purity: '22K', weight: 62.5,
        description: 'Statement bridal necklace with kundan work and emerald drops. Demo product.', featured: true,
        stock: { surat: 4, mumbai: 3, ahmedabad: 1, rajkot: 2 }, overrides: { mumbai: 1.03 }, specs: [['Work', 'Kundan'], ['Includes', 'Necklace + earrings']],
      },
      {
        code: 'NECK002', name: 'Diamond Choker', cat: 'necklaces', art: 'necklace', metal: 'white', gem: 'diamond', price: 312000, material: 'White gold', purity: '18K', weight: 38,
        description: 'Contemporary diamond choker for premium retail counters. Demo product.', stock: { surat: 2, mumbai: 3, ahmedabad: 0, rajkot: 1 }, featured: true,
      },
      {
        code: 'NECK003', name: 'Temple Gold Haar', cat: 'necklaces', art: 'necklace', metal: 'yellow', gem: 'ruby', price: 198000, material: 'Yellow gold', purity: '22K', weight: 54,
        description: 'Traditional temple-style long haar. Demo product.', stock: { surat: 3, mumbai: 0, ahmedabad: 2, rajkot: 3 }, hiddenAt: ['mumbai'],
      },
      {
        code: 'NECK004', name: 'Everyday Gold Chain', cat: 'necklaces', art: 'necklace', metal: 'yellow', gem: 'none', price: 32000, material: 'Yellow gold', purity: '22K', weight: 8,
        description: 'Lightweight daily-wear chain. Demo product.', attrs: [{ name: 'Length', values: ['16 in', '18 in', '20 in'] }],
        priceBy: (a) => (a.Length === '20 in' ? 36000 : a.Length === '18 in' ? 34000 : 32000), stock: { surat: 30, mumbai: 22, ahmedabad: 15, rajkot: 12 },
      },
      {
        code: 'EAR001', name: 'Diamond Stud Earrings', cat: 'earrings', art: 'earrings', metal: 'white', gem: 'diamond', price: 28000, material: 'White gold', purity: '18K', weight: 3.1,
        description: 'Classic four-prong diamond studs. Demo product.', stock: { surat: 25, mumbai: 18, ahmedabad: 9, rajkot: 11 }, featured: true,
        attrs: [{ name: 'Diamond quality', values: ['SI-HI', 'VS-GH'] }], priceBy: (a) => (a['Diamond quality'] === 'VS-GH' ? 34000 : 28000),
      },
      {
        code: 'EAR002', name: 'Gold Jhumka', cat: 'earrings', art: 'earrings', metal: 'yellow', gem: 'pearl', price: 42000, material: 'Yellow gold', purity: '22K', weight: 11.4,
        description: 'Traditional jhumka with pearl drops. Demo product.', stock: { surat: 12, mumbai: 6, ahmedabad: 8, rajkot: 10 }, overrides: { rajkot: 0.98 },
      },
      {
        code: 'EAR003', name: 'Emerald Drop Earrings', cat: 'earrings', art: 'earrings', metal: 'rose', gem: 'emerald', price: 51000, material: 'Rose gold', purity: '18K', weight: 6.8,
        description: 'Rose gold drops with emerald centres. Demo product.', stock: { surat: 5, mumbai: 7, ahmedabad: 0, rajkot: 0 },
      },
      {
        code: 'EAR004', name: 'Sapphire Halo Studs', cat: 'earrings', art: 'earrings', metal: 'white', gem: 'sapphire', price: 47000, material: 'White gold', purity: '18K', weight: 4,
        description: 'Blue sapphire studs with a diamond halo. Demo product.', stock: { surat: 0, mumbai: 6, ahmedabad: 0, rajkot: 0 }, hiddenAt: ['surat', 'ahmedabad', 'rajkot'],
      },
      {
        code: 'BANG001', name: 'Antique Gold Kada', cat: 'bangles', art: 'bangle', metal: 'yellow', gem: 'ruby', price: 96000, material: 'Yellow gold', purity: '22K', weight: 24,
        description: 'Antique-finish kada with ruby accents. Demo product.', attrs: [{ name: 'Size', values: ['2.4', '2.6', '2.8'] }], stock: { surat: 9, mumbai: 6, ahmedabad: 4, rajkot: 6 }, featured: true,
      },
      {
        code: 'BANG002', name: 'Diamond Bangle Pair', cat: 'bangles', art: 'bangle', metal: 'white', gem: 'diamond', price: 168000, material: 'White gold', purity: '18K', weight: 28,
        description: 'Pair of channel-set diamond bangles. Demo product.', attrs: [{ name: 'Size', values: ['2.4', '2.6'] }], stock: { surat: 4, mumbai: 4, ahmedabad: 1, rajkot: 0 }, overrides: { mumbai: 1.04 },
      },
      {
        code: 'BRAC001', name: 'Rose Gold Link Bracelet', cat: 'bangles', art: 'bracelet', metal: 'rose', gem: 'diamond', price: 39000, material: 'Rose gold', purity: '18K', weight: 9.2,
        description: 'Modern link bracelet with diamond accents. Demo product.', stock: { surat: 11, mumbai: 9, ahmedabad: 6, rajkot: 4 },
      },
      {
        code: 'BRAC002', name: 'Tennis Bracelet', cat: 'bangles', art: 'bracelet', metal: 'white', gem: 'diamond', price: 142000, material: 'White gold', purity: '18K', weight: 12,
        description: 'Classic diamond tennis bracelet. Demo product.', stock: { surat: 3, mumbai: 2, ahmedabad: 0, rajkot: 1 },
      },
      {
        code: 'PEND001', name: 'Heart Diamond Pendant', cat: 'pendants', art: 'pendant', metal: 'rose', gem: 'diamond', price: 22000, material: 'Rose gold', purity: '18K', weight: 2.6,
        description: 'Heart-shaped pendant with a diamond centre. Demo product.', stock: { surat: 20, mumbai: 14, ahmedabad: 10, rajkot: 8 },
      },
      {
        code: 'PEND002', name: 'Emerald Teardrop Pendant', cat: 'pendants', art: 'pendant', metal: 'yellow', gem: 'emerald', price: 36000, material: 'Yellow gold', purity: '18K', weight: 3.4,
        description: 'Teardrop pendant with an emerald centre. Demo product.', stock: { surat: 7, mumbai: 5, ahmedabad: 3, rajkot: 2 },
      },
      {
        code: 'MANG001', name: 'Diamond Mangalsutra', cat: 'pendants', art: 'mangalsutra', metal: 'yellow', gem: 'diamond', price: 58000, material: 'Yellow gold', purity: '18K', weight: 9.8,
        description: 'Contemporary mangalsutra with a diamond pendant. Demo product.', attrs: [{ name: 'Length', values: ['18 in', '22 in'] }], stock: { surat: 10, mumbai: 12, ahmedabad: 6, rajkot: 7 }, featured: true,
      },
      {
        code: 'NOSE001', name: 'Diamond Cluster Nose Pin', cat: 'nose-pins', art: 'nosepin', metal: 'yellow', gem: 'diamond', price: 9500, material: 'Yellow gold', purity: '18K', weight: 0.6,
        description: 'Floral cluster nose pin. Demo product.', stock: { surat: 35, mumbai: 20, ahmedabad: 16, rajkot: 14 },
      },
      {
        code: 'NOSE002', name: 'Ruby Nath', cat: 'nose-pins', art: 'nosepin', metal: 'rose', gem: 'ruby', price: 14500, material: 'Rose gold', purity: '18K', weight: 1.4,
        description: 'Bridal nath with ruby centre. Demo product (draft).', stock: { surat: 6 }, status: 'DRAFT',
      },
    ],
    users: [
      { email: 'owner@surana.demo', name: 'Rakesh Surana (demo)', role: 'OWNER' },
      { email: 'admin@surana.demo', name: 'Central Admin (demo)', role: 'CENTRAL_ADMIN' },
      { email: 'surat.manager@surana.demo', name: 'Surat Manager (demo)', role: 'BRANCH_MANAGER', branches: ['surat'] },
      { email: 'mumbai.manager@surana.demo', name: 'Mumbai Manager (demo)', role: 'BRANCH_MANAGER', branches: ['mumbai'] },
      { email: 'staff.ahmedabad@surana.demo', name: 'Ahmedabad Staff (demo)', role: 'BRANCH_STAFF', branches: ['ahmedabad'], permissions: ['enquiries.manage'] },
      { email: 'rajkot.manager@surana.demo', name: 'Rajkot Manager (demo)', role: 'BRANCH_MANAGER', branches: ['rajkot'] },
    ],
    domain: 'surana.demo.local',
  });

  if ('branchIds' in surana) {
    const { tenant, branchIds, productIds, userIds, ownerId } = surana;
    const ring1 = productIds['RING001']!;
    const size8 = ring1.variants.find((v) => v.attrs.Size === '8')!;
    const transfer = await prisma.stockTransfer.create({
      data: {
        tenantId: tenant.id,
        reference: 'TRF-DEMO-0001',
        fromBranchId: branchIds['surat']!,
        toBranchId: branchIds['mumbai']!,
        status: 'COMPLETED',
        note: 'Restock Mumbai for wedding season (demo)',
        requestedById: userIds['mumbai.manager@surana.demo'],
        decidedById: ownerId,
        decidedAt: new Date(Date.now() - 5 * 86400_000),
        completedAt: new Date(Date.now() - 5 * 86400_000),
        items: { create: [{ productId: ring1.id, variantId: size8.id, quantity: 2 }] },
      },
    });
    const surInv = await prisma.branchInventory.findUniqueOrThrow({ where: { branchId_variantId: { branchId: branchIds['surat']!, variantId: size8.id } } });
    const mumInv = await prisma.branchInventory.findUniqueOrThrow({ where: { branchId_variantId: { branchId: branchIds['mumbai']!, variantId: size8.id } } });
    await prisma.stockTransaction.createMany({
      data: [
        { tenantId: tenant.id, branchId: branchIds['surat']!, productId: ring1.id, variantId: size8.id, type: 'TRANSFER_OUT', quantityChange: -2, quantityAfter: surInv.quantity, reason: 'Transfer TRF-DEMO-0001', transferId: transfer.id, userId: ownerId, createdAt: new Date(Date.now() - 5 * 86400_000) },
        { tenantId: tenant.id, branchId: branchIds['mumbai']!, productId: ring1.id, variantId: size8.id, type: 'TRANSFER_IN', quantityChange: 2, quantityAfter: mumInv.quantity, reason: 'Transfer TRF-DEMO-0001', transferId: transfer.id, userId: ownerId, createdAt: new Date(Date.now() - 5 * 86400_000) },
      ],
    });
    const choker = productIds['NECK002']!;
    await prisma.stockTransfer.create({
      data: {
        tenantId: tenant.id,
        reference: 'TRF-DEMO-0002',
        fromBranchId: branchIds['surat']!,
        toBranchId: branchIds['ahmedabad']!,
        status: 'REQUESTED',
        note: 'Customer enquiry at Ahmedabad (demo)',
        requestedById: userIds['staff.ahmedabad@surana.demo'],
        items: { create: [{ productId: choker.id, variantId: choker.variants[0]!.id, quantity: 1 }] },
      },
    });

    const cover1 = coverArt('Bridal Collection', 'Surana Jewellery · 2026');
    const cat1 = await prisma.catalogue.create({
      data: {
        tenantId: tenant.id,
        title: 'Bridal Collection 2026',
        slug: 'bridal-collection-2026',
        description: 'Statement necklaces, kadas and mangalsutras for the wedding season.',
        createdById: ownerId,
        shareCount: 14,
        lastSharedAt: new Date(Date.now() - 2 * 86400_000),
        products: { create: ['NECK001', 'NECK002', 'NECK003', 'BANG001', 'BANG002', 'MANG001', 'EAR002'].map((c, i) => ({ productId: productIds[c]!.id, sortOrder: i })) },
      },
    });
    const c1 = await putImage(tenant.id, `tenants/${tenant.id}/catalogues/${cat1.id}/${crypto.randomUUID()}.jpg`, cover1, 'CATALOGUE_COVER', { catalogueId: cat1.id });
    await prisma.catalogue.update({ where: { id: cat1.id }, data: { coverMediaId: c1.id } });
    const cat2 = await prisma.catalogue.create({
      data: {
        tenantId: tenant.id,
        branchId: branchIds['mumbai'],
        title: 'Mumbai Diamond Edit',
        slug: 'mumbai-diamond-edit',
        description: 'Diamond pieces stocked at our Zaveri Bazaar branch.',
        createdById: userIds['mumbai.manager@surana.demo'],
        products: { create: ['RING001', 'RING002', 'EAR001', 'EAR004', 'BRAC002', 'NECK002'].map((c, i) => ({ productId: productIds[c]!.id, sortOrder: i })) },
      },
    });
    const c2 = await putImage(tenant.id, `tenants/${tenant.id}/catalogues/${cat2.id}/${crypto.randomUUID()}.jpg`, coverArt('Diamond Edit', 'Mumbai Branch'), 'CATALOGUE_COVER', { catalogueId: cat2.id });
    await prisma.catalogue.update({ where: { id: cat2.id }, data: { coverMediaId: c2.id } });
    await prisma.catalogue.create({
      data: {
        tenantId: tenant.id,
        title: 'Daily Wear Lightweight',
        slug: 'daily-wear-lightweight',
        description: 'Fast-moving lightweight pieces for everyday retail.',
        createdById: ownerId,
        products: { create: ['RING005', 'NECK004', 'PEND001', 'NOSE001', 'BRAC001'].map((c, i) => ({ productId: productIds[c]!.id, sortOrder: i })) },
      },
    });

    const statuses = ['NEW', 'NEW', 'CONTACTED', 'IN_PROGRESS', 'CONVERTED', 'CLOSED', 'NEW', 'CONTACTED', 'IN_PROGRESS', 'NEW', 'CONVERTED', 'NEW'] as const;
    const retailers = ['Shree Ganesh Jewellers', 'Patel Gold House', 'Mehta Ornaments', 'Krishna Jewels', 'Raj Retail Jewellers', 'Om Sai Gold', 'Navkar Jewellers', 'Laxmi Diamonds', 'Sunrise Jewels', 'Gokul Gold', 'Vardhman Jewellers', 'Ambica Ornaments'];
    const cities = ['Vadodara', 'Pune', 'Nashik', 'Bhavnagar', 'Jamnagar', 'Anand', 'Thane', 'Navsari', 'Valsad', 'Junagadh', 'Mehsana', 'Bharuch'];
    const bSlugs = ['surat', 'mumbai', 'ahmedabad', 'rajkot'];
    const pool = ['RING001', 'NECK001', 'EAR001', 'BANG001', 'MANG001', 'PEND001', 'RING005', 'NECK004'];
    for (let i = 0; i < statuses.length; i++) {
      const b = bSlugs[i % 4]!;
      const codes = [pool[i % pool.length]!, pool[(i + 3) % pool.length]!].slice(0, (i % 2) + 1);
      await prisma.enquiry.create({
        data: {
          tenantId: tenant.id,
          branchId: branchIds[b]!,
          reference: `ENQ-DEMO-${String(i + 1).padStart(4, '0')}`,
          customerName: `Demo Buyer ${i + 1}`,
          businessName: `${retailers[i]} (demo)`,
          customerCity: cities[i],
          customerPhone: `+91 90000 1${String(i).padStart(4, '0')}`,
          status: statuses[i],
          source: i % 5 === 0 ? 'CATALOGUE' : 'STOREFRONT',
          whatsappTo: `+91 90000 0001${b === 'surat' ? 1 : b === 'mumbai' ? 2 : b === 'ahmedabad' ? 3 : 4}`,
          createdAt: new Date(Date.now() - i * 2.3 * 86400_000),
          items: {
            create: codes.map((code, k) => {
              const p = productIds[code]!;
              const v = p.variants[k % p.variants.length]!;
              return {
                productId: p.id,
                variantId: v.id,
                productName: code,
                productCode: code,
                variantLabel: Object.values(v.attrs).join(' / ') || 'Standard',
                quantity: 1 + ((i + k) % 4),
              };
            }),
          },
        },
      });
    }
    const names = await prisma.product.findMany({ where: { tenantId: tenant.id }, select: { code: true, name: true } });
    for (const n of names) await prisma.enquiryItem.updateMany({ where: { productCode: n.code, enquiry: { tenantId: tenant.id } }, data: { productName: n.name } });

    await prisma.tenantDomain.create({
      data: {
        tenantId: tenant.id,
        hostname: 'shop.surana-jewellery.example',
        domainType: 'SUBDOMAIN',
        isPrimary: false,
        includeWww: false,
        status: 'PENDING_SETUP',
        verificationMethod: 'DNS_TXT',
        verificationToken: crypto.randomBytes(24).toString('base64url'),
        verificationRecordName: `${env.DOMAIN_VERIFICATION_PREFIX}.shop.surana-jewellery.example`,
        hostingProvider: env.HOSTING_PROVIDER,
        description: 'Example of a domain waiting for DNS setup (.example is a reserved TLD, so verification will not succeed).',
        createdById: ownerId,
      },
    });
  }

  console.log('Seeding ABC Jewellers…');
  await seedTenant({
    slug: 'abc-jewellers',
    name: 'ABC Jewellers',
    tagline: 'Silver-to-diamond wholesale for modern retail (demo)',
    description: 'ABC Jewellers is a fictional second demo business used to show tenant isolation on JewelleryHub.',
    city: 'Jaipur',
    state: 'Rajasthan',
    whatsapp: '+91 90000 00021',
    phone: '+91 90000 00021',
    email: 'hello@abc.demo',
    initials: 'AB',
    planId: plans.professional!,
    stockDisplayMode: 'STATUS_ONLY',
    branches: [
      { slug: 'jaipur', code: 'JAI', name: 'Jaipur Branch', city: 'Jaipur', state: 'Rajasthan', address: '3, Johari Bazaar', pincode: '302003', whatsapp: '+91 90000 00022', phone: '+91 90000 00022', primary: true },
      { slug: 'delhi', code: 'DEL', name: 'Delhi Branch', city: 'Delhi', state: 'Delhi', address: '17, Dariba Kalan, Chandni Chowk', pincode: '110006', whatsapp: '+91 90000 00023', phone: '+91 90000 00023' },
    ],
    categories: [
      { slug: 'rings', name: 'Rings', description: 'Rings' },
      { slug: 'earrings', name: 'Earrings', description: 'Earrings' },
      { slug: 'necklaces', name: 'Necklaces', description: 'Necklaces' },
    ],
    products: [
      { code: 'ABC-R1', name: 'Polki Statement Ring', cat: 'rings', art: 'ring', metal: 'yellow', gem: 'emerald', price: 64000, material: 'Yellow gold', purity: '22K', weight: 7, description: 'Polki ring. Demo product.', stock: { jaipur: 6, delhi: 2 }, featured: true },
      { code: 'ABC-R2', name: 'Sapphire Solitaire', cat: 'rings', art: 'ring', metal: 'white', gem: 'sapphire', price: 71000, material: 'White gold', purity: '18K', weight: 4, description: 'Sapphire ring. Demo product.', stock: { jaipur: 3, delhi: 4 } },
      { code: 'ABC-E1', name: 'Meenakari Chandbali', cat: 'earrings', art: 'earrings', metal: 'yellow', gem: 'ruby', price: 48000, material: 'Yellow gold', purity: '22K', weight: 12, description: 'Chandbali earrings. Demo product.', stock: { jaipur: 9, delhi: 5 }, featured: true },
      { code: 'ABC-E2', name: 'Pearl Drops', cat: 'earrings', art: 'earrings', metal: 'rose', gem: 'pearl', price: 21000, material: 'Rose gold', purity: '18K', weight: 4, description: 'Pearl drop earrings. Demo product.', stock: { jaipur: 0, delhi: 8 } },
      { code: 'ABC-N1', name: 'Jadau Rani Haar', cat: 'necklaces', art: 'necklace', metal: 'yellow', gem: 'ruby', price: 289000, material: 'Yellow gold', purity: '22K', weight: 70, description: 'Jadau haar. Demo product.', stock: { jaipur: 2, delhi: 1 }, featured: true },
      { code: 'ABC-N2', name: 'Layered Gold Chain', cat: 'necklaces', art: 'necklace', metal: 'yellow', gem: 'none', price: 54000, material: 'Yellow gold', purity: '22K', weight: 14, description: 'Layered chain. Demo product.', stock: { jaipur: 12, delhi: 10 } },
    ],
    users: [{ email: 'owner@abc.demo', name: 'ABC Owner (demo)', role: 'OWNER' }],
    domain: 'abc.demo.local',
  });

  console.log('Seeding demo requests…');
  if ((await prisma.demoRequest.count()) === 0) {
    await prisma.demoRequest.create({ data: { name: 'Sample Lead (demo)', businessName: 'Example Wholesale Jewellers', phone: '+91 90000 99999', city: 'Indore', branchCount: 2, message: 'Interested in the Professional plan. (Seeded sample)' } });
  }

  console.log(`\nDemo ready. All demo accounts use the password: ${DEMO_PASSWORD}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
