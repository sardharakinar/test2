export const API_URL = (process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");
export const PUBLIC_API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");
export const ADMIN_URL = (process.env.NEXT_PUBLIC_ADMIN_URL || "http://localhost:4300").replace(/\/$/, "");
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
export const MARKETING_URL = (process.env.NEXT_PUBLIC_MARKETING_URL || "http://localhost:3001").replace(/\/$/, "");
export const DEFAULT_STORE = (process.env.DEFAULT_STORE_SLUG || "").trim();
export const IMAGE_UNOPTIMIZED = process.env.NEXT_PUBLIC_IMAGE_OPTIMIZE !== "true";
export const PLATFORM_HOSTS = (process.env.PLATFORM_HOSTS || process.env.NEXT_PUBLIC_PLATFORM_HOSTS || "localhost,127.0.0.1,jewelryhub.com,www.jewelryhub.com")
  .split(",")
  .map((h) => h.trim().toLowerCase())
  .filter(Boolean);
