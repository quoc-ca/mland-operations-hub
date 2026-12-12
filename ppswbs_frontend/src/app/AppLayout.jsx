import React from 'react';
import { Outlet, ScrollRestoration, useLocation } from 'react-router';
import MainTopbar from '../shared/ui/MainTopbar';
import SiteFooter from '../shared/ui/SiteFooter';
import OperationsShell from '../shared/ui/OperationsShell';
import { isShellPath } from '../shared/nav/navModel';

/** Header and footer for production-oriented feature routes. */
export default function AppLayout() {
  const location = useLocation();

  const isAuthPage = ['/sign-in', '/login', '/register', '/forgot-password'].includes(location.pathname);
  const isRingConfigurator =
    /\/design\/(rings\/)?(configure|blank|configure-3d)$/.test(location.pathname) ||
    /^\/catalogue-management\/ring-models\/(new|[^/]+\/edit)$/.test(location.pathname);
  const isOperationsWorkspace =
    location.pathname.startsWith('/operations') ||
    location.pathname.startsWith('/settlement') ||
    location.pathname.startsWith('/workshop-packages') ||
    location.pathname.startsWith('/staff/') ||
    location.pathname.startsWith('/manager/') ||
    location.pathname.startsWith('/carrier') ||
    location.pathname.startsWith('/admin/') ||
    location.pathname.startsWith('/promotion-management') ||
    location.pathname.startsWith('/catalogue-management') ||
    location.pathname === '/home';

  // Every new page opens at the top; Back and Forward return to where the reader was (2026-11-20: the checkout used to
  // open scrolled down because it kept the cart's scroll position).
  if (isAuthPage || isRingConfigurator) return <><ScrollRestoration /><Outlet /></>;
  // Operations screens sit in the shell: rail of groups, page header with actions, and the group's tabs.
  if (isShellPath(location.pathname)) return <><ScrollRestoration /><OperationsShell /></>;
  if (isOperationsWorkspace) return <><ScrollRestoration /><Outlet /></>;

  return (
    <div className="app-layout-wrapper">
      <ScrollRestoration />
      <MainTopbar />
      <main className="app-layout-content">
        <Outlet />
      </main>
      <SiteFooter />
    </div>
  );
}
