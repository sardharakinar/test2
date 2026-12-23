import { Component, OnInit, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { KIT } from '../../shared/kit';
import { Api } from '../../core/api.service';
import { Notify } from '../../core/notify.service';
import { Session } from '../../core/session.service';

@Component({
  selector: 'jh-reports',
  imports: [KIT],
  templateUrl: './reports.page.html',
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
      this.r.set(
        await firstValueFrom(
          this.api.get(
            this.branchId
              ? `/api/admin/branches/${this.branchId}/report`
              : '/api/admin/reports/branches',
          ),
        ),
      );
    } catch (e) {
      this.notify.error(e);
    }
  }
}
