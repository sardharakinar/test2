import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { KIT } from '../../shared/kit';
import { Api } from '../../core/api.service';
import { Notify } from '../../core/notify.service';

@Component({
  selector: 'jh-plans',
  imports: [KIT],
  templateUrl: './plans.page.html',
  styleUrl: './plans.page.scss',
})
export class PlansPage implements OnInit {
  private api = inject(Api);
  private notify = inject(Notify);
  private fb = inject(FormBuilder);
  plans = signal<any[] | null>(null);
  features = signal<{ key: string; label: string }[]>([]);
  editing = signal(false);
  editingId = signal<string | null>(null);
  busy = signal(false);
  featureForm: FormGroup = this.fb.group({});
  form = this.fb.nonNullable.group({
    name: ['', Validators.required],
    code: ['', [Validators.required, Validators.pattern(/^[a-z0-9_-]{2,30}$/)]],
    description: [''],
    priceMonthly: [0, [Validators.required, Validators.min(0)]],
    priceAnnual: [null as number | null],
    productLimit: [0, [Validators.required, Validators.min(0)]],
    branchLimit: [1, [Validators.required, Validators.min(0)]],
    staffLimit: [1, [Validators.required, Validators.min(0)]],
    storageLimitMb: [1024, [Validators.required, Validators.min(0)]],
    domainLimit: [1, [Validators.required, Validators.min(0)]],
    isActive: [true],
    isPublic: [true],
    sortOrder: [0],
  });

  ngOnInit() {
    this.load();
  }

  async load() {
    try {
      const r = await firstValueFrom(this.api.get('/api/admin/platform/plans'));
      this.features.set(r.features);
      this.featureForm = this.fb.group(
        Object.fromEntries(r.features.map((f: any) => [f.key, [false]])),
      );
      this.plans.set(r.plans);
    } catch (e) {
      this.notify.error(e);
    }
  }

  edit(p: any | null) {
    this.editingId.set(p?.id ?? null);
    if (p) this.form.reset({ ...p, description: p.description ?? '' });
    else this.form.reset();
    this.featureForm.reset(
      Object.fromEntries(this.features().map((f) => [f.key, !!p?.features?.[f.key]])),
    );
    this.editing.set(true);
    (document.querySelector('.shell main') ?? window).scrollTo({ top: 0, behavior: 'smooth' });
  }

  async save() {
    this.busy.set(true);
    const v = this.form.getRawValue();
    const body = {
      ...v,
      description: v.description || null,
      priceAnnual:
        v.priceAnnual === null || String(v.priceAnnual) === '' ? null : Number(v.priceAnnual),
      priceMonthly: Number(v.priceMonthly),
      productLimit: Number(v.productLimit),
      branchLimit: Number(v.branchLimit),
      staffLimit: Number(v.staffLimit),
      storageLimitMb: Number(v.storageLimitMb),
      domainLimit: Number(v.domainLimit),
      sortOrder: Number(v.sortOrder),
      features: this.featureForm.getRawValue(),
    };
    try {
      if (this.editingId())
        await firstValueFrom(this.api.patch(`/api/admin/platform/plans/${this.editingId()}`, body));
      else await firstValueFrom(this.api.post('/api/admin/platform/plans', body));
      this.notify.success('Plan saved');
      this.editing.set(false);
      await this.load();
    } catch (e) {
      this.notify.error(e);
    } finally {
      this.busy.set(false);
    }
  }
}
