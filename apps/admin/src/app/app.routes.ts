import { Routes } from '@angular/router';
import {
  authGuard,
  guestGuard,
  permissionGuard,
  superAdminGuard,
  tenantGuard,
} from './core/guards';
import { P } from './core/models';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'login' },
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./auth/login/login.page').then((m) => m.LoginPage),
  },
  {
    path: 'super-admin/:key',
    canActivate: [guestGuard],
    loadComponent: () => import('./auth/login/login.page').then((m) => m.LoginPage),
  },
  {
    path: 'forgot-password',
    loadComponent: () => import('./auth/forgot/forgot.page').then((m) => m.ForgotPage),
  },
  {
    path: 'reset-password',
    loadComponent: () => import('./auth/reset/reset.page').then((m) => m.ResetPage),
  },
  {
    path: 'logout',
    loadComponent: () => import('./auth/logout/logout.page').then((m) => m.LogoutPage),
  },
  {
    path: 'platform',
    canActivate: [authGuard, superAdminGuard],
    loadComponent: () => import('./layout/shell/shell.component').then((m) => m.Shell),
    data: { area: 'platform' },
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./platform/dashboard/dashboard.page').then((m) => m.PlatformDashboardPage),
      },
      {
        path: 'tenants',
        loadComponent: () => import('./platform/tenants/tenants.page').then((m) => m.TenantsPage),
      },
      {
        path: 'tenants/new',
        loadComponent: () =>
          import('./platform/tenant-create/tenant-create.page').then((m) => m.TenantCreatePage),
      },
      {
        path: 'tenants/:id',
        loadComponent: () =>
          import('./platform/tenant-detail/tenant-detail.page').then((m) => m.TenantDetailPage),
      },
      {
        path: 'plans',
        loadComponent: () => import('./platform/plans/plans.page').then((m) => m.PlansPage),
      },
      {
        path: 'payments',
        loadComponent: () =>
          import('./platform/payments/payments.page').then((m) => m.PaymentsPage),
      },
      {
        path: 'domains',
        loadComponent: () =>
          import('./shared/domains/domains/domains.page').then((m) => m.DomainsPage),
        data: { mode: 'platform' },
      },
      {
        path: 'domains/:domainId',
        loadComponent: () =>
          import('./shared/domains/domain-detail/domain-detail.page').then(
            (m) => m.DomainDetailPage,
          ),
        data: { mode: 'platform' },
      },
      {
        path: 'demo-requests',
        loadComponent: () =>
          import('./platform/demo-requests/demo-requests.page').then((m) => m.DemoRequestsPage),
      },
      {
        path: 'audit',
        loadComponent: () => import('./platform/audit/audit.page').then((m) => m.PlatformAuditPage),
      },
      {
        path: 'login-page',
        loadComponent: () =>
          import('./platform/login-appearance/login-appearance.page').then(
            (m) => m.LoginAppearancePage,
          ),
      },
    ],
  },
  {
    path: 'app',
    canActivate: [authGuard, tenantGuard],
    loadComponent: () => import('./layout/shell/shell.component').then((m) => m.Shell),
    data: { area: 'tenant' },
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        canActivate: [permissionGuard(P.DASHBOARD_VIEW)],
        loadComponent: () =>
          import('./tenant/dashboard/dashboard.page').then((m) => m.DashboardPage),
      },
      {
        path: 'products',
        canActivate: [permissionGuard(P.PRODUCTS_VIEW)],
        loadComponent: () => import('./tenant/products/products.page').then((m) => m.ProductsPage),
      },
      {
        path: 'products/new',
        canActivate: [permissionGuard(P.PRODUCTS_MANAGE)],
        loadComponent: () =>
          import('./tenant/product-editor/product-editor.page').then((m) => m.ProductEditorPage),
      },
      {
        path: 'products/:id',
        canActivate: [permissionGuard(P.PRODUCTS_VIEW)],
        loadComponent: () =>
          import('./tenant/product-editor/product-editor.page').then((m) => m.ProductEditorPage),
      },
      {
        path: 'categories',
        canActivate: [permissionGuard(P.PRODUCTS_VIEW)],
        loadComponent: () =>
          import('./tenant/categories/categories.page').then((m) => m.CategoriesPage),
      },
      {
        path: 'product-fields',
        canActivate: [permissionGuard(P.PRODUCTS_VIEW)],
        loadComponent: () =>
          import('./tenant/product-fields/product-fields.page').then((m) => m.ProductFieldsPage),
      },
      {
        path: 'branches',
        canActivate: [permissionGuard(P.BRANCHES_VIEW)],
        loadComponent: () => import('./tenant/branches/branches.page').then((m) => m.BranchesPage),
      },
      {
        path: 'branches/new',
        canActivate: [permissionGuard(P.BRANCHES_MANAGE)],
        loadComponent: () =>
          import('./tenant/branch-form/branch-form.page').then((m) => m.BranchFormPage),
      },
      {
        path: 'branches/:id',
        canActivate: [permissionGuard(P.BRANCHES_VIEW)],
        loadComponent: () =>
          import('./tenant/branch-form/branch-form.page').then((m) => m.BranchFormPage),
      },
      {
        path: 'reports',
        canActivate: [permissionGuard(P.REPORTS_VIEW)],
        loadComponent: () => import('./tenant/reports/reports.page').then((m) => m.ReportsPage),
      },
      {
        path: 'inventory',
        canActivate: [permissionGuard(P.INVENTORY_VIEW)],
        loadComponent: () =>
          import('./tenant/inventory/inventory.page').then((m) => m.InventoryPage),
      },
      {
        path: 'catalogues',
        canActivate: [permissionGuard(P.CATALOGUES_VIEW)],
        loadComponent: () =>
          import('./tenant/catalogues/catalogues.page').then((m) => m.CataloguesPage),
      },
      {
        path: 'catalogues/:id',
        canActivate: [permissionGuard(P.CATALOGUES_VIEW)],
        loadComponent: () =>
          import('./tenant/catalogue-editor/catalogue-editor.page').then(
            (m) => m.CatalogueEditorPage,
          ),
      },
      {
        path: 'enquiries',
        canActivate: [permissionGuard(P.ENQUIRIES_VIEW)],
        loadComponent: () =>
          import('./tenant/enquiries/enquiries.page').then((m) => m.EnquiriesPage),
      },
      {
        path: 'staff',
        canActivate: [permissionGuard(P.STAFF_MANAGE)],
        loadComponent: () => import('./tenant/staff/staff.page').then((m) => m.StaffPage),
      },
      {
        path: 'domains',
        canActivate: [permissionGuard(P.DOMAINS_MANAGE)],
        loadComponent: () =>
          import('./shared/domains/domains/domains.page').then((m) => m.DomainsPage),
        data: { mode: 'tenant' },
      },
      {
        path: 'domains/:domainId',
        canActivate: [permissionGuard(P.DOMAINS_MANAGE)],
        loadComponent: () =>
          import('./shared/domains/domain-detail/domain-detail.page').then(
            (m) => m.DomainDetailPage,
          ),
        data: { mode: 'tenant' },
      },
      {
        path: 'settings',
        canActivate: [permissionGuard(P.DASHBOARD_VIEW)],
        loadComponent: () => import('./tenant/settings/settings.page').then((m) => m.SettingsPage),
      },
      {
        path: 'subscription',
        canActivate: [permissionGuard(P.SUBSCRIPTION_VIEW)],
        loadComponent: () =>
          import('./tenant/subscription/subscription.page').then((m) => m.SubscriptionPage),
      },
      {
        path: 'activity',
        canActivate: [permissionGuard(P.AUDIT_VIEW)],
        loadComponent: () => import('./tenant/activity/activity.page').then((m) => m.ActivityPage),
      },
    ],
  },
  { path: '**', redirectTo: 'login' },
];
