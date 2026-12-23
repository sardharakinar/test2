import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Session } from './session.service';
import { Notify } from './notify.service';

export const authGuard: CanActivateFn = async (_r, state) => {
  const session = inject(Session);
  const router = inject(Router);
  const me = await session.ensureLoaded();
  if (!me) return router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
  return true;
};

export const guestGuard: CanActivateFn = async () => {
  const session = inject(Session);
  const router = inject(Router);
  const me = await session.ensureLoaded();
  return me ? router.createUrlTree([session.homeUrl()]) : true;
};

export const superAdminGuard: CanActivateFn = async () => {
  const session = inject(Session);
  const router = inject(Router);
  const me = await session.ensureLoaded();
  if (!me) return router.createUrlTree(['/login']);
  return me.user.isSuperAdmin ? true : router.createUrlTree(['/app/dashboard']);
};

export const tenantGuard: CanActivateFn = async () => {
  const session = inject(Session);
  const router = inject(Router);
  const notify = inject(Notify);
  const me = await session.ensureLoaded();
  if (!me) return router.createUrlTree(['/login']);
  if (me.user.isSuperAdmin && !session.activeTenantId())
    return router.createUrlTree(['/platform/tenants']);
  try {
    await session.loadContext();
    return true;
  } catch (e) {
    notify.error(e);
    if (me.user.isSuperAdmin) {
      session.setTenant(null);
      return router.createUrlTree(['/platform/tenants']);
    }
    return router.createUrlTree(['/login']);
  }
};

export function permissionGuard(perm: string): CanActivateFn {
  return async () => {
    const session = inject(Session);
    const router = inject(Router);
    await session.loadContext().catch(() => null);
    return session.can(perm) ? true : router.createUrlTree(['/app/dashboard']);
  };
}
