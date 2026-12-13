import React, { useState, useEffect, useRef, useCallback, useContext } from 'react';
import { useSearchParams } from 'react-router';
import { useConsultationChatApi } from '../api/useConsultationChatApi';
import { consultationMessages } from '../messages';
import { useT, useLanguage } from '../../../shared/i18n/I18nProvider';
import { AuthContext } from '../../../shared/auth/AuthProvider';
import { RequireSession } from '../../../shared/auth/RequireSession';
import { validateMessageText, countCodePoints, MAX_MESSAGE_LENGTH } from '../domain/chatRules';
import { ContextSelectorModal } from './ContextSelectorModal';
import AttachedRingHoverRecap from './AttachedRingHoverRecap';
import { ChatMediaPickerButton, ChatMessageBubbleContent, ChatPendingImageBar } from './ChatMediaBar';
import { newCommandId } from '../../../shared/api/http';
import {
  isEmailNotVerifiedError,
  useEmailVerificationGate,
} from '../../accountmanagement';
import { useSmartChatScroll } from '../domain/useSmartChatScroll';
import '../consultation-chat.css';

function formatShortConsultationTitle(conv, t) {
  const isDesign =
    conv?.contextType === 'WORKSHOP_RING_DESIGN' ||
    conv?.contextType === 'INDEPENDENT_DESIGN_REQUEST';
  return isDesign ? t('designConsultation') : t('generalConsultation');
}

function formatConversationHeading(conv, t, lang) {
  const isDesign =
    conv?.contextType === 'WORKSHOP_RING_DESIGN' ||
    conv?.contextType === 'INDEPENDENT_DESIGN_REQUEST';
  const baseTitle = isDesign ? t('designConsultation') : t('generalConsultation');
  if (!conv?.createdAt) return baseTitle;
  const dt = new Date(conv.createdAt);
  if (Number.isNaN(dt.getTime())) return baseTitle;
  const formatted = dt.toLocaleString(lang === 'en' ? 'en-US' : 'vi-VN', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  return `${baseTitle} - ${formatted}`;
}

export function MemberConsultationPage() {
  const t = useT(consultationMessages);
  const { language } = useLanguage();
  const lang = language === 'en' ? 'en' : 'vi';
  const api = useConsultationChatApi();
  const auth = useContext(AuthContext);
  const isAuthenticated = auth ? auth.status === 'signed-in' : true;

  const [searchParams] = useSearchParams();
  const designRefParam = searchParams.get('designReference') || searchParams.get('designId');
  const designVersionParam = searchParams.get('designVersion');
  const autoAttachedRef = useRef(false);

  const [conversations, setConversations] = useState([]);
  const [nextCursor, setNextCursor] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [selectedRef, setSelectedRef] = useState(null);
  const [activeConversation, setActiveConversation] = useState(null);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isMobileChatOpen, setIsMobileChatOpen] = useState(false);
  const [isMobileInfoOpen, setIsMobileInfoOpen] = useState(false);
  const [isMobileComposerCompact, setIsMobileComposerCompact] = useState(false);
  const [messageInput, setMessageInput] = useState('');
  const [pendingImages, setPendingImages] = useState([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const [rateLimitSeconds, setRateLimitSeconds] = useState(null);

  const messagesEndRef = useRef(null);
  const chatMainRef = useRef(null);
  const composerBoxRef = useRef(null);
  const composerRef = useRef(null);
  const shouldRefocusRef = useRef(false);
  const { ensureVerifiedEmail, openVerificationRequiredNotice } = useEmailVerificationGate();
  const {
    containerRef: messagesContainerRef,
    showJumpButton,
    scrollToBottom,
    handleScroll: handleMessagesScroll,
    markUserSent,
  } = useSmartChatScroll({
    conversationReference: activeConversation?.conversationReference || selectedRef,
    messages: activeConversation?.messages,
  });
  const apiRef = useRef(api);
  apiRef.current = api;
  const selectedRefRef = useRef(selectedRef);
  selectedRefRef.current = selectedRef;
  const nextCursorRef = useRef(nextCursor);
  nextCursorRef.current = nextCursor;

  // Synthesized notification chime via Web Audio API
  const playNotificationChime = useCallback(() => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;

      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(784, now);
      gain1.gain.setValueAtTime(0.12, now);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(now);
      osc1.stop(now + 0.15);

      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(1046, now + 0.1);
      gain2.gain.setValueAtTime(0.15, now + 0.1);
      gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(now + 0.1);
      osc2.stop(now + 0.35);
    } catch {
      // Audio context might be restricted before user interaction
    }
  }, []);

    // Fetch conversations list
    const loadConversations = useCallback(async (silent = false, append = false) => {
      if (!silent) setLoadingList(true);
      if (append) setLoadingMore(true);
      try {
        const res = await apiRef.current.listConversations({ cursor: append ? nextCursorRef.current : undefined, limit: 20 });
        const items = res?.items || [];
        setConversations((prev) => append
          ? Array.from(new Map([...prev, ...items].map((item) => [item.conversationReference, item])).values())
          : items);
        setNextCursor(res?.nextCursor || null);
        setHasMore(Boolean(res?.hasMore));
        setSelectedRef((prev) => prev || (items.length > 0 ? items[0].conversationReference : null));
      } catch (err) {
        if (!silent) setError(err.message || t('errorGeneral'));
      } finally {
        if (!silent) setLoadingList(false);
        if (append) setLoadingMore(false);
      }
    }, [t]);

    // Fetch conversation detail
    const loadDetail = useCallback(async (convRef, silent = false) => {
      if (!convRef) return;
      if (!silent) setLoadingDetail(true);
      try {
        const detail = await apiRef.current.getConversation(convRef);
        setActiveConversation((prev) => {
          if (prev && prev.conversationReference === convRef) {
            const oldLen = prev.messages?.length || 0;
            const newLen = detail?.messages?.length || 0;
            if (newLen > oldLen) {
              const newest = detail.messages[newLen - 1];
              if (newest.senderRole === 'STAFF' || newest.senderRole === 'MANAGER') {
                playNotificationChime();
              }
            }
          }
          return detail;
        });

        // Record read state if there are messages
        const msgs = detail?.messages || [];
        if (msgs.length > 0 && detail.unreadCount > 0) {
          const lastMsg = msgs[msgs.length - 1];
          apiRef.current.recordRead(convRef, { messageReference: lastMsg.messageReference }).catch(() => { });
        }
      } catch (err) {
        if (!silent) setError(err.message || t('errorGeneral'));
      } finally {
        if (!silent) setLoadingDetail(false);
      }
    }, [t, playNotificationChime]);

    // Initial load - ensure viewport stays at top
    useEffect(() => {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      if (isAuthenticated) {
        loadConversations();
      }
    }, [isAuthenticated, loadConversations]);

    // Handle auto-attaching design reference from URL if provided
    useEffect(() => {
      if (!designRefParam || autoAttachedRef.current || loadingList) return;
      autoAttachedRef.current = true;

      const existing = conversations.find(
        (c) => c.contextReference === designRefParam || c.contextSnapshot?.displayCode === designRefParam
      );

      if (existing) {
        setSelectedRef(existing.conversationReference);
      } else {
        (async () => {
          const verified = await ensureVerifiedEmail({ role: 'MEMBER' });
          if (!verified) return;
          try {
            const key = newCommandId();
            const newConv = await api.createConversation(key, {
              contextType: 'WORKSHOP_RING_DESIGN',
              contextReference: designRefParam,
              contextVersion: designVersionParam ? Number(designVersionParam) : 1,
              initialMessage: undefined,
            });
            setConversations((prev) => [newConv, ...prev]);
            setSelectedRef(newConv.conversationReference);
          } catch (err) {
            if (isEmailNotVerifiedError(err)) {
              openVerificationRequiredNotice();
              return;
            }
            setError(err.message || t('errorGeneral'));
          }
        })();
      }
    }, [designRefParam, designVersionParam, conversations, loadingList, api, t, ensureVerifiedEmail, openVerificationRequiredNotice]);

    // Load detail when selectedRef changes
    useEffect(() => {
      if (selectedRef) {
        loadDetail(selectedRef);
        setMessageInput('');
        setIsMobileInfoOpen(false);
        setIsMobileComposerCompact(false);
        setError(null);
      }
    }, [selectedRef, loadDetail]);

    useEffect(() => {
      if (!sending && shouldRefocusRef.current) {
        shouldRefocusRef.current = false;
        composerRef.current?.focus();
      }
    }, [sending]);

    const syncComposerHeight = useCallback(() => {
      const textarea = composerRef.current;
      if (!textarea) return;
      textarea.style.height = 'auto';
      let maxTextareaHeight = 160;
      const chatMain = chatMainRef.current;
      const composerBox = composerBoxRef.current;
      if (chatMain && composerBox && chatMain.clientHeight > 0) {
        const maxComposerHeight = Math.floor(chatMain.clientHeight * 0.35);
        const nonTextareaHeight = Math.max(0, composerBox.offsetHeight - textarea.offsetHeight);
        maxTextareaHeight = Math.max(36, maxComposerHeight - nonTextareaHeight);
      }
      const nextHeight = Math.min(textarea.scrollHeight, maxTextareaHeight);
      textarea.style.height = `${nextHeight}px`;
      textarea.style.overflowY = textarea.scrollHeight > maxTextareaHeight ? 'auto' : 'hidden';
    }, []);

    useEffect(() => {
      syncComposerHeight();
    }, [messageInput, pendingImages, activeConversation?.conversationReference, activeConversation?.status, syncComposerHeight]);

    useEffect(() => {
      window.addEventListener('resize', syncComposerHeight);
      return () => window.removeEventListener('resize', syncComposerHeight);
    }, [syncComposerHeight]);

    // Window focus or visibility change: perform a one-off catch-up sync (no continuous polling loop)
    useEffect(() => {
      if (!isAuthenticated) return;
      const handleFocusOrVisible = () => {
        if (document.visibilityState === 'visible') {
          loadConversations(true);
          if (selectedRefRef.current) {
            loadDetail(selectedRefRef.current, true);
          }
        }
      };

      window.addEventListener('focus', handleFocusOrVisible);
      document.addEventListener('visibilitychange', handleFocusOrVisible);

      return () => {
        window.removeEventListener('focus', handleFocusOrVisible);
        document.removeEventListener('visibilitychange', handleFocusOrVisible);
      };
    }, [isAuthenticated, loadConversations, loadDetail]);

    // Real-time SSE streaming for instant message delivery (<100ms)
    useEffect(() => {
      if (!selectedRef || !isAuthenticated) return;
      let es = null;
      let cancelled = false;

      const startSse = async () => {
        let token = '';
        try {
          if (typeof auth?.getIdToken === 'function') {
            token = await auth.getIdToken(false);
          }
        } catch {}

        if (cancelled) return;
        if (typeof EventSource === 'undefined') return;

        const url = `/api/v1/consultations/${encodeURIComponent(selectedRef)}/stream${token ? `?token=${encodeURIComponent(token)}` : ''}`;
        try {
          es = new EventSource(url);

          es.addEventListener('message', (event) => {
            try {
              const msg = JSON.parse(event.data);
              if (msg) {
                setActiveConversation((prev) => {
                  if (!prev || prev.conversationReference !== selectedRef) return prev;
                  const exists = prev.messages?.some((m) => m.messageReference === msg.messageReference);
                  if (exists) return prev;
                  return {
                    ...prev,
                    messages: [...(prev.messages || []), msg],
                  };
                });

                if (msg.senderRole === 'STAFF' || msg.senderRole === 'MANAGER') {
                  playNotificationChime();
                }
              }
            } catch (err) {
              console.error('SSE message parse error:', err);
            }
          });

          es.addEventListener('conversation', (event) => {
            try {
              const conv = JSON.parse(event.data);
              if (conv) {
                setActiveConversation((prev) => (prev?.conversationReference === conv.conversationReference ? { ...prev, ...conv } : prev));
                setConversations((prev) => prev.map((c) => (c.conversationReference === conv.conversationReference ? { ...c, ...conv } : c)));
              }
            } catch (err) {
              console.error('SSE conversation parse error:', err);
            }
          });

          es.onerror = () => {
            if (es) {
              es.close();
              es = null;
            }
            if (!cancelled) {
              setTimeout(() => {
                if (!cancelled) startSse();
              }, 3000);
            }
          };
        } catch (err) {
          console.warn('EventSource initialization failed:', err);
        }
      };

      startSse();

      return () => {
        cancelled = true;
        if (es) {
          es.close();
        }
      };
    }, [selectedRef, isAuthenticated, auth, playNotificationChime]);

    // Periodic background fallback check to ensure 100% reliable message delivery
    useEffect(() => {
      if (!selectedRef || !isAuthenticated) return;
      const interval = setInterval(() => {
        if (document.visibilityState === 'visible') {
          loadDetail(selectedRef, true);
          loadConversations(true);
        }
      }, 4000);
      return () => clearInterval(interval);
    }, [selectedRef, isAuthenticated, loadDetail, loadConversations]);

    // Rate limit countdown timer
    useEffect(() => {
      if (rateLimitSeconds === null || rateLimitSeconds <= 0) return;
      const timer = setInterval(() => {
        setRateLimitSeconds((prev) => (prev > 1 ? prev - 1 : null));
      }, 1000);
      return () => clearInterval(timer);
    }, [rateLimitSeconds]);

    // Send message
    const handleSendMessage = async (e) => {
      e?.preventDefault?.();
      const hasText = Boolean(messageInput.trim());
      const hasImages = pendingImages.length > 0;
      if (!activeConversation || (!hasText && !hasImages) || sending) return;

      if (activeConversation.status === 'CLOSED') {
        setError(t('chatClosedWarning'));
        return;
      }

      if (hasText) {
        const valErr = validateMessageText(messageInput, t);
        if (valErr) {
          setError(valErr);
          return;
        }
      }

      const verified = await ensureVerifiedEmail({ role: 'MEMBER' });
      if (!verified) return;

      setSending(true);
      setError(null);
      shouldRefocusRef.current = true;

      try {
        const key = newCommandId();
        await api.sendMessage(key, activeConversation.conversationReference, {
          message: messageInput.trim(),
          ...(hasImages ? { imageUrls: pendingImages.map((img) => img.previewUrl) } : {}),
        });
        setMessageInput('');
        setPendingImages([]);
        markUserSent();
        loadDetail(activeConversation.conversationReference, true);
        loadConversations(true);
      } catch (err) {
        if (isEmailNotVerifiedError(err)) {
          openVerificationRequiredNotice();
          return;
        }
        if (err.status === 429 || err.code === 'CHAT_RATE_LIMITED') {
          const retryAfter = err.retryAfterSeconds || 60;
          setRateLimitSeconds(retryAfter);
          setError(t('rateLimitWarning', { seconds: retryAfter }));
        } else {
          setError(err.message || t('errorGeneral'));
        }
      } finally {
        setSending(false);
        composerRef.current?.focus();
      }
    };

    const handleOpenNewModal = async () => {
      const verified = await ensureVerifiedEmail({ role: 'MEMBER' });
      if (!verified) return;
      setIsModalOpen(true);
    };

    // Close conversation
    const handleClose = async () => {
      if (!activeConversation || !window.confirm(t('closeConfirm'))) return;
      try {
        const key = newCommandId();
        const updated = await api.close(key, activeConversation.aggregateVersion, activeConversation.conversationReference);
        setActiveConversation((prev) => ({ ...prev, ...updated }));
        loadConversations(true);
      } catch (err) {
        setError(err.message || t('errorGeneral'));
      }
    };

    // Reopen conversation
    const handleReopen = async () => {
      if (!activeConversation || !window.confirm(t('reopenConfirm'))) return;
      try {
        const key = newCommandId();
        const updated = await api.reopen(key, activeConversation.aggregateVersion, activeConversation.conversationReference);
        setActiveConversation((prev) => ({ ...prev, ...updated }));
        loadConversations(true);
      } catch (err) {
        setError(err.message || t('errorGeneral'));
      }
    };

    const handleCreated = (newConv) => {
      setConversations((prev) => [newConv, ...prev]);
      setSelectedRef(newConv.conversationReference);
      setIsMobileChatOpen(true);
    };

    const handleHide = async () => {
      if (!activeConversation) return;
      if (activeConversation.status !== 'CLOSED') {
        setError(t('deleteRequiresClosed'));
        return;
      }
      if (!window.confirm(t('deleteChatConfirm'))) return;
      try {
        await api.hideForMember(newCommandId(), activeConversation.aggregateVersion, activeConversation.conversationReference);
        setConversations((prev) => prev.filter((item) => item.conversationReference !== activeConversation.conversationReference));
        setSelectedRef(null);
        setActiveConversation(null);
        setIsMobileChatOpen(false);
        setError(null);
      } catch (err) {
        setError(err.code === 'CHAT_DELETE_REQUIRES_CLOSED' ? t('deleteRequiresClosed') : (err.message || t('errorGeneral')));
      }
    };

    const currentCount = countCodePoints(messageInput);
    const isClosed = activeConversation?.status === 'CLOSED';

    if (auth && auth.status === 'signed-out') {
      return (
        <div className="consultation-layout" style={{ justifyContent: 'center', alignItems: 'center', minHeight: '60vh', display: 'flex' }}>
          <RequireSession requiredText={t('loginRequired')} />
        </div>
      );
    }

    return (
      <div className={`consultation-layout consultation-layout--redesign ${isMobileChatOpen ? 'is-mobile-chat-open' : ''}`}>
        {/* Div 1: Sidebar (col 1 - col 3) */}
        <div className="consultation-sidebar">
          {/* Sub div 1 */}
          <div className="consultation-sidebar-header">
            <h3 className="consultation-sidebar-title">{t('title')}</h3>
            <button
              type="button"
              className="btn-primary-consultation consultation-new-btn"
              onClick={handleOpenNewModal}
            >
              + {t('newConsultationShort')}
            </button>
          </div>

          {/* Sub div 2 */}
          <ul className="consultation-items-list">
            {loadingList && conversations.length === 0 ? (
              <li className="consultation-loading-state" style={{ color: '#5b636e' }}>
                {t('loadingList')}
              </li>
            ) : conversations.length === 0 ? (
              <li className="consultation-empty-list-state" style={{ color: '#5b636e' }}>
                {t('noConversations')}
              </li>
            ) : (
              conversations.map((conv) => {
                const isActive = selectedRef === conv.conversationReference;
                const heading = formatConversationHeading(conv, t, lang);
                const isOpen = conv.status === 'OPEN';

                return (
                  <li
                    key={conv.conversationReference}
                    className={`consultation-item ${isActive ? 'active' : ''}`}
                    onClick={() => {
                      setSelectedRef(conv.conversationReference);
                      setIsMobileChatOpen(true);
                    }}
                  >
                    <div className="consultation-item-top">
                      <h4 className="consultation-item-title">{heading}</h4>
                      <span
                        className={`consultation-status-dot ${isOpen ? 'is-open' : 'is-closed'}`}
                        title={isOpen ? t('statusOpen') : t('statusClosed')}
                        aria-label={isOpen ? t('statusOpen') : t('statusClosed')}
                      />
                    </div>
                    <div className="consultation-item-meta">
                      <span className="consultation-item-branch">
                        {conv.assignedLocationReference
                          ? `${t('assignedBranch')}: ${conv.assignedLocationReference}`
                          : t('unassignedBranch')}
                      </span>
                      {conv.unreadCount > 0 && (
                        <span className="consultation-unread-badge">
                          {t('unreadBadge', { count: conv.unreadCount })}
                        </span>
                      )}
                    </div>
                  </li>
                );
              })
            )}
          </ul>
          {hasMore && (
            <button type="button" className="btn-secondary-consultation" onClick={() => loadConversations(false, true)} disabled={loadingMore}>
              {loadingMore ? '...' : t('loadMore')}
            </button>
          )}
        </div>

        {/* Div 2: Main Chat (col 4 - col 12) */}
        <div className="consultation-chat-main" ref={chatMainRef}>
          {!activeConversation ? (
            <div className="consultation-empty-state">
              <button
                type="button"
                className="consultation-mobile-back-btn"
                onClick={() => setIsMobileChatOpen(false)}
                aria-label={lang === 'en' ? 'Back to conversations' : 'Quay lại danh sách'}
                title={lang === 'en' ? 'Back to conversations' : 'Quay lại danh sách'}
              >
                <span className="material-symbols-outlined" aria-hidden="true">arrow_back</span>
              </button>
              <p>{t('noConversations')}</p>
            </div>
          ) : (
            <>
              {/* Sub div 1: Context Header */}
              <div className="consultation-context-header">
                <div className="consultation-context-info">
                  <button
                    type="button"
                    className="consultation-mobile-back-btn"
                    onClick={() => {
                      setIsMobileChatOpen(false);
                      setIsMobileInfoOpen(false);
                      setIsMobileComposerCompact(false);
                    }}
                    aria-label={lang === 'en' ? 'Back to conversations' : 'Quay lại danh sách'}
                    title={lang === 'en' ? 'Back to conversations' : 'Quay lại danh sách'}
                  >
                    <span className="material-symbols-outlined" aria-hidden="true">arrow_back</span>
                  </button>
                  <h1 className="consultation-mobile-header-title">
                    {formatShortConsultationTitle(activeConversation, t)}
                  </h1>
                  <button
                    type="button"
                    className="consultation-mobile-more-btn"
                    onClick={() => setIsMobileInfoOpen(true)}
                    aria-label={lang === 'en' ? 'Consultation info' : 'Thông tin đoạn chat'}
                    title={lang === 'en' ? 'Consultation info' : 'Thông tin đoạn chat'}
                  >
                    <span className="material-symbols-outlined" aria-hidden="true">more_vert</span>
                  </button>
                  {(activeConversation.contextType === 'WORKSHOP_RING_DESIGN' ||
                    activeConversation.contextType === 'INDEPENDENT_DESIGN_REQUEST') && (
                    <AttachedRingHoverRecap conversation={activeConversation}>
                      <div className="consultation-context-thumbnail">
                        {activeConversation.contextSnapshot?.preview?.imageUrl ? (
                          <img
                            src={activeConversation.contextSnapshot.preview.imageUrl}
                            alt={t('previewAlt')}
                            style={{ width: '100%', height: '100%', borderRadius: '6px', objectFit: 'cover' }}
                          />
                        ) : (
                          <span className="material-symbols-outlined" aria-hidden="true">diamond</span>
                        )}
                      </div>
                    </AttachedRingHoverRecap>
                  )}
                  <div className="consultation-context-details">
                    <h4 className="consultation-header-title">
                      {formatConversationHeading(activeConversation, t, lang)}
                    </h4>
                    <div className="consultation-context-tags">
                      {activeConversation.contextSnapshot?.designVersion && (
                        <span className="consultation-context-tag">
                          v{activeConversation.contextSnapshot.designVersion}
                        </span>
                      )}
                      <span className="consultation-context-tag">
                        {activeConversation.assignedLocationReference || t('unassignedBranch')}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="consultation-actions">
                  <span className={`consultation-status-badge ${activeConversation.status?.toLowerCase()}`}>
                    {activeConversation.status === 'OPEN' ? t('statusOpen') : t('statusClosed')}
                  </span>
                  {activeConversation.status === 'OPEN' ? (
                    <button
                      type="button"
                      className="btn-secondary-consultation"
                      onClick={handleClose}
                    >
                      {t('close')}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn-secondary-consultation"
                      onClick={handleReopen}
                    >
                      {t('reopen')}
                    </button>
                  )}
                  {isClosed && (
                    <button
                      type="button"
                      className="btn-secondary-consultation btn-danger-consultation"
                      onClick={handleHide}
                    >
                      {t('deleteChat')}
                    </button>
                  )}
                </div>
              </div>

              {error && <div className="consultation-alert error">{error}</div>}

              {/* Messages Thread */}
                <div className="consultation-messages-wrapper">
                  <div className="consultation-messages-thread" ref={messagesContainerRef} onScroll={handleMessagesScroll}>
                  {loadingDetail && !activeConversation.messages ? (
                    <div style={{ textAlign: 'center', color: '#888', padding: '2rem' }}>
                      {t('loadingDetail')}
                    </div>
                  ) : activeConversation.messages?.length === 0 ? (
                    <div style={{ textAlign: 'center', color: '#888', padding: '3rem' }}>
                      {t('noMessagesYet')}
                    </div>
                  ) : (
                    activeConversation.messages?.map((msg, idx) => {
                      const roleClass = msg.senderRole?.toLowerCase() || 'member';
                      const roleName = msg.senderRole === 'MEMBER'
                        ? t('senderMember')
                        : (msg.senderRole === 'MANAGER' ? t('senderManager') : t('senderStaff'));
                      const timeStr = msg.createdAt
                        ? new Date(msg.createdAt).toLocaleTimeString(language === 'en' ? 'en-US' : 'vi-VN', { hour: '2-digit', minute: '2-digit' })
                        : '';

                      return (
                        <div key={msg.messageReference || idx} className={`consultation-bubble-group ${roleClass}`}>
                          <div className="consultation-bubble-meta">
                            <span className={`consultation-role-pill ${roleClass}`}>{roleName}</span>
                            <span>{timeStr}</span>
                          </div>
                          <div className={`consultation-bubble ${roleClass}`}>
                            <ChatMessageBubbleContent msg={msg} />
                          </div>
                        </div>
                      );
                    })
                  )}
                  {activeConversation.messages?.length > 0 &&
                    (activeConversation.messages[activeConversation.messages.length - 1].senderRole === 'MEMBER' ||
                      activeConversation.messages[activeConversation.messages.length - 1].senderRole === 'CUSTOMER') && (
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.5rem',
                          padding: '0.75rem 1rem',
                          margin: '0.75rem 0',
                          backgroundColor: '#fffbeb',
                          border: '1px solid #fde68a',
                          borderRadius: '8px',
                          color: '#92400e',
                          fontSize: '0.85rem',
                          fontWeight: 500,
                        }}
                        data-testid="consultation-waiting-staff-reply"
                      >
                        <span>⏳</span>
                        <span>
                          {lang === 'en'
                            ? 'Please wait, our staff will reply to you as soon as possible.'
                            : 'Vui lòng đợi, sẽ có nhân viên phản hồi trong thời gian sớm nhất có thể.'}
                        </span>
                      </div>
                    )}
                  <div ref={messagesEndRef} />
                  </div>
                  {showJumpButton && (
                    <button
                      type="button"
                      className="consultation-jump-bottom-btn"
                      onClick={scrollToBottom}
                      aria-label={t('scrollToBottom')}
                      title={t('scrollToBottom')}
                      data-testid="consultation-jump-bottom-btn"
                    >
                      <span className="material-symbols-outlined" aria-hidden="true">arrow_downward</span>
                    </button>
                  )}
                </div>

                {/* Sub div 3: Composer */}
                <form className="consultation-composer" ref={composerBoxRef} onSubmit={handleSendMessage}>
                  {isClosed ? (
                    <div className="consultation-alert warning" style={{ margin: 0 }}>
                      {t('chatClosedWarning')}
                    </div>
                  ) : (
                    <>
                      <ChatPendingImageBar
                        images={pendingImages}
                        onRemove={(idx) => setPendingImages((prev) => prev.filter((_, i) => i !== idx))}
                      />
                      <div className={`consultation-composer-row ${isMobileComposerCompact ? 'is-mobile-compact' : ''}`}>
                        <div className="consultation-composer-attach">
                          <div className="consultation-attach-picker-slot">
                            <ChatMediaPickerButton
                              api={api}
                              conversationReference={activeConversation.conversationReference}
                              images={pendingImages}
                              onChange={setPendingImages}
                              onError={setError}
                              disabled={sending || rateLimitSeconds !== null}
                              label={t('attachImage')}
                              uploadingLabel={t('uploadingImages')}
                              errMaxMsg={t('errMaxChatImages')}
                              errTypeMsg={t('errChatImageType')}
                              errSizeMsg={t('errMaxChatImageSize')}
                              errUnavailableMsg={t('CHAT_IMAGE_STORAGE_UNAVAILABLE')}
                              compactIconOnly
                            />
                          </div>
                          <button
                            type="button"
                            className="consultation-mobile-expand-attach-btn"
                            onClick={() => setIsMobileComposerCompact(false)}
                            aria-label={t('attachImage')}
                            title={t('attachImage')}
                          >
                            <span className="material-symbols-outlined" aria-hidden="true">chevron_right</span>
                          </button>
                        </div>
                        <div className="consultation-pill-bar">
                          <textarea
                            ref={composerRef}
                            className="consultation-pill-input"
                            rows={1}
                            aria-label={t('typeMessagePlaceholder')}
                            value={messageInput}
                            onFocus={() => setIsMobileComposerCompact(true)}
                            onClick={() => setIsMobileComposerCompact(true)}
                            onChange={(e) => setMessageInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent?.isComposing) {
                                e.preventDefault();
                                handleSendMessage(e);
                              }
                            }}
                            disabled={sending || rateLimitSeconds !== null}
                            maxLength={MAX_MESSAGE_LENGTH}
                          />
                          <button
                            type="submit"
                            className="consultation-pill-send-btn"
                            aria-label={sending ? t('sending') : t('send')}
                            title={sending ? t('sending') : t('send')}
                            disabled={sending || (!messageInput.trim() && pendingImages.length === 0) || currentCount > 2000 || rateLimitSeconds !== null}
                          >
                            <span className="material-symbols-outlined" aria-hidden="true">
                              {sending ? 'hourglass_top' : 'arrow_forward'}
                            </span>
                          </button>
                        </div>
                      </div>
                      {currentCount > 1800 && (
                        <div className="consultation-composer-counter-row">
                          <span
                            className={`consultation-char-counter ${currentCount > 2000 ? 'limit-exceeded' : 'limit-near'}`}
                          >
                            {t('charCount', { count: currentCount })}
                          </span>
                        </div>
                      )}
                    </>
                  )}
                </form>
              </>
        )}
            </div>

          {/* Context Selector Modal */}
          <ContextSelectorModal
            isOpen={isModalOpen}
            onClose={() => setIsModalOpen(false)}
            onCreated={handleCreated}
          />

          {/* Mobile Conversation Info Modal */}
          {isMobileInfoOpen && activeConversation && (
            <div
              className="consultation-mobile-info-backdrop"
              onClick={() => setIsMobileInfoOpen(false)}
              role="dialog"
              aria-modal="true"
            >
              <div className="consultation-mobile-info-modal" onClick={(e) => e.stopPropagation()}>
                <div className="consultation-mobile-info-header">
                  <h3>{formatShortConsultationTitle(activeConversation, t)}</h3>
                  <button
                    type="button"
                    className="consultation-mobile-info-close"
                    onClick={() => setIsMobileInfoOpen(false)}
                    aria-label={lang === 'en' ? 'Close' : 'Đóng'}
                  >
                    <span className="material-symbols-outlined" aria-hidden="true">close</span>
                  </button>
                </div>
                <div className="consultation-mobile-info-body">
                  <div className="consultation-mobile-info-row">
                    <span>{t('assignedBranch')}</span>
                    <strong>{activeConversation.assignedLocationReference || t('unassignedBranch')}</strong>
                  </div>
                  {(activeConversation.contextType === 'WORKSHOP_RING_DESIGN' ||
                    activeConversation.contextType === 'INDEPENDENT_DESIGN_REQUEST') && (
                    <div className="consultation-mobile-info-recap">
                      <AttachedRingHoverRecap conversation={activeConversation} inlineOnly />
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
        );
}
