import type { Request, Response } from 'express';
import { storefrontService } from '../services/storefront.service';
import { enquiryService } from '../services/enquiry.service';
import { domainService } from '../services/domain.service';
import { platformService } from '../services/platform.service';
import { appearanceService } from '../services/appearance.service';

const slug = (req: Request) => req.params.tenantSlug as string;
type CatalogueQuery = { branch?: string; q?: string; minPrice?: number; maxPrice?: number; availability?: 'in_stock' | 'all'; sort?: 'price_asc' | 'price_desc' | 'name' | 'featured' };
type ProductsQuery = { branch?: string; category?: string; q?: string; minPrice?: number; maxPrice?: number; availability?: 'in_stock' | 'all'; sort?: never; featured?: string; page: number; pageSize: number };

function cache(res: Response, seconds: number) {
  res.setHeader('Cache-Control', `public, max-age=${seconds}, stale-while-revalidate=${seconds * 4}`);
  res.setHeader('Vary', 'Origin');
}

export const publicController = {
  async loginAppearance(_req: Request, res: Response) {
    cache(res, 60);
    const a = await appearanceService.get();
    res.json({ loginImageUrl: a.loginImageUrl });
  },
  plans: async (_req: Request, res: Response) => {
    cache(res, 300);
    res.json({ plans: await platformService.listPlans(false), features: platformService.featureCatalog() });
  },
  demoRequest: async (req: Request, res: Response) => res.status(201).json(await platformService.createDemoRequest(req.body)),
  resolveDomain: async (req: Request, res: Response) => {
    cache(res, 30);
    res.json(await domainService.resolve((req.query as { hostname: string }).hostname));
  },
  store: async (req: Request, res: Response) => {
    cache(res, 30);
    res.json(await storefrontService.store(slug(req)));
  },
  branches: async (req: Request, res: Response) => {
    cache(res, 30);
    res.json(await storefrontService.branches(slug(req)));
  },
  categories: async (req: Request, res: Response) => {
    cache(res, 30);
    res.json(await storefrontService.categories(slug(req), (req.query as { branch?: string }).branch));
  },
  products: async (req: Request, res: Response) => {
    cache(res, 15);
    const q = req.query as unknown as ProductsQuery;
    res.json(
      await storefrontService.products(slug(req), q.branch, {
        categorySlug: q.category,
        q: q.q,
        minPrice: q.minPrice,
        maxPrice: q.maxPrice,
        availability: q.availability,
        sort: q.sort,
        featured: q.featured === 'true',
        page: q.page,
        pageSize: q.pageSize,
      }),
    );
  },
  product: async (req: Request, res: Response) => {
    cache(res, 15);
    res.json(await storefrontService.product(slug(req), req.params.product as string, (req.query as { branch?: string }).branch));
  },
  catalogues: async (req: Request, res: Response) => {
    cache(res, 30);
    res.json(await storefrontService.catalogues(slug(req), (req.query as { branch?: string }).branch));
  },
  catalogue: async (req: Request, res: Response) => {
    cache(res, 30);
    const q = req.query as unknown as CatalogueQuery;
    res.json(
      await storefrontService.catalogue(slug(req), req.params.catalogue as string, q.branch, {
        q: q.q,
        minPrice: q.minPrice,
        maxPrice: q.maxPrice,
        availability: q.availability,
        sort: q.sort,
      }),
    );
  },
  sitemap: async (req: Request, res: Response) => {
    cache(res, 600);
    res.json(await storefrontService.sitemap(slug(req)));
  },
  enquiry: async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.status(201).json(await enquiryService.createPublic(slug(req), req.body));
  },
};
