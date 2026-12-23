import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { BehaviorSubject, catchError, filter, finalize, switchMap, take, throwError } from 'rxjs';
import { Session } from './session.service';
import { Api } from './api.service';

function isApi(req: HttpRequest<unknown>) {
  return req.url.startsWith('/api/') || req.url.startsWith(inject(Api).base + '/api/');
}

export const credentialsInterceptor: HttpInterceptorFn = (req, next) => {
  if (!isApi(req)) return next(req);
  const session = inject(Session);
  let headers = req.headers;
  const path = req.url.replace(inject(Api).base, '');
  const tenantId = session.activeTenantId();
  if (tenantId && path.startsWith('/api/admin/') && !path.startsWith('/api/admin/platform')) {
    headers = headers.set('X-Tenant-Id', tenantId);
  }
  return next(req.clone({ withCredentials: true, headers }));
};

let refreshing = false;
const refreshed$ = new BehaviorSubject<boolean | null>(null);

export const refreshInterceptor: HttpInterceptorFn = (req, next) => {
  const api = inject(Api);
  const session = inject(Session);
  const router = inject(Router);
  const path = req.url.replace(api.base, '');
  const skip =
    path.startsWith('/api/auth/login') ||
    path.startsWith('/api/auth/refresh') ||
    path.startsWith('/api/auth/logout');
  return next(req).pipe(
    catchError((err: unknown) => {
      if (!(err instanceof HttpErrorResponse) || err.status !== 401 || skip || !isApiPath(path))
        return throwError(() => err);
      if (refreshing) {
        return refreshed$.pipe(
          filter((v) => v !== null),
          take(1),
          switchMap((ok) => (ok ? next(req) : throwError(() => err))),
        );
      }
      refreshing = true;
      refreshed$.next(null);
      return api.post('/api/auth/refresh').pipe(
        switchMap(() => {
          refreshed$.next(true);
          return next(req);
        }),
        catchError((e) => {
          refreshed$.next(false);
          if (path !== '/api/auth/me') {
            session.clear();
            router.navigate(['/login'], { queryParams: { expired: 1 } });
          }
          return throwError(() => err ?? e);
        }),
        finalize(() => (refreshing = false)),
      );
    }),
  );
};

function isApiPath(p: string) {
  return p.startsWith('/api/');
}
