import { Component, OnInit, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { PageEvent } from '@angular/material/paginator';
import { KIT } from '../shared/kit';
import { Api } from '../core/api.service';
import { Notify } from '../core/notify.service';

@Component({
  selector: 'jh-demo-requests',
  imports: [KIT],
  template: `
    <div class="jh-page">
      <jh-page-header eyebrow="Platform" title="Demo requests" subtitle="Leads from the Book a Demo and Contact forms on the marketing website." />
      <div class="jh-filters">
        <mat-button-toggle-group [(ngModel)]="status" (change)="load()">
          <mat-button-toggle value="">All</mat-button-toggle>
          @for (s of statuses; track s) {<mat-button-toggle [value]="s">{{ s | label }}</mat-button-toggle>}
        </mat-button-toggle-group>
      </div>
      <div class="jh-card flush">
        @if (!data()) { <jh-loading /> } @else {
          @if (data().items.length === 0) {
            <jh-empty icon="mark_email_unread" title="No requests" />
          } @else {
            <div class="jh-table-wrap"><table class="jh-table">
              <tr><th>Received</th><th>Contact</th><th>Business</th><th>Branches</th><th>Message</th><th>Status</th></tr>
              @for (r of data().items; track r.id) {
                <tr>
                  <td class="jh-nowrap">{{ r.createdAt | ago }}<div class="jh-subtle">{{ r.kind | label }}</div></td>
                  <td><div class="jh-strong">{{ r.name }}</div><div class="jh-subtle"><a [href]="'tel:' + r.phone">{{ r.phone }}</a> @if (r.email) {· {{ r.email }}}</div></td>
                  <td>{{ r.businessName }}<div class="jh-subtle">{{ r.city ?? '' }}</div></td>
                  <td>{{ r.branchCount ?? '—' }}</td>
                  <td class="jh-muted" style="max-width:320px">{{ r.message ?? '' }}</td>
                  <td><mat-form-field style="width:170px" subscriptSizing="dynamic"><mat-select [value]="r.status" (selectionChange)="update(r.id, $event.value)">
                    @for (s of statuses; track s) {<mat-option [value]="s">{{ s | label }}</mat-option>}
                  </mat-select></mat-form-field></td>
                </tr>
              }
            </table></div>
            <mat-paginator [length]="data().total" [pageIndex]="data().page - 1" [pageSize]="data().pageSize" (page)="load($event)" />
          }
        }
      </div>
    </div>
  `,
})
export class DemoRequestsPage implements OnInit {
  private api = inject(Api);
  private notify = inject(Notify);
  data = signal<any>(null);
  status = '';
  statuses = ['NEW', 'CONTACTED', 'DEMO_SCHEDULED', 'CONVERTED', 'CLOSED'];
  ngOnInit() {
    this.load();
  }
  async load(e?: PageEvent) {
    try {
      this.data.set(await firstValueFrom(this.api.get('/api/admin/platform/demo-requests', { status: this.status, page: (e?.pageIndex ?? 0) + 1, pageSize: e?.pageSize ?? 25 })));
    } catch (err) {
      this.notify.error(err);
    }
  }
  async update(id: string, status: string) {
    try {
      await firstValueFrom(this.api.patch(`/api/admin/platform/demo-requests/${id}`, { status }));
      this.notify.success('Status updated');
    } catch (e) {
      this.notify.error(e);
    }
  }
}
