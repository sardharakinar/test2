import { Component, input, output } from '@angular/core';
import { PageEvent } from '@angular/material/paginator';
import { KIT } from '../kit';

@Component({
  selector: 'jh-audit-table',
  imports: [KIT],
  templateUrl: './audit-table.component.html',
  styleUrl: './audit-table.component.scss',
})
export class AuditTable {
  data = input<any>(null);
  showTenant = input(false);
  page = output<PageEvent>();
  summary(m: unknown) {
    if (m === null || m === undefined || m === '') return '';
    if (typeof m !== 'object') return String(m);
    const s = Object.entries(m as Record<string, unknown>)
      .filter(([k, v]) => v !== null && v !== undefined && v !== '' && !/(^id|Id|Ids)$/.test(k))
      .map(([k, v]) => `${this.key(k)}: ${this.value(k, v)}`)
      .join(' · ');
    return s.length > 200 ? s.slice(0, 200) + '…' : s;
  }

  private key(k: string) {
    if (/bytes$/i.test(k)) return 'Size';
    if (/^(file|storage)?key$/i.test(k)) return 'File';
    const w = k
      .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
      .replace(/_/g, ' ')
      .toLowerCase();
    return w.charAt(0).toUpperCase() + w.slice(1);
  }

  private value(k: string, v: unknown): string {
    if (typeof v === 'number' && /bytes$/i.test(k)) return this.size(v);
    if (typeof v === 'boolean') return v ? 'Yes' : 'No';
    if (Array.isArray(v)) {
      if (v.every((x) => x === null || typeof x !== 'object')) {
        return v.map((x) => this.word(String(x))).join(', ');
      }
      return `${v.length} ${v.length === 1 ? 'item' : 'items'}`;
    }
    if (typeof v === 'object') return `${Object.keys(v as object).length} values`;
    const s = String(v);
    if (/key$/i.test(k) && s.includes('/')) return this.file(s);
    return /^[A-Z][A-Z_]+$/.test(s) ? this.word(s) : s;
  }

  private file(path: string) {
    const parts = path.split('/').filter(Boolean);
    const folder = parts[parts.length - 2] ?? '';
    const kind = /video/i.test(folder) ? 'video' : /image|photo|thumb/i.test(folder) ? 'image' : 'file';
    const owner = parts.includes('products')
      ? 'Product'
      : parts.includes('catalogues')
        ? 'Catalogue'
        : parts.includes('branding') || parts.includes('logo')
          ? 'Logo'
          : '';
    const label = owner ? `${owner} ${kind}` : kind;
    return label.charAt(0).toUpperCase() + label.slice(1);
  }

  private word(s: string) {
    if (/^[A-Z][A-Z_]+$/.test(s)) {
      const t = s.replace(/_/g, ' ').toLowerCase();
      return t.charAt(0).toUpperCase() + t.slice(1);
    }
    return s.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase();
  }

  private size(b: number) {
    if (b < 1024) return `${b} B`;
    if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
    return `${(b / 1024 / 1024).toFixed(1)} MB`;
  }
}
