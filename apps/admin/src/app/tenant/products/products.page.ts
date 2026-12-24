import { Component, OnInit, ViewChild, ElementRef, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { PageEvent } from '@angular/material/paginator';
import { MatDialog } from '@angular/material/dialog';
import { KIT } from '../../shared/kit';
import { Api, downloadBlob } from '../../core/api.service';
import { Notify } from '../../core/notify.service';
import { Session } from '../../core/session.service';
import { Confirm } from '../../shared/confirm-dialog/confirm.service';
import { P, Paged } from '../../core/models';
import { BulkAddDialog, BulkAddResult } from './bulk-add/bulk-add.dialog';

@Component({
  selector: 'jh-products',
  imports: [KIT],
  templateUrl: './products.page.html',
})
export class ProductsPage implements OnInit {
  @ViewChild('file') fileInput?: ElementRef<HTMLInputElement>;
  private api = inject(Api);
  private notify = inject(Notify);
  private router = inject(Router);
  private confirm = inject(Confirm);
  private dialog = inject(MatDialog);
  session = inject(Session);
  p = P;
  data = signal<Paged<any> | null>(null);
  categories = signal<any[]>([]);
  loading = signal(false);
  busy = signal(false);
  report = signal<any>(null);
  selected = signal(new Set<string>());
  allSelected = computed(
    () => !!this.data()?.items.length && this.data()!.items.every((x) => this.selected().has(x.id)),
  );
  search = '';
  categoryId = '';
  status = '';
  sort = 'newest';
  pageSize = 20;

  async ngOnInit() {
    this.load(1);
    this.categories.set(
      await firstValueFrom(this.api.get('/api/admin/categories')).catch(() => []),
    );
  }

  async load(page: number) {
    this.loading.set(true);
    try {
      this.data.set(
        await firstValueFrom(
          this.api.get('/api/admin/products', {
            search: this.search,
            categoryId: this.categoryId,
            status: this.status,
            sort: this.sort,
            page,
            pageSize: this.pageSize,
          }),
        ),
      );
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
    if (
      action === 'delete' &&
      !(await this.confirm.ask({
        title: `Delete ${ids.length} products?`,
        message: 'They are removed from the storefront and catalogues. Stock history is kept.',
        danger: true,
        confirmText: 'Delete',
      }))
    )
      return;
    try {
      const r = await firstValueFrom(
        this.api.post('/api/admin/products/bulk', {
          ids,
          action,
          ...(categoryId ? { categoryId } : {}),
        }),
      );
      this.notify.success(`${r.updated} products updated`);
      this.load(this.data()?.page ?? 1);
    } catch (e) {
      this.notify.error(e);
    }
  }

  async bulkAdd() {
    const result = await firstValueFrom(
      this.dialog
        .open<BulkAddDialog, void, BulkAddResult>(BulkAddDialog, {
          width: '960px',
          maxWidth: '96vw',
          disableClose: true,
          autoFocus: false,
        })
        .afterClosed(),
    );
    if (result?.added) this.load(1);
  }

  async export() {
    this.busy.set(true);
    try {
      const blob = await firstValueFrom(this.api.blob('/api/admin/products/export'));
      downloadBlob(
        blob,
        `${this.session.context()?.tenantSlug}-products-${new Date().toISOString().slice(0, 10)}.xlsx`,
      );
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
      const r = await firstValueFrom(
        this.api.postRaw(
          '/api/admin/products/import',
          f,
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        ),
      );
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
