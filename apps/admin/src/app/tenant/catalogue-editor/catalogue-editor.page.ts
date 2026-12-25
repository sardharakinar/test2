import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import {
  Subject,
  catchError,
  debounceTime,
  distinctUntilChanged,
  firstValueFrom,
  of,
  switchMap,
} from 'rxjs';
import { KIT } from '../../shared/kit';
import { Api, downloadBlob } from '../../core/api.service';
import { Notify } from '../../core/notify.service';
import { Session } from '../../core/session.service';
import { Uploader, ACCEPT } from '../../shared/upload.service';
import { ShareDialog } from '../share/share.dialog';
import { P } from '../../core/models';

@Component({
  selector: 'jh-catalogue-editor',
  imports: [KIT],
  templateUrl: './catalogue-editor.page.html',
  styleUrl: './catalogue-editor.page.scss',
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
  form = inject(FormBuilder).group({
    title: ['', [Validators.required, Validators.minLength(2)]],
    description: [''],
    branchId: [null as string | null],
    slug: ['', Validators.pattern(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)],
    isPublished: [true],
    showPrices: [true],
  });

  ngOnInit() {
    if (!this.canEdit()) this.form.disable();
    this.load();
    this.search$
      .pipe(
        debounceTime(250),
        distinctUntilChanged(),
        switchMap((q) =>
          q.length < 2
            ? of({ items: [] })
            : this.api
                .get('/api/admin/products', { search: q, pageSize: 10 })
                .pipe(catchError(() => of({ items: [] }))),
        ),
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
    this.form.reset({
      title: c.title,
      description: c.description ?? '',
      branchId: c.branchId ?? '',
      slug: c.slug,
      isPublished: c.isPublished,
      showPrices: c.showPrices,
    });
  }

  has(id: string) {
    return this.c()?.products.some((p: any) => p.productId === id);
  }

  async save() {
    const v = this.form.getRawValue();
    try {
      this.set(
        await firstValueFrom(
          this.api.patch(`/api/admin/catalogues/${this.id()}`, {
            ...v,
            branchId: v.branchId || null,
            description: v.description || null,
            slug: v.slug || undefined,
          }),
        ),
      );
      this.notify.success('Catalogue saved');
    } catch (e) {
      this.notify.error(e);
    }
  }

  async add(p: any) {
    try {
      this.set(
        await firstValueFrom(
          this.api.post(`/api/admin/catalogues/${this.id()}/products`, { productIds: [p.id] }),
        ),
      );
    } catch (e) {
      this.notify.error(e);
    }
  }

  async removeProduct(pid: string) {
    try {
      this.set(
        await firstValueFrom(this.api.delete(`/api/admin/catalogues/${this.id()}/products/${pid}`)),
      );
    } catch (e) {
      this.notify.error(e);
    }
  }

  async move(i: number, dir: -1 | 1) {
    const ids = this.c().products.map((p: any) => p.productId);
    const j = i + dir;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    try {
      this.set(
        await firstValueFrom(
          this.api.put(`/api/admin/catalogues/${this.id()}/products/order`, { productIds: ids }),
        ),
      );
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
    this.dialog
      .open(ShareDialog, {
        width: '620px',
        data: { id: this.id(), title: this.c().title, branchId: this.c().branchId },
      })
      .afterClosed()
      .subscribe(() => this.load());
  }

  async pdf() {
    try {
      downloadBlob(
        await firstValueFrom(this.api.blob(`/api/admin/catalogues/${this.id()}/pdf`)),
        `${this.c().slug}.pdf`,
      );
    } catch (e) {
      this.notify.error(e);
    }
  }
}
