import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../../../shared/auth/AuthProvider';
import { useRole } from '../../../shared/auth/useRole';
import { useT } from '../../../shared/i18n/I18nProvider';
import { ErrorNotice, Loading, useCommand } from '../../../shared/ui/components';
import { useDesignReviewApi } from '../api/useDesignReviewApi';
import { designReviewMessages } from '../messages';
import { LIMITS } from '../rules';
import AiMarkdown from './AiMarkdown';

const NEAR_BOTTOM_THRESHOLD_PX = 80;

export default function AiSupportPage() {
  const t = useT(designReviewMessages);
  const { status } = useAuth();
  const api = useDesignReviewApi();
  const command = useCommand();

  const [inputMessage, setInputMessage] = useState('');
  const [messages, setMessages] = useState(() => {
    if (typeof localStorage !== 'undefined') {
      try {
        const saved = localStorage.getItem('mland_ai_chat_messages');
        return saved ? JSON.parse(saved) : [];
      } catch {
        return [];
      }
    }
    return [];
  });
  const [clientError, setClientError] = useState('');
  const [showJumpButton, setShowJumpButton] = useState(false);
  const [isMobileInfoOpen, setIsMobileInfoOpen] = useState(false);
  const [quota, setQuota] = useState(() => {
    if (typeof localStorage !== 'undefined') {
      try {
        const saved = localStorage.getItem('mland_ai_quota');
        return saved ? JSON.parse(saved) : null;
      } catch {
        return null;
      }
    }
    return null;
  });

  const chatShellRef = useRef(null);
  const composerBoxRef = useRef(null);
  const messagesContainerRef = useRef(null);
  const textareaRef = useRef(null);
  const isNearBottomRef = useRef(true);
  const userJustSentRef = useRef(false);
  const shouldRefocusRef = useRef(false);
  const didMountScrollRef = useRef(false);
  const lastSnapshotRef = useRef({ count: 0, lastKey: '' });

  const role = useRole();
  const isMember = status === 'signed-in' && role === 'MEMBER';
  const defaultLimit = isMember ? 10 : 3;
  const currentLimit = quota ? quota.limit : defaultLimit;
  const currentRemaining = quota ? quota.remaining : defaultLimit;
  const isQuotaExceeded = (quota && quota.remaining <= 0) || command.error?.code === 'AI_DAILY_QUOTA_EXCEEDED';
  const charCount = [...inputMessage].length;

  const syncComposerHeight = useCallback(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = 'auto';
    let maxTextareaHeight = 160;
    const chatShell = chatShellRef.current;
    const composerBox = composerBoxRef.current;
    if (chatShell && composerBox && chatShell.clientHeight > 0) {
      const maxComposerHeight = Math.floor(chatShell.clientHeight * 0.35);
      const nonTextareaHeight = Math.max(0, composerBox.offsetHeight - textarea.offsetHeight);
      maxTextareaHeight = Math.max(36, maxComposerHeight - nonTextareaHeight);
    }
    const nextHeight = Math.min(textarea.scrollHeight, maxTextareaHeight);
    textarea.style.height = `${nextHeight}px`;
    textarea.style.overflowY = textarea.scrollHeight > maxTextareaHeight ? 'auto' : 'hidden';
  }, []);

  useEffect(() => {
    syncComposerHeight();
  }, [inputMessage, clientError, isQuotaExceeded, syncComposerHeight]);

  useEffect(() => {
    window.addEventListener('resize', syncComposerHeight);
    return () => window.removeEventListener('resize', syncComposerHeight);
  }, [syncComposerHeight]);

  useEffect(() => {
    if (!isMobileInfoOpen || typeof document === 'undefined') return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isMobileInfoOpen]);

  const scrollMessagesToBottom = () => {
    const el = messagesContainerRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
    isNearBottomRef.current = true;
    setShowJumpButton(false);
  };

  const handleMessagesScroll = () => {
    const el = messagesContainerRef.current;
    if (!el) return;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    const near = distance <= NEAR_BOTTOM_THRESHOLD_PX;
    isNearBottomRef.current = near;
    if (near) {
      setShowJumpButton(false);
    }
  };

  useEffect(() => {
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem('mland_ai_chat_messages', JSON.stringify(messages));
      } catch {}
    }
  }, [messages]);

  const lastMsg = messages.length > 0 ? messages[messages.length - 1] : null;
  const lastMsgKey = lastMsg ? `${lastMsg.sender}:${lastMsg.timestamp || ''}:${lastMsg.text || ''}` : '';

  useEffect(() => {
    if (!didMountScrollRef.current) {
      didMountScrollRef.current = true;
      lastSnapshotRef.current = { count: messages.length, lastKey: lastMsgKey };
      if (messages.length > 0) {
        scrollMessagesToBottom();
      }
      return;
    }

    const prev = lastSnapshotRef.current;
    const changed = messages.length !== prev.count || lastMsgKey !== prev.lastKey;
    lastSnapshotRef.current = { count: messages.length, lastKey: lastMsgKey };
    if (!changed) return;

    if (userJustSentRef.current || isNearBottomRef.current) {
      scrollMessagesToBottom();
      userJustSentRef.current = false;
    } else {
      setShowJumpButton(true);
    }
  }, [messages.length, lastMsgKey]);

  useEffect(() => {
    if (!command.pending && shouldRefocusRef.current) {
      shouldRefocusRef.current = false;
      textareaRef.current?.focus();
    }
  }, [command.pending]);

  useEffect(() => {
    if (typeof localStorage !== 'undefined' && quota) {
      try {
        localStorage.setItem('mland_ai_quota', JSON.stringify(quota));
      } catch {}
    }
  }, [quota]);

  useEffect(() => {
    let active = true;
    if (api?.getAiQuota) {
      api.getAiQuota({ auth: isMember })
        .then(res => {
          if (active && res) {
            setQuota(res);
          }
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [isMember]);

  const handleClearHistory = () => {
    setMessages([]);
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem('mland_ai_chat_messages');
    }
  };

  async function handleSend(e) {
    e?.preventDefault?.();
    if (command.pending || isQuotaExceeded) return;
    const trimmed = inputMessage.trim();
    if (!trimmed) {
      setClientError(t('validation.required'));
      return;
    }
    if ([...trimmed].length > LIMITS.promptMax) {
      setClientError(t('validation.promptTooLong'));
      return;
    }
    setClientError('');

    const userEntry = { sender: 'user', text: trimmed, timestamp: new Date().toISOString() };
    userJustSentRef.current = true;
    shouldRefocusRef.current = true;
    setMessages(prev => [...prev, userEntry]);

    try {
      await command.run(async () => {
        const result = await api.askAiSupport({ message: trimmed, auth: isMember });
        if (result?.quota) {
          setQuota(result.quota);
        }
        const assistantEntry = {
          sender: 'assistant',
          text: result.answer || result.message,
          scope: result.scope,
          correlationId: result.correlationId || result.providerCorrelationId,
          timestamp: new Date().toISOString(),
        };
        setMessages(prev => [...prev, assistantEntry]);
        setInputMessage('');
        return result;
      });
    } catch (err) {
      if (err?.quota) {
        setQuota(err.quota);
      }
    } finally {
      textareaRef.current?.focus();
    }
  }

  return (
    <div className="design-container ai-chat-page">
      <div className="ai-chat-shell" ref={chatShellRef} aria-live="polite">
        {/* Sub div 1: Header */}
        <header className="ai-chat-header">
          <div className="ai-chat-header-top">
            <div className="ai-chat-header-title-group">
              <h1>{t('aiChat.title')}</h1>
              <div className="ai-chat-header-badges-desktop">
                <span
                  className="badge-tag"
                  style={{ background: '#f3f4f6', color: '#374151', border: '1px solid #d1d5db' }}
                >
                  {t('aiChat.quotaNotice', { remaining: currentRemaining, limit: currentLimit })}
                </span>
              </div>
            </div>

            <div className="ai-chat-header-actions">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearHistory}
                  className="ai-chat-clear-btn ai-chat-header-badges-desktop"
                  title="Xóa lịch sử trò chuyện"
                >
                  Xóa lịch sử
                </button>
              )}
              <button
                type="button"
                className="ai-chat-mobile-menu-btn"
                onClick={() => setIsMobileInfoOpen(true)}
                aria-label="Thông tin trợ lý AI"
                title="Thông tin trợ lý AI"
              >
                ⋮
              </button>
            </div>
          </div>

          <div className="ai-chat-header-mobile-line2">
            <span className="badge-tag" style={{ background: '#f3f4f6', color: '#374151', border: '1px solid #d1d5db' }}>
              {t('aiChat.quotaNotice', { remaining: currentRemaining, limit: currentLimit })}
            </span>
            {messages.length > 0 && (
              <button
                type="button"
                onClick={handleClearHistory}
                className="ai-chat-clear-btn"
                title="Xóa lịch sử trò chuyện"
              >
                Xóa lịch sử
              </button>
            )}
          </div>

          <div className="ai-chat-disclaimer-slim" role="note">
            {t('aiChat.disclaimer')}
          </div>
        </header>

        {/* Sub div 2: Messages */}
        <div className="chat-messages-container">
          <div className="chat-messages" ref={messagesContainerRef} onScroll={handleMessagesScroll}>
            {messages.length === 0 ? (
              <p className="muted center" style={{ margin: 'auto' }}>
                {t('aiChat.empty')}
              </p>
            ) : (
              messages.map((msg, index) => (
                <div key={index} className={`chat-message ${msg.sender}`}>
                  {msg.sender === 'assistant' ? (
                    <AiMarkdown content={msg.text} />
                  ) : (
                    <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{msg.text}</p>
                  )}
                </div>
              ))
            )}
            {command.pending && <Loading />}
          </div>
          {showJumpButton && (
            <button
              type="button"
              className="chat-jump-bottom-btn"
              onClick={scrollMessagesToBottom}
              aria-label={t('aiChat.scrollToBottom')}
              title={t('aiChat.scrollToBottom')}
              data-testid="ai-chat-jump-bottom-btn"
            >
              <span className="material-symbols-outlined" aria-hidden="true">arrow_downward</span>
            </button>
          )}
        </div>

        {/* Sub div 3: Composer */}
        <form onSubmit={handleSend} ref={composerBoxRef} className="ai-chat-composer">
          <ErrorNotice error={command.error} messages={designReviewMessages} onRetry={command.retry} />
          {clientError && <div className="notice error" style={{ margin: 0 }}>{clientError}</div>}
          {isQuotaExceeded && (
            <div className="notice warning" style={{ margin: 0 }} role="status">
              {t('aiChat.quotaExceeded')}
            </div>
          )}

          <div className="ai-chat-pill-bar">
            <textarea
              ref={textareaRef}
              className="ai-chat-pill-input"
              value={inputMessage}
              maxLength={LIMITS.promptMax}
              onChange={e => {
                const nextValue = e.target.value;
                const codePoints = [...nextValue];
                const clamped =
                  codePoints.length > LIMITS.promptMax
                    ? codePoints.slice(0, LIMITS.promptMax).join('')
                    : nextValue;
                setInputMessage(clamped);
                if (clientError) setClientError('');
              }}
              onKeyDown={e => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent?.isComposing) {
                  e.preventDefault();
                  handleSend(e);
                }
              }}
              placeholder={t('aiChat.inputPlaceholder')}
              disabled={command.pending || isQuotaExceeded}
              rows={1}
              aria-label={t('aiChat.inputPlaceholder')}
            />
            <button
              type="submit"
              className="ai-chat-pill-send-btn"
              disabled={command.pending || !inputMessage.trim() || isQuotaExceeded}
              aria-label={t('aiChat.send')}
              title={t('aiChat.send')}
            >
              →
            </button>
          </div>

          {charCount > 0 && (
            <div className={`ai-chat-char-hint ${charCount > LIMITS.promptMax ? 'limit-exceeded' : ''}`}>
              {t('aiChat.charCount', { count: charCount })}
            </div>
          )}
        </form>
      </div>

      {/* Phone info modal for ⋮ button */}
      {isMobileInfoOpen && (
        <div
          className="ai-chat-mobile-info-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={t('aiChat.title')}
          onClick={e => {
            if (e.target === e.currentTarget) setIsMobileInfoOpen(false);
          }}
        >
          <div className="ai-chat-mobile-info-modal">
            <div className="ai-chat-mobile-info-header">
              <h3>{t('aiChat.title')}</h3>
              <button
                type="button"
                className="ai-chat-mobile-info-close"
                onClick={() => setIsMobileInfoOpen(false)}
                aria-label="Đóng"
              >
                ×
              </button>
            </div>
            <div className="ai-chat-mobile-info-body">
              <p className="muted" style={{ margin: 0, fontSize: '0.875rem' }}>{t('aiChat.subtitle')}</p>
              <div className="ai-chat-disclaimer-slim" style={{ display: 'block' }} role="note">
                {t('aiChat.disclaimer')}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
