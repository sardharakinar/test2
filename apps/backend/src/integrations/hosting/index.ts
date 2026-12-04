import { env } from '../../config/env';
import type { HostingAdapter } from './hosting';
import { ManualHostingAdapter } from './manual.adapter';
import { VercelHostingAdapter } from './vercel.adapter';

let adapter: HostingAdapter | undefined;

export function hosting(): HostingAdapter {
  if (!adapter) adapter = env.HOSTING_PROVIDER === 'vercel' ? new VercelHostingAdapter() : new ManualHostingAdapter();
  return adapter;
}

export function setHostingAdapter(a: HostingAdapter) {
  adapter = a;
}
