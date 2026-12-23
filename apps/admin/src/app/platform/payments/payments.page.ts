import { Component, OnInit, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { PageEvent } from '@angular/material/paginator';
import { KIT } from '../../shared/kit';
import { Api } from '../../core/api.service';
import { Notify } from '../../core/notify.service';

@Component({
  selector: 'jh-payments',
  imports: [KIT],
  templateUrl: './payments.page.html',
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
      this.data.set(
        await firstValueFrom(
          this.api.get('/api/admin/platform/payments', {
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
