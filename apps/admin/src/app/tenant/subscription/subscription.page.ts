import { Component, OnInit, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { KIT } from '../../shared/kit';
import { Api } from '../../core/api.service';
import { Notify } from '../../core/notify.service';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'jh-subscription',
  imports: [KIT],
  templateUrl: './subscription.page.html',
  styleUrl: './subscription.page.scss',
})
export class SubscriptionPage implements OnInit {
  private api = inject(Api);
  private notify = inject(Notify);
  support = environment.supportEmail;
  s = signal<any>(null);
  encode = encodeURIComponent;

  async ngOnInit() {
    try {
      this.s.set(await firstValueFrom(this.api.get('/api/admin/subscription')));
    } catch (e) {
      this.notify.error(e);
    }
  }
}
