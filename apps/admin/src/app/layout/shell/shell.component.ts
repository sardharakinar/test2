import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import {
  ActivatedRoute,
  NavigationEnd,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { BreakpointObserver } from '@angular/cdk/layout';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { filter, map } from 'rxjs';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatMenuModule } from '@angular/material/menu';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Session } from '../../core/session.service';
import { P, ROLE_LABELS } from '../../core/models';
import { environment } from '../../../environments/environment';

interface NavItem {
  label: string;
  icon: string;
  link: string;
  perm?: string;
  section?: string;
}

const PLATFORM_NAV: NavItem[] = [
  { label: 'Dashboard', icon: 'space_dashboard', link: '/platform/dashboard' },
  { label: 'Wholesalers', icon: 'storefront', link: '/platform/tenants' },
  { label: 'Plans', icon: 'workspace_premium', link: '/platform/plans' },
  { label: 'Payments', icon: 'receipt_long', link: '/platform/payments' },
  { label: 'Domains', icon: 'language', link: '/platform/domains' },
  { label: 'Demo requests', icon: 'mark_email_unread', link: '/platform/demo-requests' },
  { label: 'Login page', icon: 'wallpaper', link: '/platform/login-page' },
  { label: 'Activity log', icon: 'history', link: '/platform/audit' },
];

const TENANT_NAV: NavItem[] = [
  { label: 'Dashboard', icon: 'space_dashboard', link: '/app/dashboard', perm: P.DASHBOARD_VIEW },
  {
    label: 'Products',
    icon: 'diamond',
    link: '/app/products',
    perm: P.PRODUCTS_VIEW,
    section: 'Catalogue',
  },
  { label: 'Categories', icon: 'category', link: '/app/categories', perm: P.PRODUCTS_VIEW },
  { label: 'Product fields', icon: 'tune', link: '/app/product-fields', perm: P.PRODUCTS_VIEW },
  { label: 'Catalogues', icon: 'auto_stories', link: '/app/catalogues', perm: P.CATALOGUES_VIEW },
  {
    label: 'Inventory',
    icon: 'inventory_2',
    link: '/app/inventory',
    perm: P.INVENTORY_VIEW,
    section: 'Operations',
  },
  { label: 'Branches', icon: 'store', link: '/app/branches', perm: P.BRANCHES_VIEW },
  { label: 'Enquiries', icon: 'forum', link: '/app/enquiries', perm: P.ENQUIRIES_VIEW },
  { label: 'Reports', icon: 'insights', link: '/app/reports', perm: P.REPORTS_VIEW },
  { label: 'Staff', icon: 'group', link: '/app/staff', perm: P.STAFF_MANAGE, section: 'Business' },
  { label: 'Domains', icon: 'language', link: '/app/domains', perm: P.DOMAINS_MANAGE },
  { label: 'Settings', icon: 'tune', link: '/app/settings', perm: P.DASHBOARD_VIEW },
  {
    label: 'Subscription',
    icon: 'workspace_premium',
    link: '/app/subscription',
    perm: P.SUBSCRIPTION_VIEW,
  },
  { label: 'Activity log', icon: 'history', link: '/app/activity', perm: P.AUDIT_VIEW },
];

@Component({
  selector: 'jh-shell',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatSidenavModule,
    MatIconModule,
    MatButtonModule,
    MatMenuModule,
    MatTooltipModule,
  ],
  templateUrl: './shell.component.html',
  styleUrl: './shell.component.scss',
})
export class Shell {
  session = inject(Session);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private scrollReset = this.router.events
    .pipe(
      filter((e) => e instanceof NavigationEnd),
      takeUntilDestroyed(inject(DestroyRef)),
    )
    .subscribe(() => document.querySelector('.shell main')?.scrollTo({ top: 0 }));
  area = (this.route.snapshot.data['area'] as 'platform' | 'tenant') ?? 'tenant';
  isMobile = toSignal(
    inject(BreakpointObserver)
      .observe('(max-width: 960px)')
      .pipe(map((r) => r.matches)),
    { initialValue: false },
  );
  opened = signal(!window.matchMedia('(max-width: 960px)').matches);
  roleLabels = ROLE_LABELS;
  storefrontUrl = environment.storefrontUrl;

  nav = computed(() => {
    if (this.area === 'platform') return PLATFORM_NAV;
    const perms = this.session.permissions();
    return TENANT_NAV.filter((n) => !n.perm || perms.has(n.perm));
  });

  memberships = computed(() => this.session.me()?.memberships ?? []);
  tenantName = computed(() => this.session.context()?.tenantName ?? '');
  roleLabel = computed(() => this.roleLabels[this.session.context()?.role ?? ''] ?? '');
  initials = computed(() =>
    (this.session.user()?.name ?? '?')
      .split(' ')
      .map((p) => p[0])
      .slice(0, 2)
      .join('')
      .toUpperCase(),
  );

  deskOpen = signal(localStorage.getItem('jh_side_closed') !== '1');
  mini = computed(() => !this.isMobile() && !this.deskOpen());

  closeSide() {
    if (this.isMobile()) {
      this.opened.set(false);
      return;
    }
    this.deskOpen.set(false);
    localStorage.setItem('jh_side_closed', '1');
  }

  openSide() {
    if (this.isMobile()) {
      this.opened.set(!this.opened());
      return;
    }
    this.deskOpen.set(true);
    localStorage.removeItem('jh_side_closed');
  }

  navClick() {
    if (this.isMobile()) this.opened.set(false);
  }

  switchTenant(id: string) {
    this.session.setTenant(id);
    this.session.loadContext(true).then(() => this.router.navigateByUrl('/app/dashboard'));
  }
}
