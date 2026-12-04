import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FormBuilder, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { KIT } from '../kit';
import { Api } from '../../core/api.service';
import { Notify } from '../../core/notify.service';
import { Session } from '../../core/session.service';

@Component({
  selector: 'jh-domains',
  imports: [KIT],
  template: `
    <div class="jh-page">
      <jh-page-header [eyebrow]="platform ? 'Platform' : 'Website'" title="Domains" [subtitle]="platform ? 'All wholesaler website domains, their verification and connection status.' : 'Connect your own website address (for example yourbrand.com) to your storefront.'">
        <button mat-flat-button (click)="adding.set(!adding())"><mat-icon>add</mat-icon> Add domain</button>
      </jh-page-header>

      @if (adding()) {
        <div class="jh-card jh-mb">
          <div class="jh-card-title">Add a domain</div>
          <form [formGroup]="form" (ngSubmit)="add()" class="jh-form">
            @if (platform) {
              <mat-form-field class="span-2"><mat-label>Wholesaler</mat-label>
                <mat-select formControlName="tenantId">
                  @for (t of tenants(); track t.id) {<mat-option [value]="t.id">{{ t.name }} ({{ t.slug }})</mat-option>}
                </mat-select>
              </mat-form-field>
            }
            <mat-form-field><mat-label>Domain name</mat-label><input matInput formControlName="hostname" placeholder="suranajewellery.com" /><mat-hint>Without http:// — we handle www automatically for root domains</mat-hint></mat-form-field>
            <mat-form-field><mat-label>Domain type</mat-label>
              <mat-select formControlName="domainType">
                <mat-option value="ROOT">Root domain (yourbrand.com)</mat-option>
                <mat-option value="SUBDOMAIN">Subdomain (shop.yourbrand.com)</mat-option>
              </mat-select>
            </mat-form-field>
            <mat-form-field class="span-2"><mat-label>Description (optional)</mat-label><input matInput formControlName="description" /></mat-form-field>
            <div class="span-2 jh-row">
              <mat-checkbox formControlName="isPrimary">Make this the primary domain</mat-checkbox>
              <span class="jh-spacer"></span>
              <button mat-button type="button" (click)="adding.set(false)">Cancel</button>
              <button mat-flat-button [disabled]="form.invalid || busy()">Add and show DNS setup</button>
            </div>
          </form>
        </div>
      }

      @if (platform) {
        <div class="jh-filters">
          <mat-form-field><mat-label>Search hostname</mat-label><input matInput [(ngModel)]="search" (keyup.enter)="load()" /></mat-form-field>
          <mat-form-field><mat-label>Wholesaler</mat-label>
            <mat-select [(ngModel)]="tenantFilter" (selectionChange)="load()">
              <mat-option [value]="''">All</mat-option>
              @for (t of tenants(); track t.id) {<mat-option [value]="t.id">{{ t.name }}</mat-option>}
            </mat-select>
          </mat-form-field>
          <mat-form-field><mat-label>Status</mat-label>
            <mat-select [(ngModel)]="statusFilter" (selectionChange)="load()">
              <mat-option [value]="''">All</mat-option>
              @for (s of statuses; track s) {<mat-option [value]="s">{{ s | label }}</mat-option>}
            </mat-select>
          </mat-form-field>
        </div>
      }

      <div class="jh-card flush">
        @if (loading()) {<mat-progress-bar mode="indeterminate" />}
        @if (domains(); as list) {
          @if (list.length === 0) {
            <jh-empty icon="language" title="No domains yet" text="Add a domain you own. We will show the exact DNS records to add at your domain registrar." />
          } @else {
            <div class="jh-table-wrap"><table class="jh-table">
              <tr><th>Domain</th>@if (platform) {<th>Wholesaler</th>}<th>Status</th><th>HTTPS</th><th>Last checked</th><th></th></tr>
              @for (d of list; track d.id) {
                <tr class="clickable" (click)="open(d.id)">
                  <td>
                    <div class="jh-mono jh-strong">{{ d.hostname }}</div>
                    <div class="jh-row" style="gap:6px;margin-top:4px">
                      @if (d.isPrimary) {<jh-chip label="Primary" tone="gold" />}
                      @if (d.isLocalDemo) {<jh-chip label="Local demo — not publicly verified" tone="info" />}
                      <span class="jh-subtle">{{ d.domainType === 'ROOT' ? 'Root domain' : 'Subdomain' }}</span>
                    </div>
                  </td>
                  @if (platform) {<td>{{ d.tenant?.name }} @if (d.tenant?.status !== 'ACTIVE') {<jh-chip [status]="d.tenant?.status" />}</td>}
                  <td><jh-chip [status]="d.status" [label]="d.statusLabel" /></td>
                  <td>{{ sslLabel(d.sslStatus) }}</td>
                  <td class="jh-muted">{{ d.lastCheckedAt | ago }}</td>
                  <td class="jh-right"><mat-icon class="jh-muted">chevron_right</mat-icon></td>
                </tr>
              }
            </table></div>
          }
        }
      </div>
    </div>
  `,
})
export class DomainsPage implements OnInit {
  private api = inject(Api);
  private notify = inject(Notify);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private session = inject(Session);
  platform = this.route.snapshot.data['mode'] === 'platform';
  domains = signal<any[] | null>(null);
  tenants = signal<any[]>([]);
  loading = signal(false);
  adding = signal(!!this.route.snapshot.queryParamMap.get('add'));
  busy = signal(false);
  search = '';
  tenantFilter = this.route.snapshot.queryParamMap.get('tenantId') ?? '';
  statusFilter = '';
  statuses = ['PENDING_SETUP', 'PENDING_VERIFICATION', 'VERIFICATION_FAILED', 'VERIFIED', 'CONNECTING', 'SSL_PENDING', 'ACTIVE', 'SUSPENDED', 'UNAVAILABLE'];
  form = inject(FormBuilder).nonNullable.group({
    tenantId: [this.route.snapshot.queryParamMap.get('tenantId') ?? ''],
    hostname: ['', [Validators.required, Validators.minLength(3)]],
    domainType: ['ROOT' as 'ROOT' | 'SUBDOMAIN'],
    description: [''],
    isPrimary: [false],
  });
  base = computed(() => (this.platform ? '/platform/domains' : '/app/domains'));

  async ngOnInit() {
    if (this.platform) {
      this.form.controls.tenantId.addValidators(Validators.required);
      const r = await firstValueFrom(this.api.get('/api/admin/platform/tenants', { pageSize: 100 }));
      this.tenants.set(r.items);
    }
    this.load();
  }

  tenantId() {
    return this.platform ? this.form.value.tenantId! : this.session.context()!.tenantId;
  }

  async load() {
    this.loading.set(true);
    try {
      const list = this.platform
        ? await firstValueFrom(this.api.get<any[]>('/api/admin/domains', { tenantId: this.tenantFilter, status: this.statusFilter, search: this.search }))
        : await firstValueFrom(this.api.get<any[]>(`/api/admin/tenants/${this.session.context()!.tenantId}/domains`));
      this.domains.set(list);
    } catch (e) {
      this.notify.error(e);
    } finally {
      this.loading.set(false);
    }
  }

  async add() {
    this.busy.set(true);
    try {
      const v = this.form.getRawValue();
      const d = await firstValueFrom(
        this.api.post(`/api/admin/tenants/${this.tenantId()}/domains`, { hostname: v.hostname, domainType: v.domainType, isPrimary: v.isPrimary, ...(v.description ? { description: v.description } : {}) }),
      );
      this.notify.success(`${d.hostname} added — follow the DNS setup steps`);
      this.router.navigate([this.base(), d.id]);
    } catch (e) {
      this.notify.error(e);
    } finally {
      this.busy.set(false);
    }
  }

  open(id: string) {
    this.router.navigate([this.base(), id]);
  }

  sslLabel(s: string) {
    return s === 'ACTIVE' ? 'Secured' : s === 'NOT_APPLICABLE_LOCAL' ? 'Not applicable (local)' : 'Pending';
  }
}
