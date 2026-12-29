import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { KIT } from '../../shared/kit';
import { Api } from '../../core/api.service';
import { Notify } from '../../core/notify.service';
import { Session } from '../../core/session.service';
import { P } from '../../core/models';

@Component({
  selector: 'jh-dashboard',
  imports: [KIT],
  templateUrl: './dashboard.page.html',
  styleUrl: './dashboard.page.scss',
})
export class DashboardPage implements OnInit {
  private api = inject(Api);
  private notify = inject(Notify);
  session = inject(Session);
  p = P;
  d = signal<any>(null);
  firstName = computed(() => (this.session.user()?.name ?? '').split(' ')[0]);
  subtitle = computed(() => {
    const list = this.d()?.branches.stock ?? [];
    return list.length === 1
      ? `Here is what is happening at ${list[0].name}.`
      : 'Here is what is happening across your branches.';
  });
  daily = computed(() => (this.d()?.enquiries.daily ?? []).map((x: any) => x.count));
  dailyLabels = computed(() =>
    (this.d()?.enquiries.daily ?? []).map((x: any) =>
      new Date(x.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
    ),
  );
  maxUnits = computed(() =>
    Math.max(1, ...(this.d()?.branches.stock ?? []).map((b: any) => b.units)),
  );

  async ngOnInit() {
    try {
      this.d.set(await firstValueFrom(this.api.get('/api/admin/dashboard')));
    } catch (e) {
      this.notify.error(e);
    }
  }
}
