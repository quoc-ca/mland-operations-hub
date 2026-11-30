import React, { useEffect, useRef, useState } from 'react';
import { useLanguage, useT } from '../shared/i18n/I18nProvider';
import { messages } from './messages';
import { limitText } from './limitMessage';
import { saveGuestContact } from './guestContactSession';
import { initiateGroupPayment } from '../api/workshops';
import { classifyPaymentCommandError } from '../shared/payment/paymentRecoveryState';
import {
  isEmailNotVerifiedError,
  useEmailVerificationGate,
} from '../features/accountmanagement';
import {
  awaitingResultMessage,
  countdownText,
  groupHoldPhase,
  vnd,
} from './groupDisplay';

// After the hold ends the server releases the group on its own sweep (every 30 s), so one refresh can still read
// PENDING_PAYMENT. Re-read every 5 s, at most 6 times; the panel unmounts once the group leaves PENDING_PAYMENT.
export const HOLD_ENDED_POLL_MS = 5000;
export const HOLD_ENDED_POLL_MAX = 6;

/**
 * The single booking-time payment of a held group (003.1 FR-032, FR-038). The customer sees only the 10-minute
 * countdown to `paymentDeadlineAt`; when it ends the panel says the result is being confirmed until the internal hold
 * ends, and then re-reads the group until the server settles it. The 12-minute hold and the 2-minute buffer are never shown. A retry reuses the
 * same command key, so it never opens a second attempt.
 */
export function GroupHoldPanel({ group, authorization, proof, onHoldEnded }) {
  const t = useT(messages);
  const { language } = useLanguage();
  const { ensureVerifiedEmail, openVerificationRequiredNotice } = useEmailVerificationGate();
  const [phase, setPhase] = useState(() => groupHoldPhase(group));
  const [isPaying, setIsPaying] = useState(false);
  const [payError, setPayError] = useState(null);
  const requestKey = useRef(null);

  useEffect(() => {
    const tick = () => setPhase(groupHoldPhase(group));
    tick();
    const timer = setInterval(tick, 250); // the header notice ticks at the same rate, so both show the same second
    return () => clearInterval(timer);
  }, [group?.paymentDeadlineAt, group?.holdExpiresAt]);

  const onHoldEndedRef = useRef(onHoldEnded);
  onHoldEndedRef.current = onHoldEnded;
  const ended = phase.phase === 'ENDED';
  useEffect(() => {
    if (!ended) return undefined;
    onHoldEndedRef.current?.();
    let reads = 1;
    const timer = setInterval(() => {
      if (reads >= HOLD_ENDED_POLL_MAX) {
        clearInterval(timer);
        return;
      }
      reads += 1;
      onHoldEndedRef.current?.();
    }, HOLD_ENDED_POLL_MS);
    return () => clearInterval(timer);
  }, [ended]);

  const pay = async () => {
    if (!group?.groupCode || phase.phase !== 'PAYABLE') return;
    if (authorization) {
      const verified = await ensureVerifiedEmail({ role: 'MEMBER' });
      if (!verified) return;
    }
    setIsPaying(true);
    setPayError(null);
    try {
      if (!requestKey.current) {
        requestKey.current = globalThis.crypto?.randomUUID?.()
          || `group-payment-${Date.now()}-${Math.random().toString(16).slice(2)}`;
      }
      const attempt = await initiateGroupPayment(group.groupCode, {
        idempotencyKey: requestKey.current,
        authorization,
        contactEmail: !authorization ? proof?.contactEmail : undefined,
        contactPhone: !authorization ? proof?.contactPhone : undefined,
      });
      requestKey.current = null;
      if (attempt?.paymentUrl) {
        // Clarifications 2026-12-01: the return page reads the group with this contact, without asking again.
        if (!authorization) saveGuestContact(group.groupCode, proof);
        window.location.href = attempt.paymentUrl;
      }
    } catch (error) {
      if (isEmailNotVerifiedError(error)) {
        requestKey.current = null;
        openVerificationRequiredNotice();
        return;
      }
      const classified = classifyPaymentCommandError(error);
      if (classified.kind !== 'UNKNOWN') requestKey.current = null;
      // BUG-E2E-0056: a Guest at the group limit sees the page language, never the backend text.
      setPayError(Number(error?.status) === 429 ? { kind: 'ERROR', message: limitText(t, error, 'hold.err.rateLimited') } : classified);
    } finally {
      setIsPaying(false);
    }
  };

  return (
    <div className="hold-pay" style={{ marginTop: '18px', padding: '16px 18px', background: '#fffbe6', border: '1px solid #ffe58f' }}>
      {phase.phase === 'PAYABLE' && (
        <>
          <p className={`hold-pay-timer${phase.secondsLeft < 120 ? ' urgent' : ''}`} role="timer">
            {t('hold.deadlineLeft')} <strong>{countdownText(phase.secondsLeft, language)}</strong>
          </p>
          <button
            type="button"
            className="button primary hold-pay-button"
            onClick={pay}
            disabled={isPaying || payError?.kind === 'EXPIRED'}
          >
            {isPaying
              ? (payError?.kind === 'UNKNOWN' ? t('hold.paying.unknown') : t('hold.paying'))
              : (payError?.kind === 'UNKNOWN'
                ? t('hold.retrySame')
                : t('hold.pay', { amount: vnd(group.groupCollectionVnd, language) }))}
          </button>
          <p className="muted hold-pay-note">
            {t('hold.note')}
          </p>
        </>
      )}

      {phase.phase === 'AWAITING_RESULT' && (
        <p role="status">{awaitingResultMessage(language)}</p>
      )}

      {phase.phase === 'ENDED' && (
        <p role="status">
          {t('hold.ended')}
        </p>
      )}

      {payError && (
        <div role="alert" style={{ color: '#b00', marginTop: '8px' }}>
          <strong>
            {payError.kind === 'UNKNOWN' ? t('hold.err.unknown') : payError.kind === 'EXPIRED' ? t('hold.err.expired') : t('hold.err.default')}
          </strong>
          <p style={{ margin: '4px 0 0' }}>{payError.message}</p>
        </div>
      )}
    </div>
  );
}
