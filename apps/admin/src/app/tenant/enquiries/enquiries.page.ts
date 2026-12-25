import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { PageEvent } from '@angular/material/paginator';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, debounceTime, firstValueFrom } from 'rxjs';
import { KIT } from '../../shared/kit';
import { Api } from '../../core/api.service';
import { Notify, errorMessage } from '../../core/notify.service';
import { Session } from '../../core/session.service';
import { P } from '../../core/models';

const STATUSES = ['NEW', 'CONTACTED', 'IN_PROGRESS', 'CONVERTED', 'CLOSED'];

@Component({
  selector: 'jh-enquiries',
  imports: [KIT],
  templateUrl: './enquiries.page.html',
  styleUrl: './enquiries.page.scss',
})
export class EnquiriesPage implements OnInit {
  private api = inject(Api);
  private notify = inject(Notify);
  private route = inject(ActivatedRoute);
  session = inject(Session);
  p = P;
  statuses = STATUSES;
  data = signal<any>(null);
  loading = signal(false);
  error = signal<string | null>(null);
  selected = signal<any>(null);
  total = signal(0);
  status = '';
  search = '';
  search$ = new Subject<void>();

  constructor() {
    this.search$.pipe(debounceTime(400), takeUntilDestroyed()).subscribe(() => this.load());
  }
  branchId = '';
  from = '';
  to = '';
  draftStatus = 'NEW';
  draftNotes = '';

  async ngOnInit() {
    await this.load();
    const open = this.route.snapshot.queryParamMap.get('open');
    if (open) this.openId(open);
  }

  async load(e?: PageEvent) {
    this.loading.set(true);
    try {
      const d = await firstValueFrom(
        this.api.get('/api/admin/enquiries', {
          status: this.status,
          search: this.search,
          branchId: this.branchId,
          from: this.from ? new Date(this.from).toISOString() : '',
          to: this.to ? new Date(this.to + 'T23:59:59').toISOString() : '',
          page: (e?.pageIndex ?? 0) + 1,
          pageSize: e?.pageSize ?? 20,
        }),
      );
      this.data.set(d);
      this.total.set(
        Object.values(d.statusCounts as Record<string, number>).reduce((a, n) => a + n, 0),
      );
    } catch (err) {
      this.error.set(errorMessage(err));
    } finally {
      this.loading.set(false);
    }
  }

  open(e: any) {
    this.openId(e.id);
  }

  async openId(id: string) {
    try {
      const e = await firstValueFrom(this.api.get(`/api/admin/enquiries/${id}`));
      this.draftStatus = e.status;
      this.draftNotes = e.internalNotes ?? '';
      this.selected.set(e);
    } catch (err) {
      this.notify.error(err);
    }
  }

  async save() {
    try {
      const e = await firstValueFrom(
        this.api.patch(`/api/admin/enquiries/${this.selected().id}`, {
          status: this.draftStatus,
          internalNotes: this.draftNotes || null,
        }),
      );
      this.selected.set(e);
      this.notify.success('Enquiry updated');
      this.load();
    } catch (err) {
      this.notify.error(err);
    }
  }
}
