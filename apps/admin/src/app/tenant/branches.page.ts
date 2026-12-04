import { Component, OnInit, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { KIT } from '../shared/kit';
import { Api } from '../core/api.service';
import { Notify } from '../core/notify.service';
import { Session } from '../core/session.service';
import { Confirm } from '../shared/dialogs';
import { P, ROLE_LABELS } from '../core/models';

@Component({
  selector: 'jh-branches',
  imports: [KIT],
  template: `
    <div class="jh-page">
      <jh-page-header eyebrow="Operations" title="Branches" subtitle="Every physical showroom. Customers pick a branch on your website to see its stock, prices and WhatsApp.">
        @if (session.can(p.REPORTS_VIEW)) {<a mat-stroked-button routerLink="/app/reports"><mat-icon>insights</mat-icon> Branch reports</a>}
        @if (session.can(p.BRANCHES_MANAGE) && !session.branchScoped()) {<a mat-flat-button routerLink="/app/branches/new"><mat-icon>add</mat-icon> Add branch</a>}
      </jh-page-header>
      @if (!list()) { <jh-loading /> } @else {
        <div class="jh-grid jh-grid-3">
          @for (b of list(); track b.id) {
            <div class="jh-card branch" [class.off]="!b.isActive">
              <div class="jh-row">
                <div class="jh-card-title" style="margin:0">{{ b.name }}</div>
                <span class="jh-spacer"></span>
                @if (b.isPrimary) {<jh-chip label="Primary" tone="gold" />}
                <jh-chip [status]="b.isActive ? 'ACTIVE' : 'INACTIVE'" />
              </div>
              <div class="jh-subtle jh-mono">{{ b.code }} · /{{ b.slug }}</div>
              <p class="jh-muted addr">{{ address(b) }}</p>
              <div class="jh-row jh-subtle"><mat-icon style="font-size:16px;width:16px;height:16px">chat</mat-icon> {{ b.whatsapp ?? 'WhatsApp not set' }} <span class="jh-spacer"></span> <mat-icon style="font-size:16px;width:16px;height:16px">call</mat-icon> {{ b.phone ?? '—' }}</div>
              <div class="jh-grid jh-grid-2 jh-mt" style="gap:8px">
                <div><div class="jh-subtle">Units in stock</div><div class="big">{{ b.totalStock | number }}</div></div>
                <div><div class="jh-subtle">Enquiries</div><div class="big">{{ b.enquiryCount }}</div></div>
              </div>
              <div class="jh-section-title">Team</div>
              <div class="jh-row" style="gap:6px">
                @for (s of b.staff; track s.membershipId) {<jh-chip [label]="s.name + ' · ' + roles[s.role]" />} @empty {<span class="jh-subtle">No branch staff assigned</span>}
              </div>
              <div class="jh-row jh-mt">
                <a mat-stroked-button [routerLink]="['/app/branches', b.id]">{{ session.can(p.BRANCHES_MANAGE) ? 'Edit' : 'View' }}</a>
                @if (session.can(p.BRANCHES_MANAGE) && !session.branchScoped()) {
                  <button mat-icon-button [matMenuTriggerFor]="m"><mat-icon>more_vert</mat-icon></button>
                  <mat-menu #m="matMenu">
                    <button mat-menu-item (click)="primary(b)" [disabled]="b.isPrimary || !b.isActive"><mat-icon>star</mat-icon> Set as primary</button>
                    <button mat-menu-item (click)="status(b)" [disabled]="b.isPrimary && b.isActive"><mat-icon>{{ b.isActive ? 'pause_circle' : 'play_circle' }}</mat-icon> {{ b.isActive ? 'Deactivate' : 'Activate' }}</button>
                  </mat-menu>
                }
              </div>
            </div>
          } @empty {
            <jh-empty icon="store" title="No branches" />
          }
        </div>
      }
    </div>
  `,
  styles: [`.branch.off{opacity:.7}.addr{min-height:38px;margin:8px 0}.big{font-family:var(--jh-font-display);font-size:26px;font-weight:600}`],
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
    return [b.addressLine, b.city, b.state, b.pincode].filter((x) => !!x).join(', ') || 'No address yet';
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
    if (off && !(await this.confirm.ask({ title: `Deactivate ${b.name}?`, message: 'It disappears from the storefront branch selector. Stock and history are kept.', danger: true, confirmText: 'Deactivate' }))) return;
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
