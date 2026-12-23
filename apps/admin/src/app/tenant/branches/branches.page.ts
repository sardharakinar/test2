import { Component, OnInit, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { KIT } from '../../shared/kit';
import { Api } from '../../core/api.service';
import { Notify } from '../../core/notify.service';
import { Session } from '../../core/session.service';
import { Confirm } from '../../shared/confirm-dialog/confirm.service';
import { P, ROLE_LABELS } from '../../core/models';

@Component({
  selector: 'jh-branches',
  imports: [KIT],
  templateUrl: './branches.page.html',
  styleUrl: './branches.page.scss',
})
export class BranchesPage implements OnInit {
  private api = inject(Api);
  private notify = inject(Notify);
  private confirm = inject(Confirm);
  session = inject(Session);
  p = P;
  roles = ROLE_LABELS;
  list = signal<any[] | null>(null);

  ngOnInit() {
    this.load();
  }
  address(b: any) {
    return (
      [b.addressLine, b.city, b.state, b.pincode].filter((x) => !!x).join(', ') || 'No address yet'
    );
  }
  async load() {
    try {
      this.list.set(await firstValueFrom(this.api.get('/api/admin/branches')));
    } catch (e) {
      this.notify.error(e);
    }
  }
  async primary(b: any) {
    try {
      await firstValueFrom(this.api.post(`/api/admin/branches/${b.id}/set-primary`));
      this.notify.success(`${b.name} is now the primary branch`);
      this.load();
      this.session.refreshBranches();
    } catch (e) {
      this.notify.error(e);
    }
  }
  async status(b: any) {
    const off = b.isActive;
    if (
      off &&
      !(await this.confirm.ask({
        title: `Deactivate ${b.name}?`,
        message: 'It disappears from the storefront branch selector. Stock and history are kept.',
        danger: true,
        confirmText: 'Deactivate',
      }))
    )
      return;
    try {
      await firstValueFrom(this.api.post(`/api/admin/branches/${b.id}/status`, { isActive: !off }));
      this.notify.success(off ? 'Branch deactivated' : 'Branch activated');
      this.load();
      this.session.refreshBranches();
    } catch (e) {
      this.notify.error(e);
    }
  }
}
