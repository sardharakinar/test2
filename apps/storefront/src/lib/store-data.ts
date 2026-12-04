import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { api, ApiError } from "./api";

export const getStore = cache(async (slug: string) => {
  try {
    return await api.store(slug);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) notFound();
    throw err;
  }
});

export async function orNotFound<T>(p: Promise<T>): Promise<T> {
  try {
    return await p;
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) notFound();
    throw err;
  }
}

export type SP = Promise<Record<string, string | string[] | undefined>>;
