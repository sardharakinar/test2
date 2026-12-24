import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { firstValueFrom, map } from 'rxjs';
import { toSignal } from '@angular/core/rxjs-interop';
import { BreakpointObserver } from '@angular/cdk/layout';
import { MatStepperModule } from '@angular/material/stepper';
import { KIT } from '../../shared/kit';
import { Api } from '../../core/api.service';
import { Notify } from '../../core/notify.service';

const PHONE = /^\+?[0-9 ()-]{7,20}$/;

@Component({
  selector: 'jh-tenant-create',
  imports: [KIT, MatStepperModule],
  templateUrl: './tenant-create.page.html',
  styleUrl: './tenant-create.page.scss',
})
export class TenantCreatePage implements OnInit {
  private api = inject(Api);
  private notify = inject(Notify);
  private router = inject(Router);
  private fb = inject(FormBuilder);
  narrow = toSignal(
    inject(BreakpointObserver)
      .observe('(max-width: 719px)')
      .pipe(map((s) => s.matches)),
    { initialValue: false },
  );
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
    password: [
      '',
      [Validators.required, Validators.minLength(8), Validators.pattern(/(?=.*[A-Za-z])(?=.*\d)/)],
    ],
    phone: ['', Validators.pattern(PHONE)],
  });
  branch = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    city: [''],
    whatsapp: ['', Validators.pattern(PHONE)],
    phone: ['', Validators.pattern(PHONE)],
  });
  plan = this.fb.group({
    planId: ['', Validators.required],
    billingCycle: ['MONTHLY'],
    subscriptionDays: [null as number | null],
  });

  async ngOnInit() {
    const r = await firstValueFrom(this.api.get('/api/admin/platform/plans'));
    this.plans.set(r.plans.filter((p: any) => p.isActive));
  }

  suggestSlug() {
    const s = this.business.value
      .name!.toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 60);
    this.business.patchValue({ slug: s });
  }

  private clean<T extends Record<string, any>>(o: T) {
    return Object.fromEntries(
      Object.entries(o).filter(([, v]) => v !== '' && v !== null && v !== undefined),
    );
  }

  async create() {
    this.busy.set(true);
    try {
      const body = {
        ...this.clean(this.business.getRawValue()),
        planId: this.plan.value.planId,
        billingCycle: this.plan.value.billingCycle,
        ...(this.plan.value.subscriptionDays
          ? { subscriptionDays: Number(this.plan.value.subscriptionDays) }
          : {}),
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
