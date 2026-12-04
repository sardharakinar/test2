import { Component, OnInit, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { PageEvent } from '@angular/material/paginator';
import { KIT } from '../shared/kit';
import { Api } from '../core/api.service';
import { Notify } from '../core/notify.service';

@Component({
  selector: 'jh-payments',
  imports: [KIT],
  template: `
    <div class="jh-page">
      <jh-page-header eyebrow="Platform" title="Payments" subtitle="Manual subscription payments. Online payment gateway integration (Razorpay) is prepared for a later release." />
      <div class="jh-card flush">
        @if (!data()) { <jh-loading /> } @else {
          @if (data().items.length === 0) {
            <jh-empty icon="receipt_long" title="No payments yet" text="Record payments from a wholesaler's Subscription tab." />
          } @else {
            <div class="jh-table-wrap"><table class="jh-table">
              <tr><th>Date</th><th>Wholesaler</th><th>Amount</th><th>Method</th><th>Status</th><th>Reference</th></tr>
              @for (p of data().items; track p.id) {
                <tr><td>{{ (p.paidAt ?? p.createdAt) | date: 'mediumDate' }}</td><td><a class="jh-link" [routerLink]="['/platform/tenants', p.tenant.id]">{{ p.tenant.name }}</a></td><td class="jh-strong">{{ p.amount | inr }}</td><td>{{ p.method | label }}</td><td><jh-chip [status]="p.status" /></td><td class="jh-mono">{{ p.reference ?? '—' }}</td></tr>
              }
            </table></div>
            <mat-paginator [length]="data().total" [pageIndex]="data().page - 1" [pageSize]="data().pageSize" (page)="load($event)" />
          }
        }
      </div>
    </div>
  `,
})
export class PaymentsPage implements OnInit {
  private api = inject(Api);
  private notify = inject(Notify);
  data = signal<any>(null);
  ngOnInit() {
    this.load();
  }
  async load(e?: PageEvent) {
    try {
      this.data.set(await firstValueFrom(this.api.get('/api/admin/platform/payments', { page: (e?.pageIndex ?? 0) + 1, pageSize: e?.pageSize ?? 25 })));
    } catch (err) {
      this.notify.error(err);
    }
  }
}
