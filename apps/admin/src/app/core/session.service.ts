import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Api } from './api.service';
import { BranchRef, Me, TenantContextInfo } from './models';

const TENANT_KEY = 'jh.activeTenant';

@Injectable({ providedIn: 'root' })
export class Session {
  private api = inject(Api);
  private router = inject(Router);

  readonly me = signal<Me | null>(null);
  readonly loaded = signal(false);
  readonly activeTenantId = signal<string | null>(sessionStorage.getItem(TENANT_KEY));
  readonly context = signal<TenantContextInfo | null>(null);
  readonly branches = signal<BranchRef[]>([]);

  readonly user = computed(() => this.me()?.user ?? null);
  readonly isSuperAdmin = computed(() => !!this.me()?.user.isSuperAdmin);
  readonly isSupport = computed(() => !!this.context()?.isSupportAccess);
  readonly permissions = computed(() => new Set(this.context()?.permissions ?? []));
  readonly branchScoped = computed(() => this.context()?.branchIds != null);
  readonly activeBranches = computed(() => this.branches().filter((b) => b.isActive !== false));

  can(perm: string) {
    return this.permissions().has(perm);
  }

  async loadMe(): Promise<Me | null> {
    try {
      const me = await firstValueFrom(this.api.get<Me>('/api/auth/me'));
      this.me.set(me);
      if (!me.user.isSuperAdmin && me.memberships.length) {
        const keep = me.memberships.find((m) => m.tenantId === this.activeTenantId());
        if (!keep) this.setTenant(me.memberships[0]!.tenantId);
      }
      return me;
    } catch {
      this.me.set(null);
      return null;
    } finally {
      this.loaded.set(true);
    }
  }

  async ensureLoaded() {
    if (!this.loaded()) await this.loadMe();
    return this.me();
  }

  setTenant(id: string | null) {
    if (id) sessionStorage.setItem(TENANT_KEY, id);
    else sessionStorage.removeItem(TENANT_KEY);
    if (id !== this.activeTenantId()) {
      this.context.set(null);
      this.branches.set([]);
    }
    this.activeTenantId.set(id);
  }

  async loadContext(force = false) {
    if (this.context() && !force) return this.context();
    const ctx = await firstValueFrom(this.api.get<TenantContextInfo>('/api/admin/context'));
    this.context.set(ctx);
    if (ctx.tenantId !== this.activeTenantId()) {
      sessionStorage.setItem(TENANT_KEY, ctx.tenantId);
      this.activeTenantId.set(ctx.tenantId);
    }
    if (ctx.permissions.includes('branches.view')) {
      const branches = await firstValueFrom(this.api.get<BranchRef[]>('/api/admin/branches'));
      this.branches.set(branches);
    } else {
      const m = this.me()?.memberships.find((x) => x.tenantId === ctx.tenantId);
      this.branches.set(m?.branches ?? []);
    }
    return ctx;
  }

  async refreshBranches() {
    if (!this.can('branches.view')) return;
    this.branches.set(await firstValueFrom(this.api.get<BranchRef[]>('/api/admin/branches')));
  }

  async login(email: string, password: string, adminKey?: string, remember = true) {
    const me = await firstValueFrom(
      this.api.post<Me>('/api/auth/login', {
        email,
        password,
        remember,
        ...(adminKey ? { adminKey } : {}),
      }),
    );
    this.me.set(me);
    this.loaded.set(true);
    this.context.set(null);
    if (me.user.isSuperAdmin) this.setTenant(null);
    else if (me.memberships[0]) this.setTenant(me.memberships[0].tenantId);
    return me;
  }

  async logout() {
    try {
      await firstValueFrom(this.api.post('/api/auth/logout'));
    } catch {}
    this.clear();
    this.router.navigate(['/login']);
  }

  clear() {
    this.me.set(null);
    this.context.set(null);
    this.branches.set([]);
    this.setTenant(null);
    this.loaded.set(true);
  }

  homeUrl() {
    return this.isSuperAdmin() ? '/platform/dashboard' : '/app/dashboard';
  }

  openSupport(tenantId: string) {
    this.setTenant(tenantId);
    this.context.set(null);
    this.router.navigate(['/app/dashboard']);
  }

  exitSupport() {
    this.setTenant(null);
    this.router.navigate(['/platform/dashboard']);
  }
}
