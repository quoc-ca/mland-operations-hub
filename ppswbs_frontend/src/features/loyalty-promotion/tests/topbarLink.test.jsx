import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';
import { AuthProvider } from '../../../shared/auth/AuthProvider';
import { I18nProvider } from '../../../shared/i18n/I18nProvider';
import MainTopbar from '../../../shared/ui/MainTopbar';
import { fakeSession, json, mockFetch } from '../../../test/render';
import { signInAs } from './fixtures';

// T119: the "Chương trình ưu đãi" entry of the account menu is for the Manager only (FR-001; /promotion-management/* is a
// MANAGER route family, so an Admin would only reach /404).
async function openMenuAs(role) {
  signInAs(role);
  mockFetch({ 'GET /api/v1/accounts/me/profile': json(200, { role, fullName: 'Người dùng' }) });
  const router = createMemoryRouter([{ path: '/', element: <MainTopbar /> }], { initialEntries: ['/'] });
  render(
    <I18nProvider initialLanguage="vi">
      <AuthProvider source={fakeSession()}><RouterProvider router={router} /></AuthProvider>
    </I18nProvider>,
  );
  await userEvent.setup().click(await screen.findByRole('button', { name: /Tùy chọn tài khoản/ }));
}

describe('T119 work portal & profile links in the top bar user menu', () => {
  it('shows only work home (/manager/dashboard) and profile (/profile) to a Manager', async () => {
    await openMenuAs('MANAGER');
    expect(await screen.findByRole('menuitem', { name: /Cổng công việc/ })).toHaveAttribute('href', '/manager/dashboard');
    expect(screen.getByRole('menuitem', { name: /Hồ sơ cá nhân/ })).toHaveAttribute('href', '/profile');
    expect(screen.queryByRole('menuitem', { name: /Chương trình ưu đãi/ })).toBeNull();
  });

  it('shows only work home (/admin/accounts) and profile (/profile) to an Admin', async () => {
    await openMenuAs('ADMIN');
    expect(await screen.findByRole('menuitem', { name: /Cổng công việc/ })).toHaveAttribute('href', '/admin/accounts');
    expect(screen.getByRole('menuitem', { name: /Hồ sơ cá nhân/ })).toHaveAttribute('href', '/profile');
    expect(screen.queryByRole('menuitem', { name: /Quản trị Sản phẩm/ })).toBeNull();
    expect(screen.queryByRole('menuitem', { name: /Chương trình ưu đãi/ })).toBeNull();
  });

  it('includes custom orders and saved designs links in the toggle sidebar drawer for a Member', async () => {
    signInAs('MEMBER');
    mockFetch({ 'GET /api/v1/accounts/me/profile': json(200, { role: 'MEMBER', fullName: 'Khách hàng' }) });
    const router = createMemoryRouter([{ path: '/', element: <MainTopbar /> }], { initialEntries: ['/'] });
    const { container } = render(
      <I18nProvider initialLanguage="vi">
        <AuthProvider source={fakeSession()}><RouterProvider router={router} /></AuthProvider>
      </I18nProvider>,
    );

    const hamburgerBtn = await screen.findByRole('button', { name: /Mở menu|Đóng menu|menu/i });
    await userEvent.setup().click(hamburgerBtn);

    const drawer = container.querySelector('#main-topbar-mobile-drawer');
    expect(drawer).not.toBeNull();
    const customOrdersLink = drawer.querySelector('a[href="/account/my-custom-orders"]');
    const savedDesignsLink = drawer.querySelector('a[href="/my/designs"]');
    expect(customOrdersLink).not.toBeNull();
    expect(savedDesignsLink).not.toBeNull();
  });
});
