import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { PageEvent } from '@angular/material/paginator';
import { firstValueFrom } from 'rxjs';
import { KIT } from '../shared/kit';
import { Api } from '../core/api.service';
import { Notify, errorMessage } from '../core/notify.service';
import { Session } from '../core/session.service';
import { P } from '../core/models';

const STATUSES = ['NEW', 'CONTACTED', 'IN_PROGRESS', 'CONVERTED', 'CLOSED'];

@Component({
  selector: 'jh-enquiries',
  imports: [KIT],
  template: `
    <mat-drawer-container class="wrap" [hasBackdrop]="true">
      <mat-drawer #drawer mode="over" position="end" class="drawer" [opened]="!!selected()" (closed)="selected.set(null)">
        @if (selected(); as e) {
          <div class="drawer-in">
            <div class="jh-row"><div class="jh-card-title" style="margin:0">{{ e.reference }}</div><span class="jh-spacer"></span><button mat-icon-button (click)="selected.set(null)"><mat-icon>close</mat-icon></button></div>
            <div class="jh-subtle">{{ e.createdAt | date: 'medium' }} · {{ e.branch.name }} · via {{ e.source | label }}</div>
            <dl class="jh-kv jh-mt">
              <dt>Customer</dt><dd>{{ e.customerName ?? '—' }}</dd>
              <dt>Business</dt><dd>{{ e.businessName ?? '—' }}</dd>
              <dt>Phone</dt><dd>@if (e.customerPhone) {<a [href]="'tel:' + e.customerPhone">{{ e.customerPhone }}</a>} @else {—}</dd>
              <dt>City</dt><dd>{{ e.customerCity ?? '—' }}</dd>
              <dt>Sent to</dt><dd>{{ e.whatsappTo ?? '—' }}</dd>
            </dl>
            @if (e.message) {<p class="jh-banner info jh-mt">{{ e.message }}</p>}
            <div class="jh-section-title">Items</div>
            <table class="jh-table">
              @for (i of e.items; track i.id) {
                <tr><td><div class="jh-strong">{{ i.productName }}</div><div class="jh-subtle jh-mono">{{ i.productCode }} @if (i.variantLabel && i.variantLabel !== 'Standard') {· {{ i.variantLabel }}}</div></td><td>× {{ i.quantity }}</td><td class="jh-right">{{ i.unitPrice | inr }}</td></tr>
              }
            </table>
            @if (session.can(p.ENQUIRIES_MANAGE)) {
              <div class="jh-section-title">Follow-up</div>
              <mat-form-field><mat-label>Status</mat-label><mat-select [(ngModel)]="draftStatus">@for (s of statuses; track s) {<mat-option [value]="s">{{ s | label }}</mat-option>}</mat-select></mat-form-field>
              <mat-form-field><mat-label>Internal notes</mat-label><textarea matInput rows="4" [(ngModel)]="draftNotes"></textarea></mat-form-field>
              <div class="jh-row">
                @if (e.replyUrl) {<a mat-stroked-button [href]="e.replyUrl" target="_blank" rel="noopener"><mat-icon>chat</mat-icon> Reply on WhatsApp</a>}
                <span class="jh-spacer"></span>
                <button mat-flat-button (click)="save()">Save</button>
              </div>
            } @else if (e.replyUrl) {
              <a mat-stroked-button class="jh-mt" [href]="e.replyUrl" target="_blank" rel="noopener"><mat-icon>chat</mat-icon> Reply on WhatsApp</a>
            }
            @if (e.whatsappText) {
              <div class="jh-section-title">Original WhatsApp message</div>
              <pre class="msg">{{ e.whatsappText }}</pre>
            }
          </div>
        }
      </mat-drawer>
      <mat-drawer-content>
        <div class="jh-page">
          <jh-page-header eyebrow="Operations" title="Enquiries" subtitle="Retailer enquiries sent from your website through WhatsApp, by branch." />
          @if (error()) {
            <div class="jh-banner gold"><mat-icon>workspace_premium</mat-icon><span>{{ error() }}</span><span class="jh-spacer"></span><a mat-stroked-button routerLink="/app/subscription">View plans</a></div>
          } @else {
            <div class="jh-row jh-mb">
              <button class="count" [class.on]="status === ''" (click)="status = ''; load()">All <b>{{ total() }}</b></button>
              @for (s of statuses; track s) {
                <button class="count" [class.on]="status === s" (click)="status = s; load()">{{ s | label }} <b>{{ data()?.statusCounts?.[s] ?? 0 }}</b></button>
              }
            </div>
            <div class="jh-filters">
              <mat-form-field><mat-label>Search name, phone, reference, code</mat-label><input matInput [(ngModel)]="search" (keyup.enter)="load()" /></mat-form-field>
              <mat-form-field><mat-label>Branch</mat-label>
                <mat-select [(ngModel)]="branchId" (selectionChange)="load()">
                  <mat-option [value]="''">All my branches</mat-option>
                  @for (b of session.branches(); track b.id) {<mat-option [value]="b.id">{{ b.name }}</mat-option>}
                </mat-select>
              </mat-form-field>
              <mat-form-field><mat-label>From</mat-label><input matInput type="date" [(ngModel)]="from" (change)="load()" /></mat-form-field>
              <mat-form-field><mat-label>To</mat-label><input matInput type="date" [(ngModel)]="to" (change)="load()" /></mat-form-field>
            </div>
            <div class="jh-card flush">
              @if (loading()) {<mat-progress-bar mode="indeterminate" />}
              @if (data(); as d) {
                @if (d.items.length === 0) {
                  <jh-empty icon="forum" title="No enquiries" text="When customers send enquiries from your website they appear here." />
                } @else {
                  <div class="jh-table-wrap"><table class="jh-table">
                    <tr><th>Received</th><th>Customer</th><th>Branch</th><th>Products</th><th>Qty</th><th>Status</th></tr>
                    @for (e of d.items; track e.id) {
                      <tr class="clickable" (click)="open(e)">
                        <td class="jh-nowrap">{{ e.createdAt | ago }}<div class="jh-subtle jh-mono">{{ e.reference }}</div></td>
                        <td><div class="jh-strong">{{ e.customerName ?? 'Customer' }}</div><div class="jh-subtle">{{ e.businessName ?? '' }} {{ e.customerPhone ?? '' }}</div></td>
                        <td>{{ e.branch.name }}</td>
                        <td>@for (i of e.items.slice(0, 2); track i.id) {<div>{{ i.productName }} <span class="jh-subtle">{{ i.variantLabel !== 'Standard' ? i.variantLabel : '' }}</span></div>}@if (e.items.length > 2) {<div class="jh-subtle">+{{ e.items.length - 2 }} more</div>}</td>
                        <td>{{ e.totalQuantity }}</td>
                        <td><jh-chip [status]="e.status" /></td>
                      </tr>
                    }
                  </table></div>
                  <mat-paginator [length]="d.total" [pageIndex]="d.page - 1" [pageSize]="d.pageSize" (page)="load($event)" />
                }
              }
            </div>
          }
        </div>
      </mat-drawer-content>
    </mat-drawer-container>
  `,
  styles: [`.wrap{background:transparent;min-height:calc(100vh - 60px)}.drawer{width:min(480px,100vw)}.drawer-in{padding:22px}.count{border:1px solid var(--jh-color-border);background:var(--jh-color-surface);border-radius:999px;padding:6px 14px;font:inherit;cursor:pointer;color:var(--jh-color-text-muted)}.count b{color:var(--jh-color-text);margin-left:4px}.count.on{border-color:var(--jh-color-accent);background:var(--jh-color-accent-soft);color:var(--jh-color-accent-strong)}.msg{white-space:pre-wrap;font-family:inherit;background:var(--jh-color-surface-muted);padding:12px;border-radius:var(--jh-radius-md);font-size:13px}`],
})
export class EnquiriesPage implements OnInit {
  private api = inject(Api);
  private notify = inject(Notify);
  private route = inject(ActivatedRoute);
  session = inject(Session);
  p = P;
  statuses = STATUSES;
  data = signal<any>(null);
  loading = signal(false);
  error = signal<string | null>(null);
  selected = signal<any>(null);
  total = signal(0);
  status = '';
  search = '';
  branchId = '';
  from = '';
  to = '';
  draftStatus = 'NEW';
  draftNotes = '';

  async ngOnInit() {
    await this.load();
    const open = this.route.snapshot.queryParamMap.get('open');
    if (open) this.openId(open);
  }

  async load(e?: PageEvent) {
    this.loading.set(true);
    try {
      const d = await firstValueFrom(
        this.api.get('/api/admin/enquiries', {
          status: this.status,
          search: this.search,
          branchId: this.branchId,
          from: this.from ? new Date(this.from).toISOString() : '',
          to: this.to ? new Date(this.to + 'T23:59:59').toISOString() : '',
          page: (e?.pageIndex ?? 0) + 1,
          pageSize: e?.pageSize ?? 20,
        }),
      );
      this.data.set(d);
      this.total.set(Object.values(d.statusCounts as Record<string, number>).reduce((a, n) => a + n, 0));
    } catch (err) {
      this.error.set(errorMessage(err));
    } finally {
      this.loading.set(false);
    }
  }

  open(e: any) {
    this.openId(e.id);
  }

  async openId(id: string) {
    try {
      const e = await firstValueFrom(this.api.get(`/api/admin/enquiries/${id}`));
      this.draftStatus = e.status;
      this.draftNotes = e.internalNotes ?? '';
      this.selected.set(e);
    } catch (err) {
      this.notify.error(err);
    }
  }

  async save() {
    try {
      const e = await firstValueFrom(this.api.patch(`/api/admin/enquiries/${this.selected().id}`, { status: this.draftStatus, internalNotes: this.draftNotes || null }));
      this.selected.set(e);
      this.notify.success('Enquiry updated');
      this.load();
    } catch (err) {
      this.notify.error(err);
    }
  }
}
