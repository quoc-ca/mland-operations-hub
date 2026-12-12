import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { I18nProvider } from '../shared/i18n/I18nProvider';
import { AuthContext } from '../shared/auth/AuthProvider';
import { WorkshopBookingPage } from './WorkshopBookingPage';
import { GroupHoldPanel } from './GroupHoldPanel';
import { EmailVerificationGateProvider, firebaseAuthClient } from '../features/accountmanagement';

describe('Feature 003.1 (FR-064 / T183): Member Email Verification Gate & Guest Exemption', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('keeps WorkshopBookingPage viewable and skips auto-quote when Member emailVerified === false; blocks action with modal', async () => {
    vi.spyOn(firebaseAuthClient, 'reloadUser').mockResolvedValue(undefined);
    vi.spyOn(firebaseAuthClient, 'getCurrentUser').mockReturnValue({
      uid: 'u-unv',
      email: 'unv@mland.vn',
      emailVerified: false,
    });

    const fetchSpy = vi.fn(async (url) => {
      const u = String(url);
      if (u.includes('/api/v1/accounts/me/profile')) {
        return new Response(JSON.stringify({ id: 77, role: 'MEMBER', email: 'unv@mland.vn', emailVerified: false }), { status: 200 });
      }
      if (u.includes('/api/v1/workshop-packages/1/locations')) {
        return new Response(JSON.stringify([{ id: 1, name: 'Hoàn Kiếm' }]), { status: 200 });
      }
      if (u.includes('/api/v1/workshop-packages/1/sessions')) {
        return new Response(
          JSON.stringify([{ sessionReference: 'S-1', locationName: 'Hoàn Kiếm', scheduledStart: '2026-12-05T14:00:00+07:00', scheduledEnd: '2026-12-05T16:00:00+07:00', customerSelectable: true, remainingCapacity: 5 }]),
          { status: 200 }
        );
      }
      if (u.includes('/api/v1/workshop-packages/1')) {
        return new Response(JSON.stringify({ packageId: 1, name: 'Signature Workshop', requiredSessions: 1, minParticipants: 1, maxParticipants: 4 }), { status: 200 });
      }
      return new Response(JSON.stringify([]), { status: 200 });
    });
    globalThis.fetch = fetchSpy;

    render(
      <I18nProvider initialLanguage="vi">
        <AuthContext.Provider value={{ status: 'signed-in', userId: 'u-unv', getIdToken: async () => 'tok' }}>
          <MemoryRouter initialEntries={['/workshops/1/book?locationId=1&session=S-1&participants=1']}>
            <EmailVerificationGateProvider>
              <WorkshopBookingPage packageId="1" />
            </EmailVerificationGateProvider>
          </MemoryRouter>
        </AuthContext.Provider>
      </I18nProvider>
    );

    // The checkout page names the package only in the quote, so the chosen session proves the page is viewable.
    expect(await screen.findByRole('heading', { name: 'Đặt vé', level: 1 })).toBeInTheDocument();
    expect((await screen.findAllByText('Hoàn Kiếm')).length).toBeGreaterThan(0);
    // Auto-quote should NOT be fired for unverified Member
    expect(fetchSpy.mock.calls.some(([u]) => String(u).includes('/api/v1/workshop-cart-quotes'))).toBe(false);

    const bookBtn = await screen.findByRole('button', { name: /Báo giá lại|Tính lại báo giá|Requote/i });
    fireEvent.click(bookBtn);

    expect(await screen.findByTestId('email-verification-required-modal')).toBeInTheDocument();
    expect(fetchSpy.mock.calls.some(([u]) => String(u).includes('/api/v1/workshop-cart-quotes'))).toBe(false);
  });

  it('keeps Guest GroupHoldPanel payment exempt from Member email verification', async () => {
    const fetchSpy = vi.fn(async (url) => {
      if (String(url).includes('/payment-attempts')) {
        return new Response(JSON.stringify({ attemptId: 'att-1' }), { status: 201 });
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });
    globalThis.fetch = fetchSpy;

    render(
      <I18nProvider initialLanguage="vi">
        <AuthContext.Provider value={{ status: 'signed-out', userId: null }}>
          <MemoryRouter>
            <EmailVerificationGateProvider>
              <GroupHoldPanel
                group={{
                  groupCode: 'GRP-1',
                  groupStatus: 'PENDING_PAYMENT',
                  paymentDeadlineAt: new Date(Date.now() + 300_000).toISOString(),
                  groupCollectionVnd: 490000,
                }}
                authorization={null}
                proof={{ contactEmail: 'guest@example.com', contactPhone: '0912345678' }}
              />
            </EmailVerificationGateProvider>
          </MemoryRouter>
        </AuthContext.Provider>
      </I18nProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /Thanh toán|Pay/i }));
    await waitFor(() => {
      expect(fetchSpy.mock.calls.some(([u]) => String(u).includes('/payment-attempts'))).toBe(true);
    });
    expect(screen.queryByTestId('email-verification-required-modal')).not.toBeInTheDocument();
  });
});
