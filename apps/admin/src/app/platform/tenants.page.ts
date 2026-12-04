import { Component, OnInit, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { PageEvent } from '@angular/material/paginator';
import { KIT } from '../shared/kit';
import { Api } from '../core/api.service';
import { Notify } from '../core/notify.service';
import { Paged } from '../core/models';
import { Session } from '../core/session.service';

@Component({
  selector: 'jh-tenants',
  imports: [KIT],
  template: `
    <div class="jh-page">
      <jh-page-header eyebrow="Platform" title="Wholesalers" subtitle="Every jewellery wholesaler using JewelleryHub.">
        <a mat-flat-button routerLink="/platform/tenants/new"><mat-icon>add</mat-icon> New wholesaler</a>
      </jh-page-header>
      <div class="jh-filters">
        <mat-form-field><mat-label>Search</mat-label><input matInput [(ngModel)]="search" (keyup.enter)="load(1)" placeholder="Name, store URL or city" /><mat-icon matSuffix>search</mat-icon></mat-form-field>
        <mat-form-field><mat-label>Status</mat-label>
          <mat-select [(ngModel)]="status" (selectionChange)="load(1)">
            <mat-option [value]="''">All</mat-option><mat-option value="ACTIVE">Active</mat-option><mat-option value="SUSPENDED">Suspended</mat-option><mat-option value="INACTIVE">Inactive</mat-option>
          </mat-select>
        </mat-form-field>
      </div>
      <div class="jh-card flush">
        @if (loading()) {
          <mat-progress-bar mode="indeterminate" />
        }
        @if (data(); as d) {
          @if (d.items.length === 0) {
            <jh-empty icon="storefront" title="No wholesalers found" text="Create the first wholesaler to start a demo." />
          } @else {
            <div class="jh-table-wrap">
              <table class="jh-table">
                <tr><th>Wholesaler</th><th>Status</th><th>Plan</th><th>Branches</th><th>Products</th><th>Storage</th><th>Domain</th><th></th></tr>
                @for (t of d.items; track t.id) {
                  <tr class="clickable" (click)="open(t.id)">
                    <td><div class="jh-strong">{{ t.name }} @if (t.isDemo) {<jh-chip label="Demo" tone="gold" />}</div><div class="jh-subtle">/store/{{ t.slug }} · {{ t.city ?? '—' }}</div></td>
                    <td><jh-chip [status]="t.status" /></td>
                    <td><div>{{ t.plan?.name ?? 'No plan' }}</div><jh-chip [status]="t.subscriptionStatus" /></td>
                    <td>{{ t.branchCount }}</td>
                    <td>{{ t.productCount }}</td>
                    <td class="jh-nowrap">{{ t.storageUsedBytes | bytes }} <span class="jh-subtle">/ {{ t.storageLimitBytes | bytes }}</span></td>
                    <td>@if (t.primaryDomain) {<span class="jh-mono">{{ t.primaryDomain.hostname }}</span>} @else {<span class="jh-muted">—</span>}</td>
                    <td class="jh-right" (click)="$event.stopPropagation()">
                      <button mat-stroked-button (click)="session.openSupport(t.id)" [disabled]="t.status !== 'ACTIVE'" matTooltip="Open this wholesaler's admin in support mode"><mat-icon>login</mat-icon> Open admin</button>
                    </td>
                  </tr>
                }
              </table>
            </div>
            <mat-paginator [length]="d.total" [pageIndex]="d.page - 1" [pageSize]="d.pageSize" [pageSizeOptions]="[20, 50]" (page)="page($event)" />
          }
        }
      </div>
    </div>
  `,
})
export class TenantsPage implements OnInit {
  private api = inject(Api);
  private notify = inject(Notify);
  private router = inject(Router);
  session = inject(Session);
  data = signal<Paged<any> | null>(null);
  loading = signal(false);
  search = '';
  status = '';
  pageSize = 20;

  ngOnInit() {
    this.load(1);
  }

  async load(page: number) {
    this.loading.set(true);
    try {
      this.data.set(await firstValueFrom(this.api.get('/api/admin/platform/tenants', { search: this.search, status: this.status, page, pageSize: this.pageSize })));
    } catch (e) {
      this.notify.error(e);
    } finally {
      this.loading.set(false);
    }
  }

  page(e: PageEvent) {
    this.pageSize = e.pageSize;
    this.load(e.pageIndex + 1);
  }

  open(id: string) {
    this.router.navigate(['/platform/tenants', id]);
  }
}
