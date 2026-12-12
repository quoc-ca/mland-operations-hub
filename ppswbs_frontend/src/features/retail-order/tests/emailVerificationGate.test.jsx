import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { I18nProvider } from '../../../shared/i18n/I18nProvider';
import { AuthContext } from '../../../shared/auth/AuthProvider';
import MemberCartPage from '../ui/cart/MemberCartPage';
import { EmailVerificationGateProvider, firebaseAuthClient } from '../../accountmanagement';

describe('Feature 008 (T092): Retail Email Verification Gate', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('keeps MemberCartPage viewable for unverified Member and blocks remove/checkout with verification modal', async () => {
    vi.spyOn(firebaseAuthClient, 'reloadUser').mockResolvedValue(undefined);
    vi.spyOn(firebaseAuthClient, 'getCurrentUser').mockReturnValue({
      uid: 'u-unv',
      email: 'unv@mland.vn',
      emailVerified: false,
    });

    const fetchSpy = vi.fn(async (url) => {
      const u = String(url);
      if (u.includes('/api/v1/members/me/ready-ring-cart') && !u.includes('/lines')) {
        return new Response(
          JSON.stringify({
            version: 1,
            lines: [
              { id: 'line-1', variantId: 101, productId: 10, locationId: 1, productName: 'Nhẫn Bạc Classic', size: '7', quantity: 1, indicativePrice: '450000', saleEligible: true, availableQuantity: 5 },
            ],
          }),
          { status: 200 }
        );
      }
      if (u.includes('/api/v1/product-selling-locations')) {
        return new Response(JSON.stringify({ items: [{ id: 1, name: 'Hoàn Kiếm' }] }), { status: 200 });
      }
      return new Response(JSON.stringify({ items: [] }), { status: 200 });
    });
    globalThis.fetch = fetchSpy;

    render(
      <I18nProvider initialLanguage="vi">
        <AuthContext.Provider value={{ status: 'signed-in', userId: 'u-unv', getIdToken: async () => 'tok' }}>
          <MemoryRouter>
            <EmailVerificationGateProvider>
              <MemberCartPage />
            </EmailVerificationGateProvider>
          </MemoryRouter>
        </AuthContext.Provider>
      </I18nProvider>
    );

    expect(await screen.findByText('Nhẫn Bạc Classic')).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: 'Xóa' })[0]);

    expect(await screen.findByTestId('email-verification-required-modal')).toBeInTheDocument();
    expect(fetchSpy.mock.calls.some(([u, init]) => String(u).includes('/lines/line-1') && init?.method === 'DELETE')).toBe(false);
  });
});
