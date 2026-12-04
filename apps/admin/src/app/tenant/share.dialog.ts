import { Component, inject, signal } from '@angular/core';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import { Clipboard } from '@angular/cdk/clipboard';
import { firstValueFrom } from 'rxjs';
import { KIT } from '../shared/kit';
import { Api } from '../core/api.service';
import { Notify } from '../core/notify.service';
import { Session } from '../core/session.service';

@Component({
  selector: 'jh-share-dialog',
  imports: [KIT],
  template: `
    <h2 mat-dialog-title>Share “{{ data.title }}”</h2>
    <mat-dialog-content>
      <div class="jh-form">
        <mat-form-field><mat-label>Show prices & stock for branch</mat-label>
          <mat-select [(ngModel)]="branchId">
            @if (!session.branchScoped()) {<mat-option [value]="null">Catalogue default</mat-option>}
            @for (b of session.activeBranches(); track b.id) {<mat-option [value]="b.id">{{ b.name }}</mat-option>}
          </mat-select>
        </mat-form-field>
        <mat-form-field><mat-label>Send to WhatsApp number (optional)</mat-label><input matInput [(ngModel)]="phone" placeholder="+91 98250 12345" /></mat-form-field>
      </div>
      <button mat-flat-button (click)="generate()" [disabled]="busy()"><mat-icon>link</mat-icon> Create share link</button>
      @if (result(); as r) {
        <div class="jh-card jh-mt" style="background:var(--jh-color-surface-muted)">
          <div class="jh-subtle">Link</div>
          <div class="jh-row" style="flex-wrap:nowrap"><span class="jh-mono" style="word-break:break-all">{{ r.url }}</span><button mat-icon-button (click)="copy(r.url)"><mat-icon>content_copy</mat-icon></button></div>
          <div class="jh-subtle jh-mt">Message</div>
          <pre style="white-space:pre-wrap;font-family:inherit;margin:4px 0">{{ r.text }}</pre>
          <div class="jh-row">
            <button mat-stroked-button (click)="copy(r.text)"><mat-icon>content_copy</mat-icon> Copy message</button>
            <a mat-flat-button [href]="r.whatsappDirectUrl ?? r.whatsappShareUrl" target="_blank" rel="noopener"><mat-icon>chat</mat-icon> Share on WhatsApp</a>
            <a mat-button [href]="r.url" target="_blank" rel="noopener">Open</a>
          </div>
        </div>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end"><button mat-button mat-dialog-close>Close</button></mat-dialog-actions>
  `,
})
export class ShareDialog {
  data = inject<{ id: string; title: string; branchId: string | null }>(MAT_DIALOG_DATA);
  private api = inject(Api);
  private notify = inject(Notify);
  private clipboard = inject(Clipboard);
  session = inject(Session);
  branchId: string | null = this.data.branchId ?? (this.session.branchScoped() ? (this.session.branches()[0]?.id ?? null) : null);
  phone = '';
  busy = signal(false);
  result = signal<any>(null);

  async generate() {
    this.busy.set(true);
    try {
      this.result.set(await firstValueFrom(this.api.post(`/api/admin/catalogues/${this.data.id}/share`, { branchId: this.branchId, ...(this.phone ? { phone: this.phone } : {}) })));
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
