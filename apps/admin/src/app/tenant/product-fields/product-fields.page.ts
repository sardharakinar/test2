import { Component, OnInit, inject, signal } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { KIT } from '../../shared/kit';
import { Api } from '../../core/api.service';
import { Notify } from '../../core/notify.service';
import { Session } from '../../core/session.service';
import { Confirm } from '../../shared/confirm-dialog/confirm.service';
import { P } from '../../core/models';
import { ProductFieldDialog } from './product-field.dialog';

@Component({
  selector: 'jh-product-fields',
  imports: [KIT],
  templateUrl: './product-fields.page.html',
  styleUrl: './product-fields.page.scss',
})
export class ProductFieldsPage implements OnInit {
  private api = inject(Api);
  private notify = inject(Notify);
  private confirm = inject(Confirm);
  private dialog = inject(MatDialog);
  session = inject(Session);
  p = P;
  list = signal<any[] | null>(null);
  typeName: Record<string, string> = { TEXT: 'Text', NUMBER: 'Number', DROPDOWN: 'Dropdown' };
  typeIcon: Record<string, string> = { TEXT: 'short_text', NUMBER: 'pin', DROPDOWN: 'list' };

  ngOnInit() {
    this.load();
  }

  async load() {
    try {
      this.list.set(await firstValueFrom(this.api.get('/api/admin/product-fields')));
    } catch (e) {
      this.notify.error(e);
    }
  }

  canManage() {
    return this.session.can(P.CATEGORIES_MANAGE);
  }

  activeOptions(f: any) {
    return (f.options ?? []).filter((o: any) => o.isActive);
  }

  offCount(f: any) {
    return (f.options ?? []).filter((o: any) => !o.isActive).length;
  }

  async open(field?: any) {
    const r = await firstValueFrom(
      this.dialog
        .open(ProductFieldDialog, { width: '620px', maxWidth: '94vw', data: field ?? null, autoFocus: false })
        .afterClosed(),
    );
    if (r) this.load();
  }

  async move(i: number, dir: -1 | 1) {
    const list = [...(this.list() ?? [])];
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    this.list.set(list);
    try {
      this.list.set(
        await firstValueFrom(
          this.api.post('/api/admin/product-fields/reorder', { ids: list.map((f) => f.id) }),
        ),
      );
    } catch (e) {
      this.notify.error(e);
      this.load();
    }
  }

  async toggle(f: any) {
    try {
      await firstValueFrom(
        this.api.patch(`/api/admin/product-fields/${f.id}`, { isActive: !f.isActive }),
      );
      this.notify.success(f.isActive ? `${f.label} switched off` : `${f.label} switched on`);
      this.load();
    } catch (e) {
      this.notify.error(e);
    }
  }

  async remove(f: any) {
    if (
      !(await this.confirm.ask({
        title: `Delete ${f.label}?`,
        message: 'The field and its options are removed. Fields used by products cannot be deleted — switch them off instead.',
        danger: true,
        confirmText: 'Delete',
      }))
    )
      return;
    try {
      await firstValueFrom(this.api.delete(`/api/admin/product-fields/${f.id}`));
      this.notify.success('Field deleted');
      this.load();
    } catch (e) {
      this.notify.error(e);
    }
  }
}
