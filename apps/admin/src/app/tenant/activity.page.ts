import { Component, OnInit, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { PageEvent } from '@angular/material/paginator';
import { KIT } from '../shared/kit';
import { AuditTable } from '../shared/audit-table';
import { Api } from '../core/api.service';
import { Notify } from '../core/notify.service';

@Component({
  selector: 'jh-activity',
  imports: [KIT, AuditTable],
  template: `
    <div class="jh-page">
      <jh-page-header eyebrow="Business" title="Activity log" subtitle="Who changed what, and when." >
        <mat-form-field style="width:220px" subscriptSizing="dynamic"><mat-label>Area</mat-label>
          <mat-select [(ngModel)]="entityType" (selectionChange)="load()">
            <mat-option [value]="''">Everything</mat-option>
            @for (t of types; track t) {<mat-option [value]="t">{{ t | label }}</mat-option>}
          </mat-select>
        </mat-form-field>
      </jh-page-header>
      <jh-audit-table [data]="data()" (page)="load($event)" />
    </div>
  `,
})
export class ActivityPage implements OnInit {
  private api = inject(Api);
  private notify = inject(Notify);
  data = signal<any>(null);
  entityType = '';
  types = ['product', 'branch', 'branch_inventory', 'stock_transfer', 'catalogue', 'enquiry', 'membership', 'media', 'tenant', 'tenant_domain'];
  ngOnInit() {
    this.load();
  }
  async load(e?: PageEvent) {
    try {
      this.data.set(await firstValueFrom(this.api.get('/api/admin/audit-logs', { entityType: this.entityType, page: (e?.pageIndex ?? 0) + 1, pageSize: e?.pageSize ?? 25 })));
    } catch (err) {
      this.notify.error(err);
    }
  }
}
