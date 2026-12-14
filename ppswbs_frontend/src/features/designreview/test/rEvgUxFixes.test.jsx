import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { I18nProvider } from '../../../shared/i18n/I18nProvider';
import { AuthContext } from '../../../shared/auth/AuthProvider';
import DesignWorkspacePage from '../workspace/DesignWorkspacePage';
import AiSupportPage from '../public/AiSupportPage';
import { EmailVerificationGateProvider, firebaseAuthClient } from '../../accountmanagement';

describe('Feature 004 (T040, T041, T042): DesignWorkspace & AI Chat UX Fixes', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it('T041: DesignWorkspacePage shows localized submitting label without 3-arg bug', async () => {
    let resolveSubmit;
    const submitPromise = new Promise(resolve => {
      resolveSubmit = resolve;
    });

    globalThis.fetch = vi.fn(async (url) => {
      if (String(url).includes('/api/v1/workshop-designs')) {
        return new Response(JSON.stringify([]), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      if (String(url).includes('/api/v1/design-requests')) {
        return submitPromise;
      }
      return new Response(JSON.stringify({}), { status: 200, headers: { 'Content-Type': 'application/json' } });
    });

    vi.spyOn(firebaseAuthClient, 'getCurrentUser').mockReturnValue({
      uid: 'u-1',
      email: 'verified@mland.vn',
      emailVerified: true,
    });

    render(
      <I18nProvider initialLanguage="vi">
        <AuthContext.Provider value={{ status: 'signed-in', userId: 'u-1', getIdToken: async () => 'tok' }}>
          <MemoryRouter>
            <EmailVerificationGateProvider>
              <DesignWorkspacePage />
            </EmailVerificationGateProvider>
          </MemoryRouter>
        </AuthContext.Provider>
      </I18nProvider>
    );

    const textarea = await screen.findByPlaceholderText(/Mô tả chi tiết ý tưởng nhẫn/i);
    fireEvent.change(textarea, { target: { value: 'Nhẫn bạc khắc hoa văn' } });
    fireEvent.click(screen.getByTestId('delivery-policy-checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Gửi yêu cầu thiết kế' }));

    expect(await screen.findByRole('button', { name: 'Đang gửi…' })).toBeDisabled();

    resolveSubmit(
      new Response(JSON.stringify({ id: 'DR-1' }), { status: 201, headers: { 'Content-Type': 'application/json' } })
    );
  });

  it('T040: DesignWorkspacePage keeps page viewable and blocks submit when Member email is unverified', async () => {
    vi.spyOn(firebaseAuthClient, 'reloadUser').mockResolvedValue(undefined);
    vi.spyOn(firebaseAuthClient, 'getCurrentUser').mockReturnValue({
      uid: 'u-unv',
      email: 'unv@mland.vn',
      emailVerified: false,
    });
    const fetchSpy = vi.fn(async () => new Response(JSON.stringify([]), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    globalThis.fetch = fetchSpy;

    render(
      <I18nProvider initialLanguage="vi">
        <AuthContext.Provider value={{ status: 'signed-in', userId: 'u-unv', getIdToken: async () => 'tok' }}>
          <MemoryRouter>
            <EmailVerificationGateProvider>
              <DesignWorkspacePage />
            </EmailVerificationGateProvider>
          </MemoryRouter>
        </AuthContext.Provider>
      </I18nProvider>
    );

    const textarea = await screen.findByPlaceholderText(/Mô tả chi tiết ý tưởng nhẫn/i);
    fireEvent.change(textarea, { target: { value: 'Nhẫn vàng trắng' } });
    fireEvent.click(screen.getByTestId('delivery-policy-checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Gửi yêu cầu thiết kế' }));

    expect(await screen.findByTestId('email-verification-required-modal')).toBeInTheDocument();
    expect(fetchSpy.mock.calls.some(([u]) => String(u).includes('/api/v1/design-requests'))).toBe(false);
  });

  it('T042: AiSupportPage supports Enter to send, keeps focus on textarea, and renders Smart Auto-Scroll jump button when scrolled up', async () => {
    window.localStorage.setItem(
      'mland_ai_chat_messages',
      JSON.stringify([
        { sender: 'user', text: 'Xin chào', timestamp: '2026-11-30T10:00:00Z' },
        { sender: 'assistant', text: 'Chào bạn!', timestamp: '2026-11-30T10:00:05Z' },
      ])
    );

    let resolveReply;
    const replyPromise = new Promise(resolve => {
      resolveReply = resolve;
    });
    let callCount = 0;

    globalThis.fetch = vi.fn(async (url) => {
      if (String(url).includes('/api/v1/ai-support/quota')) {
        return new Response(JSON.stringify({ limit: 3, remaining: 3 }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      if (String(url).includes('/api/v1/ai-support/messages')) {
        callCount += 1;
        if (callCount === 1) {
          return new Response(JSON.stringify({ answer: 'Giá từ 490.000đ', quota: { limit: 3, remaining: 2 } }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        return replyPromise;
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });

    const { container } = render(
      <I18nProvider initialLanguage="vi">
        <AuthContext.Provider value={{ status: 'signed-out', userId: null, getIdToken: async () => null }}>
          <MemoryRouter>
            <AiSupportPage />
          </MemoryRouter>
        </AuthContext.Provider>
      </I18nProvider>
    );

    const chatMessages = container.querySelector('.chat-messages');
    const textarea = screen.getByPlaceholderText(/Tối đa 2000 ký tự/i);

    // Shift+Enter does NOT submit
    fireEvent.change(textarea, { target: { value: 'Dòng 1' } });
    fireEvent.keyDown(textarea, { key: 'Enter', shiftKey: true });
    expect(container.querySelectorAll('.chat-message')).toHaveLength(2);

    // Enter submits and restores focus to textarea
    fireEvent.change(textarea, { target: { value: 'Workshop giá bao nhiêu?' } });
    fireEvent.keyDown(textarea, { key: 'Enter', shiftKey: false });

    await waitFor(() => {
      expect(screen.getByText('Giá từ 490.000đ')).toBeInTheDocument();
      expect(document.activeElement).toBe(textarea);
    });

    // Send a second question, then scroll up before assistant reply resolves -> jump button appears
    fireEvent.change(textarea, { target: { value: 'Có chi nhánh nào?' } });
    fireEvent.keyDown(textarea, { key: 'Enter', shiftKey: false });

    Object.defineProperty(chatMessages, 'scrollHeight', { configurable: true, value: 1200 });
    Object.defineProperty(chatMessages, 'clientHeight', { configurable: true, value: 300 });
    Object.defineProperty(chatMessages, 'scrollTop', { configurable: true, writable: true, value: 100 });
    fireEvent.scroll(chatMessages);

    resolveReply(
      new Response(JSON.stringify({ answer: 'Hoàn Kiếm và Tây Hồ', quota: { limit: 3, remaining: 1 } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    const jumpBtn = await screen.findByTestId('ai-chat-jump-bottom-btn');
    expect(jumpBtn).toHaveAttribute('aria-label', 'Cuộn xuống tin nhắn mới nhất');
    expect(jumpBtn).toHaveTextContent('arrow_downward');
    expect(chatMessages.scrollTop).toBe(100);

    fireEvent.click(jumpBtn);
    await waitFor(() => {
      expect(chatMessages.scrollTop).toBe(1200);
      expect(screen.queryByTestId('ai-chat-jump-bottom-btn')).not.toBeInTheDocument();
    });
  });

  it('renders AI replies as Markdown, omits sender badges in bubbles, and clamps input at 2000 characters', async () => {
    window.localStorage.setItem(
      'mland_ai_chat_messages',
      JSON.stringify([
        { sender: 'user', text: 'Xin chào', timestamp: '2026-11-30T10:00:00Z' },
        {
          sender: 'assistant',
          text: 'Em là **Mland Jewelry Atelier**.\n\n- Mục 1\n- *Lưu ý tham khảo*',
          timestamp: '2026-11-30T10:00:05Z',
        },
      ])
    );

    globalThis.fetch = vi.fn(async () => new Response(JSON.stringify({}), { status: 200 }));

    const { container } = render(
      <I18nProvider initialLanguage="vi">
        <AuthContext.Provider value={{ status: 'signed-out' }}>
          <MemoryRouter>
            <AiSupportPage />
          </MemoryRouter>
        </AuthContext.Provider>
      </I18nProvider>
    );

    // No sender badges inside message bubbles
    expect(container.querySelectorAll('.chat-message .badge')).toHaveLength(0);

    // Assistant message rendered as Markdown HTML
    const strongEl = container.querySelector('.ai-md strong');
    const emEl = container.querySelector('.ai-md em');
    const listItems = container.querySelectorAll('.ai-md ul li');
    expect(strongEl).toHaveTextContent('Mland Jewelry Atelier');
    expect(emEl).toHaveTextContent('Lưu ý tham khảo');
    expect(listItems).toHaveLength(2);

    // Input clamped at 2000 characters
    const textarea = screen.getByPlaceholderText(/Tối đa 2000 ký tự/i);
    expect(textarea).toHaveAttribute('maxLength', '2000');
    fireEvent.change(textarea, { target: { value: 'a'.repeat(2050) } });
    expect(textarea.value).toHaveLength(2000);
  });
});
