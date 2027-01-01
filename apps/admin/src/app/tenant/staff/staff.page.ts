import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { KIT } from '../../shared/kit';
import { Api } from '../../core/api.service';
import { Notify } from '../../core/notify.service';
import { Session } from '../../core/session.service';
import { Confirm } from '../../shared/confirm-dialog/confirm.service';
import { ROLE_LABELS } from '../../core/models';

@Component({
  selector: 'jh-staff',
  imports: [KIT],
  templateUrl: './staff.page.html',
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
  defaults = computed<string[]>(
    () =>
      this.catalog()?.roles.find((r: any) => r.role === this.roleValue())?.defaultPermissions ?? [],
  );
  grantable = computed(() =>
    (this.catalog()?.permissions ?? []).filter((p: any) =>
      this.scoped() ? p.grantableToBranchRoles : true,
    ),
  );

  ngOnInit() {
    this.load();
    this.form.controls.role.valueChanges.subscribe((r) => this.roleValue.set(r));
    firstValueFrom(this.api.get('/api/admin/staff/permission-catalog')).then((c) =>
      this.catalog.set(c),
    );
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
    this.form.reset({
      name: '',
      email: '',
      phone: '',
      password: '',
      role: 'BRANCH_MANAGER',
      branchIds: [],
    });
    this.form.controls.password.setValidators([
      Validators.required,
      Validators.minLength(8),
      Validators.pattern(/(?=.*[A-Za-z])(?=.*\d)/),
    ]);
    this.form.controls.password.updateValueAndValidity();
    this.extra.set(new Set());
    this.editing.set(true);
  }

  edit(s: any) {
    this.editingId.set(s.membershipId);
    this.form.reset({
      name: s.name,
      email: s.email,
      phone: s.phone ?? '',
      password: '',
      role: s.role,
      branchIds: s.branches.map((b: any) => b.id),
    });
    this.form.controls.password.setValidators([
      Validators.minLength(8),
      Validators.pattern(/(?=.*[A-Za-z])(?=.*\d)/),
    ]);
    this.form.controls.password.updateValueAndValidity();
    this.extra.set(new Set(s.extraPermissions));
    this.editing.set(true);
    (document.querySelector('.shell main') ?? window).scrollTo({ top: 0, behavior: 'smooth' });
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
    const permissions = [...this.extra()].filter(
      (k) => allowed.has(k) && !this.defaults().includes(k),
    );
    const branchIds = v.role === 'CENTRAL_ADMIN' ? [] : v.branchIds;
    try {
      if (this.editingId()) {
        await firstValueFrom(
          this.api.patch(`/api/admin/staff/${this.editingId()}`, {
            name: v.name,
            phone: v.phone || null,
            role: v.role,
            branchIds,
            permissions,
            ...(v.password ? { password: v.password } : {}),
          }),
        );
        this.notify.success('Staff member updated — they will need to sign in again');
      } else {
        await firstValueFrom(
          this.api.post('/api/admin/staff', {
            name: v.name,
            email: v.email,
            phone: v.phone || null,
            password: v.password,
            role: v.role,
            branchIds,
            permissions,
          }),
        );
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
    if (
      s.isActive &&
      !(await this.confirm.ask({
        title: `Deactivate ${s.name}?`,
        message: 'They are signed out immediately and can no longer sign in.',
        danger: true,
        confirmText: 'Deactivate',
      }))
    )
      return;
    try {
      await firstValueFrom(
        this.api.post(`/api/admin/staff/${s.membershipId}/status`, { isActive: !s.isActive }),
      );
      this.notify.success(s.isActive ? 'Deactivated' : 'Activated');
      this.load();
    } catch (e) {
      this.notify.error(e);
    }
  }
}
