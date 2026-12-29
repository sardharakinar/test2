import { Component, computed, inject, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { KIT } from '../../shared/kit';
import { Api } from '../../core/api.service';
import { Notify } from '../../core/notify.service';

type FieldType = 'TEXT' | 'NUMBER' | 'DROPDOWN';

interface OptionRow {
  id?: string;
  label: string;
  isActive: boolean;
  productCount: number;
}

@Component({
  selector: 'jh-product-field-dialog',
  imports: [KIT],
  templateUrl: './product-field.dialog.html',
  styleUrl: './product-field.dialog.scss',
})
export class ProductFieldDialog {
  private field = inject<any>(MAT_DIALOG_DATA);
  private ref = inject(MatDialogRef<ProductFieldDialog>);
  private api = inject(Api);
  private notify = inject(Notify);

  isEdit = !!this.field?.id;
  used = this.field?.productCount ?? 0;
  busy = signal(false);
  label = signal<string>(this.field?.label ?? '');
  type = signal<FieldType>(this.field?.type ?? 'DROPDOWN');
  unit = signal<string>(this.field?.unit ?? '');
  isRequired = signal<boolean>(this.field?.isRequired ?? false);
  showOnStorefront = signal<boolean>(this.field?.showOnStorefront ?? true);
  isActive = signal<boolean>(this.field?.isActive ?? true);
  options = signal<OptionRow[]>(
    (this.field?.options ?? []).map((o: any) => ({
      id: o.id,
      label: o.label,
      isActive: o.isActive,
      productCount: o.productCount ?? 0,
    })),
  );
  newOption = signal('');

  typeLocked = computed(() => this.isEdit && this.used > 0);
  duplicate = computed(() => {
    const seen = new Set<string>();
    for (const o of this.options()) {
      const k = o.label.trim().toLowerCase();
      if (!k) continue;
      if (seen.has(k)) return o.label.trim();
      seen.add(k);
    }
    return null;
  });
  error = computed(() => {
    const l = this.label().trim();
    if (l.length < 2) return 'Enter a field name (at least 2 letters).';
    if (this.type() === 'DROPDOWN') {
      if (!this.options().some((o) => o.label.trim())) return 'Add at least one option.';
      if (this.options().some((o) => !o.label.trim())) return 'An option name is empty.';
      if (this.duplicate()) return `"${this.duplicate()}" is added twice.`;
    }
    return null;
  });

  addOption() {
    const parts = this.newOption()
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!parts.length) return;
    const have = new Set(this.options().map((o) => o.label.trim().toLowerCase()));
    const fresh = parts.filter((p) => {
      const k = p.toLowerCase();
      if (have.has(k)) return false;
      have.add(k);
      return true;
    });
    this.options.update((list) => [
      ...list,
      ...fresh.map((label) => ({ label, isActive: true, productCount: 0 })),
    ]);
    if (fresh.length < parts.length) this.notify.info('Options that already exist were skipped');
    this.newOption.set('');
  }

  setOption(i: number, patch: Partial<OptionRow>) {
    this.options.update((list) => list.map((o, k) => (k === i ? { ...o, ...patch } : o)));
  }

  moveOption(i: number, dir: -1 | 1) {
    const j = i + dir;
    this.options.update((list) => {
      if (j < 0 || j >= list.length) return list;
      const copy = [...list];
      [copy[i], copy[j]] = [copy[j], copy[i]];
      return copy;
    });
  }

  removeOption(i: number) {
    this.options.update((list) => list.filter((_, k) => k !== i));
  }

  async save() {
    if (this.error()) return;
    const type = this.type();
    const body: Record<string, unknown> = {
      label: this.label().trim(),
      type,
      unit: type === 'NUMBER' ? this.unit().trim() || null : null,
      isRequired: this.isRequired(),
      showOnStorefront: this.showOnStorefront(),
      isActive: this.isActive(),
    };
    if (type === 'DROPDOWN')
      body['options'] = this.options().map((o) => ({
        ...(o.id ? { id: o.id } : {}),
        label: o.label.trim(),
        isActive: o.isActive,
      }));
    else if (!this.isEdit) body['options'] = [];
    this.busy.set(true);
    try {
      const r = this.isEdit
        ? await firstValueFrom(this.api.patch(`/api/admin/product-fields/${this.field.id}`, body))
        : await firstValueFrom(this.api.post('/api/admin/product-fields', body));
      this.notify.success(this.isEdit ? 'Field saved' : 'Field added');
      this.ref.close(r);
    } catch (e) {
      this.notify.error(e);
    } finally {
      this.busy.set(false);
    }
  }
}
