import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { KIT } from '../shared/kit';
import { Api } from '../core/api.service';
import { Notify } from '../core/notify.service';
import { Session } from '../core/session.service';
import { Confirm } from '../shared/dialogs';
import { P } from '../core/models';

@Component({
  selector: 'jh-categories',
  imports: [KIT],
  template: `
    <div class="jh-page" style="max-width:1000px">
      <jh-page-header eyebrow="Catalogue" title="Categories" subtitle="Categories appear in the storefront navigation and filters." />
      @if (session.can(p.CATEGORIES_MANAGE)) {
        <div class="jh-card jh-mb">
          <div class="jh-card-title">{{ editingId() ? 'Edit category' : 'New category' }}</div>
          <form [formGroup]="form" (ngSubmit)="save()" class="jh-form">
            <mat-form-field><mat-label>Name</mat-label><input matInput formControlName="name" /></mat-form-field>
            <mat-form-field><mat-label>Parent category</mat-label>
              <mat-select formControlName="parentId"><mat-option [value]="null">None</mat-option>
                @for (c of list(); track c.id) {@if (c.id !== editingId()) {<mat-option [value]="c.id">{{ c.name }}</mat-option>}}
              </mat-select>
            </mat-form-field>
            <mat-form-field class="span-2"><mat-label>Description</mat-label><input matInput formControlName="description" /></mat-form-field>
            <mat-form-field><mat-label>Sort order</mat-label><input matInput type="number" formControlName="sortOrder" /></mat-form-field>
            <div class="jh-row"><mat-slide-toggle formControlName="isActive">Visible on storefront</mat-slide-toggle></div>
            <div class="span-2 jh-row"><span class="jh-spacer"></span>
              @if (editingId()) {<button mat-button type="button" (click)="reset()">Cancel</button>}
              <button mat-flat-button [disabled]="form.invalid">{{ editingId() ? 'Save' : 'Add category' }}</button>
            </div>
          </form>
        </div>
      }
      <div class="jh-card flush">
        @if (!list()) { <jh-loading /> } @else {
          <div class="jh-table-wrap"><table class="jh-table">
            <tr><th>Name</th><th>URL name</th><th>Products</th><th>Status</th><th></th></tr>
            @for (c of list(); track c.id) {
              <tr>
                <td class="jh-strong">@if (c.parentId) {<span class="jh-muted">↳ </span>}{{ c.name }}<div class="jh-subtle">{{ c.description }}</div></td>
                <td class="jh-mono">{{ c.slug }}</td>
                <td>{{ c.productCount }}</td>
                <td><jh-chip [status]="c.isActive ? 'ACTIVE' : 'HIDDEN'" /></td>
                <td class="jh-right">@if (session.can(p.CATEGORIES_MANAGE)) {
                  <button mat-icon-button (click)="edit(c)" matTooltip="Edit"><mat-icon>edit</mat-icon></button>
                  <button mat-icon-button (click)="remove(c)" matTooltip="Delete"><mat-icon>delete</mat-icon></button>
                }</td>
              </tr>
            } @empty {
              <tr><td colspan="5"><jh-empty icon="category" title="No categories yet" /></td></tr>
            }
          </table></div>
        }
      </div>
    </div>
  `,
})
export class CategoriesPage implements OnInit {
  private api = inject(Api);
  private notify = inject(Notify);
  private confirm = inject(Confirm);
  session = inject(Session);
  p = P;
  list = signal<any[] | null>(null);
  editingId = signal<string | null>(null);
  form = inject(FormBuilder).group({ name: ['', [Validators.required, Validators.minLength(2)]], parentId: [null as string | null], description: [''], sortOrder: [0], isActive: [true] });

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
    this.form.reset({ name: c.name, parentId: c.parentId, description: c.description ?? '', sortOrder: c.sortOrder, isActive: c.isActive });
  }
  reset() {
    this.editingId.set(null);
    this.form.reset({ name: '', parentId: null, description: '', sortOrder: 0, isActive: true });
  }
  async save() {
    const v = this.form.getRawValue();
    const body = { ...v, description: v.description || null, sortOrder: Number(v.sortOrder) };
    try {
      if (this.editingId()) await firstValueFrom(this.api.patch(`/api/admin/categories/${this.editingId()}`, body));
      else await firstValueFrom(this.api.post('/api/admin/categories', body));
      this.notify.success('Category saved');
      this.reset();
      this.load();
    } catch (e) {
      this.notify.error(e);
    }
  }
  async remove(c: any) {
    if (!(await this.confirm.ask({ title: `Delete ${c.name}?`, message: 'Categories with products cannot be deleted — move the products first.', danger: true, confirmText: 'Delete' }))) return;
    try {
      await firstValueFrom(this.api.delete(`/api/admin/categories/${c.id}`));
      this.notify.success('Category deleted');
      this.load();
    } catch (e) {
      this.notify.error(e);
    }
  }
}
