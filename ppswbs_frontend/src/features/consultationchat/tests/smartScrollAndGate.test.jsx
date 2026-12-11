import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { I18nProvider } from '../../../shared/i18n/I18nProvider';
import { AuthContext } from '../../../shared/auth/AuthProvider';
import { MemberConsultationPage } from '../ui/MemberConsultationPage';
import { StaffConsultationInboxPage } from '../ui/StaffConsultationInboxPage';
import { EmailVerificationGateProvider, firebaseAuthClient } from '../../accountmanagement';

describe('Feature 013 (T013-063, T013-076, T013-077): Smart Auto-Scroll, Focus Retention & Verification Gate', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.scrollTo = vi.fn();
  });

  it('T013-063 & T013-077: MemberConsultationPage opens at bottom, restores focus after send, and shows jump button when scrolled up on inbound', async () => {
    let messageSeq = 1;
    let convMessages = [
      { messageReference: 'M-1', senderRole: 'MEMBER', text: 'Xin chào', createdAt: '2026-11-30T10:00:00Z' },
    ];

    globalThis.fetch = vi.fn(async (url, init) => {
      const u = String(url);
      if (u.includes('/api/v1/consultations/CONV-1/messages') && init?.method === 'POST') {
        messageSeq += 1;
        convMessages = [
          ...convMessages,
          { messageReference: `M-${messageSeq}`, senderRole: 'MEMBER', text: 'Cho mình hỏi mẫu nhẫn', createdAt: '2026-11-30T10:01:00Z' },
        ];
        return new Response(JSON.stringify({ messageReference: `M-${messageSeq}` }), { status: 201 });
      }
      if (u.includes('/api/v1/consultations/CONV-1')) {
        return new Response(
          JSON.stringify({
            conversationReference: 'CONV-1',
            status: 'OPEN',
            aggregateVersion: 1,
            unreadCount: 0,
            contextType: 'GENERAL',
            messages: convMessages,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (u.includes('/api/v1/consultations')) {
        return new Response(
          JSON.stringify({
            items: [{ conversationReference: 'CONV-1', status: 'OPEN', unreadCount: 0 }],
            hasMore: false,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });

    vi.spyOn(firebaseAuthClient, 'getCurrentUser').mockReturnValue({
      uid: 'u-1',
      email: 'verified@mland.vn',
      emailVerified: true,
    });

    const { container } = render(
      <I18nProvider initialLanguage="vi">
        <AuthContext.Provider value={{ status: 'signed-in', userId: 'u-1', getIdToken: async () => 'tok' }}>
          <MemoryRouter>
            <EmailVerificationGateProvider>
              <MemberConsultationPage />
            </EmailVerificationGateProvider>
          </MemoryRouter>
        </AuthContext.Provider>
      </I18nProvider>
    );

    expect(await screen.findByRole('heading', { name: 'Hỗ trợ với nhân viên' })).toBeInTheDocument();
    const textarea = await screen.findByPlaceholderText(/Nhập tin nhắn tư vấn/i);
    const thread = container.querySelector('.consultation-messages-thread');
    Object.defineProperty(thread, 'scrollHeight', { configurable: true, value: 900 });
    Object.defineProperty(thread, 'clientHeight', { configurable: true, value: 300 });
    Object.defineProperty(thread, 'scrollTop', { configurable: true, writable: true, value: 0 });

    // Send a message -> restores focus to textarea
    fireEvent.change(textarea, { target: { value: 'Cho mình hỏi mẫu nhẫn' } });
    fireEvent.keyDown(textarea, { key: 'Enter', shiftKey: false });

    await waitFor(() => {
      expect(screen.getByText('Cho mình hỏi mẫu nhẫn')).toBeInTheDocument();
      expect(document.activeElement).toBe(textarea);
      expect(thread.scrollTop).toBe(900);
    });

    // User scrolls up away from bottom, then focus event triggers catch-up sync with new staff message
    thread.scrollTop = 100;
    fireEvent.scroll(thread);

    convMessages = [
      ...convMessages,
      { messageReference: 'M-3', senderRole: 'STAFF', text: 'Dạ shop hỗ trợ bạn ngay', createdAt: '2026-11-30T10:02:00Z' },
    ];
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
    fireEvent(window, new Event('focus'));

    const jumpBtn = await screen.findByTestId('consultation-jump-bottom-btn');
    expect(jumpBtn).toHaveTextContent('arrow_downward');
    expect(jumpBtn).toHaveAttribute('aria-label', 'Cuộn xuống tin nhắn mới nhất');
    expect(thread.scrollTop).toBe(100);

    fireEvent.click(jumpBtn);
    expect(thread.scrollTop).toBe(900);
    await waitFor(() => {
      expect(screen.queryByTestId('consultation-jump-bottom-btn')).not.toBeInTheDocument();
    });
  });

  it('T013-077: StaffConsultationInboxPage restores focus to composer textarea after sending', async () => {
    let msgs = [
      { messageReference: 'M-1', senderRole: 'MEMBER', text: 'Hỏi giá', createdAt: '2026-11-30T10:00:00Z' },
    ];

    globalThis.fetch = vi.fn(async (url, init) => {
      const u = String(url);
      if (u.includes('/api/v1/consultations/CONV-2/messages') && init?.method === 'POST') {
        msgs = [...msgs, { messageReference: 'M-2', senderRole: 'STAFF', text: 'Chào bạn', createdAt: '2026-11-30T10:01:00Z' }];
        return new Response(JSON.stringify({ messageReference: 'M-2' }), { status: 201 });
      }
      if (u.includes('/api/v1/consultations/CONV-2')) {
        return new Response(
          JSON.stringify({
            conversationReference: 'CONV-2',
            status: 'OPEN',
            aggregateVersion: 1,
            claimantUserId: 99,
            claimantRole: 'STAFF',
            unreadCount: 0,
            messages: msgs,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (u.includes('/api/v1/consultations')) {
        return new Response(
          JSON.stringify({
            items: [{ conversationReference: 'CONV-2', status: 'OPEN', claimantUserId: 99, claimantRole: 'STAFF', unreadCount: 0 }],
            hasMore: false,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });

    render(
      <I18nProvider initialLanguage="vi">
        <AuthContext.Provider value={{ status: 'signed-in', userId: 's-99', getIdToken: async () => 'tok' }}>
          <MemoryRouter>
            <StaffConsultationInboxPage currentUser={{ id: 99, role: 'STAFF' }} />
          </MemoryRouter>
        </AuthContext.Provider>
      </I18nProvider>
    );

    expect(await screen.findByRole('heading', { name: 'Hộp thư tư vấn' })).toBeInTheDocument();
    const textarea = await screen.findByPlaceholderText(/Nhập tin nhắn tư vấn/i);
    fireEvent.change(textarea, { target: { value: 'Chào bạn' } });
    fireEvent.keyDown(textarea, { key: 'Enter', shiftKey: false });

    await waitFor(() => {
      expect(screen.getByText('Chào bạn')).toBeInTheDocument();
      expect(document.activeElement).toBe(textarea);
    });
  });

  it('T013-076: MemberConsultationPage stays viewable for unverified Member and blocks send/create with verification modal', async () => {
    vi.spyOn(firebaseAuthClient, 'reloadUser').mockResolvedValue(undefined);
    vi.spyOn(firebaseAuthClient, 'getCurrentUser').mockReturnValue({
      uid: 'u-unv',
      email: 'unv@mland.vn',
      emailVerified: false,
    });

    const fetchSpy = vi.fn(async (url) => {
      const u = String(url);
      if (u.includes('/api/v1/consultations/CONV-3')) {
        return new Response(
          JSON.stringify({
            conversationReference: 'CONV-3',
            status: 'OPEN',
            aggregateVersion: 1,
            unreadCount: 0,
            messages: [{ messageReference: 'M-1', senderRole: 'STAFF', text: 'Xin chào', createdAt: '2026-11-30T10:00:00Z' }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (u.includes('/api/v1/consultations')) {
        return new Response(
          JSON.stringify({ items: [{ conversationReference: 'CONV-3', status: 'OPEN', unreadCount: 0 }], hasMore: false }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });
    globalThis.fetch = fetchSpy;

    render(
      <I18nProvider initialLanguage="vi">
        <AuthContext.Provider value={{ status: 'signed-in', userId: 'u-unv', getIdToken: async () => 'tok' }}>
          <MemoryRouter>
            <EmailVerificationGateProvider>
              <MemberConsultationPage />
            </EmailVerificationGateProvider>
          </MemoryRouter>
        </AuthContext.Provider>
      </I18nProvider>
    );

    expect(await screen.findByText('Xin chào')).toBeInTheDocument();
    const textarea = screen.getByPlaceholderText(/Nhập tin nhắn tư vấn/i);
    fireEvent.change(textarea, { target: { value: 'Tin nhắn bị chặn' } });
    fireEvent.click(screen.getByRole('button', { name: 'Gửi' }));

    expect(await screen.findByTestId('email-verification-required-modal')).toBeInTheDocument();
    expect(fetchSpy.mock.calls.some(([u, init]) => String(u).includes('/messages') && init?.method === 'POST')).toBe(false);
  });
});
