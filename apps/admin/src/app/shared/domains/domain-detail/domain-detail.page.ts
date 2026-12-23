import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Clipboard } from '@angular/cdk/clipboard';
import { firstValueFrom } from 'rxjs';
import { KIT } from '../../kit';
import { Api } from '../../../core/api.service';
import { Notify } from '../../../core/notify.service';
import { Session } from '../../../core/session.service';
import { Confirm } from '../../confirm-dialog/confirm.service';

@Component({
  selector: 'jh-domain-detail',
  imports: [KIT],
  templateUrl: './domain-detail.page.html',
  styleUrl: './domain-detail.page.scss',
})
export class DomainDetailPage implements OnInit {
  domainId = input.required<string>();
  private api = inject(Api);
  private notify = inject(Notify);
  private confirm = inject(Confirm);
  private router = inject(Router);
  private clipboard = inject(Clipboard);
  private session = inject(Session);
  platform = inject(ActivatedRoute).snapshot.data['mode'] === 'platform';
  base = computed(() => (this.platform ? '/platform/domains' : '/app/domains'));
  d = signal<any>(null);
  history = signal<any[]>([]);
  busy = signal(false);
  description = '';
  redirectToPrimary = true;
  includeWww = true;
  currentStep = computed(() => {
    const s = this.d()?.steps ?? [];
    const i = s.findIndex((x: any) => !x.done);
    return i < 0 ? s.length : i;
  });

  ngOnInit() {
    this.load();
  }

  async load() {
    try {
      this.set(await firstValueFrom(this.api.get(`/api/admin/domains/${this.domainId()}`)));
      this.loadHistory();
    } catch (e) {
      this.notify.error(e);
    }
  }

  private set(d: any) {
    this.d.set(d);
    this.description = d.description ?? '';
    this.redirectToPrimary = d.redirectToPrimary;
    this.includeWww = d.includeWww;
  }

  async loadHistory() {
    this.history.set(
      await firstValueFrom(
        this.api.get<any[]>(`/api/admin/domains/${this.domainId()}/history`),
      ).catch(() => []),
    );
  }

  async act(action: 'verify' | 'connect' | 'status' | 'set-primary') {
    this.busy.set(true);
    try {
      const d =
        action === 'status'
          ? await firstValueFrom(this.api.get(`/api/admin/domains/${this.domainId()}/status`))
          : await firstValueFrom(this.api.post(`/api/admin/domains/${this.domainId()}/${action}`));
      this.set(d);
      const msg: Record<string, string> = {
        verify: d.dnsVerifiedAt
          ? 'Ownership verified'
          : 'Verification not complete yet — see the message above',
        connect:
          d.status === 'ACTIVE'
            ? 'Domain is live'
            : 'Connection started — check status again shortly',
        status: `Status: ${d.statusLabel}`,
        'set-primary': 'Primary domain updated',
      };
      if (d.lastError && action !== 'set-primary') this.notify.info(msg[action]!);
      else this.notify.success(msg[action]!);
      this.loadHistory();
    } catch (e) {
      this.notify.error(e);
    } finally {
      this.busy.set(false);
    }
  }

  async saveSettings() {
    this.busy.set(true);
    try {
      this.set(
        await firstValueFrom(
          this.api.patch(`/api/admin/domains/${this.domainId()}`, {
            description: this.description || null,
            redirectToPrimary: this.redirectToPrimary,
            ...(this.d().domainType === 'ROOT' ? { includeWww: this.includeWww } : {}),
          }),
        ),
      );
      this.notify.success('Settings saved');
    } catch (e) {
      this.notify.error(e);
    } finally {
      this.busy.set(false);
    }
  }

  async suspend(on: boolean) {
    if (
      !(await this.confirm.ask({
        title: on ? 'Suspend domain?' : 'Restore domain?',
        message: on
          ? 'The storefront stops responding on this hostname immediately.'
          : 'The domain returns to its previous verification state and is re-checked.',
        danger: on,
        confirmText: on ? 'Suspend' : 'Restore',
      }))
    )
      return;
    this.busy.set(true);
    try {
      this.set(
        await firstValueFrom(
          this.api.patch(`/api/admin/domains/${this.domainId()}`, {
            status: on ? 'SUSPENDED' : 'ACTIVE_REQUEST',
          }),
        ),
      );
      this.notify.success(on ? 'Domain suspended' : 'Domain restored');
      this.loadHistory();
    } catch (e) {
      this.notify.error(e);
    } finally {
      this.busy.set(false);
    }
  }

  async remove() {
    if (
      !(await this.confirm.ask({
        title: 'Remove domain?',
        message: `${this.d().hostname} will stop showing the storefront and is removed from the hosting provider.`,
        danger: true,
        confirmText: 'Remove',
      }))
    )
      return;
    try {
      await firstValueFrom(this.api.delete(`/api/admin/domains/${this.domainId()}`));
      this.notify.success('Domain removed');
      this.router.navigate([this.base()]);
    } catch (e) {
      this.notify.error(e);
    }
  }

  copy(text: string) {
    this.clipboard.copy(text);
    this.notify.success('Copied');
  }

  purposeLabel(p: string) {
    return p === 'ownership'
      ? 'Ownership verification'
      : p === 'routing'
        ? 'Point domain to storefront'
        : 'Hosting provider verification';
  }
}
