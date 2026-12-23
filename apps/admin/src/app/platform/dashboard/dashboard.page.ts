import { Component, OnInit, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { KIT } from '../../shared/kit';
import { Api } from '../../core/api.service';
import { Notify } from '../../core/notify.service';

@Component({
  selector: 'jh-platform-dashboard',
  imports: [KIT],
  templateUrl: './dashboard.page.html',
})
export class PlatformDashboardPage implements OnInit {
  private api = inject(Api);
  private notify = inject(Notify);
  d = signal<any>(null);
  maxPlan = signal(1);
  domainEntries = signal<[string, number][]>([]);

  async ngOnInit() {
    try {
      const d = await firstValueFrom(this.api.get('/api/admin/platform/dashboard'));
      this.maxPlan.set(Math.max(1, ...d.planDistribution.map((p: any) => p.total)));
      this.domainEntries.set(Object.entries(d.domains) as [string, number][]);
      this.d.set(d);
    } catch (e) {
      this.notify.error(e);
    }
  }
}
