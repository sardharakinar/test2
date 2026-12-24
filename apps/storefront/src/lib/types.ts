export type Availability = "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK";
export type StockDisplayMode = "EXACT" | "STATUS_ONLY" | "HIDDEN";

export interface OpeningHour {
  day: string;
  open?: string | null;
  close?: string | null;
  closed?: boolean;
}

export interface PublicBranch {
  id: string;
  slug: string;
  name: string;
  isPrimary: boolean;
  addressLine: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  phone: string | null;
  whatsapp: string | null;
  whatsappUrl: string | null;
  email: string | null;
  openingHours: OpeningHour[] | null;
  mapUrl: string | null;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  description: string | null;
  imageUrl: string | null;
  productCount?: number;
}

export interface StoreInfo {
  tenant: {
    slug: string;
    name: string;
    tagline: string | null;
    description: string | null;
    logoUrl: string | null;
    faviconUrl: string | null;
    email: string | null;
    phone: string | null;
    whatsapp: string | null;
    addressLine: string | null;
    city: string | null;
    state: string | null;
    currency: string;
    showPrices: boolean;
    stockDisplayMode: StockDisplayMode;
    theme: { primary: string | null; accent: string | null };
    seo: { title: string; description: string | null };
    isDemo: boolean;
  };
  primaryHostname: string | null;
  canonicalBaseUrl: string;
  branches: PublicBranch[];
  defaultBranchSlug: string;
  categories: Category[];
  hasCatalogues: boolean;
}

export interface ProductCardData {
  id: string;
  slug: string;
  code: string;
  name: string;
  category: { name: string; slug: string } | null;
  imageUrl: string | null;
  thumbUrl: string | null;
  hoverThumbUrl: string | null;
  imageAlt: string;
  minPrice: number | null;
  maxPrice: number | null;
  availability: Availability;
  availabilityLabel: string;
  quantity: number | null;
  variantCount: number;
  hasVariants: boolean;
  defaultVariantId: string | null;
  isFeatured: boolean;
  material: string | null;
  purity: string | null;
}

export interface ProductList {
  branch: PublicBranch;
  branchFallback: boolean;
  stockDisplayMode: StockDisplayMode;
  showPrices: boolean;
  items: ProductCardData[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface MediaItem {
  id: string;
  kind: "IMAGE" | "VIDEO" | "PDF";
  url: string | null;
  thumbUrl: string | null;
  altText: string | null;
  width: number | null;
  height: number | null;
  mimeType: string;
}

export interface VariantData {
  id: string;
  sku: string;
  title: string;
  attributes: Record<string, string>;
  price: number | null;
  isBranchPrice: boolean;
  weight: number | null;
  availability: Availability;
  availabilityLabel: string;
  quantity: number | null;
  imageUrl: string | null;
  isDefault: boolean;
}

export interface ProductDetail {
  branch: PublicBranch;
  branchFallback: boolean;
  availableAtBranch: boolean;
  stockDisplayMode: StockDisplayMode;
  showPrices: boolean;
  product: {
    id: string;
    slug: string;
    code: string;
    name: string;
    description: string | null;
    category: { id: string; name: string; slug: string } | null;
    material: string | null;
    purity: string | null;
    grossWeight: number | null;
    specifications: { label: string; value: string }[];
    variantAttributes: { name: string; values: string[] }[];
    hasVariants: boolean;
    tags: string[];
    seoTitle: string | null;
    seoDescription: string | null;
    updatedAt: string;
    images: MediaItem[];
    videos: MediaItem[];
    variants: VariantData[];
  };
  otherBranches: { slug: string; name: string; availability: Availability; availabilityLabel: string }[];
  related: ProductCardData[];
}

export interface CatalogueSummary {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  productCount: number;
  coverUrl: string | null;
  updatedAt: string;
}

export interface CatalogueList {
  branch: { slug: string; name: string };
  branchFallback: boolean;
  items: CatalogueSummary[];
}

export interface CatalogueDetail {
  branch: PublicBranch;
  branchFallback: boolean;
  catalogue: { id: string; slug: string; title: string; description: string | null; coverUrl: string | null; showPrices: boolean; updatedAt: string };
  items: ProductCardData[];
  total: number;
  catalogueTotal: number;
}

export interface Plan {
  id: string;
  code: string;
  name: string;
  description: string | null;
  priceMonthly: number | null;
  priceAnnual: number | null;
  currency: string;
  productLimit: number;
  branchLimit: number;
  staffLimit: number;
  storageLimitMb: number;
  domainLimit: number;
  features: Record<string, boolean>;
}

export interface PlansResponse {
  plans: Plan[];
  features: { key: string; label: string }[];
}

export interface SitemapData {
  products: { slug: string; updatedAt: string }[];
  categories: { slug: string; updatedAt: string }[];
  catalogues: { slug: string; updatedAt: string }[];
  baseUrl: string;
}

export interface EnquiryResult {
  reference: string;
  branch: { id: string; name: string; slug: string };
  whatsappNumber: string | null;
  whatsappUrl: string;
  text: string;
}
