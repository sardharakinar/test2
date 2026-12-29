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
  styleUrl: './products.page.scss',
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
  view: 'active' | 'deactivated' | 'deleted' = 'active';
  deactivatedCount = signal(0);
  deletedCount = signal(0);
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
            status: this.view === 'active' ? this.status : '',
            view: this.view,
            sort: this.sort,
            page,
            pageSize: this.pageSize,
          }),
        ),
      );
      this.selected.set(new Set());
      this.countDeactivated();
    } catch (e) {
      this.notify.error(e);
    } finally {
      this.loading.set(false);
    }
  }

  async countDeactivated() {
    const count = (view: string) =>
      firstValueFrom(this.api.get('/api/admin/products', { view, pageSize: 1 }))
        .then((r: any) => r?.total ?? 0)
        .catch(() => 0);
    const [off, gone] = await Promise.all([count('deactivated'), count('deleted')]);
    this.deactivatedCount.set(off);
    this.deletedCount.set(gone);
  }

  async restore(ids: string[]) {
    let ok = 0;
    for (const id of ids) {
      try {
        await firstValueFrom(this.api.post(`/api/admin/products/${id}/restore`, {}));
        ok++;
      } catch (e) {
        this.notify.error(e);
      }
    }
    if (ok) {
      this.notify.success(
        `${ok} product${ok === 1 ? '' : 's'} restored to the Deactivated list. Activate to show on the website.`,
      );
    }
    this.load(this.data()?.page ?? 1);
  }

  open(id: string) {
    if (this.view === 'deleted') return;
    this.router.navigate(['/app/products', id]);
  }

  setView(v: 'active' | 'deactivated' | 'deleted') {
    this.view = v;
    this.status = '';
    this.load(1);
  }

  page(e: PageEvent) {
    this.pageSize = e.pageSize;
    this.load(e.pageIndex + 1);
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
        message:
          'They are removed from your product list, website and catalogues. You can restore them later from the Deleted list.',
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
      const done: Record<string, string> = {
        archive: 'deactivated. They are hidden from the website',
        activate: 'activated and published on the website',
        delete: 'deleted',
        feature: 'marked as featured on the website',
        unfeature: 'removed from featured',
      };
      this.notify.success(
        `${r.updated} product${r.updated === 1 ? '' : 's'} ${done[action] ?? 'updated'}`,
      );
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
