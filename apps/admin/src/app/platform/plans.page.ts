import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { KIT } from '../shared/kit';
import { Api } from '../core/api.service';
import { Notify } from '../core/notify.service';

@Component({
  selector: 'jh-plans',
  imports: [KIT],
  template: `
    <div class="jh-page">
      <jh-page-header eyebrow="Platform" title="Plans" subtitle="Prices, limits and features are stored in the database — changes apply immediately to every wholesaler on the plan.">
        <button mat-flat-button (click)="edit(null)"><mat-icon>add</mat-icon> New plan</button>
      </jh-page-header>
      @if (editing()) {
        <div class="jh-card jh-mb">
          <div class="jh-card-title">{{ editingId() ? 'Edit plan' : 'New plan' }}</div>
          <form [formGroup]="form" (ngSubmit)="save()">
            <div class="jh-form-3">
              <mat-form-field><mat-label>Name</mat-label><input matInput formControlName="name" /></mat-form-field>
              <mat-form-field><mat-label>Code</mat-label><input matInput formControlName="code" /><mat-hint>lowercase, e.g. premium</mat-hint></mat-form-field>
              <mat-form-field><mat-label>Sort order</mat-label><input matInput type="number" formControlName="sortOrder" /></mat-form-field>
              <mat-form-field><mat-label>Monthly price (₹)</mat-label><input matInput type="number" formControlName="priceMonthly" /></mat-form-field>
              <mat-form-field><mat-label>Annual price (₹, optional)</mat-label><input matInput type="number" formControlName="priceAnnual" /></mat-form-field>
              <mat-form-field><mat-label>Product limit</mat-label><input matInput type="number" formControlName="productLimit" /></mat-form-field>
              <mat-form-field><mat-label>Branch limit</mat-label><input matInput type="number" formControlName="branchLimit" /></mat-form-field>
              <mat-form-field><mat-label>Staff limit</mat-label><input matInput type="number" formControlName="staffLimit" /></mat-form-field>
              <mat-form-field><mat-label>Storage limit (MB)</mat-label><input matInput type="number" formControlName="storageLimitMb" /></mat-form-field>
              <mat-form-field><mat-label>Domain limit</mat-label><input matInput type="number" formControlName="domainLimit" /></mat-form-field>
              <mat-form-field style="grid-column:span 2"><mat-label>Description</mat-label><input matInput formControlName="description" /></mat-form-field>
            </div>
            <div class="jh-row"><mat-slide-toggle formControlName="isActive">Active</mat-slide-toggle><mat-slide-toggle formControlName="isPublic">Shown on pricing page</mat-slide-toggle></div>
            <div class="jh-section-title">Features</div>
            <div class="jh-grid jh-grid-3" [formGroup]="featureForm">
              @for (f of features(); track f.key) {
                <mat-checkbox [formControlName]="f.key">{{ f.label }}</mat-checkbox>
              }
            </div>
            <div class="jh-row jh-mt"><span class="jh-spacer"></span><button mat-button type="button" (click)="editing.set(false)">Cancel</button><button mat-flat-button [disabled]="form.invalid || busy()">Save plan</button></div>
          </form>
        </div>
      }
      @if (!plans()) {
        <jh-loading />
      } @else {
        <div class="jh-grid jh-grid-3">
          @for (p of plans(); track p.id) {
            <div class="jh-card plan">
              <div class="jh-row"><div class="jh-card-title" style="margin:0">{{ p.name }}</div><span class="jh-spacer"></span>
                <jh-chip [status]="p.isActive ? 'ACTIVE' : 'INACTIVE'" /> @if (!p.isPublic) {<jh-chip label="Hidden" />}
              </div>
              <div class="price">{{ p.priceMonthly | inr }}<span class="jh-subtle"> /month</span></div>
              @if (p.priceAnnual) {<div class="jh-subtle">{{ p.priceAnnual | inr }} /year</div>}
              <p class="jh-muted">{{ p.description }}</p>
              <dl class="jh-kv">
                <dt>Products</dt><dd>{{ p.productLimit | number }}</dd>
                <dt>Branches</dt><dd>{{ p.branchLimit }}</dd>
                <dt>Staff</dt><dd>{{ p.staffLimit }}</dd>
                <dt>Storage</dt><dd>{{ p.storageLimitMb * 1024 * 1024 | bytes }}</dd>
                <dt>Domains</dt><dd>{{ p.domainLimit }}</dd>
                <dt>Active wholesalers</dt><dd>{{ p.activeSubscriptions }}</dd>
              </dl>
              <div class="jh-section-title">Features</div>
              <ul class="feat">
                @for (f of features(); track f.key) {
                  <li [class.off]="!p.features[f.key]"><span class="material-icons-outlined">{{ p.features[f.key] ? 'check' : 'remove' }}</span>{{ f.label }}</li>
                }
              </ul>
              <button mat-stroked-button class="jh-full jh-mt" (click)="edit(p)"><mat-icon>edit</mat-icon> Edit</button>
            </div>
          }
        </div>
      }
    </div>
  `,
  styles: [`.price{font-family:var(--jh-font-display);font-size:34px;font-weight:600;margin-top:6px}.feat{list-style:none;padding:0;margin:0;display:flex;flex-direction:column;gap:4px;font-size:13px}.feat li{display:flex;gap:6px;align-items:center}.feat li span{font-size:16px;color:var(--jh-color-success)}.feat li.off{color:var(--jh-color-text-subtle)}.feat li.off span{color:var(--jh-color-text-subtle)}`],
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
      this.featureForm = this.fb.group(Object.fromEntries(r.features.map((f: any) => [f.key, [false]])));
      this.plans.set(r.plans);
    } catch (e) {
      this.notify.error(e);
    }
  }

  edit(p: any | null) {
    this.editingId.set(p?.id ?? null);
    if (p) this.form.reset({ ...p, description: p.description ?? '' });
    else this.form.reset();
    this.featureForm.reset(Object.fromEntries(this.features().map((f) => [f.key, !!p?.features?.[f.key]])));
    this.editing.set(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async save() {
    this.busy.set(true);
    const v = this.form.getRawValue();
    const body = {
      ...v,
      description: v.description || null,
      priceAnnual: v.priceAnnual === null || String(v.priceAnnual) === '' ? null : Number(v.priceAnnual),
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
      if (this.editingId()) await firstValueFrom(this.api.patch(`/api/admin/platform/plans/${this.editingId()}`, body));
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
