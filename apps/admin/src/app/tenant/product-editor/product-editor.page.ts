import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { FormArray, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { KIT } from '../../shared/kit';
import { Api } from '../../core/api.service';
import { Notify } from '../../core/notify.service';
import { Session } from '../../core/session.service';
import { Confirm } from '../../shared/confirm-dialog/confirm.service';
import { Uploader, ACCEPT } from '../../shared/upload.service';
import { StockAdjustDialog } from '../../shared/stock-adjust/stock-adjust.dialog';
import { P } from '../../core/models';

interface VariantRow {
  id?: string;
  sku: string;
  title?: string;
  attributes: Record<string, string>;
  price: number | null;
  weight: number | null;
  isActive: boolean;
  imageMediaId?: string | null;
}

@Component({
  selector: 'jh-product-editor',
  imports: [KIT],
  templateUrl: './product-editor.page.html',
  styleUrl: './product-editor.page.scss',
})
export class ProductEditorPage implements OnInit {
  id = input<string>();
  private api = inject(Api);
  private notify = inject(Notify);
  private router = inject(Router);
  private confirm = inject(Confirm);
  private uploader = inject(Uploader);
  private dialog = inject(MatDialog);
  private fb = inject(FormBuilder);
  session = inject(Session);
  p = P;
  accept = ACCEPT.media;

  product = signal<any>(null);
  categories = signal<any[]>([]);
  fields = signal<any[]>([]);
  shownFields = computed(() => {
    const values = this.product()?.fieldValues ?? {};
    return this.fields().filter((f) => f.isActive || this.hasValue(values[f.id]));
  });
  loading = signal(false);
  saving = signal(false);
  uploading = signal<{ name: string; pct: number }[]>([]);
  isNew = computed(() => !this.id());
  limits = computed(
    () =>
      this.product()?.mediaLimits ?? {
        maxImageBytes: 10 * 1024 * 1024,
        maxVideoBytes: 100 * 1024 * 1024,
        imagesPerProduct: 10,
        videosPerProduct: 5,
      },
  );
  maxImages = computed(() => this.limits().imagesPerProduct);
  maxVideos = computed(() => this.limits().videosPerProduct);
  maxImageMb = computed(() => Math.round(this.limits().maxImageBytes / 1048576));
  maxVideoMb = computed(() => Math.round(this.limits().maxVideoBytes / 1048576));
  imageCount = computed(
    () => (this.product()?.media ?? []).filter((m: any) => m.kind === 'IMAGE').length,
  );
  videoCount = computed(
    () => (this.product()?.media ?? []).filter((m: any) => m.kind === 'VIDEO').length,
  );
  canEdit = computed(() => this.session.can(P.PRODUCTS_MANAGE));

  form = this.fb.nonNullable.group({
    code: ['', [Validators.required, Validators.pattern(/^[A-Za-z0-9._/-]{2,40}$/)]],
    name: ['', [Validators.required, Validators.minLength(2)]],
    slug: [''],
    categoryId: [null as string | null],
    description: [''],
    basePrice: [null as number | null],
    fieldValues: this.fb.group({}),
    status: ['DRAFT' as 'DRAFT' | 'PUBLISHED' | 'ARCHIVED'],
    isFeatured: [false],
    tags: [''],
    seoTitle: [''],
    seoDescription: [''],
    specifications: this.fb.array<FormGroup>([]),
  });
  attrs = signal<{ name: string; values: string }[]>([]);
  variants = signal<VariantRow[]>([]);
  variantsDirty = signal(false);
  overrideDraft: Record<string, number | null> = {};

  get specs() {
    return this.form.controls.specifications as FormArray<FormGroup>;
  }

  get fieldGroup() {
    return this.form.controls.fieldValues as FormGroup;
  }

  private hasValue(v: unknown) {
    return v !== null && v !== undefined && v !== '';
  }

  fieldOptions(f: any) {
    const current = this.fieldGroup.get(f.id)?.value;
    return (f.options ?? []).filter((o: any) => o.isActive || o.id === current);
  }

  private buildFieldControls() {
    for (const f of this.fields()) {
      if (this.fieldGroup.get(f.id)) continue;
      this.fieldGroup.addControl(
        f.id,
        this.fb.control<any>(null, f.isRequired && f.isActive ? Validators.required : null),
      );
    }
  }

  private patchFieldValues(values: Record<string, unknown>) {
    const patch: Record<string, unknown> = {};
    for (const f of this.fields()) {
      const v = values?.[f.id];
      patch[f.id] = this.hasValue(v) ? v : null;
    }
    this.fieldGroup.patchValue(patch);
  }

  private fieldPayload() {
    const raw = this.fieldGroup.getRawValue();
    const out: Record<string, string | number | null> = {};
    for (const f of this.fields()) {
      const v = raw[f.id];
      if (f.type === 'NUMBER') out[f.id] = this.num(v);
      else if (f.type === 'TEXT') out[f.id] = typeof v === 'string' && v.trim() ? v.trim() : null;
      else out[f.id] = v || null;
    }
    return out;
  }

  async ngOnInit() {
    const [categories, fields] = await Promise.all([
      firstValueFrom(this.api.get('/api/admin/categories')).catch(() => []),
      firstValueFrom(this.api.get('/api/admin/product-fields')).catch(() => []),
    ]);
    this.categories.set(categories);
    this.fields.set(fields);
    this.buildFieldControls();
    if (!this.canEdit()) this.form.disable();
    if (this.id()) await this.load();
    else {
      this.form.markAsPristine();
    }
  }

  async load() {
    this.loading.set(true);
    try {
      const p = await firstValueFrom(this.api.get(`/api/admin/products/${this.id()}`));
      this.product.set(p);
      this.form.patchValue({
        code: p.code,
        name: p.name,
        slug: p.slug,
        categoryId: p.categoryId,
        description: p.description ?? '',
        basePrice: p.basePrice,
        status: p.status,
        isFeatured: p.isFeatured,
        tags: (p.tags ?? []).join(', '),
        seoTitle: p.seoTitle ?? '',
        seoDescription: p.seoDescription ?? '',
      });
      this.patchFieldValues(p.fieldValues ?? {});
      this.specs.clear();
      for (const s of p.specifications ?? []) this.addSpec(s.label, s.value);
      this.attrs.set(
        (p.variantAttributes ?? []).map((a: any) => ({
          name: a.name,
          values: a.values.join(', '),
        })),
      );
      this.variants.set(
        p.variants
          .filter((v: any) => v.isActive || true)
          .map((v: any) => ({
            id: v.id,
            sku: v.sku,
            title: v.title,
            attributes: v.attributes ?? {},
            price: v.price,
            weight: v.weight,
            isActive: v.isActive,
            imageMediaId: v.imageMediaId,
          })),
      );
      this.variantsDirty.set(false);
      this.form.markAsPristine();
      this.overrideDraft = {};
      for (const b of p.branches)
        for (const v of b.variants) this.overrideDraft[b.id + ':' + v.variantId] = v.overridePrice;
    } catch (e) {
      this.notify.error(e);
    } finally {
      this.loading.set(false);
    }
  }

  addSpec(label = '', value = '') {
    this.specs.push(this.fb.nonNullable.group({ label: [label], value: [value] }));
    this.form.markAsDirty();
  }

  removeSpec(i: number) {
    this.specs.removeAt(i);
    this.form.markAsDirty();
  }

  addAttr() {
    this.attrs.update((a) => [...a, { name: a.length === 0 ? 'Size' : '', values: '' }]);
  }

  removeAttr(i: number) {
    this.attrs.update((a) => a.filter((_, k) => k !== i));
  }

  setAttr(i: number, key: 'name' | 'values', value: string) {
    this.attrs.update((a) => a.map((x, k) => (k === i ? { ...x, [key]: value } : x)));
  }

  attrDefs() {
    return this.attrs()
      .map((a) => ({
        name: a.name.trim(),
        values: [
          ...new Set(
            a.values
              .split(',')
              .map((v) => v.trim())
              .filter(Boolean),
          ),
        ],
      }))
      .filter((a) => a.name && a.values.length);
  }

  generateVariants() {
    const defs = this.attrDefs();
    const code = (this.form.value.code || 'SKU').toUpperCase();
    if (!defs.length) {
      const existing = this.variants()[0];
      this.variants.set([
        {
          id: existing?.id,
          sku: existing?.sku ?? code,
          attributes: {},
          price: existing?.price ?? null,
          weight: existing?.weight ?? null,
          isActive: true,
        },
      ]);
      this.variantsDirty.set(true);
      return;
    }
    const combos = defs.reduce<Record<string, string>[]>(
      (acc, d) => acc.flatMap((c) => d.values.map((v) => ({ ...c, [d.name]: v }))),
      [{}],
    );
    const old = this.variants();
    const key = (a: Record<string, string>) => defs.map((d) => a[d.name]).join('|');
    this.variants.set(
      combos.map((a) => {
        const match = old.find((o) => key(o.attributes) === key(a));
        return (
          match ?? {
            sku: `${code}-${Object.values(a)
              .map((v) => v.replace(/[^A-Za-z0-9]/g, ''))
              .join('-')}`.toUpperCase(),
            attributes: a,
            price: null,
            weight: null,
            isActive: true,
          }
        );
      }),
    );
    this.variantsDirty.set(true);
  }

  updateVariant(i: number, key: keyof VariantRow, value: any) {
    this.variants.update((vs) => vs.map((v, k) => (k === i ? { ...v, [key]: value } : v)));
    this.variantsDirty.set(true);
  }

  variantLabel(v: VariantRow) {
    const vals = Object.values(v.attributes ?? {});
    return vals.length ? vals.join(' / ') : 'Standard';
  }

  private num(v: any) {
    return v === null || v === undefined || v === '' ? null : Number(v);
  }

  private payload() {
    const v = this.form.getRawValue();
    return {
      code: v.code.toUpperCase(),
      name: v.name,
      ...(v.slug ? { slug: v.slug } : {}),
      categoryId: v.categoryId || null,
      description: v.description || null,
      basePrice: this.num(v.basePrice),
      fieldValues: this.fieldPayload(),
      status: v.status,
      isFeatured: v.isFeatured,
      tags: v.tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      seoTitle: v.seoTitle || null,
      seoDescription: v.seoDescription || null,
      specifications: v.specifications.filter((s: any) => s.label && s.value),
    };
  }

  private variantPayload() {
    return this.variants().map((v, i) => ({
      ...(v.id ? { id: v.id } : {}),
      sku: v.sku.toUpperCase(),
      attributes: v.attributes,
      price: this.num(v.price),
      weight: this.num(v.weight),
      isActive: v.isActive,
      imageMediaId: v.imageMediaId ?? null,
      sortOrder: i,
    }));
  }

  async save() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.notify.info('Please complete the required fields');
      return;
    }
    this.saving.set(true);
    try {
      if (this.isNew()) {
        if (this.attrDefs().length && !this.variants().length) this.generateVariants();
        const body = {
          ...this.payload(),
          variantAttributes: this.attrDefs(),
          ...(this.variants().length ? { variants: this.variantPayload() } : {}),
        };
        const p = await firstValueFrom(this.api.post('/api/admin/products', body));
        this.notify.success('Product created — now add images and branch stock');
        this.router.navigate(['/app/products', p.id], { replaceUrl: true });
        return;
      }
      if (this.form.dirty) {
        await firstValueFrom(this.api.patch(`/api/admin/products/${this.id()}`, this.payload()));
      }
      if (this.variantsDirty()) {
        await firstValueFrom(
          this.api.put(`/api/admin/products/${this.id()}/variants`, {
            variantAttributes: this.attrDefs(),
            variants: this.variantPayload(),
          }),
        );
      }
      this.notify.success('Product saved');
      await this.load();
    } catch (e) {
      this.notify.error(e);
    } finally {
      this.saving.set(false);
    }
  }

  async togglePublish() {
    const publish = this.product().status !== 'PUBLISHED';
    try {
      await firstValueFrom(this.api.post(`/api/admin/products/${this.id()}/publish`, { publish }));
      this.notify.success(publish ? 'Published to the storefront' : 'Moved to draft');
      await this.load();
    } catch (e) {
      this.notify.error(e);
    }
  }

  async setActive(active: boolean) {
    if (
      !active &&
      !(await this.confirm.ask({
        title: 'Deactivate product?',
        message:
          'It is hidden from your website and moved to the Deactivated list. You can activate it again any time.',
        confirmText: 'Deactivate',
      }))
    )
      return;
    try {
      await firstValueFrom(
        this.api.post('/api/admin/products/bulk', {
          ids: [this.id()],
          action: active ? 'activate' : 'archive',
        }),
      );
      this.notify.success(
        active ? 'Product activated and published on the website' : 'Product deactivated',
      );
      await this.load();
    } catch (e) {
      this.notify.error(e);
    }
  }

  async remove() {
    if (
      !(await this.confirm.ask({
        title: 'Delete product?',
        message:
          'It is removed from your product list, website and catalogues. You can restore it later from Products → Deleted.',
        danger: true,
        confirmText: 'Delete',
      }))
    )
      return;
    try {
      await firstValueFrom(this.api.delete(`/api/admin/products/${this.id()}`));
      this.notify.success('Product deleted');
      this.router.navigate(['/app/products']);
    } catch (e) {
      this.notify.error(e);
    }
  }

  async onFiles(ev: Event) {
    const input = ev.target as HTMLInputElement;
    const picked = [...(input.files ?? [])];
    input.value = '';
    let images = this.maxImages() - this.imageCount();
    let videos = this.maxVideos() - this.videoCount();
    const problems = new Set<string>();
    const files = picked.filter((f) => {
      const video = f.type.startsWith('video/');
      if (video && f.size > this.limits().maxVideoBytes) {
        problems.add(`Max video size is ${this.maxVideoMb()} MB`);
        return false;
      }
      if (!video && f.size > this.limits().maxImageBytes) {
        problems.add(`Max image size is ${this.maxImageMb()} MB`);
        return false;
      }
      if (video ? videos-- <= 0 : images-- <= 0) {
        problems.add(
          video
            ? `Max ${this.maxVideos()} videos upload per product`
            : `Max ${this.maxImages()} images upload per product`,
        );
        return false;
      }
      return true;
    });
    const skipped = picked.length - files.length;
    if (skipped) {
      this.notify.info(
        `${[...problems].join(' · ')}. ${skipped} file${skipped === 1 ? ' was' : 's were'} not uploaded.`,
      );
    }
    for (const f of files) {
      this.uploading.update((u) => [...u, { name: f.name, pct: 0 }]);
      try {
        await this.uploader.upload(f, {
          purpose: 'PRODUCT',
          productId: this.id(),
          altText: this.form.value.name,
          onProgress: (pct) =>
            this.uploading.update((u) => u.map((x) => (x.name === f.name ? { ...x, pct } : x))),
        });
      } catch (e) {
        this.notify.error(e);
      } finally {
        this.uploading.update((u) => u.filter((x) => x.name !== f.name));
      }
    }
    if (files.length) {
      this.notify.success('Media uploaded');
      await this.load();
    }
  }

  async moveMedia(i: number, dir: -1 | 1) {
    const list = [...this.product().media];
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    try {
      await firstValueFrom(
        this.api.put(`/api/admin/products/${this.id()}/media-order`, {
          mediaIds: list.map((m: any) => m.id),
        }),
      );
      this.product.update((p) => ({ ...p, media: list }));
    } catch (e) {
      this.notify.error(e);
    }
  }

  async updateMedia(m: any, patch: Record<string, unknown>) {
    try {
      const r = await firstValueFrom(this.api.patch(`/api/admin/media/${m.id}`, patch));
      this.product.update((p) => ({
        ...p,
        media: p.media.map((x: any) => (x.id === m.id ? r : x)),
      }));
      if (patch['status'])
        this.notify.success(
          patch['status'] === 'HIDDEN' ? 'Hidden from storefront' : 'Visible on storefront',
        );
    } catch (e) {
      this.notify.error(e);
    }
  }

  async deleteMedia(m: any) {
    if (
      !(await this.confirm.ask({
        title: 'Delete this file?',
        message: 'It is permanently removed from storage.',
        danger: true,
        confirmText: 'Delete',
      }))
    )
      return;
    try {
      await firstValueFrom(this.api.delete(`/api/admin/media/${m.id}`));
      this.product.update((p) => ({ ...p, media: p.media.filter((x: any) => x.id !== m.id) }));
      this.notify.success('Deleted');
    } catch (e) {
      this.notify.error(e);
    }
  }

  async setVisibility(branchId: string, isVisible: boolean) {
    try {
      const p = await firstValueFrom(
        this.api.put(`/api/admin/products/${this.id()}/branch-visibility`, {
          settings: [{ branchId, isVisible }],
        }),
      );
      this.product.set(p);
      this.notify.success(isVisible ? 'Visible at this branch' : 'Hidden at this branch');
    } catch (e) {
      this.notify.error(e);
    }
  }

  variantById(id: string) {
    return this.product()?.variants.find((v: any) => v.id === id);
  }

  async adjust(b: any, bv: any) {
    const v = this.variantById(bv.variantId);
    const r = await firstValueFrom(
      this.dialog
        .open(StockAdjustDialog, {
          width: '440px',
          data: {
            branchId: b.id,
            branchName: b.name,
            variantId: bv.variantId,
            label: `${this.product().name} · ${v?.title ?? ''} (${v?.sku})`,
            current: bv.quantity,
          },
        })
        .afterClosed(),
    );
    if (r) await this.load();
  }

  async saveOverrides(b: any) {
    const items = b.variants.map((bv: any) => {
      const raw = this.overrideDraft[b.id + ':' + bv.variantId];
      return {
        variantId: bv.variantId,
        price: raw === null || raw === undefined || String(raw) === '' ? null : Number(raw),
      };
    });
    try {
      await firstValueFrom(this.api.put('/api/admin/pricing/overrides', { branchId: b.id, items }));
      this.notify.success(`Prices saved for ${b.name}`);
      await this.load();
    } catch (e) {
      this.notify.error(e);
    }
  }
}
