import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { KIT } from '../../shared/kit';
import { Api } from '../../core/api.service';
import { Notify } from '../../core/notify.service';
import { Session } from '../../core/session.service';
import { Confirm } from '../../shared/confirm-dialog/confirm.service';
import { P } from '../../core/models';

@Component({
  selector: 'jh-categories',
  imports: [KIT],
  templateUrl: './categories.page.html',
})
export class CategoriesPage implements OnInit {
  private api = inject(Api);
  private notify = inject(Notify);
  private confirm = inject(Confirm);
  session = inject(Session);
  p = P;
  list = signal<any[] | null>(null);
  editingId = signal<string | null>(null);
  form = inject(FormBuilder).group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    parentId: [null as string | null],
    description: [''],
    sortOrder: [0],
    isActive: [true],
  });

  ngOnInit() {
    this.load();
  }
  async load() {
    try {
      this.list.set(await firstValueFrom(this.api.get('/api/admin/categories')));
    } catch (e) {
      this.notify.error(e);
    }
  }
  edit(c: any) {
    this.editingId.set(c.id);
    this.form.reset({
      name: c.name,
      parentId: c.parentId,
      description: c.description ?? '',
      sortOrder: c.sortOrder,
      isActive: c.isActive,
    });
  }
  reset() {
    this.editingId.set(null);
    this.form.reset({ name: '', parentId: null, description: '', sortOrder: 0, isActive: true });
  }
  async save() {
    const v = this.form.getRawValue();
    const body = { ...v, description: v.description || null, sortOrder: Number(v.sortOrder) };
    try {
      if (this.editingId())
        await firstValueFrom(this.api.patch(`/api/admin/categories/${this.editingId()}`, body));
      else await firstValueFrom(this.api.post('/api/admin/categories', body));
      this.notify.success('Category saved');
      this.reset();
      this.load();
    } catch (e) {
      this.notify.error(e);
    }
  }
  async remove(c: any) {
    if (
      !(await this.confirm.ask({
        title: `Delete ${c.name}?`,
        message: 'Categories with products cannot be deleted — move the products first.',
        danger: true,
        confirmText: 'Delete',
      }))
    )
      return;
    try {
      await firstValueFrom(this.api.delete(`/api/admin/categories/${c.id}`));
      this.notify.success('Category deleted');
      this.load();
    } catch (e) {
      this.notify.error(e);
    }
  }
}
