import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FormBuilder, Validators } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, debounceTime, firstValueFrom } from 'rxjs';
import { KIT } from '../../kit';
import { Api } from '../../../core/api.service';
import { Notify } from '../../../core/notify.service';
import { Session } from '../../../core/session.service';

@Component({
  selector: 'jh-domains',
  imports: [KIT],
  templateUrl: './domains.page.html',
})
export class DomainsPage implements OnInit {
  private api = inject(Api);
  private notify = inject(Notify);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private session = inject(Session);
  platform = this.route.snapshot.data['mode'] === 'platform';
  domains = signal<any[] | null>(null);
  tenants = signal<any[]>([]);
  loading = signal(false);
  adding = signal(!!this.route.snapshot.queryParamMap.get('add'));
  busy = signal(false);
  search = '';
  search$ = new Subject<void>();

  constructor() {
    this.search$.pipe(debounceTime(400), takeUntilDestroyed()).subscribe(() => this.load());
  }
  tenantFilter = this.route.snapshot.queryParamMap.get('tenantId') ?? '';
  statusFilter = '';
  statuses = [
    'PENDING_SETUP',
    'PENDING_VERIFICATION',
    'VERIFICATION_FAILED',
    'VERIFIED',
    'CONNECTING',
    'SSL_PENDING',
    'ACTIVE',
    'SUSPENDED',
    'UNAVAILABLE',
  ];
  form = inject(FormBuilder).nonNullable.group({
    tenantId: [this.route.snapshot.queryParamMap.get('tenantId') ?? ''],
    hostname: ['', [Validators.required, Validators.minLength(3)]],
    domainType: ['ROOT' as 'ROOT' | 'SUBDOMAIN'],
    description: [''],
    isPrimary: [false],
  });
  base = computed(() => (this.platform ? '/platform/domains' : '/app/domains'));

  async ngOnInit() {
    if (this.platform) {
      this.form.controls.tenantId.addValidators(Validators.required);
      const r = await firstValueFrom(
        this.api.get('/api/admin/platform/tenants', { pageSize: 100 }),
      );
      this.tenants.set(r.items);
    }
    this.load();
  }

  tenantId() {
    return this.platform ? this.form.value.tenantId! : this.session.context()!.tenantId;
  }

  async load() {
    this.loading.set(true);
    try {
      const list = this.platform
        ? await firstValueFrom(
            this.api.get<any[]>('/api/admin/domains', {
              tenantId: this.tenantFilter,
              status: this.statusFilter,
              search: this.search,
            }),
          )
        : await firstValueFrom(
            this.api.get<any[]>(`/api/admin/tenants/${this.session.context()!.tenantId}/domains`),
          );
      this.domains.set(list);
    } catch (e) {
      this.notify.error(e);
    } finally {
      this.loading.set(false);
    }
  }

  async add() {
    this.busy.set(true);
    try {
      const v = this.form.getRawValue();
      const d = await firstValueFrom(
        this.api.post(`/api/admin/tenants/${this.tenantId()}/domains`, {
          hostname: v.hostname,
          domainType: v.domainType,
          isPrimary: v.isPrimary,
          ...(v.description ? { description: v.description } : {}),
        }),
      );
      this.notify.success(`${d.hostname} added — follow the DNS setup steps`);
      this.router.navigate([this.base(), d.id]);
    } catch (e) {
      this.notify.error(e);
    } finally {
      this.busy.set(false);
    }
  }

  open(id: string) {
    this.router.navigate([this.base(), id]);
  }

  sslLabel(s: string) {
    return s === 'ACTIVE'
      ? 'Secured'
      : s === 'NOT_APPLICABLE_LOCAL'
        ? 'Not applicable (local)'
        : 'Pending';
  }
}
