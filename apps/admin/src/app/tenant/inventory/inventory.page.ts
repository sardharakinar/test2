import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { PageEvent } from '@angular/material/paginator';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, debounceTime, firstValueFrom } from 'rxjs';
import { KIT } from '../../shared/kit';
import { Api } from '../../core/api.service';
import { Notify, errorMessage } from '../../core/notify.service';
import { Session } from '../../core/session.service';
import { Confirm } from '../../shared/confirm-dialog/confirm.service';
import { StockAdjustDialog } from '../../shared/stock-adjust/stock-adjust.dialog';
import { TransferDialog } from '../transfer/transfer.dialog';
import { P } from '../../core/models';

@Component({
  selector: 'jh-inventory',
  imports: [KIT],
  templateUrl: './inventory.page.html',
  styleUrl: './inventory.page.scss',
})
export class InventoryPage implements OnInit {
  private api = inject(Api);
  private notify = inject(Notify);
  private dialog = inject(MatDialog);
  private confirm = inject(Confirm);
  session = inject(Session);
  p = P;

  tab = 0;
  branchId = '';
  search = '';
  stock = '';
  stockData = signal<any>(null);
  stockLoading = signal(false);
  overrides: Record<string, number | null> = {};
  dirtyOverrides = signal(new Set<string>());

  matrix = signal<any>(null);
  matrixSearch = '';
  history = signal<any>(null);
  historyBranch = '';
  low = signal<any[] | null>(null);
  lowError = signal<string | null>(null);
  transfers = signal<any>(null);
  transferStatus = '';
  transferError = signal<string | null>(null);
  branches = computed(() => this.session.branches());
  searchStock$ = new Subject<void>();
  searchMatrix$ = new Subject<void>();

  constructor() {
    this.searchStock$
      .pipe(debounceTime(400), takeUntilDestroyed())
      .subscribe(() => this.loadStock(1));
    this.searchMatrix$
      .pipe(debounceTime(400), takeUntilDestroyed())
      .subscribe(() => this.loadMatrix());
  }

  ngOnInit() {
    this.branchId = this.branches().find((b) => b.isPrimary)?.id ?? this.branches()[0]?.id ?? '';
    this.loadStock(1);
  }

  onTab(i: number) {
    this.tab = i;
    if (i === 1 && !this.matrix()) this.loadMatrix();
    if (i === 2 && !this.history()) this.loadHistory();
    if (i === 3 && !this.low()) this.loadLow();
    if (i === 4 && !this.transfers()) this.loadTransfers();
  }

  async loadStock(page = 1, pageSize = 50) {
    if (!this.branchId) return;
    this.stockLoading.set(true);
    try {
      const d = await firstValueFrom(
        this.api.get('/api/admin/inventory', {
          branchId: this.branchId,
          search: this.search,
          stock: this.stock,
          page,
          pageSize,
        }),
      );
      this.overrides = Object.fromEntries(d.items.map((x: any) => [x.variantId, x.overridePrice]));
      this.dirtyOverrides.set(new Set());
      this.stockData.set(d);
    } catch (e) {
      this.notify.error(e);
    } finally {
      this.stockLoading.set(false);
    }
  }

  stockPage(e: PageEvent) {
    this.loadStock(e.pageIndex + 1, e.pageSize);
  }

  async adjust(row: any) {
    const r = await firstValueFrom(
      this.dialog
        .open(StockAdjustDialog, {
          width: '440px',
          data: {
            branchId: this.branchId,
            branchName: this.branches().find((b) => b.id === this.branchId)?.name ?? '',
            variantId: row.variantId,
            label: `${row.productName} · ${row.variantTitle} (${row.sku})`,
            current: row.quantity,
          },
        })
        .afterClosed(),
    );
    if (r) {
      this.loadStock(this.stockData()?.page ?? 1, this.stockData()?.pageSize ?? 50);
      if (this.low()) this.loadLow();
    }
  }

  markOverride(id: string) {
    const s = new Set(this.dirtyOverrides());
    s.add(id);
    this.dirtyOverrides.set(s);
  }

  async saveOverrides() {
    const items = [...this.dirtyOverrides()].map((variantId) => {
      const v = this.overrides[variantId];
      return {
        variantId,
        price: v === null || v === undefined || String(v) === '' ? null : Number(v),
      };
    });
    try {
      await firstValueFrom(
        this.api.put('/api/admin/pricing/overrides', { branchId: this.branchId, items }),
      );
      this.notify.success(`${items.length} branch prices saved`);
      this.loadStock(this.stockData().page, this.stockData().pageSize);
    } catch (e) {
      this.notify.error(e);
    }
  }

  async loadMatrix(page = 1) {
    try {
      this.matrix.set(
        await firstValueFrom(
          this.api.get('/api/admin/inventory/matrix', {
            search: this.matrixSearch,
            page,
            pageSize: 25,
          }),
        ),
      );
    } catch (e) {
      this.notify.error(e);
    }
  }

  async loadHistory(page = 1) {
    try {
      this.history.set(
        await firstValueFrom(
          this.api.get('/api/admin/inventory/history', {
            branchId: this.historyBranch,
            page,
            pageSize: 25,
          }),
        ),
      );
    } catch (e) {
      this.notify.error(e);
    }
  }

  async loadLow() {
    this.lowError.set(null);
    try {
      this.low.set(await firstValueFrom(this.api.get('/api/admin/inventory/low-stock')));
    } catch (e) {
      this.low.set([]);
      this.lowError.set(errorMessage(e));
    }
  }

  async loadTransfers(page = 1) {
    this.transferError.set(null);
    try {
      this.transfers.set(
        await firstValueFrom(
          this.api.get('/api/admin/transfers', { status: this.transferStatus, page, pageSize: 20 }),
        ),
      );
    } catch (e) {
      this.transferError.set(errorMessage(e));
      this.transfers.set({ items: [], total: 0, page: 1, pageSize: 20 });
    }
  }

  canDecide(t: any) {
    const ids = this.session.context()?.branchIds;
    return (
      t.status === 'REQUESTED' &&
      this.session.can(P.TRANSFER_APPROVE) &&
      (ids == null || ids.includes(t.fromBranch.id))
    );
  }

  canCancel(t: any) {
    return (
      t.status === 'REQUESTED' &&
      this.session.can(P.TRANSFER_REQUEST) &&
      (t.requestedBy?.id === this.session.user()?.id || !this.session.branchScoped())
    );
  }

  async newTransfer() {
    const r = await firstValueFrom(
      this.dialog.open(TransferDialog, { width: '720px', data: {} }).afterClosed(),
    );
    if (r) {
      this.loadTransfers();
      if (this.stockData()) this.loadStock(this.stockData().page, this.stockData().pageSize);
    }
  }

  async decide(t: any, action: 'approve' | 'reject' | 'cancel') {
    if (action !== 'cancel') {
      const res = await this.confirm.askNote({
        title: action === 'approve' ? `Approve ${t.reference}?` : `Reject ${t.reference}?`,
        message:
          action === 'approve'
            ? `Stock moves from ${t.fromBranch.name} to ${t.toBranch.name} immediately. The transfer fails if ${t.fromBranch.name} does not have enough stock.`
            : 'The requesting branch will see this transfer as rejected.',
        confirmText: action === 'approve' ? 'Approve & transfer' : 'Reject',
        danger: action === 'reject',
        prompt: 'Note (optional)',
      });
      if (!res) return;
      try {
        await firstValueFrom(
          this.api.post(`/api/admin/transfers/${t.id}/${action}`, { note: res.note || null }),
        );
        this.notify.success(action === 'approve' ? 'Transfer completed' : 'Transfer rejected');
      } catch (e) {
        this.notify.error(e);
      }
    } else {
      if (
        !(await this.confirm.ask({
          title: `Cancel ${t.reference}?`,
          message: 'The request is withdrawn.',
          confirmText: 'Cancel request',
        }))
      )
        return;
      try {
        await firstValueFrom(this.api.post(`/api/admin/transfers/${t.id}/cancel`));
        this.notify.success('Transfer cancelled');
      } catch (e) {
        this.notify.error(e);
      }
    }
    this.loadTransfers(this.transfers()?.page ?? 1);
  }

  cleanSku(sku: string) {
    return (sku ?? '').replace(/~DEL-[A-Z0-9]+$/i, '');
  }

  isDeletedSku(sku: string) {
    return /~DEL-[A-Z0-9]+$/i.test(sku ?? '');
  }

  matrixValue(row: any, branchId: string) {
    return row.byBranch[branchId] ?? 0;
  }
}
