import { Component, inject, signal } from '@angular/core';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import { Clipboard } from '@angular/cdk/clipboard';
import { firstValueFrom } from 'rxjs';
import { KIT } from '../../shared/kit';
import { Api } from '../../core/api.service';
import { Notify } from '../../core/notify.service';
import { Session } from '../../core/session.service';

@Component({
  selector: 'jh-share-dialog',
  imports: [KIT],
  templateUrl: './share.dialog.html',
})
export class ShareDialog {
  data = inject<{ id: string; title: string; branchId: string | null }>(MAT_DIALOG_DATA);
  private api = inject(Api);
  private notify = inject(Notify);
  private clipboard = inject(Clipboard);
  session = inject(Session);
  branchId: string | null =
    this.data.branchId ??
    (this.session.branchScoped() ? (this.session.branches()[0]?.id ?? null) : null);
  phone = '';
  busy = signal(false);
  result = signal<any>(null);

  async generate() {
    this.busy.set(true);
    try {
      this.result.set(
        await firstValueFrom(
          this.api.post(`/api/admin/catalogues/${this.data.id}/share`, {
            branchId: this.branchId,
            ...(this.phone ? { phone: this.phone } : {}),
          }),
        ),
      );
    } catch (e) {
      this.notify.error(e);
    } finally {
      this.busy.set(false);
    }
  }

  copy(t: string) {
    this.clipboard.copy(t);
    this.notify.success('Copied');
  }
}
