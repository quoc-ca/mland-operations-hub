import { useCallback, useEffect, useRef, useState } from 'react';

const NEAR_BOTTOM_THRESHOLD_PX = 80;

/**
 * Smart Auto-Scroll inside the inner message-thread container (013 T013-063):
 * - Scrolls to bottom on conversation open/switch and explicit user send.
 * - Auto-scrolls on inbound SSE/polling messages only when already near bottom.
 * - Compares message count and last messageReference (never polling array identity).
 * - Exposes `showJumpButton` when scrolled up and new messages arrive (or user is away from bottom).
 */
export function useSmartChatScroll({ conversationReference, messages }) {
  const containerRef = useRef(null);
  const isNearBottomRef = useRef(true);
  const userJustSentRef = useRef(false);
  const lastStateRef = useRef({ convRef: null, count: 0, lastMsgRef: null });
  const [showJumpButton, setShowJumpButton] = useState(false);

  const messageList = Array.isArray(messages) ? messages : [];
  const count = messageList.length;
  const lastMsg = count > 0 ? messageList[count - 1] : null;
  const lastMsgRef = lastMsg?.messageReference || (lastMsg ? `${lastMsg.senderRole || ''}:${lastMsg.createdAt || ''}:${lastMsg.text || ''}` : null);

  const scrollToBottom = useCallback(() => {
    const el = containerRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
    isNearBottomRef.current = true;
    setShowJumpButton(false);
  }, []);

  const handleScroll = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    const near = distance <= NEAR_BOTTOM_THRESHOLD_PX;
    isNearBottomRef.current = near;
    if (near) {
      setShowJumpButton(false);
    }
  }, []);

  const markUserSent = useCallback(() => {
    userJustSentRef.current = true;
  }, []);

  useEffect(() => {
    if (!conversationReference) {
      lastStateRef.current = { convRef: null, count: 0, lastMsgRef: null };
      isNearBottomRef.current = true;
      setShowJumpButton(false);
      return;
    }

    const prev = lastStateRef.current;
    const switchedConversation = prev.convRef !== conversationReference;
    const messagesChanged = count !== prev.count || lastMsgRef !== prev.lastMsgRef;

    lastStateRef.current = { convRef: conversationReference, count, lastMsgRef };

    if (switchedConversation) {
      isNearBottomRef.current = true;
      setShowJumpButton(false);
      if (count > 0) {
        scrollToBottom();
      }
      return;
    }

    if (!messagesChanged) {
      return;
    }

    if (userJustSentRef.current || isNearBottomRef.current) {
      scrollToBottom();
      userJustSentRef.current = false;
    } else if (count > 0) {
      setShowJumpButton(true);
    }
  }, [conversationReference, count, lastMsgRef, scrollToBottom]);

  return {
    containerRef,
    showJumpButton,
    scrollToBottom,
    handleScroll,
    markUserSent,
  };
}
