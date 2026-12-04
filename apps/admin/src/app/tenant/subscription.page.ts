import { Component, OnInit, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { KIT } from '../shared/kit';
import { Api } from '../core/api.service';
import { Notify } from '../core/notify.service';
import { environment } from '../../environments/environment';

@Component({
  selector: 'jh-subscription',
  imports: [KIT],
  template: `
    <div class="jh-page">
      <jh-page-header eyebrow="Business" title="Subscription" subtitle="Your plan, what it includes and how much of it you are using." />
      @if (!s()) { <jh-loading /> } @else {
        @if (!s().active) {
          <div class="jh-banner warning jh-mb"><mat-icon>warning</mat-icon><span>Your subscription is <b>{{ s().status | label }}</b>. Existing products, branches and media are safe, but new additions are paused until the plan is renewed.</span></div>
        }
        <div class="jh-grid jh-grid-3">
          <div class="jh-card">
            <div class="jh-eyebrow">Current plan</div>
            <div class="plan-name">{{ s().plan?.name ?? 'No plan' }}</div>
            <div class="jh-row"><jh-chip [status]="s().status" /> <span class="jh-muted">{{ s().billingCycle | label }}</span></div>
            <dl class="jh-kv jh-mt">
              <dt>Price</dt><dd>{{ s().price | inr }} / {{ s().billingCycle === 'ANNUAL' ? 'year' : 'month' }}</dd>
              <dt>Started</dt><dd>{{ s().startDate | date: 'mediumDate' }}</dd>
              <dt>Renews / expires</dt><dd>{{ s().endDate | date: 'mediumDate' }}</dd>
            </dl>
          </div>
          <div class="jh-card">
            <div class="jh-card-title">Usage</div>
            <jh-usage label="Products" [used]="s().usage.products" [limit]="s().limits.products" />
            <jh-usage label="Active branches" [used]="s().usage.branches" [limit]="s().limits.branches" />
            <jh-usage label="Staff accounts" [used]="s().usage.staff" [limit]="s().limits.staff" />
            <jh-usage label="Domains" [used]="s().usage.domains" [limit]="s().limits.domains" />
            <jh-usage label="Media storage" [used]="s().usage.storageBytes" [limit]="s().limits.storageBytes" [usedText]="s().usage.storageBytes | bytes" [limitText]="s().limits.storageBytes | bytes" />
          </div>
          <div class="jh-card">
            <div class="jh-card-title">Included features</div>
            <ul class="feat">
              @for (f of s().features; track f.key) {
                <li [class.off]="!f.enabled"><mat-icon>{{ f.enabled ? 'check_circle' : 'lock' }}</mat-icon>{{ f.label }}</li>
              }
            </ul>
          </div>
        </div>

        <div class="jh-card-title jh-mt" style="margin-top:32px">Plans</div>
        <div class="jh-grid jh-grid-3">
          @for (p of s().availablePlans; track p.id) {
            <div class="jh-card" [class.current]="p.id === s().plan?.id">
              <div class="jh-row"><div class="jh-strong" style="font-size:18px">{{ p.name }}</div><span class="jh-spacer"></span>@if (p.id === s().plan?.id) {<jh-chip label="Your plan" tone="gold" />}</div>
              <div class="price">{{ p.priceMonthly | inr }}<span class="jh-subtle"> /month</span></div>
              <div class="jh-muted">{{ p.productLimit | number }} products · {{ p.branchLimit }} branches · {{ p.staffLimit }} staff · {{ p.storageLimitMb * 1048576 | bytes }}</div>
              @if (p.id !== s().plan?.id) {
                <a mat-stroked-button class="jh-mt" [href]="'mailto:' + support + '?subject=' + encode('Plan change request: ' + p.name)"><mat-icon>mail</mat-icon> Contact us to switch</a>
              }
            </div>
          }
        </div>

        <div class="jh-card flush jh-mt">
          <div class="jh-card-title" style="padding:18px 20px 0">Payment history</div>
          <div class="jh-table-wrap"><table class="jh-table">
            <tr><th>Date</th><th>Amount</th><th>Method</th><th>Status</th><th>Reference</th></tr>
            @for (p of s().payments; track p.id) {
              <tr><td>{{ (p.paidAt ?? p.createdAt) | date: 'mediumDate' }}</td><td class="jh-strong">{{ p.amount | inr }}</td><td>{{ p.method | label }}</td><td><jh-chip [status]="p.status" /></td><td class="jh-mono">{{ p.reference ?? '—' }}</td></tr>
            } @empty {
              <tr><td colspan="5" class="jh-muted">No payments recorded.</td></tr>
            }
          </table></div>
        </div>
      }
    </div>
  `,
  styles: [`.plan-name{font-family:var(--jh-font-display);font-size:38px;font-weight:600;margin:4px 0 8px}.price{font-family:var(--jh-font-display);font-size:30px;font-weight:600;margin:8px 0 4px}.current{border-color:var(--jh-color-accent);box-shadow:0 0 0 3px var(--jh-color-accent-soft)}.feat{list-style:none;padding:0;margin:0;display:flex;flex-direction:column;gap:8px}.feat li{display:flex;align-items:center;gap:8px}.feat mat-icon{font-size:18px;width:18px;height:18px;color:var(--jh-color-success)}.feat li.off{color:var(--jh-color-text-subtle)}.feat li.off mat-icon{color:var(--jh-color-text-subtle)}`],
})
export class SubscriptionPage implements OnInit {
  private api = inject(Api);
  private notify = inject(Notify);
  support = environment.supportEmail;
  s = signal<any>(null);
  encode = encodeURIComponent;

  async ngOnInit() {
    try {
      this.s.set(await firstValueFrom(this.api.get('/api/admin/subscription')));
    } catch (e) {
      this.notify.error(e);
    }
  }
}
