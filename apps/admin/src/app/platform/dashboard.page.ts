import { Component, OnInit, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { KIT } from '../shared/kit';
import { Api } from '../core/api.service';
import { Notify } from '../core/notify.service';

@Component({
  selector: 'jh-platform-dashboard',
  imports: [KIT],
  template: `
    <div class="jh-page">
      <jh-page-header eyebrow="Platform" title="Overview" subtitle="Wholesalers, plans and activity across JewelleryHub.">
        <a mat-flat-button routerLink="/platform/tenants/new"><mat-icon>add</mat-icon> New wholesaler</a>
      </jh-page-header>
      @if (!d()) {
        <jh-loading />
      } @else {
        <div class="jh-grid jh-grid-4">
          <jh-stat label="Wholesalers" [value]="d().tenants.total" icon="storefront" [hint]="d().tenants.active + ' active · ' + (d().tenants.suspended + d().tenants.inactive) + ' inactive'" />
          <jh-stat label="Branches" [value]="d().totalBranches" icon="store" [hint]="d().totalProducts + ' products on platform'" />
          <jh-stat label="Revenue (30 days)" [value]="d().revenue.hasPaymentData ? (d().revenue.last30Days | inr) : '—'" icon="payments" [hint]="d().revenue.hasPaymentData ? 'Collected ' + (d().revenue.totalCollected | inr) + ' total' : 'No payment records yet'" />
          <jh-stat label="Est. monthly recurring" [value]="d().revenue.estimatedMonthlyRecurring | inr" icon="trending_up" hint="Active plans × monthly price" />
        </div>
        <div class="jh-grid jh-grid-4 jh-mt">
          <jh-stat label="New registrations" [value]="d().newRegistrations.last30Days" icon="person_add" hint="Last 30 days" />
          <jh-stat label="Media usage" [value]="d().mediaUsageBytes | bytes" icon="photo_library" hint="Across all wholesalers" />
          <jh-stat label="Enquiries" [value]="d().enquiriesLast30Days" icon="forum" hint="Last 30 days, all stores" />
          <a routerLink="/platform/demo-requests" style="text-decoration:none;color:inherit"><jh-stat label="New demo requests" [value]="d().demoRequestsNew" icon="mark_email_unread" hint="Awaiting follow-up" /></a>
        </div>
        <div class="jh-grid jh-grid-3 jh-mt">
          <div class="jh-card">
            <div class="jh-card-title">Plan distribution</div>
            @for (p of d().planDistribution; track p.planId) {
              <jh-usage [label]="p.name" [used]="p.active" [limit]="maxPlan()" [usedText]="p.active + ' active'" [limitText]="p.total + ' total'" />
            }
          </div>
          <div class="jh-card">
            <div class="jh-card-title">Domains</div>
            @if (domainEntries().length === 0) {
              <p class="jh-muted">No domains registered yet.</p>
            }
            @for (e of domainEntries(); track e[0]) {
              <div class="jh-row" style="justify-content:space-between;padding:6px 0"><jh-chip [status]="e[0]" /><span class="jh-strong">{{ e[1] }}</span></div>
            }
            <a routerLink="/platform/domains" class="jh-link">Manage domains</a>
          </div>
          <div class="jh-card">
            <div class="jh-card-title">New wholesalers</div>
            @for (t of d().newRegistrations.recent; track t.id) {
              <div class="jh-row" style="justify-content:space-between;padding:6px 0">
                <a class="jh-link" [routerLink]="['/platform/tenants', t.id]">{{ t.name }}</a>
                <span class="jh-subtle">{{ t.createdAt | ago }}</span>
              </div>
            } @empty {
              <p class="jh-muted">No new registrations in the last 30 days.</p>
            }
          </div>
        </div>
        <div class="jh-card jh-mt flush">
          <div class="jh-card-title" style="padding:18px 20px 0">Platform activity</div>
          <div class="jh-table-wrap">
            <table class="jh-table">
              <tr><th>Action</th><th>Wholesaler</th><th>User</th><th>When</th></tr>
              @for (a of d().recentActivity; track a.id) {
                <tr><td class="jh-mono">{{ a.action }}</td><td>{{ a.tenant ?? '—' }}</td><td>{{ a.user ?? 'System' }}</td><td class="jh-muted">{{ a.createdAt | ago }}</td></tr>
              }
            </table>
          </div>
        </div>
      }
    </div>
  `,
})
export class PlatformDashboardPage implements OnInit {
  private api = inject(Api);
  private notify = inject(Notify);
  d = signal<any>(null);
  maxPlan = signal(1);
  domainEntries = signal<[string, number][]>([]);

  async ngOnInit() {
    try {
      const d = await firstValueFrom(this.api.get('/api/admin/platform/dashboard'));
      this.maxPlan.set(Math.max(1, ...d.planDistribution.map((p: any) => p.total)));
      this.domainEntries.set(Object.entries(d.domains) as [string, number][]);
      this.d.set(d);
    } catch (e) {
      this.notify.error(e);
    }
  }
}
