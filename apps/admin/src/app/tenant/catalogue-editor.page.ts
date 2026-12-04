import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { Subject, catchError, debounceTime, distinctUntilChanged, firstValueFrom, of, switchMap } from 'rxjs';
import { KIT } from '../shared/kit';
import { Api, downloadBlob } from '../core/api.service';
import { Notify } from '../core/notify.service';
import { Session } from '../core/session.service';
import { Uploader, ACCEPT } from '../shared/upload.service';
import { ShareDialog } from './share.dialog';
import { P } from '../core/models';

@Component({
  selector: 'jh-catalogue-editor',
  imports: [KIT],
  template: `
    <div class="jh-page" style="max-width:1150px">
      <a class="jh-link" routerLink="/app/catalogues"><mat-icon style="vertical-align:middle;font-size:18px">arrow_back</mat-icon> Catalogues</a>
      @if (!c()) { <jh-loading /> } @else {
        <jh-page-header [title]="c().title" [subtitle]="c().products.length + ' products'">
          <a mat-stroked-button [href]="c().publicUrl" target="_blank" rel="noopener"><mat-icon>open_in_new</mat-icon> Preview</a>
          <button mat-stroked-button (click)="pdf()"><mat-icon>picture_as_pdf</mat-icon> Export PDF</button>
          <button mat-flat-button (click)="share()" [disabled]="!c().isPublished"><mat-icon>share</mat-icon> Share</button>
        </jh-page-header>
        <div class="jh-grid jh-grid-3">
          <div class="jh-card" style="grid-column:span 2">
            <form [formGroup]="form" class="jh-form" (ngSubmit)="save()">
              <mat-form-field class="span-2"><mat-label>Title</mat-label><input matInput formControlName="title" /></mat-form-field>
              <mat-form-field class="span-2"><mat-label>Description</mat-label><textarea matInput rows="3" formControlName="description"></textarea></mat-form-field>
              <mat-form-field><mat-label>Branch (prices & stock shown)</mat-label>
                <mat-select formControlName="branchId">
                  @if (!session.branchScoped()) {<mat-option [value]="null">All branches — visitor chooses</mat-option>}
                  @for (b of session.activeBranches(); track b.id) {<mat-option [value]="b.id">{{ b.name }}</mat-option>}
                </mat-select>
              </mat-form-field>
              <mat-form-field><mat-label>URL name</mat-label><input matInput formControlName="slug" /></mat-form-field>
              <div class="span-2 jh-row">
                <mat-slide-toggle formControlName="isPublished">Published (link works)</mat-slide-toggle>
                <mat-slide-toggle formControlName="showPrices">Show prices</mat-slide-toggle>
                <span class="jh-spacer"></span>
                @if (canEdit()) {<button mat-flat-button [disabled]="form.invalid || form.pristine">Save</button>}
              </div>
            </form>
          </div>
          <div class="jh-card">
            <div class="jh-card-title">Cover image</div>
            @if (c().cover) {<img [src]="c().cover.thumbUrl" alt="" style="width:100%;border-radius:var(--jh-radius-md);aspect-ratio:16/9;object-fit:cover" />}
            @if (canEdit() && session.can(p.MEDIA_UPLOAD)) {
              <input #cf type="file" hidden [accept]="accept" (change)="cover($event)" /><button mat-stroked-button class="jh-mt" type="button" (click)="cf.click()"><mat-icon>image</mat-icon> {{ c().cover ? 'Replace cover' : 'Upload cover' }}</button>
              @if (uploading()) {<mat-progress-bar mode="indeterminate" class="jh-mt" />}
            }
            <dl class="jh-kv jh-mt"><dt>Shared</dt><dd>{{ c().shareCount }} times</dd><dt>Last shared</dt><dd>{{ c().lastSharedAt | ago }}</dd></dl>
          </div>
        </div>

        <div class="jh-card flush jh-mt">
          <div class="jh-row" style="padding:16px 20px">
            <div class="jh-card-title" style="margin:0">Products</div><span class="jh-spacer"></span>
            @if (canEdit()) {
              <mat-form-field style="width:360px" subscriptSizing="dynamic"><mat-label>Add products — search name or code</mat-label>
                <input matInput [matAutocomplete]="auto" (input)="search$.next($any($event.target).value)" #q />
                <mat-autocomplete #auto="matAutocomplete" (optionSelected)="add($event.option.value); q.value = ''">
                  @for (p of results(); track p.id) {<mat-option [value]="p" [disabled]="has(p.id)">{{ p.name }} · {{ p.code }} @if (has(p.id)) {(added)}</mat-option>}
                </mat-autocomplete>
              </mat-form-field>
            }
          </div>
          <div class="jh-table-wrap"><table class="jh-table">
            @for (p of c().products; track p.productId; let i = $index) {
              <tr>
                <td style="width:56px">@if (p.thumbUrl) {<img class="jh-thumb" [src]="p.thumbUrl" alt="" />} @else {<div class="jh-thumb"></div>}</td>
                <td><div class="jh-strong">{{ p.name }}</div><div class="jh-subtle jh-mono">{{ p.code }} · {{ p.category ?? '' }}</div></td>
                <td>@if (p.status !== 'PUBLISHED') {<jh-chip [status]="p.status" label="Not published — hidden in catalogue" />}</td>
                <td class="jh-right jh-nowrap">@if (canEdit()) {
                  <button mat-icon-button (click)="move(i, -1)" [disabled]="i === 0"><mat-icon>arrow_upward</mat-icon></button>
                  <button mat-icon-button (click)="move(i, 1)" [disabled]="i === c().products.length - 1"><mat-icon>arrow_downward</mat-icon></button>
                  <button mat-icon-button (click)="removeProduct(p.productId)"><mat-icon>close</mat-icon></button>
                }</td>
              </tr>
            } @empty {
              <tr><td class="jh-muted" style="padding:20px">No products yet. Search above to add products.</td></tr>
            }
          </table></div>
        </div>
      }
    </div>
  `,
})
export class CatalogueEditorPage implements OnInit {
  id = input.required<string>();
  private api = inject(Api);
  private notify = inject(Notify);
  private dialog = inject(MatDialog);
  private uploader = inject(Uploader);
  session = inject(Session);
  p = P;
  accept = ACCEPT.image;
  c = signal<any>(null);
  results = signal<any[]>([]);
  uploading = signal(false);
  canEdit = computed(() => this.session.can(P.CATALOGUES_MANAGE));
  search$ = new Subject<string>();
  form = inject(FormBuilder).group({ title: ['', [Validators.required, Validators.minLength(2)]], description: [''], branchId: [null as string | null], slug: ['', Validators.pattern(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)], isPublished: [true], showPrices: [true] });

  ngOnInit() {
    if (!this.canEdit()) this.form.disable();
    this.load();
    this.search$
      .pipe(
        debounceTime(250),
        distinctUntilChanged(),
        switchMap((q) => (q.length < 2 ? of({ items: [] }) : this.api.get('/api/admin/products', { search: q, pageSize: 10 }).pipe(catchError(() => of({ items: [] }))))),
      )
      .subscribe((r: any) => this.results.set(r.items));
  }

  async load() {
    try {
      const c = await firstValueFrom(this.api.get(`/api/admin/catalogues/${this.id()}`));
      this.set(c);
    } catch (e) {
      this.notify.error(e);
    }
  }

  private set(c: any) {
    this.c.set(c);
    this.form.reset({ title: c.title, description: c.description ?? '', branchId: c.branchId, slug: c.slug, isPublished: c.isPublished, showPrices: c.showPrices });
  }

  has(id: string) {
    return this.c()?.products.some((p: any) => p.productId === id);
  }

  async save() {
    const v = this.form.getRawValue();
    try {
      this.set(await firstValueFrom(this.api.patch(`/api/admin/catalogues/${this.id()}`, { ...v, description: v.description || null, slug: v.slug || undefined })));
      this.notify.success('Catalogue saved');
    } catch (e) {
      this.notify.error(e);
    }
  }

  async add(p: any) {
    try {
      this.set(await firstValueFrom(this.api.post(`/api/admin/catalogues/${this.id()}/products`, { productIds: [p.id] })));
    } catch (e) {
      this.notify.error(e);
    }
  }

  async removeProduct(pid: string) {
    try {
      this.set(await firstValueFrom(this.api.delete(`/api/admin/catalogues/${this.id()}/products/${pid}`)));
    } catch (e) {
      this.notify.error(e);
    }
  }

  async move(i: number, dir: -1 | 1) {
    const ids = this.c().products.map((p: any) => p.productId);
    const j = i + dir;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    try {
      this.set(await firstValueFrom(this.api.put(`/api/admin/catalogues/${this.id()}/products/order`, { productIds: ids })));
    } catch (e) {
      this.notify.error(e);
    }
  }

  async cover(ev: Event) {
    const input = ev.target as HTMLInputElement;
    const f = input.files?.[0];
    input.value = '';
    if (!f) return;
    this.uploading.set(true);
    try {
      await this.uploader.upload(f, { purpose: 'CATALOGUE_COVER', catalogueId: this.id() });
      this.notify.success('Cover updated');
      await this.load();
    } catch (e) {
      this.notify.error(e);
    } finally {
      this.uploading.set(false);
    }
  }

  share() {
    this.dialog.open(ShareDialog, { width: '620px', data: { id: this.id(), title: this.c().title, branchId: this.c().branchId } }).afterClosed().subscribe(() => this.load());
  }

  async pdf() {
    try {
      downloadBlob(await firstValueFrom(this.api.blob(`/api/admin/catalogues/${this.id()}/pdf`)), `${this.c().slug}.pdf`);
    } catch (e) {
      this.notify.error(e);
    }
  }
}
