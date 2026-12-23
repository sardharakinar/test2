import "server-only";
import { API_URL } from "./config";
import type { PlansResponse } from "./types";

async function get<T>(path: string, revalidate = 0): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, revalidate > 0 ? { next: { revalidate } } : { cache: "no-store" });
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  return (await res.json()) as T;
}

export const api = {
  plans: () => get<PlansResponse>("/api/public/plans", 300),
};
