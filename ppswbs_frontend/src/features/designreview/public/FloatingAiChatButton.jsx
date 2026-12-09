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
  },
  en: {
    triggerLabel: 'Open support and chat options',
    menuLabel: 'Customer support channels',
    staffTitle: 'Staff support',
    staffDesc: 'Message Mland staff directly',
    aiTitle: 'Chat with AI',
    aiDesc: 'Quick help from AI assistant',
  },
};

export default function FloatingAiChatButton() {
  const t = useT(floatingChatMessages);
  const location = useLocation();
  const { userRole: authRole } = useAuth();
  const { account } = useCurrentAccount?.() || {};
  const userRole = account?.role || authRole;
  const isNonCustomer = ['STAFF', 'MANAGER', 'ADMIN', 'CARRIER'].includes(userRole);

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

  // Do not display if user is Staff, Manager, Admin, Carrier or already on the AI / Member consultation chat pages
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
