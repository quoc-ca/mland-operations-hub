import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { useAuth } from '../../../shared/auth/AuthProvider';
import { useT } from '../../../shared/i18n/I18nProvider';
import { useCurrentAccount } from '../../accountmanagement/hooks/useCurrentAccount';
import './FloatingAiChatButton.css';

const floatingChatMessages = {
  vi: {
    triggerLabel: 'Mở tùy chọn hỗ trợ và trò chuyện',
    menuLabel: 'Kênh hỗ trợ khách hàng',
    staffTitle: 'Hỗ trợ với nhân viên',
    staffDesc: 'Nhắn tin trực tiếp cùng đội ngũ Mland',
    aiTitle: 'Chat với AI',
    aiDesc: 'Giải đáp nhanh cùng trợ lý AI',
    zaloLabel: 'Nhắn tin Zalo',
    whatsappLabel: 'Nhắn tin WhatsApp',
  },
  en: {
    triggerLabel: 'Open support and chat options',
    menuLabel: 'Customer support channels',
    staffTitle: 'Staff support',
    staffDesc: 'Message Mland staff directly',
    aiTitle: 'Chat with AI',
    aiDesc: 'Quick help from AI assistant',
    zaloLabel: 'Chat on Zalo',
    whatsappLabel: 'Chat on WhatsApp',
  },
};

function digitsOnly(raw) {
  return String(raw || '').replace(/\D+/g, '');
}

function toWhatsAppDigits(raw) {
  const digits = digitsOnly(raw);
  if (!digits) return '';
  return digits.startsWith('0') ? `84${digits.slice(1)}` : digits;
}

export default function FloatingAiChatButton() {
  const zaloRaw = String(import.meta.env.VITE_ZALO_PHONE || '').trim();
  const whatsappRaw = String(import.meta.env.VITE_WHATSAPP_PHONE || '').trim();
  const zaloDigits = digitsOnly(zaloRaw);
  const whatsappDigits = toWhatsAppDigits(whatsappRaw);
  const t = useT(floatingChatMessages);
  const location = useLocation();
  const { userRole: authRole } = useAuth();
  const { account } = useCurrentAccount?.() || {};
  const userRole = account?.role || authRole;
  const isNonCustomer = ['STAFF', 'MANAGER', 'ADMIN'].includes(userRole);

  const [menuOpen, setMenuOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const handlePointerDown = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  // Do not display if user is Staff, Manager, Admin or already on the AI / Member consultation chat pages
  if (isNonCustomer || location.pathname === '/ai-support' || location.pathname.startsWith('/member/consultations')) {
    return null;
  }

  return (
    <div ref={containerRef} className="floating-chat-launcher">
      {menuOpen && (
        <div
          className="floating-chat-menu"
          role="menu"
          aria-label={t('menuLabel')}
          data-testid="floating-chat-menu"
        >
          <Link
            to="/member/consultations"
            className="floating-chat-option"
            role="menuitem"
            onClick={() => setMenuOpen(false)}
            data-testid="floating-chat-staff-option"
          >
            <span className="floating-chat-option-icon floating-chat-option-icon--staff" aria-hidden="true">
              <span className="material-symbols-outlined">support_agent</span>
            </span>
            <span className="floating-chat-option-text">
              <span className="floating-chat-option-title">{t('staffTitle')}</span>
              <span className="floating-chat-option-desc">{t('staffDesc')}</span>
            </span>
          </Link>

          <Link
            to="/ai-support"
            className="floating-chat-option"
            role="menuitem"
            onClick={() => setMenuOpen(false)}
            data-testid="floating-chat-ai-option"
          >
            <span className="floating-chat-option-icon floating-chat-option-icon--ai" aria-hidden="true">
              <span className="material-symbols-outlined">smart_toy</span>
            </span>
            <span className="floating-chat-option-text">
              <span className="floating-chat-option-title">{t('aiTitle')}</span>
              <span className="floating-chat-option-desc">{t('aiDesc')}</span>
            </span>
          </Link>
        </div>
      )}

      {!menuOpen && (zaloDigits || whatsappDigits) && (
        <div className="floating-social-stack" aria-label={t('menuLabel')}>
          {whatsappDigits && (
            <a
              href={`https://wa.me/${whatsappDigits}`}
              target="_blank"
              rel="noopener noreferrer"
              className="floating-social-pill floating-social-pill--whatsapp"
              aria-label={`${t('whatsappLabel')}: ${whatsappRaw}`}
              data-testid="floating-whatsapp-btn"
            >
              <span className="floating-social-phone" aria-hidden="true">{whatsappRaw}</span>
              <span className="floating-social-icon" aria-hidden="true">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91S17.5 2 12.04 2zm5.79 13.97c-.24.68-1.42 1.3-1.95 1.38-.5.07-1.13.11-1.82-.11-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.79-4.17-4.94-4.37-.14-.2-1.18-1.57-1.18-3 0-1.42.75-2.12 1.01-2.41.27-.29.58-.36.77-.36.19 0 .39 0 .56.01.18.01.42-.07.66.5.24.58.82 2 .89 2.15.07.14.12.31.02.5-.1.2-.15.32-.29.49-.15.17-.31.38-.44.51-.15.15-.3.31-.13.6.17.29.76 1.25 1.63 2.02 1.12 1 2.06 1.31 2.35 1.46.29.15.46.12.63-.07.17-.2.73-.85.92-1.14.2-.29.39-.24.66-.14.27.1 1.7.8 1.99.95.29.14.49.22.56.34.07.12.07.7-.17 1.38z" />
                </svg>
              </span>
            </a>
          )}

          {zaloDigits && (
            <a
              href={`https://zalo.me/${zaloDigits}`}
              target="_blank"
              rel="noopener noreferrer"
              className="floating-social-pill floating-social-pill--zalo"
              aria-label={`${t('zaloLabel')}: ${zaloRaw}`}
              data-testid="floating-zalo-btn"
            >
              <span className="floating-social-phone" aria-hidden="true">{zaloRaw}</span>
              <span className="floating-social-icon floating-social-icon--zalo" aria-hidden="true">
                Zalo
              </span>
            </a>
          )}
        </div>
      )}

      <button
        type="button"
        className="floating-ai-chat-btn"
        data-testid="floating-ai-chat-btn"
        aria-label={t('triggerLabel')}
        aria-expanded={menuOpen}
        aria-haspopup="menu"
        title={t('triggerLabel')}
        onClick={() => setMenuOpen((prev) => !prev)}
      >
        {menuOpen ? (
          <span className="material-symbols-outlined" aria-hidden="true">
            close
          </span>
        ) : (
          <svg
            width="28"
            height="28"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            style={{ pointerEvents: 'none' }}
          >
            <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" fill="rgba(255, 255, 255, 0.2)" />
            <circle cx="8.5" cy="11.5" r="1.2" fill="#ffffff" stroke="none" />
            <circle cx="12" cy="11.5" r="1.2" fill="#ffffff" stroke="none" />
            <circle cx="15.5" cy="11.5" r="1.2" fill="#ffffff" stroke="none" />
          </svg>
        )}
        <span className="floating-chat-status-dot" />
      </button>
    </div>
  );
}
