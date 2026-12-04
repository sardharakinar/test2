import { Component, OnInit, ViewChild, ElementRef, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { PageEvent } from '@angular/material/paginator';
import { KIT } from '../shared/kit';
import { Api, downloadBlob } from '../core/api.service';
import { Notify } from '../core/notify.service';
import { Session } from '../core/session.service';
import { Confirm } from '../shared/dialogs';
import { P, Paged } from '../core/models';

@Component({
  selector: 'jh-products',
  imports: [KIT],
  template: `
    <div class="jh-page">
      <jh-page-header eyebrow="Catalogue" title="Products" subtitle="Your central product catalogue. Stock, prices and visibility can differ per branch.">
        <button mat-stroked-button (click)="export()" [disabled]="busy()"><mat-icon>download</mat-icon> Export Excel</button>
        @if (session.can(p.PRODUCTS_MANAGE)) {
          <button mat-stroked-button (click)="file.click()" [disabled]="busy()"><mat-icon>upload</mat-icon> Import Excel</button>
          <input #file type="file" hidden accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" (change)="import($event)" />
          <a mat-flat-button routerLink="/app/products/new"><mat-icon>add</mat-icon> Add product</a>
        }
      </jh-page-header>

      @if (report(); as r) {
        <div class="jh-card jh-mb">
          <div class="jh-card-title">Import result <button mat-icon-button (click)="report.set(null)"><mat-icon>close</mat-icon></button></div>
          <div class="jh-row"><jh-chip [label]="r.created + ' created'" tone="success" /><jh-chip [label]="r.updated + ' updated'" tone="info" /><jh-chip [label]="r.stockChanges + ' stock changes'" tone="gold" /><jh-chip [label]="r.errors.length + ' errors'" [tone]="r.errors.length ? 'error' : 'neutral'" /></div>
          @if (r.unknownStockColumns?.length) {<p class="jh-subtle">Ignored columns (no matching branch): {{ r.unknownStockColumns.join(', ') }}</p>}
          @if (r.errors.length) {
            <table class="jh-table jh-mt"><tr><th>Row</th><th>Code</th><th>Problem</th></tr>
              @for (e of r.errors; track $index) {<tr><td>{{ e.row }}</td><td class="jh-mono">{{ e.code }}</td><td>{{ e.message }}</td></tr>}
            </table>
          }
        </div>
      }

      <div class="jh-filters">
        <mat-form-field><mat-label>Search name, code or SKU</mat-label><input matInput [(ngModel)]="search" (keyup.enter)="load(1)" /><mat-icon matSuffix>search</mat-icon></mat-form-field>
        <mat-form-field><mat-label>Category</mat-label>
          <mat-select [(ngModel)]="categoryId" (selectionChange)="load(1)">
            <mat-option [value]="''">All categories</mat-option>
            @for (c of categories(); track c.id) {<mat-option [value]="c.id">{{ c.name }}</mat-option>}
          </mat-select>
        </mat-form-field>
        <mat-form-field><mat-label>Status</mat-label>
          <mat-select [(ngModel)]="status" (selectionChange)="load(1)">
            <mat-option [value]="''">All</mat-option><mat-option value="PUBLISHED">Published</mat-option><mat-option value="DRAFT">Draft</mat-option><mat-option value="ARCHIVED">Archived</mat-option>
          </mat-select>
        </mat-form-field>
        <mat-form-field><mat-label>Sort</mat-label>
          <mat-select [(ngModel)]="sort" (selectionChange)="load(1)">
            <mat-option value="newest">Newest</mat-option><mat-option value="updated">Recently updated</mat-option><mat-option value="name">Name</mat-option><mat-option value="code">Code</mat-option>
          </mat-select>
        </mat-form-field>
      </div>

      @if (selected().size && session.can(p.PRODUCTS_MANAGE)) {
        <div class="jh-banner gold jh-mb">
          <b>{{ selected().size }} selected</b>
          <span class="jh-spacer"></span>
          @if (session.can(p.PRODUCTS_PUBLISH)) {
            <button mat-stroked-button (click)="bulk('publish')">Publish</button>
            <button mat-stroked-button (click)="bulk('unpublish')">Unpublish</button>
            <button mat-stroked-button (click)="bulk('archive')">Archive</button>
          }
          <button mat-stroked-button [matMenuTriggerFor]="catMenu">Set category</button>
          <mat-menu #catMenu="matMenu">
            @for (c of categories(); track c.id) {<button mat-menu-item (click)="bulk('set_category', c.id)">{{ c.name }}</button>}
          </mat-menu>
          <button mat-stroked-button (click)="bulk('feature')">Feature</button>
          <button mat-flat-button class="jh-danger" (click)="bulk('delete')">Delete</button>
        </div>
      }

      <div class="jh-card flush">
        @if (loading()) {<mat-progress-bar mode="indeterminate" />}
        @if (data(); as d) {
          @if (d.items.length === 0) {
            <jh-empty icon="diamond" title="No products found" [text]="search || categoryId || status ? 'Try different filters.' : 'Add your first product or import from Excel.'" />
          } @else {
            <div class="jh-table-wrap"><table class="jh-table">
              <tr>
                <th style="width:36px"><mat-checkbox [checked]="allSelected()" [indeterminate]="selected().size > 0 && !allSelected()" (change)="toggleAll($event.checked)" /></th>
                <th></th><th>Product</th><th>Category</th><th>Price</th><th>Variants</th><th>Stock</th><th>Status</th><th>Updated</th>
              </tr>
              @for (x of d.items; track x.id) {
                <tr class="clickable" (click)="open(x.id)">
                  <td (click)="$event.stopPropagation()"><mat-checkbox [checked]="selected().has(x.id)" (change)="toggle(x.id)" /></td>
                  <td>@if (x.thumbUrl) {<img class="jh-thumb" [src]="x.thumbUrl" alt="" loading="lazy" />} @else {<div class="jh-thumb"></div>}</td>
                  <td><div class="jh-strong">{{ x.name }} @if (x.isFeatured) {<mat-icon style="font-size:16px;vertical-align:middle;color:var(--jh-color-accent)">star</mat-icon>}</div><div class="jh-subtle jh-mono">{{ x.code }}</div></td>
                  <td>{{ x.category?.name ?? '—' }}</td>
                  <td class="jh-nowrap">@if (x.minPrice === null) {<span class="jh-muted">On request</span>} @else if (x.minPrice === x.maxPrice) {{{ x.minPrice | inr }}} @else {{{ x.minPrice | inr }} – {{ x.maxPrice | inr }}}</td>
                  <td>{{ x.variantCount }}</td>
                  <td [class.jh-muted]="x.totalStock === 0">{{ x.totalStock | number }}</td>
                  <td><jh-chip [status]="x.status" /></td>
                  <td class="jh-muted jh-nowrap">{{ x.updatedAt | ago }}</td>
                </tr>
              }
            </table></div>
            <mat-paginator [length]="d.total" [pageIndex]="d.page - 1" [pageSize]="d.pageSize" [pageSizeOptions]="[20, 50, 100]" (page)="page($event)" />
          }
        }
      </div>
    </div>
  `,
})
export class ProductsPage implements OnInit {
  @ViewChild('file') fileInput?: ElementRef<HTMLInputElement>;
  private api = inject(Api);
  private notify = inject(Notify);
  private router = inject(Router);
  private confirm = inject(Confirm);
  session = inject(Session);
  p = P;
  data = signal<Paged<any> | null>(null);
  categories = signal<any[]>([]);
  loading = signal(false);
  busy = signal(false);
  report = signal<any>(null);
  selected = signal(new Set<string>());
  allSelected = computed(() => !!this.data()?.items.length && this.data()!.items.every((x) => this.selected().has(x.id)));
  search = '';
  categoryId = '';
  status = '';
  sort = 'newest';
  pageSize = 20;

  async ngOnInit() {
    this.load(1);
    this.categories.set(await firstValueFrom(this.api.get('/api/admin/categories')).catch(() => []));
  }

  async load(page: number) {
    this.loading.set(true);
    try {
      this.data.set(await firstValueFrom(this.api.get('/api/admin/products', { search: this.search, categoryId: this.categoryId, status: this.status, sort: this.sort, page, pageSize: this.pageSize })));
      this.selected.set(new Set());
    } catch (e) {
      this.notify.error(e);
    } finally {
      this.loading.set(false);
    }
  }

  page(e: PageEvent) {
    this.pageSize = e.pageSize;
    this.load(e.pageIndex + 1);
  }

  open(id: string) {
    this.router.navigate(['/app/products', id]);
  }

  toggle(id: string) {
    const s = new Set(this.selected());
    if (s.has(id)) s.delete(id);
    else s.add(id);
    this.selected.set(s);
  }

  toggleAll(on: boolean) {
    this.selected.set(on ? new Set(this.data()!.items.map((x) => x.id)) : new Set());
  }

  async bulk(action: string, categoryId?: string) {
    const ids = [...this.selected()];
    if (action === 'delete' && !(await this.confirm.ask({ title: `Delete ${ids.length} products?`, message: 'They are removed from the storefront and catalogues. Stock history is kept.', danger: true, confirmText: 'Delete' }))) return;
    try {
      const r = await firstValueFrom(this.api.post('/api/admin/products/bulk', { ids, action, ...(categoryId ? { categoryId } : {}) }));
      this.notify.success(`${r.updated} products updated`);
      this.load(this.data()?.page ?? 1);
    } catch (e) {
      this.notify.error(e);
    }
  }

  async export() {
    this.busy.set(true);
    try {
      const blob = await firstValueFrom(this.api.blob('/api/admin/products/export'));
      downloadBlob(blob, `${this.session.context()?.tenantSlug}-products-${new Date().toISOString().slice(0, 10)}.xlsx`);
    } catch (e) {
      this.notify.error(await this.blobError(e));
    } finally {
      this.busy.set(false);
    }
  }

  private async blobError(e: any) {
    if (e?.error instanceof Blob) {
      try {
        return { ...e, error: JSON.parse(await e.error.text()) };
      } catch {}
    }
    return e;
  }

  async import(ev: Event) {
    const input = ev.target as HTMLInputElement;
    const f = input.files?.[0];
    input.value = '';
    if (!f) return;
    this.busy.set(true);
    try {
      const r = await firstValueFrom(this.api.postRaw('/api/admin/products/import', f, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'));
      this.report.set(r);
      this.notify.success('Import finished');
      this.load(1);
    } catch (e) {
      this.notify.error(e);
    } finally {
      this.busy.set(false);
    }
  }
}
