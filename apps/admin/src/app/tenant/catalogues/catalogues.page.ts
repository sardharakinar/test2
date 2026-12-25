import { Component, OnInit, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { PageEvent } from '@angular/material/paginator';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, debounceTime, firstValueFrom } from 'rxjs';
import { KIT } from '../../shared/kit';
import { Api, downloadBlob } from '../../core/api.service';
import { Notify, errorMessage } from '../../core/notify.service';
import { Session } from '../../core/session.service';
import { Confirm } from '../../shared/confirm-dialog/confirm.service';
import { ShareDialog } from '../share/share.dialog';
import { P } from '../../core/models';

@Component({
  selector: 'jh-catalogues',
  imports: [KIT],
  templateUrl: './catalogues.page.html',
  styleUrl: './catalogues.page.scss',
})
export class CataloguesPage implements OnInit {
  private api = inject(Api);
  private notify = inject(Notify);
  private router = inject(Router);
  private dialog = inject(MatDialog);
  private confirm = inject(Confirm);
  session = inject(Session);
  p = P;
  data = signal<any>(null);
  error = signal<string | null>(null);
  search = '';
  search$ = new Subject<void>();

  constructor() {
    this.search$.pipe(debounceTime(400), takeUntilDestroyed()).subscribe(() => this.load());
  }

  ngOnInit() {
    this.load();
  }
  async load(e?: PageEvent) {
    try {
      this.data.set(
        await firstValueFrom(
          this.api.get('/api/admin/catalogues', {
            search: this.search,
            page: (e?.pageIndex ?? 0) + 1,
            pageSize: 24,
          }),
        ),
      );
    } catch (err) {
      this.notify.error(err);
    }
  }
  open(id: string) {
    this.router.navigate(['/app/catalogues', id]);
  }
  async create() {
    this.error.set(null);
    try {
      const branchId = this.session.branchScoped() ? this.session.branches()[0]?.id : null;
      const c = await firstValueFrom(
        this.api.post('/api/admin/catalogues', {
          title: `New catalogue ${new Date().toLocaleDateString('en-IN')}`,
          isPublished: false,
          ...(branchId ? { branchId } : {}),
        }),
      );
      this.router.navigate(['/app/catalogues', c.id]);
    } catch (e) {
      this.error.set(errorMessage(e));
    }
  }
  share(c: any) {
    this.dialog
      .open(ShareDialog, {
        width: '620px',
        data: { id: c.id, title: c.title, branchId: c.branch?.id ?? null },
      })
      .afterClosed()
      .subscribe(() => this.load());
  }
  async pdf(c: any) {
    try {
      downloadBlob(
        await firstValueFrom(this.api.blob(`/api/admin/catalogues/${c.id}/pdf`)),
        `${c.slug}.pdf`,
      );
    } catch (e) {
      this.notify.error(e);
    }
  }
  async duplicate(c: any) {
    try {
      const n = await firstValueFrom(this.api.post(`/api/admin/catalogues/${c.id}/duplicate`));
      this.notify.success('Catalogue duplicated');
      this.open(n.id);
    } catch (e) {
      this.notify.error(e);
    }
  }
  async remove(c: any) {
    if (
      !(await this.confirm.ask({
        title: `Delete ${c.title}?`,
        message: 'Shared links stop working. Products are not affected.',
        danger: true,
        confirmText: 'Delete',
      }))
    )
      return;
    try {
      await firstValueFrom(this.api.delete(`/api/admin/catalogues/${c.id}`));
      this.notify.success('Catalogue deleted');
      this.load();
    } catch (e) {
      this.notify.error(e);
    }
  }
}
