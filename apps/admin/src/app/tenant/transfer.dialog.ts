import { Component, OnInit, inject, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { Subject, debounceTime, distinctUntilChanged, firstValueFrom, switchMap, catchError, of } from 'rxjs';
import { KIT } from '../shared/kit';
import { Api } from '../core/api.service';
import { Notify } from '../core/notify.service';
import { Session } from '../core/session.service';
import { P } from '../core/models';

interface Item {
  variantId: string;
  label: string;
  quantity: number;
}

@Component({
  selector: 'jh-transfer-dialog',
  imports: [KIT],
  template: `
    <h2 mat-dialog-title>Stock transfer</h2>
    <mat-dialog-content>
      <div class="jh-form">
        <mat-form-field><mat-label>From branch (sends stock)</mat-label>
          <mat-select [(ngModel)]="fromBranchId">@for (b of branches(); track b.id) {<mat-option [value]="b.id" [disabled]="b.id === toBranchId">{{ b.name }}</mat-option>}</mat-select>
        </mat-form-field>
        <mat-form-field><mat-label>To branch (receives stock)</mat-label>
          <mat-select [(ngModel)]="toBranchId">@for (b of branches(); track b.id) {<mat-option [value]="b.id" [disabled]="b.id === fromBranchId">{{ b.name }}</mat-option>}</mat-select>
        </mat-form-field>
      </div>
      <div class="jh-section-title">Items</div>
      <div class="jh-row" style="flex-wrap:nowrap;align-items:flex-start">
        <mat-form-field style="flex:2"><mat-label>Search product</mat-label>
          <input matInput [matAutocomplete]="auto" (input)="search$.next($any($event.target).value)" />
          <mat-autocomplete #auto="matAutocomplete" (optionSelected)="pick($event.option.value)" [displayWith]="display">
            @for (p of results(); track p.id) {<mat-option [value]="p">{{ p.name }} · {{ p.code }}</mat-option>}
          </mat-autocomplete>
        </mat-form-field>
        <mat-form-field style="flex:1.4"><mat-label>Variant</mat-label>
          <mat-select [(ngModel)]="variantId" [disabled]="!variants().length">@for (v of variants(); track v.id) {<mat-option [value]="v.id">{{ v.title }} ({{ v.sku }})</mat-option>}</mat-select>
        </mat-form-field>
        <mat-form-field style="flex:.7"><mat-label>Qty</mat-label><input matInput type="number" min="1" [(ngModel)]="qty" /></mat-form-field>
        <button mat-stroked-button style="margin-top:8px" (click)="add()" [disabled]="!variantId || qty < 1">Add</button>
      </div>
      <table class="jh-table">
        @for (i of items(); track i.variantId) {
          <tr><td>{{ i.label }}</td><td class="jh-strong">× {{ i.quantity }}</td><td class="jh-right"><button mat-icon-button (click)="remove(i.variantId)"><mat-icon>close</mat-icon></button></td></tr>
        } @empty {
          <tr><td class="jh-muted">No items added yet.</td></tr>
        }
      </table>
      <mat-form-field class="jh-mt"><mat-label>Note</mat-label><input matInput [(ngModel)]="note" /></mat-form-field>
      @if (canDirect()) {
        <mat-checkbox [(ngModel)]="executeNow">Transfer immediately (I approve for the sending branch)</mat-checkbox>
      } @else {
        <p class="jh-subtle">The sending branch must approve this request before stock moves.</p>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Cancel</button>
      <button mat-flat-button (click)="submit()" [disabled]="busy() || !items().length || !fromBranchId || !toBranchId">{{ executeNow ? 'Transfer now' : 'Send request' }}</button>
    </mat-dialog-actions>
  `,
})
export class TransferDialog implements OnInit {
  data = inject<{ fromBranchId?: string; toBranchId?: string }>(MAT_DIALOG_DATA, { optional: true });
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
      const all = await firstValueFrom(this.api.get<any[]>('/api/admin/branches/options')).catch(() => own);
      this.branches.set(all);
    } else {
      this.branches.set(own.filter((b) => b.isActive !== false));
    }
    this.search$
      .pipe(
        debounceTime(250),
        distinctUntilChanged(),
        switchMap((q) => (q.length < 2 ? of({ items: [] }) : this.api.get('/api/admin/products', { search: q, pageSize: 10 }).pipe(catchError(() => of({ items: [] }))))),
      )
      .subscribe((r: any) => this.results.set(r.items));
  }

  display = (p: any) => (p ? `${p.name} · ${p.code}` : '');

  canDirect() {
    const ids = this.session.context()?.branchIds;
    return this.session.can(P.TRANSFER_APPROVE) && !!this.fromBranchId && (ids === null || ids === undefined || ids.includes(this.fromBranchId));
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
    this.items.update((list) => [...list.filter((i) => i.variantId !== v.id), { variantId: v.id, label: `${this.productName} · ${v.title} (${v.sku})`, quantity: Number(this.qty) }]);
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
      this.notify.success(r.status === 'COMPLETED' ? `Transfer ${r.reference} completed` : `Transfer ${r.reference} requested`);
      this.ref.close(r);
    } catch (e) {
      this.notify.error(e);
    } finally {
      this.busy.set(false);
    }
  }
}
