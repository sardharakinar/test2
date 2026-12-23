import { Component, OnInit, inject, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import {
  Subject,
  debounceTime,
  distinctUntilChanged,
  firstValueFrom,
  switchMap,
  catchError,
  of,
} from 'rxjs';
import { KIT } from '../../shared/kit';
import { Api } from '../../core/api.service';
import { Notify } from '../../core/notify.service';
import { Session } from '../../core/session.service';
import { P } from '../../core/models';

interface Item {
  variantId: string;
  label: string;
  quantity: number;
}

@Component({
  selector: 'jh-transfer-dialog',
  imports: [KIT],
  templateUrl: './transfer.dialog.html',
})
export class TransferDialog implements OnInit {
  data = inject<{ fromBranchId?: string; toBranchId?: string }>(MAT_DIALOG_DATA, {
    optional: true,
  });
  private ref = inject(MatDialogRef<TransferDialog>);
  private api = inject(Api);
  private notify = inject(Notify);
  private session = inject(Session);
  branches = signal<{ id: string; name: string }[]>([]);
  results = signal<any[]>([]);
  variants = signal<any[]>([]);
  items = signal<Item[]>([]);
  busy = signal(false);
  search$ = new Subject<string>();
  fromBranchId = this.data?.fromBranchId ?? '';
  toBranchId = this.data?.toBranchId ?? '';
  variantId = '';
  productName = '';
  qty = 1;
  note = '';
  executeNow = false;

  async ngOnInit() {
    const own = this.session.branches();
    if (this.session.branchScoped()) {
      const all = await firstValueFrom(this.api.get<any[]>('/api/admin/branches/options')).catch(
        () => own,
      );
      this.branches.set(all);
    } else {
      this.branches.set(own.filter((b) => b.isActive !== false));
    }
    this.search$
      .pipe(
        debounceTime(250),
        distinctUntilChanged(),
        switchMap((q) =>
          q.length < 2
            ? of({ items: [] })
            : this.api
                .get('/api/admin/products', { search: q, pageSize: 10 })
                .pipe(catchError(() => of({ items: [] }))),
        ),
      )
      .subscribe((r: any) => this.results.set(r.items));
  }

  display = (p: any) => (p ? `${p.name} · ${p.code}` : '');

  canDirect() {
    const ids = this.session.context()?.branchIds;
    return (
      this.session.can(P.TRANSFER_APPROVE) &&
      !!this.fromBranchId &&
      (ids === null || ids === undefined || ids.includes(this.fromBranchId))
    );
  }

  async pick(p: any) {
    this.productName = p.name;
    const d = await firstValueFrom(this.api.get(`/api/admin/products/${p.id}`));
    const active = d.variants.filter((v: any) => v.isActive);
    this.variants.set(active);
    this.variantId = active[0]?.id ?? '';
  }

  add() {
    const v = this.variants().find((x) => x.id === this.variantId);
    if (!v) return;
    this.items.update((list) => [
      ...list.filter((i) => i.variantId !== v.id),
      {
        variantId: v.id,
        label: `${this.productName} · ${v.title} (${v.sku})`,
        quantity: Number(this.qty),
      },
    ]);
    this.qty = 1;
  }

  remove(id: string) {
    this.items.update((l) => l.filter((i) => i.variantId !== id));
  }

  async submit() {
    this.busy.set(true);
    try {
      const r = await firstValueFrom(
        this.api.post('/api/admin/transfers', {
          fromBranchId: this.fromBranchId,
          toBranchId: this.toBranchId,
          items: this.items().map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
          note: this.note || null,
          executeNow: this.executeNow && this.canDirect(),
        }),
      );
      this.notify.success(
        r.status === 'COMPLETED'
          ? `Transfer ${r.reference} completed`
          : `Transfer ${r.reference} requested`,
      );
      this.ref.close(r);
    } catch (e) {
      this.notify.error(e);
    } finally {
      this.busy.set(false);
    }
  }
}
