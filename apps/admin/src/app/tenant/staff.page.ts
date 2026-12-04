import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { KIT } from '../shared/kit';
import { Api } from '../core/api.service';
import { Notify } from '../core/notify.service';
import { Session } from '../core/session.service';
import { Confirm } from '../shared/dialogs';
import { ROLE_LABELS } from '../core/models';

@Component({
  selector: 'jh-staff',
  imports: [KIT],
  template: `
    <div class="jh-page">
      <jh-page-header eyebrow="Business" title="Staff" subtitle="Give each person only the branches and actions they need. Staff accounts count towards your plan.">
        <button mat-flat-button (click)="startNew()"><mat-icon>person_add</mat-icon> Add staff</button>
      </jh-page-header>
      @if (editing()) {
        <div class="jh-card jh-mb">
          <div class="jh-card-title">{{ editingId() ? 'Edit staff member' : 'New staff member' }}</div>
          <form [formGroup]="form" (ngSubmit)="save()">
            <div class="jh-form">
              <mat-form-field><mat-label>Name</mat-label><input matInput formControlName="name" /></mat-form-field>
              <mat-form-field><mat-label>Email (login)</mat-label><input matInput formControlName="email" [readonly]="!!editingId()" /></mat-form-field>
              <mat-form-field><mat-label>Phone</mat-label><input matInput formControlName="phone" /></mat-form-field>
              <mat-form-field><mat-label>{{ editingId() ? 'New password (optional)' : 'Temporary password' }}</mat-label><input matInput formControlName="password" autocomplete="new-password" /><mat-hint>8+ characters with a letter and a number</mat-hint></mat-form-field>
              <mat-form-field><mat-label>Role</mat-label>
                <mat-select formControlName="role">
                  <mat-option value="CENTRAL_ADMIN">Central Admin — all branches</mat-option>
                  <mat-option value="BRANCH_MANAGER">Branch Manager — assigned branches</mat-option>
                  <mat-option value="BRANCH_STAFF">Branch Staff — view + granted actions</mat-option>
                </mat-select>
              </mat-form-field>
              <mat-form-field><mat-label>Branches</mat-label>
                <mat-select multiple formControlName="branchIds">@for (b of session.branches(); track b.id) {<mat-option [value]="b.id">{{ b.name }}</mat-option>}</mat-select>
                @if (scoped()) {<mat-hint>Required for branch roles</mat-hint>}
              </mat-form-field>
            </div>
            @if (catalog()) {
              <div class="jh-section-title">Default access for {{ roles[form.value.role!] }}</div>
              <div class="jh-row" style="gap:6px">@for (k of defaults(); track k) {<jh-chip [label]="label(k)" tone="neutral" />}</div>
              <div class="jh-section-title">Extra permissions</div>
              <div class="jh-grid jh-grid-3">
                @for (perm of grantable(); track perm.key) {
                  <mat-checkbox [checked]="extra().has(perm.key)" [disabled]="defaults().includes(perm.key)" (change)="toggle(perm.key, $event.checked)">{{ perm.label }}</mat-checkbox>
                }
              </div>
            }
            <div class="jh-row jh-mt"><span class="jh-spacer"></span><button mat-button type="button" (click)="editing.set(false)">Cancel</button><button mat-flat-button [disabled]="form.invalid || busy() || (scoped() && !form.value.branchIds?.length)">Save</button></div>
          </form>
        </div>
      }
      <div class="jh-card flush">
        @if (!list()) { <jh-loading /> } @else {
          <div class="jh-table-wrap"><table class="jh-table">
            <tr><th>Name</th><th>Role</th><th>Branches</th><th>Extra permissions</th><th>Last login</th><th>Status</th><th></th></tr>
            @for (s of list(); track s.membershipId) {
              <tr>
                <td><div class="jh-strong">{{ s.name }}</div><div class="jh-subtle">{{ s.email }}</div></td>
                <td>{{ roles[s.role] }}</td>
                <td>@if (s.role === 'OWNER' || s.role === 'CENTRAL_ADMIN') {<span class="jh-muted">All branches</span>} @else {@for (b of s.branches; track b.id) {<jh-chip [label]="b.name" />} }</td>
                <td>@for (x of s.extraPermissions; track x) {<jh-chip [label]="label(x)" tone="gold" />}</td>
                <td class="jh-muted">{{ s.lastLoginAt | ago }}</td>
                <td><jh-chip [status]="s.isActive ? 'ACTIVE' : 'INACTIVE'" /></td>
                <td class="jh-right jh-nowrap">@if (s.role !== 'OWNER') {
                  <button mat-icon-button (click)="edit(s)" matTooltip="Edit"><mat-icon>edit</mat-icon></button>
                  @if (s.userId !== session.user()?.id) {<button mat-icon-button (click)="setActive(s)" [matTooltip]="s.isActive ? 'Deactivate' : 'Activate'"><mat-icon>{{ s.isActive ? 'person_off' : 'person' }}</mat-icon></button>}
                }</td>
              </tr>
            }
          </table></div>
        }
      </div>
    </div>
  `,
})
export class StaffPage implements OnInit {
  private api = inject(Api);
  private notify = inject(Notify);
  private confirm = inject(Confirm);
  session = inject(Session);
  roles = ROLE_LABELS;
  list = signal<any[] | null>(null);
  catalog = signal<any>(null);
  editing = signal(false);
  editingId = signal<string | null>(null);
  busy = signal(false);
  extra = signal(new Set<string>());
  form = inject(FormBuilder).nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    email: ['', [Validators.required, Validators.email]],
    phone: ['', Validators.pattern(/^\+?[0-9 ()-]{7,20}$/)],
    password: [''],
    role: ['BRANCH_MANAGER' as 'CENTRAL_ADMIN' | 'BRANCH_MANAGER' | 'BRANCH_STAFF'],
    branchIds: [[] as string[]],
  });
  roleValue = signal('BRANCH_MANAGER');
  scoped = computed(() => this.roleValue() !== 'CENTRAL_ADMIN');
  defaults = computed<string[]>(() => this.catalog()?.roles.find((r: any) => r.role === this.roleValue())?.defaultPermissions ?? []);
  grantable = computed(() => (this.catalog()?.permissions ?? []).filter((p: any) => (this.scoped() ? p.grantableToBranchRoles : true)));

  ngOnInit() {
    this.load();
    this.form.controls.role.valueChanges.subscribe((r) => this.roleValue.set(r));
    firstValueFrom(this.api.get('/api/admin/staff/permission-catalog')).then((c) => this.catalog.set(c));
  }

  label(k: string) {
    return this.catalog()?.permissions.find((p: any) => p.key === k)?.label ?? k;
  }

  async load() {
    try {
      this.list.set(await firstValueFrom(this.api.get('/api/admin/staff')));
    } catch (e) {
      this.notify.error(e);
    }
  }

  startNew() {
    this.editingId.set(null);
    this.form.reset({ name: '', email: '', phone: '', password: '', role: 'BRANCH_MANAGER', branchIds: [] });
    this.form.controls.password.setValidators([Validators.required, Validators.minLength(8), Validators.pattern(/(?=.*[A-Za-z])(?=.*\d)/)]);
    this.form.controls.password.updateValueAndValidity();
    this.extra.set(new Set());
    this.editing.set(true);
  }

  edit(s: any) {
    this.editingId.set(s.membershipId);
    this.form.reset({ name: s.name, email: s.email, phone: s.phone ?? '', password: '', role: s.role, branchIds: s.branches.map((b: any) => b.id) });
    this.form.controls.password.setValidators([Validators.minLength(8), Validators.pattern(/(?=.*[A-Za-z])(?=.*\d)/)]);
    this.form.controls.password.updateValueAndValidity();
    this.extra.set(new Set(s.extraPermissions));
    this.editing.set(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  toggle(k: string, on: boolean) {
    const s = new Set(this.extra());
    if (on) s.add(k);
    else s.delete(k);
    this.extra.set(s);
  }

  async save() {
    this.busy.set(true);
    const v = this.form.getRawValue();
    const allowed = new Set(this.grantable().map((p: any) => p.key));
    const permissions = [...this.extra()].filter((k) => allowed.has(k) && !this.defaults().includes(k));
    const branchIds = v.role === 'CENTRAL_ADMIN' ? [] : v.branchIds;
    try {
      if (this.editingId()) {
        await firstValueFrom(this.api.patch(`/api/admin/staff/${this.editingId()}`, { name: v.name, phone: v.phone || null, role: v.role, branchIds, permissions, ...(v.password ? { password: v.password } : {}) }));
        this.notify.success('Staff member updated — they will need to sign in again');
      } else {
        await firstValueFrom(this.api.post('/api/admin/staff', { name: v.name, email: v.email, phone: v.phone || null, password: v.password, role: v.role, branchIds, permissions }));
        this.notify.success('Staff member added');
      }
      this.editing.set(false);
      this.load();
    } catch (e) {
      this.notify.error(e);
    } finally {
      this.busy.set(false);
    }
  }

  async setActive(s: any) {
    if (s.isActive && !(await this.confirm.ask({ title: `Deactivate ${s.name}?`, message: 'They are signed out immediately and can no longer sign in.', danger: true, confirmText: 'Deactivate' }))) return;
    try {
      await firstValueFrom(this.api.post(`/api/admin/staff/${s.membershipId}/status`, { isActive: !s.isActive }));
      this.notify.success(s.isActive ? 'Deactivated' : 'Activated');
      this.load();
    } catch (e) {
      this.notify.error(e);
    }
  }
}
