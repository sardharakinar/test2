import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { FormArray, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { KIT } from '../shared/kit';
import { Api } from '../core/api.service';
import { Notify } from '../core/notify.service';
import { Session } from '../core/session.service';
import { P, ROLE_LABELS } from '../core/models';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const PHONE = /^\+?[0-9 ()-]{7,20}$/;

@Component({
  selector: 'jh-branch-form',
  imports: [KIT],
  template: `
    <div class="jh-page" style="max-width:1100px">
      <a class="jh-link" routerLink="/app/branches"><mat-icon style="vertical-align:middle;font-size:18px">arrow_back</mat-icon> Branches</a>
      <jh-page-header [title]="isNew() ? 'New branch' : (form.value.name || 'Branch')" [subtitle]="isNew() ? 'Branches count towards your plan limit.' : ''">
        @if (canEdit()) {<button mat-flat-button (click)="save()" [disabled]="busy() || form.invalid">{{ isNew() ? 'Create branch' : 'Save changes' }}</button>}
      </jh-page-header>
      @if (loading()) { <jh-loading /> } @else {
        <form [formGroup]="form" class="jh-grid jh-grid-3">
          <div class="jh-card" style="grid-column:span 2">
            <div class="jh-card-title">Branch details</div>
            <div class="jh-form">
              <mat-form-field><mat-label>Branch name</mat-label><input matInput formControlName="name" placeholder="Surat Branch" /></mat-form-field>
              <mat-form-field><mat-label>Branch code</mat-label><input matInput formControlName="code" placeholder="SUR" style="text-transform:uppercase" /></mat-form-field>
              <mat-form-field><mat-label>URL name</mat-label><input matInput formControlName="slug" placeholder="surat" /><mat-hint>Used in storefront links: ?branch={{ form.value.slug || 'surat' }}</mat-hint></mat-form-field>
              <mat-form-field><mat-label>Email</mat-label><input matInput formControlName="email" /></mat-form-field>
              <mat-form-field><mat-label>Phone</mat-label><input matInput formControlName="phone" placeholder="+91 98250 12345" /></mat-form-field>
              <mat-form-field><mat-label>WhatsApp number</mat-label><input matInput formControlName="whatsapp" placeholder="+91 98250 12345" /><mat-hint>Enquiries for this branch go here</mat-hint></mat-form-field>
              <mat-form-field class="span-2"><mat-label>Address</mat-label><input matInput formControlName="addressLine" /></mat-form-field>
              <mat-form-field><mat-label>City</mat-label><input matInput formControlName="city" /></mat-form-field>
              <mat-form-field><mat-label>State</mat-label><input matInput formControlName="state" /></mat-form-field>
              <mat-form-field><mat-label>PIN code</mat-label><input matInput formControlName="pincode" /></mat-form-field>
              <mat-form-field><mat-label>Google Maps link</mat-label><input matInput formControlName="mapUrl" /></mat-form-field>
            </div>
            <div class="jh-section-title">Opening hours</div>
            <div formArrayName="openingHours" class="hours">
              @for (h of hours.controls; track $index; let i = $index) {
                <div class="hour" [formGroupName]="i">
                  <span class="jh-strong" style="width:42px">{{ h.value.day }}</span>
                  <mat-checkbox formControlName="closed">Closed</mat-checkbox>
                  @if (!h.value.closed) {
                    <input type="time" formControlName="open" /> – <input type="time" formControlName="close" />
                  }
                </div>
              }
            </div>
          </div>
          <div class="jh-stack">
            <div class="jh-card">
              <div class="jh-card-title">Status</div>
              <mat-slide-toggle formControlName="isActive" [disabled]="!!branch()?.isPrimary">Active</mat-slide-toggle>
              <div class="jh-mt"><mat-slide-toggle formControlName="isPrimary" [disabled]="!!branch()?.isPrimary || session.branchScoped()">Primary branch (selected by default on the website)</mat-slide-toggle></div>
            </div>
            <div class="jh-card" formGroupName="settings">
              <div class="jh-card-title">Stock settings</div>
              <mat-form-field><mat-label>Low stock alert at</mat-label><input matInput type="number" formControlName="lowStockThreshold" /><mat-hint>Units per variant</mat-hint></mat-form-field>
              <mat-slide-toggle formControlName="allowNegativeStock">Allow negative stock (central admins only)</mat-slide-toggle>
              <mat-form-field class="jh-mt"><mat-label>Enquiry greeting (optional)</mat-label><input matInput formControlName="enquiryGreeting" /></mat-form-field>
            </div>
            @if (!session.branchScoped() && staff().length) {
              <div class="jh-card">
                <div class="jh-card-title">Branch managers & staff</div>
                <mat-form-field><mat-label>Assign team members</mat-label>
                  <mat-select multiple formControlName="managerMembershipIds">
                    @for (s of staff(); track s.membershipId) {<mat-option [value]="s.membershipId">{{ s.name }} · {{ roles[s.role] }}</mat-option>}
                  </mat-select>
                </mat-form-field>
                <p class="jh-subtle">To remove someone from a branch, edit them on the Staff page.</p>
              </div>
            }
          </div>
        </form>
      }
    </div>
  `,
  styles: [`.hours{display:flex;flex-direction:column;gap:6px}.hour{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.hour input[type=time]{border:1px solid var(--jh-color-border);border-radius:6px;padding:6px 8px;font:inherit;background:var(--jh-color-white)}`],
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
    openingHours: this.fb.array(DAYS.map((d) => this.fb.group({ day: [d], open: [d === 'Sun' ? '' : '10:30'], close: [d === 'Sun' ? '' : '19:30'], closed: [d === 'Sun'] }))),
    settings: this.fb.group({ lowStockThreshold: [5], allowNegativeStock: [false], enquiryGreeting: [''] }),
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
          settings: { lowStockThreshold: b.settings.lowStockThreshold, allowNegativeStock: b.settings.allowNegativeStock, enquiryGreeting: b.settings.enquiryGreeting ?? '' },
          managerMembershipIds: b.staff.map((s: any) => s.membershipId),
        });
        if (Array.isArray(b.openingHours)) {
          for (const h of b.openingHours) {
            const i = DAYS.indexOf(h.day);
            if (i >= 0) this.hours.at(i).patchValue({ open: h.open ?? '', close: h.close ?? '', closed: !!h.closed });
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
      openingHours: v.openingHours.map((h: any) => (h.closed ? { day: h.day, closed: true } : { day: h.day, open: h.open || null, close: h.close || null, closed: false })),
      settings: { lowStockThreshold: Number(v.settings.lowStockThreshold), allowNegativeStock: v.settings.allowNegativeStock, enquiryGreeting: blank(v.settings.enquiryGreeting) },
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
