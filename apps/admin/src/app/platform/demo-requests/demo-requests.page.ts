import { Component, OnInit, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { PageEvent } from '@angular/material/paginator';
import { KIT } from '../../shared/kit';
import { Api } from '../../core/api.service';
import { Notify } from '../../core/notify.service';

@Component({
  selector: 'jh-demo-requests',
  imports: [KIT],
  templateUrl: './demo-requests.page.html',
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
      this.data.set(
        await firstValueFrom(
          this.api.get('/api/admin/platform/demo-requests', {
            status: this.status,
            page: (e?.pageIndex ?? 0) + 1,
            pageSize: e?.pageSize ?? 25,
          }),
        ),
      );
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
