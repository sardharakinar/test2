import { Component, OnInit, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { PageEvent } from '@angular/material/paginator';
import { KIT } from '../../shared/kit';
import { AuditTable } from '../../shared/audit-table/audit-table.component';
import { Api } from '../../core/api.service';
import { Notify } from '../../core/notify.service';

@Component({
  selector: 'jh-activity',
  imports: [KIT, AuditTable],
  templateUrl: './activity.page.html',
})
export class ActivityPage implements OnInit {
  private api = inject(Api);
  private notify = inject(Notify);
  data = signal<any>(null);
  entityType = '';
  types = [
    'product',
    'branch',
    'branch_inventory',
    'stock_transfer',
    'catalogue',
    'enquiry',
    'membership',
    'media',
    'tenant',
    'tenant_domain',
  ];
  ngOnInit() {
    this.load();
  }
  async load(e?: PageEvent) {
    try {
      this.data.set(
        await firstValueFrom(
          this.api.get('/api/admin/audit-logs', {
            entityType: this.entityType,
            page: (e?.pageIndex ?? 0) + 1,
            pageSize: e?.pageSize ?? 25,
          }),
        ),
      );
    } catch (err) {
      this.notify.error(err);
    }
  }
}
