import { Component, input, output } from '@angular/core';
import { PageEvent } from '@angular/material/paginator';
import { KIT } from './kit';

@Component({
  selector: 'jh-audit-table',
  imports: [KIT],
  template: `
    <div class="jh-card flush">
      @if (!data()) { <jh-loading /> } @else {
        @if (data().items.length === 0) {
          <jh-empty icon="history" title="No activity yet" />
        } @else {
          <div class="jh-table-wrap"><table class="jh-table">
            <tr><th>When</th><th>Action</th>@if (showTenant()) {<th>Wholesaler</th>}<th>By</th><th>Details</th></tr>
            @for (a of data().items; track a.id) {
              <tr>
                <td class="jh-nowrap" [title]="a.createdAt | date: 'medium'">{{ a.createdAt | ago }}</td>
                <td class="jh-mono">{{ a.action }}</td>
                @if (showTenant()) {<td>{{ a.tenant?.name ?? '—' }}</td>}
                <td>{{ a.user?.name ?? 'System' }}</td>
                <td class="jh-subtle" style="max-width:420px;word-break:break-word">{{ summary(a.metadata) }}</td>
              </tr>
            }
          </table></div>
          <mat-paginator [length]="data().total" [pageIndex]="data().page - 1" [pageSize]="data().pageSize" (page)="page.emit($event)" />
        }
      }
    </div>
  `,
})
export class AuditTable {
  data = input<any>(null);
  showTenant = input(false);
  page = output<PageEvent>();
  summary(m: unknown) {
    if (!m) return '';
    const s = JSON.stringify(m);
    return s.length > 180 ? s.slice(0, 180) + '…' : s;
  }
}
