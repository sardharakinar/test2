import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { KIT } from '../shared/kit';
import { Api } from '../core/api.service';
import { Notify } from '../core/notify.service';
import { Session } from '../core/session.service';
import { Uploader, ACCEPT } from '../shared/upload.service';
import { P } from '../core/models';

const PHONE = /^\+?[0-9 ()-]{7,20}$/;
const HEX = /^#[0-9a-fA-F]{6}$/;

@Component({
  selector: 'jh-settings',
  imports: [KIT],
  template: `
    <div class="jh-page" style="max-width:1150px">
      <jh-page-header eyebrow="Business" title="Settings" subtitle="Business profile, branding and how your storefront displays prices and stock.">
        @if (s()) {<a mat-stroked-button [href]="s().storefrontUrl" target="_blank" rel="noopener"><mat-icon>open_in_new</mat-icon> View storefront</a>}
        @if (canEdit()) {<button mat-flat-button (click)="save()" [disabled]="form.invalid || form.pristine || busy()">Save settings</button>}
      </jh-page-header>
      @if (!s()) { <jh-loading /> } @else {
        <form [formGroup]="form" class="jh-grid jh-grid-3">
          <div class="jh-card" style="grid-column:span 2">
            <div class="jh-card-title">Business profile</div>
            <div class="jh-form">
              <mat-form-field><mat-label>Business name</mat-label><input matInput formControlName="name" /></mat-form-field>
              <mat-form-field><mat-label>Legal name</mat-label><input matInput formControlName="legalName" /></mat-form-field>
              <mat-form-field class="span-2"><mat-label>Tagline</mat-label><input matInput formControlName="tagline" /></mat-form-field>
              <mat-form-field class="span-2"><mat-label>About the business</mat-label><textarea matInput rows="4" formControlName="description"></textarea></mat-form-field>
              <mat-form-field><mat-label>Email</mat-label><input matInput formControlName="email" /></mat-form-field>
              <mat-form-field><mat-label>Phone</mat-label><input matInput formControlName="phone" /></mat-form-field>
              <mat-form-field><mat-label>Default WhatsApp</mat-label><input matInput formControlName="whatsapp" /><mat-hint>Used when a branch has no WhatsApp number</mat-hint></mat-form-field>
              <mat-form-field><mat-label>GST number</mat-label><input matInput formControlName="gstNumber" /></mat-form-field>
              <mat-form-field class="span-2"><mat-label>Address</mat-label><input matInput formControlName="addressLine" /></mat-form-field>
              <mat-form-field><mat-label>City</mat-label><input matInput formControlName="city" /></mat-form-field>
              <mat-form-field><mat-label>State</mat-label><input matInput formControlName="state" /></mat-form-field>
            </div>
            <div class="jh-card-title jh-mt">Search engines</div>
            <div class="jh-form">
              <mat-form-field class="span-2"><mat-label>SEO title</mat-label><input matInput formControlName="seoTitle" /></mat-form-field>
              <mat-form-field class="span-2"><mat-label>SEO description</mat-label><textarea matInput rows="2" formControlName="seoDescription"></textarea></mat-form-field>
            </div>
          </div>
          <div class="jh-stack">
            <div class="jh-card">
              <div class="jh-card-title">Logo</div>
              <div class="logo">@if (s().logoUrl) {<img [src]="s().logoUrl" alt="Logo" />} @else {<mat-icon>diamond</mat-icon>}</div>
              @if (session.can(p.MEDIA_UPLOAD) && canEdit()) {
                <input #lf type="file" hidden [accept]="accept" (change)="logo($event)" />
                <button mat-stroked-button type="button" class="jh-mt" (click)="lf.click()" [disabled]="uploading()"><mat-icon>upload</mat-icon> Upload logo</button>
                <p class="jh-subtle">PNG, JPEG, WebP · max 2 MB · square works best</p>
              }
            </div>
            <div class="jh-card">
              <div class="jh-card-title">Brand colours</div>
              <div class="jh-row" style="flex-wrap:nowrap">
                <input type="color" [value]="form.value.themePrimary || defaults.primary" (input)="setColor('themePrimary', $any($event.target).value)" [disabled]="!canEdit()" />
                <mat-form-field><mat-label>Primary</mat-label><input matInput formControlName="themePrimary" [placeholder]="defaults.primary" /></mat-form-field>
              </div>
              <div class="jh-row" style="flex-wrap:nowrap">
                <input type="color" [value]="form.value.themeAccent || defaults.accent" (input)="setColor('themeAccent', $any($event.target).value)" [disabled]="!canEdit()" />
                <mat-form-field><mat-label>Accent</mat-label><input matInput formControlName="themeAccent" [placeholder]="defaults.accent" /></mat-form-field>
              </div>
            </div>
            <div class="jh-card">
              <div class="jh-card-title">Storefront display</div>
              <mat-form-field><mat-label>Stock display</mat-label>
                <mat-select formControlName="stockDisplayMode">
                  <mat-option value="EXACT">Exact quantity (e.g. 12 available)</mat-option>
                  <mat-option value="STATUS_ONLY">Status only (In stock / Limited / Out)</mat-option>
                  <mat-option value="HIDDEN">Hide stock</mat-option>
                </mat-select>
              </mat-form-field>
              <mat-slide-toggle formControlName="showPrices">Show prices on storefront</mat-slide-toggle>
              <div class="jh-mt"><mat-slide-toggle formControlName="allowNegativeStock">Allow negative stock (all branches)</mat-slide-toggle></div>
              @if (!isOwner()) {<p class="jh-subtle">Only the owner can change the negative stock policy.</p>}
            </div>
          </div>
        </form>
      }
    </div>
  `,
  styles: [`.logo{width:120px;height:120px;border-radius:var(--jh-radius-lg);border:1px solid var(--jh-color-border);display:grid;place-items:center;overflow:hidden;background:var(--jh-color-surface-muted)}.logo img{width:100%;height:100%;object-fit:cover}.logo mat-icon{font-size:40px;width:40px;height:40px;color:var(--jh-color-accent-light)}input[type=color]{width:44px;height:44px;border:1px solid var(--jh-color-border);border-radius:10px;background:var(--jh-color-white);padding:2px;margin-bottom:18px}`],
})
export class SettingsPage implements OnInit {
  private api = inject(Api);
  private notify = inject(Notify);
  private uploader = inject(Uploader);
  session = inject(Session);
  p = P;
  accept = ACCEPT.image;
  s = signal<any>(null);
  busy = signal(false);
  uploading = signal(false);
  canEdit = computed(() => this.session.can(P.SETTINGS_MANAGE));
  isOwner = computed(() => ['OWNER', 'SUPER_ADMIN'].includes(this.session.context()?.role ?? ''));
  form = inject(FormBuilder).group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    legalName: [''],
    tagline: [''],
    description: [''],
    email: ['', Validators.email],
    phone: ['', Validators.pattern(PHONE)],
    whatsapp: ['', Validators.pattern(PHONE)],
    gstNumber: [''],
    addressLine: [''],
    city: [''],
    state: [''],
    themePrimary: ['', Validators.pattern(HEX)],
    themeAccent: ['', Validators.pattern(HEX)],
    stockDisplayMode: ['STATUS_ONLY'],
    showPrices: [true],
    allowNegativeStock: [false],
    seoTitle: [''],
    seoDescription: [''],
  });

  readonly defaults = {
    primary: getComputedStyle(document.documentElement).getPropertyValue('--jh-color-primary').trim(),
    accent: getComputedStyle(document.documentElement).getPropertyValue('--jh-color-accent').trim(),
  };

  async ngOnInit() {
    await this.load();
    if (!this.canEdit()) this.form.disable();
    if (!this.isOwner()) this.form.controls.allowNegativeStock.disable();
  }

  async load() {
    try {
      const s = await firstValueFrom(this.api.get('/api/admin/settings'));
      this.s.set(s);
      const pick = Object.fromEntries(Object.keys(this.form.controls).map((k) => [k, s[k] ?? (typeof s[k] === 'boolean' ? s[k] : '')]));
      this.form.reset(pick);
    } catch (e) {
      this.notify.error(e);
    }
  }

  setColor(key: 'themePrimary' | 'themeAccent', v: string) {
    this.form.controls[key].setValue(v.toUpperCase());
    this.form.markAsDirty();
  }

  async save() {
    this.busy.set(true);
    const raw = this.form.getRawValue() as Record<string, any>;
    const body: Record<string, any> = {};
    for (const [k, v] of Object.entries(raw)) {
      if (k === 'allowNegativeStock' && !this.isOwner()) continue;
      body[k] = v === '' ? null : v;
    }
    try {
      await firstValueFrom(this.api.patch('/api/admin/settings', body));
      this.notify.success('Settings saved');
      await this.load();
    } catch (e) {
      this.notify.error(e);
    } finally {
      this.busy.set(false);
    }
  }

  async logo(ev: Event) {
    const input = ev.target as HTMLInputElement;
    const f = input.files?.[0];
    input.value = '';
    if (!f) return;
    this.uploading.set(true);
    try {
      await this.uploader.upload(f, { purpose: 'TENANT_LOGO', altText: 'Logo' });
      this.notify.success('Logo updated');
      await this.load();
    } catch (e) {
      this.notify.error(e);
    } finally {
      this.uploading.set(false);
    }
  }
}
