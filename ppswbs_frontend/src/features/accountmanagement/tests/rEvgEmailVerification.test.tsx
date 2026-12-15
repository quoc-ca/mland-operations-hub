import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { I18nProvider } from '../../../shared/i18n/I18nProvider';
import { AuthContext } from '../../../shared/auth/AuthProvider';
import { createHttpClient } from '../../../shared/api/http';
import MainTopbar from '../../../shared/ui/MainTopbar';
import AuthPage from '../components/AuthPage';
import AddressBookPage from '../components/AddressBookPage';
import {
  EmailVerificationGateProvider,
  useEmailVerificationGate,
} from '../components/EmailVerificationGateProvider';
import { firebaseAuthClient } from '../auth/FirebaseAuthClient';
import { accountManagementApiClient } from '../api/AccountManagementApiClient';
import { addressApiClient } from '../api/AddressApiClient';

function LocationProbe() {
  const loc = useLocation();
  return (
    <div>
      <div data-testid="loc-path">{loc.pathname}</div>
      <div data-testid="loc-dispatch">{loc.state?.verificationDispatch || 'none'}</div>
    </div>
  );
}

describe('R-EVG (001 T132, T133): Email Verification Gate, Registration Dispatch & Global Floater', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
    window.sessionStorage.clear();
    globalThis.fetch = vi.fn(async (url: string) => {
      if (String(url).includes('/api/v1/accounts/me/profile')) {
        return new Response(
          JSON.stringify({ id: 42, role: 'MEMBER', email: 'm@mland.vn', emailVerified: false, fullName: 'Minh' }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(JSON.stringify({}), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }) as any;
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('T132: AuthPage does not swallow sendVerificationEmail failure and passes failed outcome to Home', async () => {
    vi.spyOn(firebaseAuthClient, 'isConfigured').mockReturnValue(false);
    vi.spyOn(firebaseAuthClient, 'register').mockResolvedValue({ uid: 'u-1', email: 'new@mland.vn' } as any);
    vi.spyOn(firebaseAuthClient, 'sendVerificationEmail').mockRejectedValue(new Error('SMTP_QUOTA'));
    vi.spyOn(accountManagementApiClient, 'bootstrapOwnAccount').mockResolvedValue({
      id: '42',
      email: 'new@mland.vn',
      emailVerified: false,
      role: 'MEMBER',
      status: 'ACTIVE',
      locations: [],
      version: 1,
      createdAt: '2026-11-30',
      updatedAt: '2026-11-30',
    });

    render(
      <I18nProvider initialLanguage="vi">
        <MemoryRouter initialEntries={['/register']}>
          <Routes>
            <Route path="/register" element={<AuthPage mode="register" />} />
            <Route path="/" element={<LocationProbe />} />
          </Routes>
        </MemoryRouter>
      </I18nProvider>
    );

    fireEvent.change(screen.getByLabelText(/Địa chỉ email/i), { target: { value: 'new@mland.vn' } });
    fireEvent.change(screen.getByLabelText(/^Mật khẩu/i), { target: { value: 'secret123' } });
    fireEvent.change(screen.getByLabelText(/Xác nhận mật khẩu/i), { target: { value: 'secret123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Đăng ký' }));

    await waitFor(() => {
      expect(screen.getByTestId('loc-path')).toHaveTextContent('/');
      expect(screen.getByTestId('loc-dispatch')).toHaveTextContent('failed');
    });
  });

  it('T132: MainTopbar shows Global Unverified Floater for unverified MEMBER, hides after 90s or upon verification', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.spyOn(firebaseAuthClient, 'onAuthStateChanged').mockImplementation(() => () => {});
    vi.spyOn(firebaseAuthClient, 'getCurrentUser').mockReturnValue({
      uid: 'u-42',
      email: 'm@mland.vn',
      emailVerified: false,
    } as any);

    const authValue = {
      status: 'signed-in',
      userId: 'u-42',
      getIdToken: vi.fn(async () => 'tok'),
      signOut: vi.fn(),
      reportSessionLost: vi.fn(),
      reportAccessDenied: vi.fn(),
    };

    render(
      <I18nProvider initialLanguage="vi">
        <AuthContext.Provider value={authValue}>
          <MemoryRouter initialEntries={[{ pathname: '/', state: { verificationDispatch: 'failed' } }]}>
            <MainTopbar />
          </MemoryRouter>
        </AuthContext.Provider>
      </I18nProvider>
    );

    const floater = await screen.findByTestId('global-unverified-email-floater');
    expect(floater).toHaveTextContent('Bạn chưa verify email, hãy xác nhận');
    expect(floater).toHaveTextContent('Không thể gửi email xác thực tự động lúc đăng ký');
    expect(screen.getByRole('link', { name: /Mở Hồ sơ/i })).toHaveAttribute('href', '/profile');

    // Advances 16ms -> visible state
    await act(async () => {
      vi.advanceTimersByTime(50);
    });
    expect(floater.className).toContain('unverified-email-floater--visible');

    // Advances to 90s -> slides out and disappears
    await act(async () => {
      vi.advanceTimersByTime(90_000);
    });
    expect(screen.getByTestId('global-unverified-email-floater').className).toContain('unverified-email-floater--leaving');

    await act(async () => {
      vi.advanceTimersByTime(500);
    });
    expect(screen.queryByTestId('global-unverified-email-floater')).not.toBeInTheDocument();
  });

  it('T132: Floater supports manual close button and stays hidden on /profile', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.spyOn(firebaseAuthClient, 'onAuthStateChanged').mockImplementation(() => () => {});
    vi.spyOn(firebaseAuthClient, 'getCurrentUser').mockReturnValue({
      uid: 'u-42',
      email: 'm@mland.vn',
      emailVerified: false,
    } as any);

    const authValue = {
      status: 'signed-in',
      userId: 'u-42',
      getIdToken: vi.fn(async () => 'tok'),
      signOut: vi.fn(),
      reportSessionLost: vi.fn(),
      reportAccessDenied: vi.fn(),
    };

    const { unmount } = render(
      <I18nProvider initialLanguage="vi">
        <AuthContext.Provider value={authValue}>
          <MemoryRouter initialEntries={['/profile']}>
            <MainTopbar />
          </MemoryRouter>
        </AuthContext.Provider>
      </I18nProvider>
    );

    await act(async () => {
      vi.advanceTimersByTime(60);
    });
    expect(screen.queryByTestId('global-unverified-email-floater')).not.toBeInTheDocument();
    unmount();

    render(
      <I18nProvider initialLanguage="vi">
        <AuthContext.Provider value={authValue}>
          <MemoryRouter initialEntries={['/']}>
            <MainTopbar />
          </MemoryRouter>
        </AuthContext.Provider>
      </I18nProvider>
    );

    await screen.findByTestId('global-unverified-email-floater');
    const closeBtn = screen.getByTestId('global-unverified-email-floater-close');
    expect(closeBtn).toHaveTextContent('close');
    fireEvent.click(closeBtn);

    expect(screen.getByTestId('global-unverified-email-floater').className).toContain('unverified-email-floater--leaving');
    await act(async () => {
      vi.advanceTimersByTime(500);
    });
    expect(screen.queryByTestId('global-unverified-email-floater')).not.toBeInTheDocument();
  });

  it('T133: Modal enters bottom-up and dismisses card-down first then brightens backdrop', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.spyOn(firebaseAuthClient, 'reloadUser').mockResolvedValue(undefined);
    vi.spyOn(firebaseAuthClient, 'getCurrentUser').mockReturnValue({
      uid: 'u-42',
      email: 'm@mland.vn',
      emailVerified: false,
    } as any);

    function GateLauncher() {
      const { openVerificationRequiredNotice } = useEmailVerificationGate();
      return (
        <button type="button" onClick={() => openVerificationRequiredNotice({ accountId: '42' })}>
          Open Gate
        </button>
      );
    }

    render(
      <I18nProvider initialLanguage="vi">
        <AuthContext.Provider value={{ status: 'signed-in', userId: 'u-42', reportSessionLost: vi.fn() }}>
          <MemoryRouter>
            <EmailVerificationGateProvider>
              <GateLauncher />
            </EmailVerificationGateProvider>
          </MemoryRouter>
        </AuthContext.Provider>
      </I18nProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Open Gate' }));
    const backdrop = screen.getByTestId('email-verification-required-modal');
    expect(backdrop).toHaveAttribute('data-phase', 'entering');

    await act(async () => {
      vi.advanceTimersByTime(50);
    });
    expect(backdrop).toHaveAttribute('data-phase', 'open');

    // Click backdrop to dismiss -> card slides down first while backdrop remains dark
    fireEvent.click(backdrop);
    expect(backdrop).toHaveAttribute('data-phase', 'leaving-card');

    await act(async () => {
      vi.advanceTimersByTime(270);
    });
    expect(backdrop).toHaveAttribute('data-phase', 'leaving-backdrop');

    await act(async () => {
      vi.advanceTimersByTime(260);
    });
    expect(screen.queryByTestId('email-verification-required-modal')).not.toBeInTheDocument();
  });

  it('Member menu removes designConsult/ticketLookup and floating chat bubble toggles staff + AI options', async () => {
    vi.spyOn(firebaseAuthClient, 'onAuthStateChanged').mockImplementation(() => () => {});
    vi.spyOn(firebaseAuthClient, 'getCurrentUser').mockReturnValue({
      uid: 'u-42',
      email: 'm@mland.vn',
      emailVerified: true,
    } as any);
    globalThis.fetch = vi.fn(async (url: string) => {
      if (String(url).includes('/api/v1/accounts/me/profile')) {
        return new Response(
          JSON.stringify({ id: 42, role: 'MEMBER', email: 'm@mland.vn', emailVerified: true, fullName: 'Minh' }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(JSON.stringify({}), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }) as any;

    render(
      <I18nProvider initialLanguage="vi">
        <AuthContext.Provider
          value={{
            status: 'signed-in',
            userId: 'u-42',
            userRole: 'MEMBER',
            getIdToken: vi.fn(async () => 'tok'),
            signOut: vi.fn(),
            reportSessionLost: vi.fn(),
            reportAccessDenied: vi.fn(),
          }}
        >
          <MemoryRouter initialEntries={['/']}>
            <MainTopbar />
          </MemoryRouter>
        </AuthContext.Provider>
      </I18nProvider>
    );

    const chip = await screen.findByRole('button', { name: /Tùy chọn tài khoản/i });
    fireEvent.click(chip);
    await screen.findByRole('menu');
    expect(screen.queryByRole('menuitem', { name: /Tư vấn thiết kế/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: /Tra cứu vé và đặt chỗ/i })).not.toBeInTheDocument();

    const bubbleBtn = screen.getByTestId('floating-ai-chat-btn');
    fireEvent.click(bubbleBtn);
    const chatMenu = await screen.findByTestId('floating-chat-menu');
    expect(chatMenu).toBeInTheDocument();
    expect(screen.getByTestId('floating-chat-staff-option')).toHaveAttribute('href', '/member/consultations');
    expect(screen.getByTestId('floating-chat-ai-option')).toHaveAttribute('href', '/ai-support');
  });

  it('T133: auto-rechecks once on action; proceeds immediately if verified, else blocks and opens modal with 90s resend cooldown', async () => {
    const reloadSpy = vi.spyOn(firebaseAuthClient, 'reloadUser').mockResolvedValue(undefined);
    const syncSpy = vi.spyOn(accountManagementApiClient, 'syncOwnEmail').mockResolvedValue({
      id: '42',
      email: 'm@mland.vn',
      emailVerified: true,
      role: 'MEMBER',
      status: 'ACTIVE',
      locations: [],
      version: 1,
      createdAt: '2026-11-30',
      updatedAt: '2026-11-30',
    });
    const sendSpy = vi.spyOn(firebaseAuthClient, 'sendVerificationEmail').mockResolvedValue(undefined);

    let firebaseVerified = false;
    vi.spyOn(firebaseAuthClient, 'getCurrentUser').mockImplementation(() => ({
      uid: 'u-42',
      email: 'm@mland.vn',
      emailVerified: firebaseVerified,
    }) as any);

    const onProceed = vi.fn();

    function ActionTester() {
      const { ensureVerifiedEmail } = useEmailVerificationGate();
      return (
        <button
          type="button"
          onClick={async () => {
            if (await ensureVerifiedEmail({ knownEmailVerified: false, accountId: '42', role: 'MEMBER' })) {
              onProceed();
            }
          }}
        >
          Trigger Action
        </button>
      );
    }

    render(
      <I18nProvider initialLanguage="vi">
        <AuthContext.Provider value={{ status: 'signed-in', userId: 'u-42', reportSessionLost: vi.fn() }}>
          <MemoryRouter>
            <EmailVerificationGateProvider>
              <ActionTester />
            </EmailVerificationGateProvider>
          </MemoryRouter>
        </AuthContext.Provider>
      </I18nProvider>
    );

    // 1. Still unverified -> blocks action and opens modal with resend + /profile link
    fireEvent.click(screen.getByRole('button', { name: 'Trigger Action' }));
    const modal = await screen.findByTestId('email-verification-required-modal');
    expect(modal).toBeInTheDocument();
    expect(onProceed).not.toHaveBeenCalled();
    expect(reloadSpy).toHaveBeenCalledTimes(1);
    expect(syncSpy).not.toHaveBeenCalled();
    expect(screen.getByTestId('verify-gate-profile-link')).toHaveAttribute('href', '/profile');

    // Manual recheck while still unverified displays customer-friendly message (without internal provider names)
    fireEvent.click(screen.getByRole('button', { name: 'Tôi đã xác thực' }));
    await waitFor(() => {
      expect(screen.getByText(/Email vẫn chưa được xác thực\. Hãy xác thực qua email đã được gửi/i)).toBeInTheDocument();
    });

    // Resend starts 90s cooldown stored by opaque accountId
    fireEvent.click(screen.getByTestId('verify-gate-resend-btn'));
    await waitFor(() => {
      expect(sendSpy).toHaveBeenCalledTimes(1);
      expect(window.localStorage.getItem('account_resend_cooldown_42')).toBeTruthy();
      expect(screen.getByTestId('verify-gate-resend-btn')).toBeDisabled();
    });

    // 2. Now user verifies in Gmail -> auto-recheck syncs and proceeds immediately
    firebaseVerified = true;
    fireEvent.click(screen.getByRole('button', { name: 'Trigger Action' }));
    await waitFor(() => {
      expect(syncSpy).toHaveBeenCalledTimes(1);
      expect(onProceed).toHaveBeenCalledTimes(1);
    });
  });

  it('http.js does not trigger onAccessDenied when 403 returns EMAIL_NOT_VERIFIED', async () => {
    const onAccessDenied = vi.fn();
    const request = createHttpClient({
      baseUrl: 'http://localhost',
      getIdToken: async () => 'token',
      onAccessDenied,
      fetchImpl: async () =>
        new Response(JSON.stringify({ code: 'EMAIL_NOT_VERIFIED', message: 'Verify email' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        }),
    });

    await expect(request('/api/v1/accounts/me/addresses', { method: 'POST', body: {} })).rejects.toMatchObject({
      status: 403,
      code: 'EMAIL_NOT_VERIFIED',
    });
    expect(onAccessDenied).not.toHaveBeenCalled();
  });

  it('AddressBookPage remains viewable and blocks creating address when unverified', async () => {
    vi.spyOn(addressApiClient, 'getOwnAddresses').mockResolvedValue([
      {
        id: 1,
        recipientName: 'Minh',
        phoneNumber: '0912345678',
        provinceName: 'Hà Nội',
        communeName: 'Hàng Trống',
        detailAddress: '12 Lê Thái Tổ',
        addressType: 'HOME',
        isDefault: true,
        createdAt: '2026-11-30',
        updatedAt: '2026-11-30',
      },
    ]);
    vi.spyOn(accountManagementApiClient, 'getOwnProfile').mockResolvedValue({
      id: '42',
      email: 'm@mland.vn',
      emailVerified: false,
      role: 'MEMBER',
      status: 'ACTIVE',
      locations: [],
      version: 1,
      createdAt: '2026-11-30',
      updatedAt: '2026-11-30',
      fullName: 'Minh',
    });
    vi.spyOn(firebaseAuthClient, 'reloadUser').mockResolvedValue(undefined);
    vi.spyOn(firebaseAuthClient, 'getCurrentUser').mockReturnValue({
      uid: 'u-42',
      email: 'm@mland.vn',
      emailVerified: false,
    } as any);

    render(
      <I18nProvider initialLanguage="vi">
        <AuthContext.Provider value={{ status: 'signed-in', userId: 'u-42', reportSessionLost: vi.fn() }}>
          <MemoryRouter>
            <EmailVerificationGateProvider>
              <AddressBookPage />
            </EmailVerificationGateProvider>
          </MemoryRouter>
        </AuthContext.Provider>
      </I18nProvider>
    );

    expect(await screen.findByText('12 Lê Thái Tổ')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /\+ Thêm địa chỉ/i }));

    expect(await screen.findByTestId('email-verification-required-modal')).toBeInTheDocument();
  });
});
