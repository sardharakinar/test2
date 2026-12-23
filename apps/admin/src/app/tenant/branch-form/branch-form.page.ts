import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { FormArray, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { KIT } from '../../shared/kit';
import { Api } from '../../core/api.service';
import { Notify } from '../../core/notify.service';
import { Session } from '../../core/session.service';
import { P, ROLE_LABELS } from '../../core/models';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const PHONE = /^\+?[0-9 ()-]{7,20}$/;

@Component({
  selector: 'jh-branch-form',
  imports: [KIT],
  templateUrl: './branch-form.page.html',
  styleUrl: './branch-form.page.scss',
})
export class BranchFormPage implements OnInit {
  id = input<string>();
  private api = inject(Api);
  private notify = inject(Notify);
  private router = inject(Router);
  private fb = inject(FormBuilder);
  session = inject(Session);
  roles = ROLE_LABELS;
  isNew = computed(() => !this.id());
  canEdit = computed(() => this.session.can(P.BRANCHES_MANAGE));
  branch = signal<any>(null);
  staff = signal<any[]>([]);
  loading = signal(false);
  busy = signal(false);

  form = this.fb.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    code: ['', Validators.pattern(/^[A-Za-z0-9-]{2,12}$/)],
    slug: ['', Validators.pattern(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)],
    email: ['', Validators.email],
    phone: ['', Validators.pattern(PHONE)],
    whatsapp: ['', Validators.pattern(PHONE)],
    addressLine: [''],
    city: [''],
    state: [''],
    pincode: [''],
    mapUrl: [''],
    isActive: [true],
    isPrimary: [false],
    openingHours: this.fb.array(
      DAYS.map((d) =>
        this.fb.group({
          day: [d],
          open: [d === 'Sun' ? '' : '10:30'],
          close: [d === 'Sun' ? '' : '19:30'],
          closed: [d === 'Sun'],
        }),
      ),
    ),
    settings: this.fb.group({
      lowStockThreshold: [5],
      allowNegativeStock: [false],
      enquiryGreeting: [''],
    }),
    managerMembershipIds: [[] as string[]],
  });

  get hours() {
    return this.form.controls.openingHours as FormArray<FormGroup>;
  }

  async ngOnInit() {
    if (this.session.can(P.STAFF_MANAGE)) {
      const s = await firstValueFrom(this.api.get<any[]>('/api/admin/staff')).catch(() => []);
      this.staff.set(s.filter((x) => x.role === 'BRANCH_MANAGER' || x.role === 'BRANCH_STAFF'));
    }
    if (!this.canEdit()) this.form.disable();
    if (this.id()) {
      this.loading.set(true);
      try {
        const b = await firstValueFrom(this.api.get(`/api/admin/branches/${this.id()}`));
        this.branch.set(b);
        this.form.patchValue({
          name: b.name,
          code: b.code,
          slug: b.slug,
          email: b.email ?? '',
          phone: b.phone ?? '',
          whatsapp: b.whatsapp ?? '',
          addressLine: b.addressLine ?? '',
          city: b.city ?? '',
          state: b.state ?? '',
          pincode: b.pincode ?? '',
          mapUrl: b.mapUrl ?? '',
          isActive: b.isActive,
          isPrimary: b.isPrimary,
          settings: {
            lowStockThreshold: b.settings.lowStockThreshold,
            allowNegativeStock: b.settings.allowNegativeStock,
            enquiryGreeting: b.settings.enquiryGreeting ?? '',
          },
          managerMembershipIds: b.staff.map((s: any) => s.membershipId),
        });
        if (Array.isArray(b.openingHours)) {
          for (const h of b.openingHours) {
            const i = DAYS.indexOf(h.day);
            if (i >= 0)
              this.hours
                .at(i)
                .patchValue({ open: h.open ?? '', close: h.close ?? '', closed: !!h.closed });
          }
        }
      } catch (e) {
        this.notify.error(e);
      } finally {
        this.loading.set(false);
      }
    }
  }

  async save() {
    this.busy.set(true);
    const v = this.form.getRawValue();
    const blank = (x: string | null | undefined) => (x ? x : null);
    const body: Record<string, unknown> = {
      name: v.name,
      ...(v.code ? { code: v.code.toUpperCase() } : {}),
      ...(v.slug ? { slug: v.slug } : {}),
      email: blank(v.email),
      phone: blank(v.phone),
      whatsapp: blank(v.whatsapp),
      addressLine: blank(v.addressLine),
      city: blank(v.city),
      state: blank(v.state),
      pincode: blank(v.pincode),
      mapUrl: blank(v.mapUrl),
      isActive: v.isActive,
      ...(v.isPrimary && !this.branch()?.isPrimary ? { isPrimary: true } : {}),
      openingHours: v.openingHours.map((h: any) =>
        h.closed
          ? { day: h.day, closed: true }
          : { day: h.day, open: h.open || null, close: h.close || null, closed: false },
      ),
      settings: {
        lowStockThreshold: Number(v.settings.lowStockThreshold),
        allowNegativeStock: v.settings.allowNegativeStock,
        enquiryGreeting: blank(v.settings.enquiryGreeting),
      },
      ...(this.staff().length ? { managerMembershipIds: v.managerMembershipIds } : {}),
    };
    try {
      if (this.isNew()) {
        const b = await firstValueFrom(this.api.post('/api/admin/branches', body));
        this.notify.success(`${b.name} created`);
        this.router.navigate(['/app/branches', b.id], { replaceUrl: true });
      } else {
        await firstValueFrom(this.api.patch(`/api/admin/branches/${this.id()}`, body));
        this.notify.success('Branch saved');
      }
      this.session.refreshBranches();
    } catch (e) {
      this.notify.error(e);
    } finally {
      this.busy.set(false);
    }
  }
}
