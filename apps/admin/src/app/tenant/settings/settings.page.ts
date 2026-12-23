import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { KIT } from '../../shared/kit';
import { Api } from '../../core/api.service';
import { Notify } from '../../core/notify.service';
import { Session } from '../../core/session.service';
import { Uploader, ACCEPT } from '../../shared/upload.service';
import { P } from '../../core/models';

const PHONE = /^\+?[0-9 ()-]{7,20}$/;
const HEX = /^#[0-9a-fA-F]{6}$/;

@Component({
  selector: 'jh-settings',
  imports: [KIT],
  templateUrl: './settings.page.html',
  styleUrl: './settings.page.scss',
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
    primary: '#1F1D1A',
    accent: '#A67C2E',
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
      const pick = Object.fromEntries(
        Object.keys(this.form.controls).map((k) => [
          k,
          s[k] ?? (typeof s[k] === 'boolean' ? s[k] : ''),
        ]),
      );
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
