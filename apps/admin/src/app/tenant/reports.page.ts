import { Component, OnInit, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { KIT } from '../shared/kit';
import { Api } from '../core/api.service';
import { Notify } from '../core/notify.service';
import { Session } from '../core/session.service';

@Component({
  selector: 'jh-reports',
  imports: [KIT],
  template: `
    <div class="jh-page">
      <jh-page-header eyebrow="Operations" title="Branch reports" subtitle="Stock and enquiry performance per branch and consolidated.">
        <mat-form-field style="width:240px" subscriptSizing="dynamic"><mat-label>Branch</mat-label>
          <mat-select [(ngModel)]="branchId" (selectionChange)="load()">
            @if (!session.branchScoped()) {<mat-option [value]="''">All branches (consolidated)</mat-option>}
            @for (b of session.branches(); track b.id) {<mat-option [value]="b.id">{{ b.name }}</mat-option>}
          </mat-select>
        </mat-form-field>
      </jh-page-header>
      @if (!r()) { <jh-loading /> } @else {
        <div class="jh-grid jh-grid-4">
          <jh-stat label="Units in stock" [value]="r().consolidated.totalUnits | number" icon="inventory_2" [hint]="r().consolidated.stockedVariants + ' variants stocked'" />
          <jh-stat label="Low stock" [value]="r().consolidated.lowStockVariants" icon="warning_amber" hint="Variants at or below threshold" />
          <jh-stat label="Out of stock" [value]="r().consolidated.outOfStockVariants" icon="remove_shopping_cart" />
          <jh-stat label="Enquiries (30 days)" [value]="r().consolidated.enquiriesLast30Days" icon="forum" [hint]="r().consolidated.enquiriesTotal + ' all time'" />
        </div>
        <div class="jh-card flush jh-mt">
          <div class="jh-table-wrap"><table class="jh-table">
            <tr><th>Branch</th><th>Units</th><th>Stocked</th><th>Low</th><th>Out</th><th>Enquiries</th><th>Last 30 days</th><th>Converted</th><th>Transfers in / out</th></tr>
            @for (b of r().branches; track b.branchId) {
              <tr>
                <td class="jh-strong">{{ b.branchName }} @if (b.isPrimary) {<jh-chip label="Primary" tone="gold" />} @if (!b.isActive) {<jh-chip status="INACTIVE" />}</td>
                <td>{{ b.totalUnits | number }}</td><td>{{ b.stockedVariants }}</td>
                <td [style.color]="b.lowStockVariants ? 'var(--jh-color-warning)' : null">{{ b.lowStockVariants }}</td>
                <td [style.color]="b.outOfStockVariants ? 'var(--jh-color-error)' : null">{{ b.outOfStockVariants }}</td>
                <td>{{ b.enquiriesTotal }}</td><td>{{ b.enquiriesLast30Days }}</td><td>{{ b.enquiriesByStatus?.CONVERTED ?? 0 }}</td>
                <td>{{ b.transfersIn }} / {{ b.transfersOut }}</td>
              </tr>
            }
          </table></div>
        </div>
      }
    </div>
  `,
})
export class ReportsPage implements OnInit {
  private api = inject(Api);
  private notify = inject(Notify);
  session = inject(Session);
  r = signal<any>(null);
  branchId = '';

  ngOnInit() {
    if (this.session.branchScoped()) this.branchId = this.session.branches()[0]?.id ?? '';
    this.load();
  }
  async load() {
    this.r.set(null);
    try {
      this.r.set(await firstValueFrom(this.api.get(this.branchId ? `/api/admin/branches/${this.branchId}/report` : '/api/admin/reports/branches')));
    } catch (e) {
      this.notify.error(e);
    }
  }
}
