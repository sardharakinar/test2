import { Component, input, output } from '@angular/core';
import { PageEvent } from '@angular/material/paginator';
import { KIT } from '../kit';

@Component({
  selector: 'jh-audit-table',
  imports: [KIT],
  templateUrl: './audit-table.component.html',
  styleUrl: './audit-table.component.scss',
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
