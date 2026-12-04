import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { MatStepperModule } from '@angular/material/stepper';
import { KIT } from '../shared/kit';
import { Api } from '../core/api.service';
import { Notify } from '../core/notify.service';

const PHONE = /^\+?[0-9 ()-]{7,20}$/;

@Component({
  selector: 'jh-tenant-create',
  imports: [KIT, MatStepperModule],
  template: `
    <div class="jh-page" style="max-width:900px">
      <jh-page-header eyebrow="Wholesalers" title="New wholesaler" subtitle="Creates the business, its owner login, the first branch and the subscription in one step." />
      <div class="jh-card">
        <mat-stepper linear #stepper [orientation]="'horizontal'">
          <mat-step [stepControl]="business" label="Business">
            <form [formGroup]="business" class="jh-form jh-mt">
              <mat-form-field class="span-2"><mat-label>Business name</mat-label><input matInput formControlName="name" (input)="suggestSlug()" /></mat-form-field>
              <mat-form-field><mat-label>Store URL name</mat-label><input matInput formControlName="slug" /><mat-hint>/store/{{ business.value.slug || '…' }}</mat-hint></mat-form-field>
              <mat-form-field><mat-label>Business email</mat-label><input matInput formControlName="email" /></mat-form-field>
              <mat-form-field><mat-label>Phone</mat-label><input matInput formControlName="phone" placeholder="+91 98250 12345" /></mat-form-field>
              <mat-form-field><mat-label>WhatsApp</mat-label><input matInput formControlName="whatsapp" placeholder="+91 98250 12345" /></mat-form-field>
              <mat-form-field><mat-label>City</mat-label><input matInput formControlName="city" /></mat-form-field>
              <mat-form-field><mat-label>State</mat-label><input matInput formControlName="state" /></mat-form-field>
            </form>
            <div class="jh-row jh-mt"><span class="jh-spacer"></span><button mat-flat-button matStepperNext>Next</button></div>
          </mat-step>
          <mat-step [stepControl]="owner" label="Owner login">
            <form [formGroup]="owner" class="jh-form jh-mt">
              <mat-form-field><mat-label>Owner name</mat-label><input matInput formControlName="name" /></mat-form-field>
              <mat-form-field><mat-label>Owner email (login)</mat-label><input matInput formControlName="email" /></mat-form-field>
              <mat-form-field><mat-label>Temporary password</mat-label><input matInput formControlName="password" /><mat-hint>8+ characters, a letter and a number</mat-hint></mat-form-field>
              <mat-form-field><mat-label>Owner phone</mat-label><input matInput formControlName="phone" /></mat-form-field>
            </form>
            <div class="jh-row jh-mt"><button mat-button matStepperPrevious>Back</button><span class="jh-spacer"></span><button mat-flat-button matStepperNext>Next</button></div>
          </mat-step>
          <mat-step [stepControl]="branch" label="First branch">
            <form [formGroup]="branch" class="jh-form jh-mt">
              <mat-form-field><mat-label>Branch name</mat-label><input matInput formControlName="name" placeholder="Surat Branch" /></mat-form-field>
              <mat-form-field><mat-label>City</mat-label><input matInput formControlName="city" /></mat-form-field>
              <mat-form-field><mat-label>Branch WhatsApp</mat-label><input matInput formControlName="whatsapp" /></mat-form-field>
              <mat-form-field><mat-label>Branch phone</mat-label><input matInput formControlName="phone" /></mat-form-field>
            </form>
            <div class="jh-row jh-mt"><button mat-button matStepperPrevious>Back</button><span class="jh-spacer"></span><button mat-flat-button matStepperNext>Next</button></div>
          </mat-step>
          <mat-step [stepControl]="plan" label="Plan">
            <form [formGroup]="plan" class="jh-mt">
              <div class="jh-grid jh-grid-3">
                @for (p of plans(); track p.id) {
                  <button type="button" class="plan" [class.on]="plan.value.planId === p.id" (click)="plan.patchValue({ planId: p.id })">
                    <div class="jh-strong" style="font-size:16px">{{ p.name }}</div>
                    <div class="price">{{ p.priceMonthly | inr }}<span class="jh-subtle">/month</span></div>
                    <div class="jh-subtle">{{ p.productLimit | number }} products · {{ p.branchLimit }} branches · {{ p.staffLimit }} staff</div>
                  </button>
                }
              </div>
              <div class="jh-form jh-mt">
                <mat-form-field><mat-label>Billing cycle</mat-label><mat-select formControlName="billingCycle"><mat-option value="MONTHLY">Monthly</mat-option><mat-option value="ANNUAL">Annual</mat-option></mat-select></mat-form-field>
                <mat-form-field><mat-label>Trial / custom period (days, optional)</mat-label><input matInput type="number" formControlName="subscriptionDays" /></mat-form-field>
              </div>
            </form>
            <div class="jh-row jh-mt"><button mat-button matStepperPrevious>Back</button><span class="jh-spacer"></span>
              <button mat-flat-button (click)="create()" [disabled]="busy() || plan.invalid">@if (busy()) {Creating…} @else {Create wholesaler}</button>
            </div>
          </mat-step>
        </mat-stepper>
      </div>
    </div>
  `,
  styles: [`.plan{border:1px solid var(--jh-color-border);background:var(--jh-color-surface);border-radius:var(--jh-radius-lg);padding:16px;text-align:left;cursor:pointer;font:inherit;display:flex;flex-direction:column;gap:6px}.plan.on{border-color:var(--jh-color-accent);box-shadow:0 0 0 3px var(--jh-color-accent-soft)}.price{font-family:var(--jh-font-display);font-size:28px;font-weight:600}`],
})
export class TenantCreatePage implements OnInit {
  private api = inject(Api);
  private notify = inject(Notify);
  private router = inject(Router);
  private fb = inject(FormBuilder);
  plans = signal<any[]>([]);
  busy = signal(false);
  business = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    slug: ['', [Validators.pattern(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)]],
    email: ['', Validators.email],
    phone: ['', Validators.pattern(PHONE)],
    whatsapp: ['', Validators.pattern(PHONE)],
    city: [''],
    state: [''],
  });
  owner = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8), Validators.pattern(/(?=.*[A-Za-z])(?=.*\d)/)]],
    phone: ['', Validators.pattern(PHONE)],
  });
  branch = this.fb.nonNullable.group({ name: ['', [Validators.required, Validators.minLength(2)]], city: [''], whatsapp: ['', Validators.pattern(PHONE)], phone: ['', Validators.pattern(PHONE)] });
  plan = this.fb.group({ planId: ['', Validators.required], billingCycle: ['MONTHLY'], subscriptionDays: [null as number | null] });

  async ngOnInit() {
    const r = await firstValueFrom(this.api.get('/api/admin/platform/plans'));
    this.plans.set(r.plans.filter((p: any) => p.isActive));
  }

  suggestSlug() {
    const s = this.business.value.name!.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
    this.business.patchValue({ slug: s });
  }

  private clean<T extends Record<string, any>>(o: T) {
    return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '' && v !== null && v !== undefined));
  }

  async create() {
    this.busy.set(true);
    try {
      const body = {
        ...this.clean(this.business.getRawValue()),
        planId: this.plan.value.planId,
        billingCycle: this.plan.value.billingCycle,
        ...(this.plan.value.subscriptionDays ? { subscriptionDays: Number(this.plan.value.subscriptionDays) } : {}),
        owner: this.clean(this.owner.getRawValue()),
        firstBranch: this.clean(this.branch.getRawValue()),
      };
      const t = await firstValueFrom(this.api.post('/api/admin/platform/tenants', body));
      this.notify.success(`${t.name} created`);
      this.router.navigate(['/platform/tenants', t.id]);
    } catch (e) {
      this.notify.error(e);
    } finally {
      this.busy.set(false);
    }
  }
}
