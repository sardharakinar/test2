import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Clipboard } from '@angular/cdk/clipboard';
import { firstValueFrom } from 'rxjs';
import { KIT } from '../kit';
import { Api } from '../../core/api.service';
import { Notify } from '../../core/notify.service';
import { Session } from '../../core/session.service';
import { Confirm } from '../dialogs';

@Component({
  selector: 'jh-domain-detail',
  imports: [KIT],
  template: `
    <div class="jh-page" style="max-width:1100px">
      @if (!d()) { <jh-loading /> } @else {
        <a class="jh-link" [routerLink]="base()"><mat-icon style="vertical-align:middle;font-size:18px">arrow_back</mat-icon> All domains</a>
        <jh-page-header [title]="d().hostname" [subtitle]="(d().domainType === 'ROOT' ? 'Root domain' : 'Subdomain') + (platform && d().tenant ? ' · ' + d().tenant.name : '')">
          <jh-chip [status]="d().status" [label]="d().statusLabel" />
          @if (d().isPrimary) {<jh-chip label="Primary" tone="gold" />}
        </jh-page-header>

        @if (d().isLocalDemo) {
          <div class="jh-banner info jh-mb"><mat-icon>info</mat-icon><span><b>Local demo — not publicly verified.</b> This hostname only works on this computer (add it to your hosts file). No public DNS check is performed.</span></div>
        }
        @if (d().status === 'SUSPENDED') {
          <div class="jh-banner error jh-mb"><mat-icon>block</mat-icon> This domain is suspended and does not serve the storefront.</div>
        }
        @if (d().lastError) {
          <div class="jh-banner warning jh-mb"><mat-icon>report</mat-icon><span>{{ d().lastError }}</span></div>
        }

        <div class="jh-card jh-mb">
          <div class="steps">
            @for (s of d().steps; track s.key; let i = $index) {
              <div class="step" [class.done]="s.done" [class.current]="i === currentStep()">
                <div class="dot">@if (s.done) {<mat-icon>check</mat-icon>} @else {{{ i + 1 }}}</div>
                <div class="step-label">{{ s.label }}</div>
              </div>
            }
          </div>
          <div class="jh-row jh-mt">
            <button mat-flat-button (click)="act('verify')" [disabled]="busy() || d().status === 'SUSPENDED'"><mat-icon>verified</mat-icon> Verify domain</button>
            <button mat-stroked-button (click)="act('connect')" [disabled]="busy() || !d().dnsVerifiedAt || d().status === 'SUSPENDED'" matTooltip="Available after ownership is verified"><mat-icon>link</mat-icon> Connect to storefront</button>
            <button mat-stroked-button (click)="act('status')" [disabled]="busy()"><mat-icon>refresh</mat-icon> Check status</button>
            <button mat-stroked-button (click)="act('set-primary')" [disabled]="busy() || d().isPrimary || d().status !== 'ACTIVE'"><mat-icon>star</mat-icon> Set as primary</button>
            <span class="jh-spacer"></span>
            @if (busy()) {<mat-spinner diameter="22" />}
            <span class="jh-subtle">Last checked {{ d().lastCheckedAt | ago }}</span>
          </div>
          @if (!d().hostingConfigured && !d().isLocalDemo) {
            <p class="jh-subtle jh-mt">The hosting connection is completed by JewelleryHub support on this server. Verification of ownership still works.</p>
          }
        </div>

        @if (!d().isLocalDemo) {
          <div class="jh-card flush jh-mb">
            <div class="jh-card-title" style="padding:18px 20px 0">DNS records to add at your domain registrar</div>
            <p class="jh-muted" style="padding:0 20px">Log in where you bought the domain (GoDaddy, Hostinger, BigRock, Cloudflare…), open DNS settings and add these records exactly. Changes can take a few minutes up to 48 hours.</p>
            <div class="jh-table-wrap"><table class="jh-table">
              <tr><th>Purpose</th><th>Type</th><th>Name / Host</th><th>Value</th><th>TTL</th><th>Status</th></tr>
              @for (r of d().dnsRecords; track $index) {
                <tr>
                  <td>{{ purposeLabel(r.purpose) }}@if (r.note) {<div class="jh-subtle">{{ r.note }}</div>}</td>
                  <td class="jh-mono">{{ r.type }}</td>
                  <td><span class="jh-mono">{{ r.name }}</span> <button mat-icon-button (click)="copy(r.name)" matTooltip="Copy"><mat-icon>content_copy</mat-icon></button><div class="jh-subtle">{{ r.host }}</div></td>
                  <td><span class="jh-mono" style="word-break:break-all">{{ r.value }}</span> <button mat-icon-button (click)="copy(r.value)" matTooltip="Copy"><mat-icon>content_copy</mat-icon></button></td>
                  <td>{{ r.ttl ?? 'Auto' }}</td>
                  <td>@if (r.status) {<jh-chip [status]="r.status === 'ok' ? 'VERIFIED' : r.status === 'incorrect' ? 'VERIFICATION_FAILED' : 'PENDING'" [label]="r.status === 'ok' ? 'Found' : r.status === 'incorrect' ? 'Incorrect' : r.status === 'missing' ? 'Not found yet' : 'Unknown'" />} @else {<span class="jh-muted">—</span>}</td>
                </tr>
              } @empty {
                <tr><td colspan="6" class="jh-muted">Routing records are not available yet — the hosting target has not been configured on the server.</td></tr>
              }
            </table></div>
          </div>
        }

        <div class="jh-grid jh-grid-2">
          <div class="jh-card">
            <div class="jh-card-title">Settings</div>
            <div class="jh-stack">
              <mat-form-field><mat-label>Description</mat-label><input matInput [(ngModel)]="description" /></mat-form-field>
              <mat-slide-toggle [(ngModel)]="redirectToPrimary">Redirect visitors to the primary domain</mat-slide-toggle>
              @if (d().domainType === 'ROOT') {
                <mat-slide-toggle [(ngModel)]="includeWww">Also serve www.{{ d().hostname }}</mat-slide-toggle>
              }
              <div class="jh-row"><span class="jh-spacer"></span><button mat-flat-button (click)="saveSettings()" [disabled]="busy()">Save settings</button></div>
            </div>
          </div>
          <div class="jh-card">
            <div class="jh-card-title">Details</div>
            <dl class="jh-kv">
              <dt>Verification</dt><dd>{{ d().verificationMethod === 'LOCAL_DEMO' ? 'Local demo (no DNS check)' : 'DNS TXT ownership challenge' }}</dd>
              <dt>Ownership verified</dt><dd>{{ d().dnsVerifiedAt ? (d().dnsVerifiedAt | date: 'medium') : 'Not yet' }}</dd>
              <dt>Connected</dt><dd>{{ d().connectedAt ? (d().connectedAt | date: 'medium') : 'Not yet' }}</dd>
              <dt>Live since</dt><dd>{{ d().activatedAt ? (d().activatedAt | date: 'medium') : '—' }}</dd>
              <dt>HTTPS</dt><dd>{{ d().sslStatus === 'ACTIVE' ? 'Certificate active' : d().sslStatus === 'NOT_APPLICABLE_LOCAL' ? 'Not applicable (local)' : 'Pending' }}</dd>
              <dt>Hosting provider</dt><dd>{{ d().hostingProvider ?? '—' }}</dd>
            </dl>
            <div class="jh-row jh-mt">
              @if (platform) {
                @if (d().status === 'SUSPENDED') {
                  <button mat-stroked-button (click)="suspend(false)"><mat-icon>restart_alt</mat-icon> Restore</button>
                } @else {
                  <button mat-stroked-button (click)="suspend(true)"><mat-icon>block</mat-icon> Suspend</button>
                }
              }
              <span class="jh-spacer"></span>
              <button mat-flat-button class="jh-danger" (click)="remove()" [disabled]="d().status === 'SUSPENDED' && !platform"><mat-icon>delete</mat-icon> Remove domain</button>
            </div>
          </div>
        </div>

        <div class="jh-card flush jh-mt">
          <div class="jh-card-title" style="padding:18px 20px 0">History</div>
          <div class="jh-table-wrap"><table class="jh-table">
            <tr><th>When</th><th>Event</th><th>By</th><th>Change</th></tr>
            @for (h of history(); track h.id) {
              <tr><td class="jh-nowrap">{{ h.createdAt | date: 'medium' }}</td><td class="jh-mono">{{ h.action }}</td><td>{{ h.user?.name ?? 'System' }}</td><td class="jh-subtle">{{ h.metadata?.from ? (h.metadata.from | label) + ' → ' + (h.metadata.to | label) : '' }}</td></tr>
            } @empty {
              <tr><td colspan="4" class="jh-muted">No history.</td></tr>
            }
          </table></div>
        </div>
      }
    </div>
  `,
  styles: [`.steps{display:grid;grid-template-columns:repeat(5,1fr);gap:8px}.step{display:flex;flex-direction:column;align-items:center;text-align:center;gap:8px;position:relative}.step:not(:last-child)::after{content:'';position:absolute;top:16px;left:calc(50% + 22px);right:calc(-50% + 22px);height:2px;background:var(--jh-color-border)}.step.done:not(:last-child)::after{background:var(--jh-color-accent)}.dot{width:34px;height:34px;border-radius:50%;display:grid;place-items:center;background:var(--jh-color-surface-muted);color:var(--jh-color-text-muted);font-weight:700;border:2px solid var(--jh-color-border)}.dot mat-icon{font-size:18px;width:18px;height:18px}.step.done .dot{background:var(--jh-color-accent);border-color:var(--jh-color-accent);color:var(--jh-color-white)}.step.current .dot{border-color:var(--jh-color-accent);color:var(--jh-color-accent-strong)}.step-label{font-size:12.5px;color:var(--jh-color-text-muted)}.step.done .step-label{color:var(--jh-color-text)}@media(max-width:720px){.step-label{font-size:11px}}`],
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
    this.history.set(await firstValueFrom(this.api.get<any[]>(`/api/admin/domains/${this.domainId()}/history`)).catch(() => []));
  }

  async act(action: 'verify' | 'connect' | 'status' | 'set-primary') {
    this.busy.set(true);
    try {
      const d = action === 'status' ? await firstValueFrom(this.api.get(`/api/admin/domains/${this.domainId()}/status`)) : await firstValueFrom(this.api.post(`/api/admin/domains/${this.domainId()}/${action}`));
      this.set(d);
      const msg: Record<string, string> = {
        verify: d.dnsVerifiedAt ? 'Ownership verified' : 'Verification not complete yet — see the message above',
        connect: d.status === 'ACTIVE' ? 'Domain is live' : 'Connection started — check status again shortly',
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
    if (!(await this.confirm.ask({ title: on ? 'Suspend domain?' : 'Restore domain?', message: on ? 'The storefront stops responding on this hostname immediately.' : 'The domain returns to its previous verification state and is re-checked.', danger: on, confirmText: on ? 'Suspend' : 'Restore' }))) return;
    this.busy.set(true);
    try {
      this.set(await firstValueFrom(this.api.patch(`/api/admin/domains/${this.domainId()}`, { status: on ? 'SUSPENDED' : 'ACTIVE_REQUEST' })));
      this.notify.success(on ? 'Domain suspended' : 'Domain restored');
      this.loadHistory();
    } catch (e) {
      this.notify.error(e);
    } finally {
      this.busy.set(false);
    }
  }

  async remove() {
    if (!(await this.confirm.ask({ title: 'Remove domain?', message: `${this.d().hostname} will stop showing the storefront and is removed from the hosting provider.`, danger: true, confirmText: 'Remove' }))) return;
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
    return p === 'ownership' ? 'Ownership verification' : p === 'routing' ? 'Point domain to storefront' : 'Hosting provider verification';
  }
}
