import { Component, OnInit, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { PageEvent } from '@angular/material/paginator';
import { KIT } from '../../shared/kit';
import { Api } from '../../core/api.service';
import { Notify } from '../../core/notify.service';
import { Paged } from '../../core/models';
import { Session } from '../../core/session.service';

@Component({
  selector: 'jh-tenants',
  imports: [KIT],
  templateUrl: './tenants.page.html',
})
export class TenantsPage implements OnInit {
  private api = inject(Api);
  private notify = inject(Notify);
  private router = inject(Router);
  session = inject(Session);
  data = signal<Paged<any> | null>(null);
  loading = signal(false);
  search = '';
  status = '';
  pageSize = 20;

  ngOnInit() {
    this.load(1);
  }

  async load(page: number) {
    this.loading.set(true);
    try {
      this.data.set(
        await firstValueFrom(
          this.api.get('/api/admin/platform/tenants', {
            search: this.search,
            status: this.status,
            page,
            pageSize: this.pageSize,
          }),
        ),
      );
    } catch (e) {
      this.notify.error(e);
    } finally {
      this.loading.set(false);
    }
  }

  page(e: PageEvent) {
    this.pageSize = e.pageSize;
    this.load(e.pageIndex + 1);
  }

  open(id: string) {
    this.router.navigate(['/platform/tenants', id]);
  }
}
