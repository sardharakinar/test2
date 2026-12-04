import { Component, OnInit, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { PageEvent } from '@angular/material/paginator';
import { firstValueFrom } from 'rxjs';
import { KIT } from '../shared/kit';
import { Api, downloadBlob } from '../core/api.service';
import { Notify, errorMessage } from '../core/notify.service';
import { Session } from '../core/session.service';
import { Confirm } from '../shared/dialogs';
import { ShareDialog } from './share.dialog';
import { P } from '../core/models';

@Component({
  selector: 'jh-catalogues',
  imports: [KIT],
  template: `
    <div class="jh-page">
      <jh-page-header eyebrow="Catalogue" title="Catalogues" subtitle="Curated product collections you can share as a link or PDF — and reuse anytime.">
        @if (session.can(p.CATALOGUES_MANAGE)) {<button mat-flat-button (click)="create()"><mat-icon>add</mat-icon> New catalogue</button>}
      </jh-page-header>
      @if (error()) {<div class="jh-banner gold jh-mb"><mat-icon>workspace_premium</mat-icon><span>{{ error() }}</span><span class="jh-spacer"></span><a mat-stroked-button routerLink="/app/subscription">View plans</a></div>}
      <div class="jh-filters"><mat-form-field><mat-label>Search</mat-label><input matInput [(ngModel)]="search" (keyup.enter)="load()" /></mat-form-field></div>
      @if (!data()) { <jh-loading /> } @else {
        <div class="jh-grid jh-grid-3">
          @for (c of data().items; track c.id) {
            <div class="jh-card flush cat">
              <div class="cover" [style.background-image]="c.coverUrl ? 'url(' + c.coverUrl + ')' : null" (click)="open(c.id)">
                @if (!c.coverUrl) {<mat-icon>auto_stories</mat-icon>}
              </div>
              <div style="padding:16px">
                <div class="jh-row"><a class="jh-strong title" (click)="open(c.id)">{{ c.title }}</a><span class="jh-spacer"></span><jh-chip [status]="c.isPublished ? 'PUBLISHED' : 'DRAFT'" /></div>
                <div class="jh-subtle">{{ c.productCount }} products · {{ c.branch?.name ?? 'All branches' }} · shared {{ c.shareCount }}×</div>
                <p class="jh-muted desc">{{ c.description }}</p>
                <div class="jh-row">
                  <button mat-stroked-button (click)="share(c)" [disabled]="!c.isPublished" [matTooltip]="c.isPublished ? '' : 'Publish to share'"><mat-icon>share</mat-icon> Share</button>
                  <button mat-stroked-button (click)="pdf(c)"><mat-icon>picture_as_pdf</mat-icon> PDF</button>
                  <span class="jh-spacer"></span>
                  @if (session.can(p.CATALOGUES_MANAGE)) {
                    <button mat-icon-button [matMenuTriggerFor]="m"><mat-icon>more_vert</mat-icon></button>
                    <mat-menu #m="matMenu">
                      <button mat-menu-item (click)="open(c.id)"><mat-icon>edit</mat-icon> Edit</button>
                      <button mat-menu-item (click)="duplicate(c)"><mat-icon>content_copy</mat-icon> Duplicate</button>
                      <a mat-menu-item [href]="c.publicUrl" target="_blank" rel="noopener"><mat-icon>open_in_new</mat-icon> Open public page</a>
                      <button mat-menu-item (click)="remove(c)"><mat-icon>delete</mat-icon> Delete</button>
                    </mat-menu>
                  }
                </div>
              </div>
            </div>
          } @empty {
            <div class="jh-card" style="grid-column:1/-1"><jh-empty icon="auto_stories" title="No catalogues yet" text="Create a catalogue such as “Bridal Collection” and share it with retailers on WhatsApp." /></div>
          }
        </div>
        @if (data().total > data().pageSize) {<mat-paginator [length]="data().total" [pageIndex]="data().page - 1" [pageSize]="data().pageSize" (page)="load($event)" />}
      }
    </div>
  `,
  styles: [`.cover{height:150px;background:var(--jh-color-secondary) center/cover;display:grid;place-items:center;cursor:pointer}.cover mat-icon{color:var(--jh-color-accent-light);font-size:40px;width:40px;height:40px}.title{cursor:pointer;font-size:16px}.desc{min-height:38px;font-size:13px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}`],
})
export class CataloguesPage implements OnInit {
  private api = inject(Api);
  private notify = inject(Notify);
  private router = inject(Router);
  private dialog = inject(MatDialog);
  private confirm = inject(Confirm);
  session = inject(Session);
  p = P;
  data = signal<any>(null);
  error = signal<string | null>(null);
  search = '';

  ngOnInit() {
    this.load();
  }
  async load(e?: PageEvent) {
    try {
      this.data.set(await firstValueFrom(this.api.get('/api/admin/catalogues', { search: this.search, page: (e?.pageIndex ?? 0) + 1, pageSize: 24 })));
    } catch (err) {
      this.notify.error(err);
    }
  }
  open(id: string) {
    this.router.navigate(['/app/catalogues', id]);
  }
  async create() {
    this.error.set(null);
    try {
      const branchId = this.session.branchScoped() ? this.session.branches()[0]?.id : null;
      const c = await firstValueFrom(this.api.post('/api/admin/catalogues', { title: `New catalogue ${new Date().toLocaleDateString('en-IN')}`, isPublished: false, ...(branchId ? { branchId } : {}) }));
      this.router.navigate(['/app/catalogues', c.id]);
    } catch (e) {
      this.error.set(errorMessage(e));
    }
  }
  share(c: any) {
    this.dialog.open(ShareDialog, { width: '620px', data: { id: c.id, title: c.title, branchId: c.branch?.id ?? null } }).afterClosed().subscribe(() => this.load());
  }
  async pdf(c: any) {
    try {
      downloadBlob(await firstValueFrom(this.api.blob(`/api/admin/catalogues/${c.id}/pdf`)), `${c.slug}.pdf`);
    } catch (e) {
      this.notify.error(e);
    }
  }
  async duplicate(c: any) {
    try {
      const n = await firstValueFrom(this.api.post(`/api/admin/catalogues/${c.id}/duplicate`));
      this.notify.success('Catalogue duplicated');
      this.open(n.id);
    } catch (e) {
      this.notify.error(e);
    }
  }
  async remove(c: any) {
    if (!(await this.confirm.ask({ title: `Delete ${c.title}?`, message: 'Shared links stop working. Products are not affected.', danger: true, confirmText: 'Delete' }))) return;
    try {
      await firstValueFrom(this.api.delete(`/api/admin/catalogues/${c.id}`));
      this.notify.success('Catalogue deleted');
      this.load();
    } catch (e) {
      this.notify.error(e);
    }
  }
}
