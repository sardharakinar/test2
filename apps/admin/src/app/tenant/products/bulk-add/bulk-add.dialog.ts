import { Component, OnDestroy, computed, inject, signal } from '@angular/core';
import { MatDialogRef } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { KIT } from '../../../shared/kit';
import { Api } from '../../../core/api.service';
import { Notify, errorCode, errorMessage } from '../../../core/notify.service';
import { Session } from '../../../core/session.service';
import { P } from '../../../core/models';
import { Uploader } from '../../../shared/upload.service';

export const BULK_ADD_MAX = 10;
const MAX_BYTES = 10 * 1024 * 1024;
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];

type ItemState = 'ready' | 'saving' | 'done' | 'error';

export interface BulkAddItem {
  key: number;
  file: File;
  preview: string;
  price: number | null;
  stock: number | null;
  state: ItemState;
  error?: string;
  productId?: string;
  code?: string;
  visibilitySet?: boolean;
}

export interface BulkAddResult {
  added: number;
}

@Component({
  selector: 'jh-bulk-add-dialog',
  imports: [KIT],
  templateUrl: './bulk-add.dialog.html',
  styleUrl: './bulk-add.dialog.scss',
})
export class BulkAddDialog implements OnDestroy {
  private ref = inject(MatDialogRef<BulkAddDialog, BulkAddResult>);
  private api = inject(Api);
  private notify = inject(Notify);
  private uploader = inject(Uploader);
  session = inject(Session);

  readonly max = BULK_ADD_MAX;
  readonly accept = IMAGE_TYPES.join(',');
  readonly canPublish = this.session.can(P.PRODUCTS_PUBLISH);
  readonly branches = this.session.activeBranches;

  items = signal<BulkAddItem[]>([]);
  branchIds = signal<string[]>(this.defaultBranches());
  busy = signal(false);
  dragging = signal(false);
  private nextKey = 0;

  pending = computed(() => this.items().filter((i) => i.state !== 'done'));
  doneCount = computed(() => this.items().filter((i) => i.state === 'done').length);
  allValid = computed(
    () =>
      this.branchIds().length > 0 &&
      this.pending().length > 0 &&
      this.pending().every((i) => this.isValid(i)),
  );
  allBranchesSelected = computed(() => this.branchIds().length === this.branches().length);
  branchSummary = computed(() => {
    const ids = this.branchIds();
    if (!ids.length) return '';
    if (this.allBranchesSelected()) return 'All branches';
    return this.branches()
      .filter((b) => ids.includes(b.id))
      .map((b) => b.name)
      .join(', ');
  });
  progress = computed(() => {
    const total = this.items().length;
    return total ? Math.round((this.doneCount() / total) * 100) : 0;
  });

  ngOnDestroy() {
    for (const i of this.items()) URL.revokeObjectURL(i.preview);
  }

  private defaultBranches() {
    const list = this.session.activeBranches();
    const first = list.find((b) => b.isPrimary) ?? list[0];
    return first ? [first.id] : [];
  }

  setBranches(ids: string[]) {
    if (ids.includes('__all')) {
      this.branchIds.set(this.allBranchesSelected() ? [] : this.branches().map((b) => b.id));
      return;
    }
    this.branchIds.set(ids);
  }

  onPick(ev: Event) {
    const input = ev.target as HTMLInputElement;
    this.addFiles(Array.from(input.files ?? []));
    input.value = '';
  }

  onDrop(ev: DragEvent) {
    ev.preventDefault();
    this.dragging.set(false);
    if (this.busy()) return;
    this.addFiles(Array.from(ev.dataTransfer?.files ?? []));
  }

  onDragOver(ev: DragEvent) {
    ev.preventDefault();
    if (!this.busy()) this.dragging.set(true);
  }

  private addFiles(files: File[]) {
    const room = this.max - this.items().length;
    if (room <= 0) {
      this.notify.info(`You can add up to ${this.max} images at a time.`);
      return;
    }
    const skipped: string[] = [];
    const accepted: BulkAddItem[] = [];
    for (const file of files) {
      if (!IMAGE_TYPES.includes(file.type)) {
        skipped.push(`${file.name} is not a JPG, PNG, WebP or AVIF image`);
        continue;
      }
      if (file.size > MAX_BYTES) {
        skipped.push(`${file.name} is larger than 10 MB`);
        continue;
      }
      if (accepted.length >= room) {
        skipped.push(`only ${this.max} images can be added at a time`);
        break;
      }
      accepted.push({
        key: this.nextKey++,
        file,
        preview: URL.createObjectURL(file),
        price: null,
        stock: null,
        state: 'ready',
      });
    }
    if (accepted.length) this.items.update((list) => [...list, ...accepted]);
    if (skipped.length) this.notify.info(`Skipped: ${[...new Set(skipped)].join('; ')}.`);
  }

  remove(item: BulkAddItem) {
    URL.revokeObjectURL(item.preview);
    this.items.update((list) => list.filter((i) => i.key !== item.key));
  }

  setPrice(item: BulkAddItem, value: string) {
    this.patch(item.key, { price: value === '' ? null : Number(value) });
  }

  setStock(item: BulkAddItem, value: string) {
    this.patch(item.key, { stock: value === '' ? null : Number(value) });
  }

  isValid(item: BulkAddItem) {
    return (
      item.price !== null &&
      Number.isFinite(item.price) &&
      item.price > 0 &&
      item.stock !== null &&
      Number.isInteger(item.stock) &&
      item.stock >= 0
    );
  }

  private patch(key: number, change: Partial<BulkAddItem>) {
    this.items.update((list) => list.map((i) => (i.key === key ? { ...i, ...change } : i)));
  }

  private newCode() {
    const d = new Date();
    const ymd =
      `${d.getFullYear() % 100}`.padStart(2, '0') +
      `${d.getMonth() + 1}`.padStart(2, '0') +
      `${d.getDate()}`.padStart(2, '0');
    const rand = Math.random().toString(36).slice(2, 6).toUpperCase().padEnd(4, '0');
    return `B${ymd}-${rand}`;
  }

  private async createProduct(item: BulkAddItem) {
    for (let attempt = 0; attempt < 3; attempt++) {
      const code = this.newCode();
      try {
        const created = await firstValueFrom(
          this.api.post<{ id: string }>('/api/admin/products', {
            code,
            name: `Design ${code}`,
            basePrice: item.price,
            status: this.canPublish ? 'PUBLISHED' : 'DRAFT',
            initialStock: this.branchIds().map((branchId) => ({
              branchId,
              sku: code,
              quantity: item.stock,
            })),
          }),
        );
        return { id: created.id, code };
      } catch (e) {
        if (errorCode(e) === 'DUPLICATE_CODE' && attempt < 2) continue;
        throw e;
      }
    }
    throw new Error('Could not create a unique product code.');
  }

  private async limitToBranches(productId: string) {
    const selected = this.branchIds();
    const hidden = this.branches().filter((b) => !selected.includes(b.id));
    if (!hidden.length) return;
    await firstValueFrom(
      this.api.put(`/api/admin/products/${productId}/branch-visibility`, {
        settings: this.branches().map((b) => ({
          branchId: b.id,
          isVisible: selected.includes(b.id),
        })),
      }),
    );
  }

  async save() {
    if (!this.allValid() || this.busy()) return;
    this.busy.set(true);
    try {
      for (const item of this.pending()) {
        this.patch(item.key, { state: 'saving', error: undefined });
        try {
          let { productId, code } = item;
          if (!productId) {
            const created = await this.createProduct(item);
            productId = created.id;
            code = created.code;
            this.patch(item.key, { productId, code });
          }
          if (!this.items().find((i) => i.key === item.key)?.visibilitySet) {
            await this.limitToBranches(productId);
            this.patch(item.key, { visibilitySet: true });
          }
          await this.uploader.upload(item.file, { purpose: 'PRODUCT', productId });
          this.patch(item.key, { state: 'done' });
        } catch (e) {
          const prefix = this.items().find((i) => i.key === item.key)?.productId
            ? 'Product saved, but the image did not upload: '
            : '';
          this.patch(item.key, { state: 'error', error: prefix + errorMessage(e) });
          if (errorCode(e) === 'PLAN_LIMIT_REACHED' || errorCode(e) === 'SUBSCRIPTION_INACTIVE') {
            this.notify.error(e);
            break;
          }
        }
      }
    } finally {
      this.busy.set(false);
    }
    const added = this.doneCount();
    if (!this.pending().length) {
      this.notify.success(`${added} product${added === 1 ? '' : 's'} added`);
      this.ref.close({ added });
    } else if (added) {
      this.notify.info(`${added} added. Fix the ones marked in red and click Add again.`);
    }
  }

  close() {
    this.ref.close({ added: this.doneCount() });
  }
}
