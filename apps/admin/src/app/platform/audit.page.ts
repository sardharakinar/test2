import { Component, OnInit, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { PageEvent } from '@angular/material/paginator';
import { KIT } from '../shared/kit';
import { AuditTable } from '../shared/audit-table';
import { Api } from '../core/api.service';
import { Notify } from '../core/notify.service';

@Component({
  selector: 'jh-platform-audit',
  imports: [KIT, AuditTable],
  template: `
    <div class="jh-page">
      <jh-page-header eyebrow="Platform" title="Activity log" subtitle="Every administrative change across the platform." />
      <jh-audit-table [data]="data()" [showTenant]="true" (page)="load($event)" />
    </div>
  `,
})
export class PlatformAuditPage implements OnInit {
  private api = inject(Api);
  private notify = inject(Notify);
  data = signal<any>(null);
  ngOnInit() {
    this.load();
  }
  async load(e?: PageEvent) {
    try {
      this.data.set(await firstValueFrom(this.api.get('/api/admin/platform/audit-logs', { page: (e?.pageIndex ?? 0) + 1, pageSize: e?.pageSize ?? 25 })));
    } catch (err) {
      this.notify.error(err);
    }
  }
}
