import { Component, inject, signal } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { KIT } from './kit';
import { Api } from '../core/api.service';
import { Notify } from '../core/notify.service';

export interface StockAdjustData {
  branchId: string;
  branchName: string;
  variantId: string;
  label: string;
  current: number;
}

@Component({
  selector: 'jh-stock-adjust',
  imports: [KIT],
  template: `
    <h2 mat-dialog-title>Adjust stock</h2>
    <mat-dialog-content>
      <p class="jh-muted">{{ data.label }} · <b>{{ data.branchName }}</b><br />Current quantity: <b>{{ data.current }}</b></p>
      <form [formGroup]="form" class="jh-stack">
        <mat-button-toggle-group formControlName="type">
          <mat-button-toggle value="INCREASE">Add</mat-button-toggle>
          <mat-button-toggle value="DECREASE">Remove</mat-button-toggle>
          <mat-button-toggle value="ADJUSTMENT">Set exact</mat-button-toggle>
        </mat-button-toggle-group>
        <mat-form-field><mat-label>{{ form.value.type === 'ADJUSTMENT' ? 'New quantity' : 'Quantity' }}</mat-label><input matInput type="number" formControlName="quantity" min="0" /></mat-form-field>
        <mat-form-field><mat-label>Reason</mat-label><input matInput formControlName="reason" placeholder="e.g. New stock received, sold at counter, stock count" /></mat-form-field>
        <div class="jh-muted">Result: <b>{{ preview() }}</b></div>
      </form>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Cancel</button>
      <button mat-flat-button (click)="save()" [disabled]="form.invalid || busy()">Save</button>
    </mat-dialog-actions>
  `,
})
export class StockAdjustDialog {
  data = inject<StockAdjustData>(MAT_DIALOG_DATA);
  private ref = inject(MatDialogRef<StockAdjustDialog>);
  private api = inject(Api);
  private notify = inject(Notify);
  busy = signal(false);
  form = inject(FormBuilder).nonNullable.group({ type: ['INCREASE' as 'INCREASE' | 'DECREASE' | 'ADJUSTMENT'], quantity: [1, [Validators.required, Validators.min(0)]], reason: [''] });

  preview() {
    const q = Number(this.form.value.quantity ?? 0);
    const t = this.form.value.type;
    return t === 'INCREASE' ? this.data.current + q : t === 'DECREASE' ? this.data.current - q : q;
  }

  async save() {
    this.busy.set(true);
    try {
      const v = this.form.getRawValue();
      const r = await firstValueFrom(
        this.api.post('/api/admin/inventory/adjust', { branchId: this.data.branchId, variantId: this.data.variantId, type: v.type, quantity: Number(v.quantity), reason: v.reason || null }),
      );
      this.notify.success(`Stock updated to ${r.quantity}`);
      this.ref.close(r);
    } catch (e) {
      this.notify.error(e);
    } finally {
      this.busy.set(false);
    }
  }
}
