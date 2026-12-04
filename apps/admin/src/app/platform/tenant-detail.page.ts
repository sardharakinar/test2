import { Component, OnInit, inject, input, signal } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { KIT } from '../shared/kit';
import { Api } from '../core/api.service';
import { Notify } from '../core/notify.service';
import { Session } from '../core/session.service';
import { Confirm } from '../shared/dialogs';
import { ROLE_LABELS } from '../core/models';

@Component({
  selector: 'jh-tenant-detail',
  imports: [KIT],
  template: `
    <div class="jh-page">
      @if (!t()) {
        <jh-loading />
      } @else {
        <jh-page-header eyebrow="Wholesaler" [title]="t().name" [subtitle]="'/store/' + t().slug + (t().city ? ' · ' + t().city : '')">
          <jh-chip [status]="t().status" />
          <a mat-stroked-button [href]="t().storefrontUrl" target="_blank" rel="noopener"><mat-icon>open_in_new</mat-icon> Storefront</a>
          <button mat-stroked-button (click)="session.openSupport(t().id)" [disabled]="t().status !== 'ACTIVE'"><mat-icon>login</mat-icon> Open admin</button>
          @if (t().status === 'ACTIVE') {
            <button mat-flat-button class="jh-danger" (click)="setStatus('SUSPENDED')"><mat-icon>block</mat-icon> Suspend</button>
          } @else {
            <button mat-flat-button (click)="setStatus('ACTIVE')"><mat-icon>check_circle</mat-icon> Activate</button>
          }
        </jh-page-header>

        <div class="jh-grid jh-grid-4">
          <jh-stat label="Plan" [value]="t().entitlements.plan?.name ?? 'None'" [hint]="(t().entitlements.status | label) + (t().entitlements.endDate ? ' · until ' + (t().entitlements.endDate | date: 'mediumDate') : '')" icon="workspace_premium" />
          <jh-stat label="Branches" [value]="t().usage.branches" [hint]="'of ' + t().entitlements.limits.branches + ' allowed'" icon="store" />
          <jh-stat label="Products" [value]="t().usage.products" [hint]="'of ' + (t().entitlements.limits.products | number) + ' allowed'" icon="diamond" />
          <jh-stat label="Media" [value]="t().usage.storageBytes | bytes" [hint]="'of ' + (t().entitlements.limits.storageBytes | bytes)" icon="photo_library" />
        </div>

        <mat-tab-group class="jh-mt" animationDuration="0">
          <mat-tab label="Overview">
            <div class="jh-grid jh-grid-2 jh-mt">
              <div class="jh-card">
                <div class="jh-card-title">Business profile</div>
                <form [formGroup]="profile" class="jh-form" (ngSubmit)="saveProfile()">
                  <mat-form-field><mat-label>Name</mat-label><input matInput formControlName="name" /></mat-form-field>
                  <mat-form-field><mat-label>Store URL name</mat-label><input matInput formControlName="slug" /></mat-form-field>
                  <mat-form-field><mat-label>Email</mat-label><input matInput formControlName="email" /></mat-form-field>
                  <mat-form-field><mat-label>Phone</mat-label><input matInput formControlName="phone" /></mat-form-field>
                  <mat-form-field><mat-label>WhatsApp</mat-label><input matInput formControlName="whatsapp" /></mat-form-field>
                  <mat-form-field><mat-label>GST number</mat-label><input matInput formControlName="gstNumber" /></mat-form-field>
                  <mat-form-field><mat-label>City</mat-label><input matInput formControlName="city" /></mat-form-field>
                  <mat-form-field><mat-label>State</mat-label><input matInput formControlName="state" /></mat-form-field>
                  <div class="span-2 jh-row"><span class="jh-spacer"></span><button mat-flat-button [disabled]="profile.pristine || busy()">Save profile</button></div>
                </form>
              </div>
              <div class="jh-card">
                <div class="jh-card-title">Usage vs plan limits</div>
                <jh-usage label="Products" [used]="t().usage.products" [limit]="t().entitlements.limits.products" />
                <jh-usage label="Branches (active)" [used]="t().usage.branches" [limit]="t().entitlements.limits.branches" />
                <jh-usage label="Staff accounts" [used]="t().usage.staff" [limit]="t().entitlements.limits.staff" />
                <jh-usage label="Domains" [used]="t().usage.domains" [limit]="t().entitlements.limits.domains" />
                <jh-usage label="Media storage" [used]="t().usage.storageBytes" [limit]="t().entitlements.limits.storageBytes" [usedText]="t().usage.storageBytes | bytes" [limitText]="t().entitlements.limits.storageBytes | bytes" />
                <div class="jh-section-title">Enabled features</div>
                <div class="jh-row">
                  @for (f of t().entitlements.features; track f) {
                    <jh-chip [label]="f | label" tone="gold" />
                  } @empty {
                    <span class="jh-muted">No features enabled</span>
                  }
                </div>
              </div>
            </div>
          </mat-tab>

          <mat-tab label="Subscription & payments">
            <div class="jh-grid jh-grid-2 jh-mt">
              <div class="jh-card">
                <div class="jh-card-title">Assign or change plan</div>
                <form [formGroup]="sub" class="jh-form" (ngSubmit)="assign()">
                  <mat-form-field class="span-2"><mat-label>Plan</mat-label>
                    <mat-select formControlName="planId">
                      @for (p of plans(); track p.id) {
                        <mat-option [value]="p.id">{{ p.name }} — {{ p.priceMonthly | inr }}/month @if (!p.isActive) {(inactive)}</mat-option>
                      }
                    </mat-select>
                  </mat-form-field>
                  <mat-form-field><mat-label>Billing cycle</mat-label><mat-select formControlName="billingCycle"><mat-option value="MONTHLY">Monthly</mat-option><mat-option value="ANNUAL">Annual</mat-option></mat-select></mat-form-field>
                  <mat-form-field><mat-label>Custom price (optional)</mat-label><input matInput type="number" formControlName="price" /></mat-form-field>
                  <mat-form-field><mat-label>Start date</mat-label><input matInput type="date" formControlName="startDate" /></mat-form-field>
                  <mat-form-field><mat-label>End date (optional)</mat-label><input matInput type="date" formControlName="endDate" /></mat-form-field>
                  <mat-form-field class="span-2"><mat-label>Notes</mat-label><input matInput formControlName="notes" /></mat-form-field>
                  <div class="span-2 jh-row"><span class="jh-muted">Existing data is never deleted on downgrade.</span><span class="jh-spacer"></span><button mat-flat-button [disabled]="sub.invalid || busy()">Assign plan</button></div>
                </form>
                @if (warnings().length) {
                  <div class="jh-banner warning jh-mt" style="flex-direction:column;align-items:flex-start">
                    <b>Plan changed — please review:</b>
                    @for (w of warnings(); track w) {
                      <div>• {{ w }}</div>
                    }
                  </div>
                }
              </div>
              <div class="jh-card">
                <div class="jh-card-title">Record payment</div>
                <form [formGroup]="pay" class="jh-form" (ngSubmit)="recordPayment()">
                  <mat-form-field><mat-label>Amount (₹)</mat-label><input matInput type="number" formControlName="amount" /></mat-form-field>
                  <mat-form-field><mat-label>Method</mat-label><mat-select formControlName="method">
                    @for (m of ['BANK_TRANSFER', 'UPI', 'CASH', 'MANUAL']; track m) {<mat-option [value]="m">{{ m | label }}</mat-option>}
                  </mat-select></mat-form-field>
                  <mat-form-field><mat-label>Status</mat-label><mat-select formControlName="status">
                    @for (m of ['PAID', 'PENDING', 'FAILED', 'REFUNDED']; track m) {<mat-option [value]="m">{{ m | label }}</mat-option>}
                  </mat-select></mat-form-field>
                  <mat-form-field><mat-label>Reference</mat-label><input matInput formControlName="reference" placeholder="UTR / receipt no." /></mat-form-field>
                  <mat-form-field><mat-label>Paid on</mat-label><input matInput type="date" formControlName="paidAt" /></mat-form-field>
                  <mat-form-field><mat-label>Notes</mat-label><input matInput formControlName="notes" /></mat-form-field>
                  <div class="span-2 jh-row"><span class="jh-subtle">Online payments (Razorpay) are planned; record manual payments here.</span><span class="jh-spacer"></span><button mat-flat-button [disabled]="pay.invalid || busy()">Record</button></div>
                </form>
              </div>
            </div>
            <div class="jh-card flush jh-mt">
              <div class="jh-card-title" style="padding:18px 20px 0">Subscription history</div>
              <div class="jh-table-wrap"><table class="jh-table">
                <tr><th>Plan</th><th>Cycle</th><th>Status</th><th>Period</th><th>Price</th><th>Current</th><th></th></tr>
                @for (s of t().subscriptionHistory; track s.id) {
                  <tr>
                    <td>{{ s.plan.name }}</td><td>{{ s.billingCycle | label }}</td><td><jh-chip [status]="s.status" /></td>
                    <td class="jh-nowrap">{{ s.startDate | date: 'mediumDate' }} – {{ s.endDate | date: 'mediumDate' }}</td>
                    <td>{{ s.price | inr }}</td><td>@if (s.isCurrent) {<jh-chip label="Current" tone="gold" />}</td>
                    <td class="jh-right">@if (s.isCurrent) {
                      <button mat-icon-button [matMenuTriggerFor]="sm"><mat-icon>more_vert</mat-icon></button>
                      <mat-menu #sm="matMenu">
                        @for (st of ['ACTIVE', 'SUSPENDED', 'EXPIRED', 'CANCELLED']; track st) {
                          <button mat-menu-item (click)="subStatus(s.id, st)" [disabled]="s.status === st">Mark {{ st | label }}</button>
                        }
                      </mat-menu>
                    }</td>
                  </tr>
                }
              </table></div>
            </div>
            <div class="jh-card flush jh-mt">
              <div class="jh-card-title" style="padding:18px 20px 0">Payments</div>
              <div class="jh-table-wrap"><table class="jh-table">
                <tr><th>Date</th><th>Amount</th><th>Method</th><th>Status</th><th>Reference</th><th>Notes</th></tr>
                @for (p of t().payments; track p.id) {
                  <tr><td>{{ (p.paidAt ?? p.createdAt) | date: 'mediumDate' }}</td><td class="jh-strong">{{ p.amount | inr }}</td><td>{{ p.method | label }}</td><td><jh-chip [status]="p.status" /></td><td class="jh-mono">{{ p.reference ?? '—' }}</td><td class="jh-muted">{{ p.notes ?? '' }}</td></tr>
                } @empty {
                  <tr><td colspan="6" class="jh-muted">No payments recorded.</td></tr>
                }
              </table></div>
            </div>
          </mat-tab>

          <mat-tab [label]="'Branches (' + t().branches.length + ')'">
            <div class="jh-card flush jh-mt"><div class="jh-table-wrap"><table class="jh-table">
              <tr><th>Branch</th><th>City</th><th>WhatsApp</th><th>Status</th></tr>
              @for (b of t().branches; track b.id) {
                <tr><td class="jh-strong">{{ b.name }} @if (b.isPrimary) {<jh-chip label="Primary" tone="gold" />}</td><td>{{ b.city ?? '—' }}</td><td>{{ b.whatsapp ?? '—' }}</td><td><jh-chip [status]="b.isActive ? 'ACTIVE' : 'INACTIVE'" /></td></tr>
              }
            </table></div></div>
          </mat-tab>

          <mat-tab [label]="'Users (' + t().users.length + ')'">
            <div class="jh-card flush jh-mt"><div class="jh-table-wrap"><table class="jh-table">
              <tr><th>Name</th><th>Email</th><th>Role</th><th>Last login</th><th>Status</th></tr>
              @for (u of t().users; track u.membershipId) {
                <tr><td class="jh-strong">{{ u.name }}</td><td>{{ u.email }}</td><td>{{ roles[u.role] }}</td><td class="jh-muted">{{ u.lastLoginAt | ago }}</td><td><jh-chip [status]="u.isActive ? 'ACTIVE' : 'INACTIVE'" /></td></tr>
              }
            </table></div></div>
          </mat-tab>

          <mat-tab [label]="'Domains (' + t().domains.length + ')'">
            <div class="jh-row jh-mt"><span class="jh-spacer"></span><a mat-flat-button routerLink="/platform/domains" [queryParams]="{ tenantId: t().id, add: 1 }"><mat-icon>add</mat-icon> Add domain</a></div>
            <div class="jh-card flush jh-mt"><div class="jh-table-wrap"><table class="jh-table">
              <tr><th>Hostname</th><th>Status</th><th>Method</th><th>Added</th></tr>
              @for (d of t().domains; track d.id) {
                <tr class="clickable" [routerLink]="['/platform/domains', d.id]"><td class="jh-mono">{{ d.hostname }} @if (d.isPrimary) {<jh-chip label="Primary" tone="gold" />}</td><td><jh-chip [status]="d.status" /></td><td>{{ d.verificationMethod === 'LOCAL_DEMO' ? 'Local demo' : 'DNS TXT' }}</td><td class="jh-muted">{{ d.createdAt | date: 'mediumDate' }}</td></tr>
              } @empty {
                <tr><td colspan="4" class="jh-muted">No domains yet.</td></tr>
              }
            </table></div></div>
          </mat-tab>
        </mat-tab-group>
      }
    </div>
  `,
})
export class TenantDetailPage implements OnInit {
  id = input.required<string>();
  private api = inject(Api);
  private notify = inject(Notify);
  private confirm = inject(Confirm);
  private fb = inject(FormBuilder);
  session = inject(Session);
  roles = ROLE_LABELS;
  t = signal<any>(null);
  plans = signal<any[]>([]);
  busy = signal(false);
  warnings = signal<string[]>([]);
  profile = this.fb.group({ name: [''], slug: [''], email: [''], phone: [''], whatsapp: [''], gstNumber: [''], city: [''], state: [''] });
  sub = this.fb.group({ planId: ['', Validators.required], billingCycle: ['MONTHLY'], price: [null as number | null], startDate: [new Date().toISOString().slice(0, 10)], endDate: [''], notes: [''] });
  pay = this.fb.group({ amount: [null as number | null, [Validators.required, Validators.min(0)]], method: ['BANK_TRANSFER'], status: ['PAID'], reference: [''], paidAt: [new Date().toISOString().slice(0, 10)], notes: [''] });

  async ngOnInit() {
    await this.load();
    const r = await firstValueFrom(this.api.get('/api/admin/platform/plans'));
    this.plans.set(r.plans);
  }

  async load() {
    try {
      const t = await firstValueFrom(this.api.get(`/api/admin/platform/tenants/${this.id()}`));
      this.t.set(t);
      this.profile.reset({ name: t.name, slug: t.slug, email: t.email ?? '', phone: t.phone ?? '', whatsapp: t.whatsapp ?? '', gstNumber: t.gstNumber ?? '', city: t.city ?? '', state: t.state ?? '' });
      this.sub.patchValue({ planId: t.entitlements.plan?.id ?? '' });
    } catch (e) {
      this.notify.error(e);
    }
  }

  private nulls(o: Record<string, any>) {
    return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v === '' ? null : v]));
  }

  async saveProfile() {
    this.busy.set(true);
    try {
      const v = this.nulls(this.profile.getRawValue());
      await firstValueFrom(this.api.patch(`/api/admin/platform/tenants/${this.id()}`, { ...v, name: v['name'] ?? undefined, slug: v['slug'] ?? undefined }));
      this.notify.success('Profile saved');
      await this.load();
    } catch (e) {
      this.notify.error(e);
    } finally {
      this.busy.set(false);
    }
  }

  async setStatus(status: string) {
    const suspending = status !== 'ACTIVE';
    const r = await this.confirm.askNote({
      title: suspending ? 'Suspend wholesaler?' : 'Activate wholesaler?',
      message: suspending ? 'The storefront and all domains stop serving and every user of this wholesaler is signed out. Data is kept.' : 'The storefront and admin become available again.',
      confirmText: suspending ? 'Suspend' : 'Activate',
      danger: suspending,
      prompt: 'Reason (optional)',
    });
    if (!r) return;
    try {
      await firstValueFrom(this.api.post(`/api/admin/platform/tenants/${this.id()}/status`, { status, reason: r.note || null }));
      this.notify.success(suspending ? 'Wholesaler suspended' : 'Wholesaler activated');
      await this.load();
    } catch (e) {
      this.notify.error(e);
    }
  }

  async assign() {
    this.busy.set(true);
    try {
      const v = this.sub.getRawValue();
      const r = await firstValueFrom(
        this.api.post(`/api/admin/platform/tenants/${this.id()}/subscription`, {
          planId: v.planId,
          billingCycle: v.billingCycle,
          ...(v.price !== null && v.price !== undefined && String(v.price) !== '' ? { price: Number(v.price) } : {}),
          ...(v.startDate ? { startDate: v.startDate } : {}),
          ...(v.endDate ? { endDate: v.endDate } : {}),
          ...(v.notes ? { notes: v.notes } : {}),
        }),
      );
      this.warnings.set(r.warnings ?? []);
      this.notify.success(`Plan ${r.change === 'new' ? 'assigned' : r.change + 'd'}`);
      await this.load();
    } catch (e) {
      this.notify.error(e);
    } finally {
      this.busy.set(false);
    }
  }

  async subStatus(id: string, status: string) {
    try {
      await firstValueFrom(this.api.patch(`/api/admin/platform/subscriptions/${id}`, { status }));
      this.notify.success('Subscription updated');
      await this.load();
    } catch (e) {
      this.notify.error(e);
    }
  }

  async recordPayment() {
    this.busy.set(true);
    try {
      const v = this.pay.getRawValue();
      await firstValueFrom(
        this.api.post(`/api/admin/platform/tenants/${this.id()}/payments`, {
          amount: Number(v.amount),
          method: v.method,
          status: v.status,
          ...(v.reference ? { reference: v.reference } : {}),
          ...(v.paidAt ? { paidAt: v.paidAt } : {}),
          ...(v.notes ? { notes: v.notes } : {}),
        }),
      );
      this.notify.success('Payment recorded');
      this.pay.patchValue({ amount: null, reference: '', notes: '' });
      await this.load();
    } catch (e) {
      this.notify.error(e);
    } finally {
      this.busy.set(false);
    }
  }
}
