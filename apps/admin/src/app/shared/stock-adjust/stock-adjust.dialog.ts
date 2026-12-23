import { Component, inject, signal } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { KIT } from '../kit';
import { Api } from '../../core/api.service';
import { Notify } from '../../core/notify.service';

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
  templateUrl: './stock-adjust.dialog.html',
})
export class StockAdjustDialog {
  data = inject<StockAdjustData>(MAT_DIALOG_DATA);
  private ref = inject(MatDialogRef<StockAdjustDialog>);
  private api = inject(Api);
  private notify = inject(Notify);
  busy = signal(false);
  form = inject(FormBuilder).nonNullable.group({
    type: ['INCREASE' as 'INCREASE' | 'DECREASE' | 'ADJUSTMENT'],
    quantity: [1, [Validators.required, Validators.min(0)]],
    reason: [''],
  });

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
        this.api.post('/api/admin/inventory/adjust', {
          branchId: this.data.branchId,
          variantId: this.data.variantId,
          type: v.type,
          quantity: Number(v.quantity),
          reason: v.reason || null,
        }),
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
