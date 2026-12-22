import React from 'react';
import { render, screen, within } from '@testing-library/react';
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

  it('shows all member menu links with Google Icons inside the tablet/phone drawer', async () => {
    signInAs('MEMBER');
    mockFetch({
      'GET /api/v1/accounts/me/profile': json(200, { role: 'MEMBER', fullName: 'Khách Hàng' }),
      'GET /api/v1/members/me/loyalty-accounts/current': json(200, { availablePoints: 120 }),
    });
    const router = createMemoryRouter([{ path: '/', element: <MainTopbar /> }], { initialEntries: ['/'] });
    render(
      <I18nProvider initialLanguage="vi">
        <AuthProvider source={fakeSession()}><RouterProvider router={router} /></AuthProvider>
      </I18nProvider>,
    );

    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: /Mở menu điều hướng/ }));

    const drawer = document.getElementById('main-topbar-mobile-drawer');
    expect(drawer).toBeTruthy();

    const expectedHrefs = [
      '/profile',
      '/my/designs',
      '/account/my-custom-orders',
      '/member/orders',
      '/me/loyalty',
      '/me/saved-vouchers',
    ];
    for (const href of expectedHrefs) {
      const link = Array.from(drawer.querySelectorAll('a')).find((a) => a.getAttribute('href') === href);
      expect(link).toBeTruthy();
      expect(link.querySelector('.material-symbols-outlined')).toBeTruthy();
    }

    expect(within(drawer).getByText(/120 pts/)).toBeInTheDocument();
  });
});
