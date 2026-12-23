export const API_URL = (process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");
export const PUBLIC_API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");
export const ADMIN_URL = (process.env.NEXT_PUBLIC_ADMIN_URL || "http://localhost:4300").replace(/\/$/, "");
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3001").replace(/\/$/, "");
export const STORE_URL = (process.env.NEXT_PUBLIC_STORE_URL || "http://localhost:3000").replace(/\/$/, "");
