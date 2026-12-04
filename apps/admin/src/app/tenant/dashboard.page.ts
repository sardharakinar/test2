import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { KIT } from '../shared/kit';
import { Api } from '../core/api.service';
import { Notify } from '../core/notify.service';
import { Session } from '../core/session.service';
import { P } from '../core/models';

@Component({
  selector: 'jh-dashboard',
  imports: [KIT],
  template: `
    <div class="jh-page">
      <jh-page-header [eyebrow]="session.context()?.tenantName ?? ''" [title]="'Welcome, ' + firstName()" subtitle="Here is what is happening across your branches.">
        @if (session.can(p.PRODUCTS_MANAGE)) {<a mat-flat-button routerLink="/app/products/new"><mat-icon>add</mat-icon> Add product</a>}
      </jh-page-header>
      @if (!d()) { <jh-loading /> } @else {
        @if (d().subscription.status !== 'ACTIVE') {
          <div class="jh-banner warning jh-mb"><mat-icon>warning</mat-icon><span>Your subscription is <b>{{ d().subscription.status | label }}</b>. Existing data is safe, but new products, branches and uploads are paused.</span></div>
        }
        <div class="jh-grid jh-grid-4">
          <a routerLink="/app/products" class="plain"><jh-stat label="Products" [value]="d().products.total" icon="diamond" [hint]="d().products.active + ' published · ' + (d().products.draft + d().products.archived) + ' inactive'" /></a>
          <a routerLink="/app/branches" class="plain"><jh-stat label="Branches" [value]="d().branches.total" icon="store" [hint]="d().branches.active + ' active'" /></a>
          <a routerLink="/app/enquiries" class="plain"><jh-stat label="Enquiries" [value]="d().enquiries.total" icon="forum" [hint]="d().enquiries.new + ' new · ' + d().enquiries.last30Days + ' in 30 days'" /></a>
          <a routerLink="/app/inventory" class="plain"><jh-stat label="Low stock" [value]="d().lowStockCount" icon="warning_amber" [hint]="d().pendingTransfers + ' pending transfers'" /></a>
        </div>
        <div class="jh-grid jh-grid-3 jh-mt">
          <div class="jh-card" style="grid-column:span 2">
            <div class="jh-card-title">Enquiries — last 30 days <span class="jh-subtle">{{ d().enquiries.last30Days }} total</span></div>
            <jh-sparkline [values]="daily()" />
            <div class="jh-row jh-subtle" style="justify-content:space-between"><span>{{ d().enquiries.daily[0]?.date | date: 'd MMM' }}</span><span>Today</span></div>
          </div>
          <div class="jh-card">
            <div class="jh-card-title">Plan & storage</div>
            <div class="jh-row" style="justify-content:space-between"><span class="jh-strong">{{ d().subscription.plan?.name ?? 'No plan' }}</span><jh-chip [status]="d().subscription.status" /></div>
            @if (d().subscription.endDate) {<div class="jh-subtle jh-mb">Renews {{ d().subscription.endDate | date: 'mediumDate' }}</div>}
            <jh-usage label="Products" [used]="d().subscription.usage.products" [limit]="d().subscription.limits.products" />
            <jh-usage label="Media storage" [used]="d().storage.usedBytes" [limit]="d().storage.limitBytes" [usedText]="d().storage.usedBytes | bytes" [limitText]="d().storage.limitBytes | bytes" />
            @if (session.can(p.SUBSCRIPTION_VIEW)) {<a routerLink="/app/subscription" class="jh-link">View plan details</a>}
          </div>
        </div>
        <div class="jh-grid jh-grid-2 jh-mt">
          <div class="jh-card">
            <div class="jh-card-title">Branch stock overview</div>
            @for (b of d().branches.stock; track b.id) {
              <jh-usage [label]="b.name + (b.isPrimary ? ' ★' : '') + (b.isActive ? '' : ' (inactive)')" [used]="b.units" [limit]="maxUnits()" [usedText]="(b.units | number) + ' units'" limitText="" [warn]="false" />
            }
          </div>
          <div class="jh-card flush">
            <div class="jh-card-title" style="padding:18px 20px 0">Recent enquiries <a routerLink="/app/enquiries" class="jh-link" style="font-family:var(--jh-font-body);font-size:13px">View all</a></div>
            <div class="jh-table-wrap"><table class="jh-table">
              @for (e of d().enquiries.recent; track e.id) {
                <tr class="clickable" routerLink="/app/enquiries" [queryParams]="{ open: e.id }">
                  <td><div class="jh-strong">{{ e.customerName ?? 'Customer' }}</div><div class="jh-subtle">{{ e.firstProduct }}@if (e.itemCount > 1) { +{{ e.itemCount - 1 }} more}</div></td>
                  <td>{{ e.branch }}</td>
                  <td><jh-chip [status]="e.status" /></td>
                  <td class="jh-muted jh-nowrap">{{ e.createdAt | ago }}</td>
                </tr>
              } @empty {
                <tr><td class="jh-muted">No enquiries yet. Share your storefront to start receiving WhatsApp enquiries.</td></tr>
              }
            </table></div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`.plain{text-decoration:none;color:inherit;display:block}.plain:hover .jh-card{border-color:var(--jh-color-accent-light)}`],
})
export class DashboardPage implements OnInit {
  private api = inject(Api);
  private notify = inject(Notify);
  session = inject(Session);
  p = P;
  d = signal<any>(null);
  firstName = computed(() => (this.session.user()?.name ?? '').split(' ')[0]);
  daily = computed(() => (this.d()?.enquiries.daily ?? []).map((x: any) => x.count));
  maxUnits = computed(() => Math.max(1, ...(this.d()?.branches.stock ?? []).map((b: any) => b.units)));

  async ngOnInit() {
    try {
      this.d.set(await firstValueFrom(this.api.get('/api/admin/dashboard')));
    } catch (e) {
      this.notify.error(e);
    }
  }
}
