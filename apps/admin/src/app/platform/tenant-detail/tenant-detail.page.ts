import { Component, OnInit, inject, input, signal } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { KIT } from '../../shared/kit';
import { Api } from '../../core/api.service';
import { Notify } from '../../core/notify.service';
import { Session } from '../../core/session.service';
import { Confirm } from '../../shared/confirm-dialog/confirm.service';
import { ROLE_LABELS } from '../../core/models';

@Component({
  selector: 'jh-tenant-detail',
  imports: [KIT],
  templateUrl: './tenant-detail.page.html',
  styleUrl: './tenant-detail.page.scss',
})
export class TenantDetailPage implements OnInit {
  id = input.required<string>();
  private api = inject(Api);
  private notify = inject(Notify);
  private confirm = inject(Confirm);
  private fb = inject(FormBuilder);
  session = inject(Session);
  roles = ROLE_LABELS;
  t = signal<any>(null);
  plans = signal<any[]>([]);
  busy = signal(false);
  warnings = signal<string[]>([]);
  profile = this.fb.group({
    name: [''],
    slug: [''],
    email: [''],
    phone: [''],
    whatsapp: [''],
    gstNumber: [''],
    city: [''],
    state: [''],
  });
  limitsForm = this.fb.group({
    storageGb: [null as number | null, [Validators.min(0)]],
    maxImageMb: [null as number | null, [Validators.min(1), Validators.max(100)]],
    maxVideoMb: [null as number | null, [Validators.min(1), Validators.max(1024)]],
    maxImagesPerProduct: [null as number | null, [Validators.min(1), Validators.max(100)]],
    maxVideosPerProduct: [null as number | null, [Validators.min(0), Validators.max(50)]],
  });
  sub = this.fb.group({
    planId: ['', Validators.required],
    billingCycle: ['MONTHLY'],
    price: [null as number | null],
    startDate: [new Date().toISOString().slice(0, 10)],
    endDate: [''],
    notes: [''],
  });
  pay = this.fb.group({
    amount: [null as number | null, [Validators.required, Validators.min(0)]],
    method: ['BANK_TRANSFER'],
    status: ['PAID'],
    reference: [''],
    paidAt: [new Date().toISOString().slice(0, 10)],
    notes: [''],
  });

  async ngOnInit() {
    await this.load();
    const r = await firstValueFrom(this.api.get('/api/admin/platform/plans'));
    this.plans.set(r.plans);
  }

  async load() {
    try {
      const t = await firstValueFrom(this.api.get(`/api/admin/platform/tenants/${this.id()}`));
      this.t.set(t);
      this.profile.reset({
        name: t.name,
        slug: t.slug,
        email: t.email ?? '',
        phone: t.phone ?? '',
        whatsapp: t.whatsapp ?? '',
        gstNumber: t.gstNumber ?? '',
        city: t.city ?? '',
        state: t.state ?? '',
      });
      this.limitsForm.reset({
        storageGb: t.storageLimitMb == null ? null : +(t.storageLimitMb / 1024).toFixed(2),
        maxImageMb: t.maxImageMb,
        maxVideoMb: t.maxVideoMb,
        maxImagesPerProduct: t.maxImagesPerProduct,
        maxVideosPerProduct: t.maxVideosPerProduct,
      });
      this.sub.patchValue({ planId: t.entitlements.plan?.id ?? '' });
    } catch (e) {
      this.notify.error(e);
    }
  }

  private nulls(o: Record<string, any>) {
    return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v === '' ? null : v]));
  }

  async saveProfile() {
    this.busy.set(true);
    try {
      const v = this.nulls(this.profile.getRawValue());
      await firstValueFrom(
        this.api.patch(`/api/admin/platform/tenants/${this.id()}`, {
          ...v,
          name: v['name'] ?? undefined,
          slug: v['slug'] ?? undefined,
        }),
      );
      this.notify.success('Profile saved');
      await this.load();
    } catch (e) {
      this.notify.error(e);
    } finally {
      this.busy.set(false);
    }
  }

  async saveLimits() {
    if (this.limitsForm.invalid) return;
    this.busy.set(true);
    try {
      const v = this.limitsForm.getRawValue();
      const n = (x: number | null) => (x === null || (x as unknown) === '' ? null : Number(x));
      const gb = n(v.storageGb);
      await firstValueFrom(
        this.api.patch(`/api/admin/platform/tenants/${this.id()}`, {
          storageLimitMb: gb === null ? null : Math.round(gb * 1024),
          maxImageMb: n(v.maxImageMb),
          maxVideoMb: n(v.maxVideoMb),
          maxImagesPerProduct: n(v.maxImagesPerProduct),
          maxVideosPerProduct: n(v.maxVideosPerProduct),
        }),
      );
      this.notify.success('Storage and upload limits saved');
      await this.load();
    } catch (e) {
      this.notify.error(e);
    } finally {
      this.busy.set(false);
    }
  }

  async setStatus(status: string) {
    const suspending = status !== 'ACTIVE';
    const r = await this.confirm.askNote({
      title: suspending ? 'Suspend wholesaler?' : 'Activate wholesaler?',
      message: suspending
        ? 'The storefront and all domains stop serving and every user of this wholesaler is signed out. Data is kept.'
        : 'The storefront and admin become available again.',
      confirmText: suspending ? 'Suspend' : 'Activate',
      danger: suspending,
      prompt: 'Reason (optional)',
    });
    if (!r) return;
    try {
      await firstValueFrom(
        this.api.post(`/api/admin/platform/tenants/${this.id()}/status`, {
          status,
          reason: r.note || null,
        }),
      );
      this.notify.success(suspending ? 'Wholesaler suspended' : 'Wholesaler activated');
      await this.load();
    } catch (e) {
      this.notify.error(e);
    }
  }

  async assign() {
    this.busy.set(true);
    try {
      const v = this.sub.getRawValue();
      const r = await firstValueFrom(
        this.api.post(`/api/admin/platform/tenants/${this.id()}/subscription`, {
          planId: v.planId,
          billingCycle: v.billingCycle,
          ...(v.price !== null && v.price !== undefined && String(v.price) !== ''
            ? { price: Number(v.price) }
            : {}),
          ...(v.startDate ? { startDate: v.startDate } : {}),
          ...(v.endDate ? { endDate: v.endDate } : {}),
          ...(v.notes ? { notes: v.notes } : {}),
        }),
      );
      this.warnings.set(r.warnings ?? []);
      this.notify.success(`Plan ${r.change === 'new' ? 'assigned' : r.change + 'd'}`);
      await this.load();
    } catch (e) {
      this.notify.error(e);
    } finally {
      this.busy.set(false);
    }
  }

  async subStatus(id: string, status: string) {
    try {
      await firstValueFrom(this.api.patch(`/api/admin/platform/subscriptions/${id}`, { status }));
      this.notify.success('Subscription updated');
      await this.load();
    } catch (e) {
      this.notify.error(e);
    }
  }

  async recordPayment() {
    this.busy.set(true);
    try {
      const v = this.pay.getRawValue();
      await firstValueFrom(
        this.api.post(`/api/admin/platform/tenants/${this.id()}/payments`, {
          amount: Number(v.amount),
          method: v.method,
          status: v.status,
          ...(v.reference ? { reference: v.reference } : {}),
          ...(v.paidAt ? { paidAt: v.paidAt } : {}),
          ...(v.notes ? { notes: v.notes } : {}),
        }),
      );
      this.notify.success('Payment recorded');
      this.pay.patchValue({ amount: null, reference: '', notes: '' });
      await this.load();
    } catch (e) {
      this.notify.error(e);
    } finally {
      this.busy.set(false);
    }
  }
}
