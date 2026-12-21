import React, { useCallback, useEffect, useRef, useState } from 'react';
import { TicketQrCode } from './TicketQrCode';
import {
  cancelTicket,
  changeTicketRecipient,
  changeTicketSessions,
  checkTicketRecipient,
  previewTicketCancellation,
  confirmBuyerVerification,
  getTicketChangeOptions,
  getTicketChangeRequestStatus,
  lookupTicketChangeOptions,
  requestBuyerVerification,
  resendTicketRecipient,
  revokeTicketRecipient,
  WorkshopApiError,
} from '../api/workshops';
import { useFormat, useLanguage, useT } from '../shared/i18n/I18nProvider';
import { messages } from './messages';
import { formatDuration, limitDetails } from './limitMessage';
import { saveGuestContact } from './guestContactSession';
import { TicketSessionPicker } from '../shared/ui/TicketSessionPicker';
import { ConfirmDialog } from '../shared/ui/components';
import { emailError, isValidEmail, normalizeEmail } from './contactValidation';
import {
  collectionKindLabel,
  formatSessionWindow,
  hasCurrentMoney,
  isTicketNoShow,
  nonRefundableNotice,
  ticketAttendanceLabel,
  ticketNoShowNote,
  ticketStatusLabel,
  vnd,
} from './groupDisplay';

const RECIPIENT_ERROR_CODES = new Set([
  'BUYER_VERIFICATION_REQUIRED',
  'BUYER_VERIFICATION_FAILED',
  'BUYER_VERIFICATION_LOCKED',
  'BUYER_VERIFICATION_EXPIRED',
  'RECIPIENT_CHANGE_FORBIDDEN',
  'TICKET_NOT_CONFIRMED',
  'TICKET_ALREADY_CHECKED_IN',
  'RECIPIENT_CHANGE_LIMIT_REACHED',
  'RECIPIENT_UNCHANGED',
  'RECIPIENT_IS_BUYER',
  'RECIPIENT_RESEND_TOO_SOON',
  'TICKET_RECIPIENT_NOT_SET',
  // BUG-E2E-0054: the OTP cool-down 429 is shown in the page language, never the backend text.
  'BUYER_VERIFICATION_RATE_LIMITED',
]);

const CHANGE_ERROR_CODES = new Set([
  'CHANGE_ALLOWANCE_EXHAUSTED',
  'CHANGE_REQUEST_PENDING',
  'ADVANCE_CHANGE_WINDOW_EXPIRED',
  'RESCHEDULE_QUOTA_EXHAUSTED',
  'INSUFFICIENT_CAPACITY',
  'INVALID_REPLACEMENT',
  'TICKET_FOLIO_NOT_OPEN',
  'FROM_SESSION_NOT_OF_TICKET',
  'PACKAGE_NOT_AVAILABLE_AT_LOCATION',
  'LATE_ARRIVAL_WINDOW_EXPIRED',
  'FROM_SESSIONS_MISMATCH',
]);

// Clarifications 2026-12-01: the server's numbers (tries left, limit, wait) go into the text when it sends them.
const describeNumbered = (error, t) => {
  if (error.code === 'BUYER_VERIFICATION_FAILED') {
    const left = Number(error.data?.remainingAttempts);
    return left > 0 ? t('ticket.err.BUYER_VERIFICATION_FAILED.left', { n: left }) : null;
  }
  const details = limitDetails(error);
  if (!details) return null;
  const params = {
    limit: details.limit,
    window: formatDuration(t, details.windowSeconds),
    wait: formatDuration(t, details.retryAfterSeconds),
  };
  if (error.code === 'BUYER_VERIFICATION_RATE_LIMITED') {
    return t(details.limit === 1 ? 'ticket.err.BUYER_VERIFICATION_RATE_LIMITED.cooldown'
      : 'ticket.err.BUYER_VERIFICATION_RATE_LIMITED.hourly', params);
  }
  if (error.code === 'RECIPIENT_RESEND_TOO_SOON') return t('ticket.err.RECIPIENT_RESEND_TOO_SOON.wait', params);
  return null;
};

const describeRecipientError = (error, t, fallbackKey = 'ticket.err.sendFallback') => (error instanceof WorkshopApiError
  ? (RECIPIENT_ERROR_CODES.has(error.code)
    ? describeNumbered(error, t) || t(`ticket.err.${error.code}`)
    : error.detail || t(fallbackKey))
  : (error?.message || t(fallbackKey)));

const describeChangeError = (error, t, fallbackKey = 'ticket.err.changeFallback') => (error instanceof WorkshopApiError
  ? (CHANGE_ERROR_CODES.has(error.code) ? t(`ticket.err.${error.code}`)
    : RECIPIENT_ERROR_CODES.has(error.code) ? t(`ticket.err.${error.code}`) : error.detail || t(fallbackKey))
  : (error?.message || t(fallbackKey)));

const pickerLabels = (t, language) => ({
  loading: t('ticket.picker.loading'),
  loadFailed: t('ticket.picker.loadFailed'),
  retry: t('ticket.picker.retry'),
  sessionToChange: t('ticket.picker.sessionToChange'),
  bothSessions: t('ticket.picker.bothSessions'),
  sessionLabel: ordinal => t('ticket.picker.sessionLabel', { ordinal }),
  notChangeable: t('ticket.picker.notChangeable'),
  noOptions: t('ticket.picker.noOptions'),
  noPairs: t('ticket.picker.noPairs'),
  seatsLeft: count => t('ticket.picker.seatsLeft', { count }),
  quotaLeft: count => t('ticket.picker.quotaLeft', { count }),
  full: t('ticket.picker.full'),
  needsManager: t('ticket.picker.needsManager'),
  allNeedManager: rules => t('ticket.picker.allNeedManager', { rules }),
  priceIncrease: amount => t('ticket.picker.priceIncrease', { amount }),
  allowanceUsed: t('ticket.picker.allowanceUsed'),
  windowClosed: t('ticket.picker.windowClosed'),
  choose: t('ticket.picker.choose'),
  pickPlaceholder: t('ticket.picker.pickPlaceholder'),
  quotaLastOne: t('ticket.picker.quotaLastOne'),
  chooseFirst: t('ticket.picker.chooseFirst'),
  chooseSecond: t('ticket.picker.chooseSecond'),
  pickFirstHint: t('ticket.picker.pickFirstHint'),
  branch: t('ticket.picker.branch'),
  timeCol: t('ticket.picker.timeCol'),
  legendAvailable: t('ticket.picker.legendAvailable'),
  legendSelected: t('ticket.picker.legendSelected'),
  legendManager: t('ticket.picker.legendManager'),
  legendSeats: t('ticket.picker.legendSeats'),
  picked: t('ticket.picker.picked'),
  weekdays: language === 'en' ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] : ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'],
  rule: {
    CHANGE_ALLOWANCE_EXHAUSTED: t('ticket.picker.rule.CHANGE_ALLOWANCE_EXHAUSTED'),
    ADVANCE_CHANGE_WINDOW_EXPIRED: t('ticket.picker.rule.ADVANCE_CHANGE_WINDOW_EXPIRED'),
    RESCHEDULE_QUOTA_EXHAUSTED: t('ticket.picker.rule.RESCHEDULE_QUOTA_EXHAUSTED'),
  },
});

/**
 * Buyer verification of a Guest buyer before a recipient change (003.1 FR-041): the OTP always goes to the group's
 * original contact email, never to a recipient, and the answer never says whether the contact matched. The returned
 * reference is single-use and is kept only in memory.
 */
function BuyerVerification({ groupCode, proof, onVerified, onStart, purpose = 'send', disabled = false }) {
  const t = useT(messages);
  const [stage, setStage] = useState('IDLE');
  const [verificationId, setVerificationId] = useState(null);
  const [otp, setOtp] = useState('');
  const [error, setError] = useState(null);
  const [pending, setPending] = useState(false);

  const start = async () => {
    onStart?.();
    setPending(true);
    setError(null);
    try {
      const challenge = await requestBuyerVerification(groupCode, {
        contactEmail: proof?.contactEmail || undefined,
        contactPhone: proof?.contactPhone || undefined,
      });
      setVerificationId(challenge?.verificationId || null);
      setStage('OTP');
    } catch (err) {
      setError(describeRecipientError(err, t));
    } finally {
      setPending(false);
    }
  };

  const confirm = async () => {
    setPending(true);
    setError(null);
    try {
      const result = await confirmBuyerVerification(groupCode, verificationId, { otp });
      setOtp('');
      setStage('IDLE');
      onVerified(result?.buyerVerificationReference || null);
    } catch (err) {
      setError(describeRecipientError(err, t));
    } finally {
      setPending(false);
    }
  };

  return (
    <div style={{ marginTop: '10px', padding: '12px', background: '#f8fafc', border: '1px solid #dcdfe6' }}>
      {stage === 'IDLE' ? (
        <>
          <p className="muted" style={{ margin: '0 0 8px', fontSize: '13px' }}>
            {t('ticket.verify.intro', { purpose: t(`ticket.purpose.${purpose}`) })}
          </p>
          <button type="button" className="button outline small" onClick={start} disabled={pending || disabled}>
            {pending ? t('ticket.verify.sending') : t('ticket.verify.send')}
          </button>
        </>
      ) : (
        <>
          <label style={{ display: 'block' }}>
            {t('ticket.verify.otpLabel')}
            <input
              inputMode="numeric"
              maxLength={6}
              value={otp}
              onChange={event => setOtp(event.target.value.replace(/\D/g, ''))}
              disabled={pending}
            />
          </label>
          <div style={{ display: 'flex', gap: '8px', marginTop: '8px', flexWrap: 'wrap' }}>
            <button type="button" className="button primary small" onClick={confirm} disabled={pending || otp.length !== 6}>
              {pending ? t('ticket.verify.verifying') : t('ticket.verify.verify')}
            </button>
            <button type="button" className="button outline small" onClick={start} disabled={pending}>
              {t('ticket.verify.resend')}
            </button>
          </div>
        </>
      )}
      <p className="muted" style={{ margin: '8px 0 0', fontSize: '13px' }}>{t('ticket.verify.limitHint')}</p>
      {error && <p role="alert" style={{ color: '#b00', margin: '8px 0 0', fontSize: '13px' }}>{error}</p>}
    </div>
  );
}

const HOURS_24 = 24 * 60 * 60 * 1000;

/**
 * The buyer cancels one ticket (003.3 FR-041/FR-042). Only a hint is computed here: the server decides the 24-hour
 * outcome. Points come back only for a cancellation at least 24 hours before the first session; the booking-time payment
 * is never refunded and the group voucher returns only when every ticket of the group ended validly.
 */
function CancelTicketForm({ ticket, groupCode, authorization, proof, onUpdated, onCancelled, open = false, onOpenChange }) {
  const t = useT(messages);
  const { language } = useLanguage();
  const format = useFormat();
  const [reason, setReason] = useState('');
  const [reference, setReference] = useState(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);
  // FR-042b (2026-11-30): a late cancellation asks once more; null = closed, { points } = open (points null = unknown).
  const [lateConfirm, setLateConfirm] = useState(null);
  const needsVerification = !authorization && !reference;
  const firstStart = (ticket.sessions || []).map(s => new Date(s.scheduledStart).getTime()).filter(Number.isFinite).sort((a, b) => a - b)[0];
  const started = firstStart !== undefined && firstStart <= Date.now();
  const valid = firstStart !== undefined && firstStart - Date.now() >= HOURS_24;

  if (result) {
    return (
      <div role="status" className="wkl-ticket-panel-box is-success">
        <strong>{t('ticket.cancel.done', { code: result.ticketCode || ticket.ticketCode })}</strong>
        <p style={{ margin: '6px 0 0' }}>
          {result.benefitOutcome === 'VALID_CANCELLATION'
            ? t('ticket.cancel.validResult', { points: format.number(String(Math.round(Number(result.pointsReturned || 0)))) })
            : t('ticket.cancel.lateResult')}
          {' '}{nonRefundableNotice(language)}
        </p>
        {(result.voucherRestoration?.restored ?? result.voucherRestored) && <p style={{ margin: '6px 0 0' }}>{t('ticket.cancel.voucherRestored')}</p>}
        {result.voucherRestoration?.reason === 'EXPIRED' && (
          <p style={{ margin: '6px 0 0' }}>{t('ticket.cancel.voucherExpired')}</p>
        )}
      </div>
    );
  }
  if (started || !open) return null;

  const submit = async () => {
    setPending(true);
    setError(null);
    try {
      const outcome = await cancelTicket(ticket.ticketCode, {
        reason,
        buyerVerificationReference: reference || undefined,
        authorization: authorization || undefined,
      });
      setReference(null);
      setResult(outcome || {});
      onCancelled?.(ticket.ticketCode);
      onUpdated?.();
    } catch (err) {
      setReference(null);
      setError(describeRecipientError(err, t, 'ticket.err.cancelFallback'));
    } finally {
      setPending(false);
      setLateConfirm(null);
    }
  };

  // FR-042b: within 24 hours, show what is lost before cancelling. A Member gets the points from the server preview.
  const requestCancel = async () => {
    let points = null;
    let late = !valid;
    if (authorization) {
      try {
        const preview = await previewTicketCancellation(ticket.ticketCode, { authorization });
        const item = preview?.tickets?.[0];
        if (item) {
          late = item.benefitOutcome === 'LATE_CANCELLATION';
          points = Number(item.pointsForfeited || 0);
        }
      } catch {
        // The preview only informs; without it the local 24-hour hint decides.
      }
    }
    if (!late) return submit();
    setLateConfirm({ points });
  };

  return (
    <div style={{ marginTop: '10px', paddingTop: '10px', borderTop: '1px dashed #dcdfe6' }}>
      <p role="note" style={{ margin: '0 0 8px', fontSize: '13px', lineHeight: 1.5 }}>
        {nonRefundableNotice(language)}{' '}
        {valid ? t('ticket.cancel.hintValid') : t('ticket.cancel.hintLate')}
        {' '}{t('ticket.cancel.hintVoucher')}
      </p>
      <label style={{ display: 'block' }}>
        {t('ticket.cancel.reason')}
        <input value={reason} onChange={event => setReason(event.target.value)} maxLength={1000} disabled={pending} />
      </label>
      {needsVerification && <BuyerVerification groupCode={groupCode} proof={proof} onVerified={setReference} purpose="cancel" />}
      <div style={{ display: 'flex', gap: '8px', marginTop: '10px', flexWrap: 'wrap' }}>
        <button type="button" className="button primary small" onClick={requestCancel} disabled={pending || needsVerification || !reason.trim()}>
          {pending ? t('ticket.cancel.cancelling') : t('ticket.cancel.confirm')}
        </button>
        <button type="button" className="button outline small" onClick={() => onOpenChange?.(false)} disabled={pending}>{t('ticket.close')}</button>
      </div>
      {error && <p role="alert" style={{ color: '#b00', marginTop: '8px', fontSize: '13px' }}>{error}</p>}
        <ConfirmDialog
          open={Boolean(lateConfirm)}
          title={t('ticket.cancel.lateTitle')}
          danger
          confirmLabel={t('ticket.cancel.lateConfirm')}
          pending={pending}
          onCancel={() => setLateConfirm(null)}
          onConfirm={submit}
        >
          <p>
            {lateConfirm && lateConfirm.points > 0
              ? t('ticket.cancel.lateBody', { code: ticket.ticketCode, points: format.number(String(lateConfirm.points)) })
              : t('ticket.cancel.lateBodyNoPoints', { code: ticket.ticketCode })}
          </p>
        </ConfirmDialog>
    </div>
  );
}

// The buyer's own change is always an advance change; late arrival is done by Staff at the shop (FR-044b).
const CHANGE_TYPE = 'ADVANCE';

/**
 * The buyer changes the sessions of one ticket (003.3 FR-044, FR-044a, FR-045). The picker lists only the sessions the
 * server says could replace the chosen one, with the exact seats left; the server re-checks everything on confirmation.
 * A Member sends the bearer; a Guest first proves the group with one contact to see the list (no OTP) and with the OTP
 * to commit. A price increase is confirmed first and the call repeats with a new key; a change that only a Manager may
 * allow is queued (202) and reported as sent. A session that has started cannot be changed online (FR-044b): the buyer is
 * told to contact the shop.
 */
const REQUEST_POLL_MS = 20000;

function ChangeScheduleForm({ ticket, groupCode, authorization, proof, onUpdated, open = false, onOpenChange }) {
  const t = useT(messages);
  const { language } = useLanguage();
  const [selection, setSelection] = useState(null);
  const [reference, setReference] = useState(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);
  const [increase, setIncrease] = useState(null);
  const [outcome, setOutcome] = useState(null);
  const [pickerKey, setPickerKey] = useState(0);
  const needsVerification = !authorization && !reference;
  const code = ticket.ticketCode;

  // A queued request is decided by a Manager elsewhere. The buyer Member reads its state from the server: on load (so a
  // reload still shows "waiting") and every REQUEST_POLL_MS while it waits. Guests have no such read; their notice stays local.
  const [decision, setDecision] = useState(null);
  const onUpdatedRef = useRef(onUpdated);
  onUpdatedRef.current = onUpdated;
  const queuedReference = outcome?.queued ? outcome.reference : null;
  useEffect(() => {
    if (!authorization || decision) return undefined;
    let active = true;
    let busy = false;
    const read = async () => {
      if (busy || document.visibilityState === 'hidden') return;
      busy = true;
      try {
        const latest = await getTicketChangeRequestStatus(code, { authorization });
        if (!active || !latest) return;
        if (latest.status === 'PENDING') {
          setOutcome(current => (current?.queued ? current : { queued: true, reference: latest.requestReference }));
        } else if (queuedReference && latest.requestReference === queuedReference) {
          setDecision(latest);
          onUpdatedRef.current?.();
        }
      } catch {
        // The notice keeps what it shows; the next read tries again.
      } finally {
        busy = false;
      }
    };
    read();
    if (!queuedReference) return () => { active = false; };
    const timer = setInterval(read, REQUEST_POLL_MS);
    document.addEventListener('visibilitychange', read);
    return () => { active = false; clearInterval(timer); document.removeEventListener('visibilitychange', read); };
  }, [authorization, code, queuedReference, decision]);

  const loadOptions = useCallback(from => (authorization
    ? getTicketChangeOptions(code, { type: CHANGE_TYPE, fromSessionReferences: from, authorization })
    : lookupTicketChangeOptions(code, {
      contactEmail: proof?.contactEmail || undefined,
      contactPhone: proof?.contactPhone || undefined,
      type: CHANGE_TYPE,
      fromSessionReferences: from,
    })), [code, authorization, proof?.contactEmail, proof?.contactPhone]);

  const submit = async confirmIncrease => {
    if (!selection) return;
    setPending(true);
    setError(null);
    try {
      const result = await changeTicketSessions(code, {
        type: CHANGE_TYPE,
        fromSessionReferences: selection.fromSessionReferences,
        targetSessionReferences: selection.targetSessionReferences,
        confirmIncrease: confirmIncrease || undefined,
        buyerVerificationReference: reference || undefined,
        authorization: authorization || undefined,
      });
      if (result?.confirmIncreaseRequired && !result.applied) {
        // Nothing changed yet and the OTP is not used up: show the amount and ask the buyer to confirm.
        setIncrease(result.priceIncreaseAmount);
        return;
      }
      setIncrease(null);
      setReference(null);
      if (result?.changeRequestReference && !result.applied) {
        setOutcome({ queued: true, reference: result.changeRequestReference });
      } else {
        setOutcome({ queued: false, balanceDue: result?.balanceDue, increase: result?.priceIncreaseAmount });
        onUpdated?.(result);
      }
    } catch (err) {
      if (String(err?.code || '').startsWith('BUYER_VERIFICATION_')) setReference(null);
      setIncrease(null);
      // The pair stopped being sold at that location: re-read the list and clear the choice (FR-059 d).
      if (err?.code === 'PACKAGE_NOT_AVAILABLE_AT_LOCATION') { setSelection(null); setPickerKey(value => value + 1); }
      setError(describeChangeError(err, t));
    } finally {
      setPending(false);
    }
  };

  if (decision) {
    const approved = decision.status === 'APPROVED';
    const title = approved ? t('ticket.change.approved')
      : decision.status === 'REJECTED' ? t('ticket.change.rejected') : t('ticket.change.expired');
    return (
      <div role="status" style={{ marginTop: '10px', padding: '12px', fontSize: '13px', background: approved ? '#f0fdf4' : '#fef2f2', border: approved ? '1px solid #bbf7d0' : '1px solid #fecaca' }}>
        <strong>{title}</strong>
        <p style={{ margin: '6px 0 0' }}>{t('ticket.change.requestCode')} <code>{decision.requestReference}</code>.</p>
        {decision.decisionReason && <p style={{ margin: '6px 0 0' }}>{t('ticket.change.reason')} {decision.decisionReason}</p>}
      </div>
    );
  }

  if (outcome) {
    return (
      <div role="status" style={{ marginTop: '10px', padding: '12px', background: '#f0fdf4', border: '1px solid #bbf7d0', fontSize: '13px' }}>
        {outcome.queued ? (
          <>
            <strong>{t('ticket.change.sent')}</strong>
            <p style={{ margin: '6px 0 0' }}>{t('ticket.change.requestCode')} <code>{outcome.reference}</code>. {t('ticket.change.willEmail')}</p>
          </>
        ) : (
          <>
            <strong>{t('ticket.change.done', { code })}</strong>
            {Number(outcome.increase) > 0 && <p style={{ margin: '6px 0 0' }}>{t('ticket.change.increaseAdded', { amount: vnd(outcome.increase, language) })}</p>}
          </>
        )}
      </div>
    );
  }

  const sessions = ticket.sessions || [];
  const started = sessions.filter(session => new Date(session.scheduledStart).getTime() <= Date.now());
  const branches = [...new Set(started.map(session => session.locationName).filter(Boolean))].join(', ');
  // The group data carries the branch name only (no phone number).
  const contactShop = started.length > 0 && (
    <p role="note" style={{ margin: '10px 0 0', fontSize: '13px', color: '#874d00' }}>
      {t(branches ? 'ticket.change.contactShopAt' : 'ticket.change.contactShop', {
        sessions: started.map(session => session.ordinal).join(', '),
        branch: branches,
      })}
    </p>
  );
  if (started.length > 0 && started.length === sessions.length) return contactShop;

  if (!open) {
    return contactShop || null;
  }

  return (
    <div className="wkl-ticket-panel-box">
      {contactShop}
      <TicketSessionPicker
        key={pickerKey}
        ticketCode={code}
        type={CHANGE_TYPE}
        loadOptions={loadOptions}
        onSelect={next => { setSelection(next); setIncrease(null); if (next) setError(null); }}
        labels={pickerLabels(t, language)}
        preferredLocation={sessions[0] ? { reference: sessions[0].locationReference ?? sessions[0].locationId, name: sessions[0].locationName } : null}
        formatWindow={(start, end) => formatSessionWindow(start, end, language)}
        formatMoney={value => vnd(value, language)}
      />
      {selection?.requiresManager && (
        <p role="note" style={{ margin: '8px 0 0', fontSize: '13px', color: '#874d00' }}>
          {t('ticket.change.needsManagerNote')}
        </p>
      )}
      {selection && needsVerification && (
        <BuyerVerification groupCode={groupCode} proof={proof} onVerified={setReference} purpose="change" />
      )}
      {increase !== null && (
        <div role="status" style={{ marginTop: '8px', padding: '10px 12px', background: '#fff8e1', border: '1px solid #f0d58c', fontSize: '13px' }}>
          {t('ticket.change.increasePrefix')}<strong>{vnd(increase, language)}</strong>{t('ticket.change.increaseSuffix')}
          <div style={{ marginTop: '8px' }}>
            <button type="button" className="button primary small" onClick={() => submit(true)} disabled={pending}>
              {t('ticket.change.agreeIncrease')}
            </button>
          </div>
        </div>
      )}
      <div style={{ display: 'flex', gap: '8px', marginTop: '10px', flexWrap: 'wrap' }}>
        <button
          type="button"
          className="button primary small"
          onClick={() => submit(false)}
          disabled={pending || !selection || needsVerification || increase !== null}
        >
          {pending ? t('ticket.sending') : (selection?.requiresManager ? t('ticket.change.sendRequest') : t('ticket.change.confirm'))}
        </button>
        <button type="button" className="button outline small" onClick={() => onOpenChange?.(false)} disabled={pending}>{t('ticket.close')}</button>
      </div>
      {error && <p role="alert" style={{ color: '#b00', marginTop: '8px', fontSize: '13px' }}>{error}</p>}
    </div>
  );
}

/** A fresh Idempotency-Key for one user action (16–128 characters). */
const newActionKey = () => (typeof crypto !== 'undefined' && crypto.randomUUID
  ? crypto.randomUUID()
  : `act-${Date.now()}-${Math.random().toString(16).slice(2)}-${Math.random().toString(16).slice(2)}`);

/** A lost response (no HTTP status) may be retried with the same key and the same verification reference. */
const isLostResponse = error => error instanceof WorkshopApiError && error.status === 0;

/**
 * Ticket transfer of one ticket (003.1 FR-041b–FR-041h, FR-049 Q2; design/ui-flow.md "Ticket transfer per ticket").
 * With no recipient the buyer holds the ticket and may send it; a send moves the ticket, voids the buyer's QR and
 * counts one online delivery. With a recipient the buyer may resend (same QR, not counted), revoke (new QR, back to
 * the buyer, not counted) or change the recipient (counted). A Guest proves each command with its own OTP reference.
 * The blur check only guides; the server rechecks every command.
 */
function RecipientForm({ ticket, groupCode, authorization, proof, onUpdated, open = false, onOpenChange }) {
  const t = useT(messages);
  const { language } = useLanguage();
  const [emailTouched, setEmailTouched] = useState(false);
  const [recipientEmail, setRecipientEmail] = useState('');
  const [reference, setReference] = useState(null);
  const [pending, setPending] = useState(null);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [checked, setChecked] = useState(null);
  const [confirmRevoke, setConfirmRevoke] = useState(false);
  // One key per user action, kept while the same action is retried after a lost response.
  const keys = useRef({});

  const sent = Boolean(ticket.recipientEmailMasked);
  const changesLeft = ticket.onlineRecipientChangesRemaining;
  const limitReached = changesLeft !== null && changesLeft !== undefined && Number(changesLeft) <= 0;
  const needsVerification = !authorization && !reference;
  const typed = normalizeEmail(recipientEmail);
  const duplicate = checked && checked.email === typed && checked.match !== 'NONE' ? checked.match : null;

  const duplicateMessage = match => {
    if (match === 'CURRENT_RECIPIENT') return t('ticket.recipient.dupCurrent');
    if (match === 'BUYER') return sent ? t('ticket.recipient.dupBuyerSent') : t('ticket.recipient.dupBuyer');
    return null;
  };

  const keyFor = (action, content = '') => {
    const kept = keys.current[action];
    if (kept && kept.content === content) return kept.key;
    const key = newActionKey();
    keys.current[action] = { key, content };
    return key;
  };

  const check = async () => {
    setEmailTouched(true);
    if (!isValidEmail(recipientEmail)) return;
    const email = typed;
    try {
      const result = await checkTicketRecipient(ticket.ticketCode, {
        recipientEmail: email,
        contactEmail: authorization ? undefined : proof?.contactEmail || undefined,
        contactPhone: authorization ? undefined : proof?.contactPhone || undefined,
        authorization: authorization || undefined,
      });
      if (result?.match) setChecked({ email, match: result.match });
    } catch {
      // A 429 or a network error does not block: the server rechecks on PUT.
    }
  };

  const run = async (action, content, call, onDone) => {
    setPending(action);
    setError(null);
    setSuccess(null);
    try {
      const result = await call(keyFor(action, content));
      delete keys.current[action];
      // The reference is single-use: the next command needs a new verification.
      setReference(null);
      onDone(result);
    } catch (err) {
      if (!isLostResponse(err)) {
        delete keys.current[action];
        setReference(null);
      }
      if (err?.code === 'RECIPIENT_UNCHANGED') {
        // Shown once, as the duplicate hint under the field (same text as the blur check).
        setChecked({ email: typed, match: sent ? 'CURRENT_RECIPIENT' : 'BUYER' });
      } else if (err?.code === 'RECIPIENT_IS_BUYER') {
        setChecked({ email: typed, match: 'BUYER' });
      } else if (err?.code === 'RECIPIENT_RESEND_TOO_SOON') {
        setError(describeRecipientError(err, t));
      } else if (err?.code === 'TICKET_RECIPIENT_NOT_SET') {
        setError(t('ticket.err.TICKET_RECIPIENT_NOT_SET'));
        onUpdated?.('reload');
      } else {
        setError(describeRecipientError(err, t));
      }
    } finally {
      setPending(null);
      setConfirmRevoke(false);
    }
  };

  const send = () => run('send', typed, idempotencyKey => changeTicketRecipient(ticket.ticketCode, {
    recipientEmail: typed,
    buyerVerificationReference: reference || undefined,
    authorization: authorization || undefined,
    idempotencyKey,
  }), updated => {
    setSuccess(t('ticket.recipient.sent'));
    setRecipientEmail('');
    setChecked(null);
    onUpdated?.('send', updated);
  });

  const resend = () => run('resend', '', idempotencyKey => resendTicketRecipient(ticket.ticketCode, {
    buyerVerificationReference: reference || undefined,
    authorization: authorization || undefined,
    idempotencyKey,
  }), () => setSuccess(t('ticket.recipient.resent', { email: ticket.recipientEmailMasked })));

  const revoke = () => run('revoke', '', idempotencyKey => revokeTicketRecipient(ticket.ticketCode, {
    buyerVerificationReference: reference || undefined,
    authorization: authorization || undefined,
    idempotencyKey,
  }), updated => {
    setSuccess(t('ticket.recipient.revoked'));
    onUpdated?.('revoke', updated);
  });

  if (!open) {
    return null;
  }

  const busy = pending !== null;
  const countLine = changesLeft !== null && changesLeft !== undefined && !limitReached
    ? t('ticket.recipient.countLeft', { count: changesLeft }) : null;

  return (
    <div className="wkl-ticket-panel-box">
      {sent ? (
        <p style={{ margin: '0 0 8px', fontSize: '13px' }}>
          {t('ticket.recipient.sentTo', { email: ticket.recipientEmailMasked })}
          {countLine ? ` ${countLine}` : ''}
        </p>
      ) : (
        <p role="note" style={{ margin: '0 0 8px', fontSize: '13px', lineHeight: 1.5 }}>
          {t('ticket.recipient.transferNote')}{countLine ? ` ${countLine}` : ''}
        </p>
      )}

      {needsVerification && (
        <BuyerVerification
          groupCode={groupCode}
          proof={proof}
          onVerified={setReference}
          onStart={() => setSuccess(null)}
          purpose={sent ? 'manage' : 'send'}
          disabled={Boolean(duplicate)}
        />
      )}

      {sent && (
        <div style={{ display: 'flex', gap: '8px', marginTop: '10px', flexWrap: 'wrap' }}>
          <button type="button" className="button outline small" onClick={resend} disabled={busy || needsVerification}>
            {pending === 'resend' ? t('ticket.sending') : t('ticket.recipient.resend')}
          </button>
          <button type="button" className="button outline small" onClick={() => setConfirmRevoke(true)} disabled={busy || confirmRevoke}>
            {t('ticket.recipient.revoke')}
          </button>
        </div>
      )}
      {sent && <p className="muted" style={{ margin: '6px 0 0', fontSize: '13px' }}>{t('ticket.recipient.resendHint')}</p>}

      {sent && confirmRevoke && (
        <div role="alertdialog" aria-label={t('ticket.recipient.revoke')} style={{ marginTop: '10px', padding: '12px', background: '#fff8e1', border: '1px solid #f0d58c', fontSize: '13px' }}>
          <p style={{ margin: 0 }}>{t('ticket.recipient.revokeConfirmText', { email: ticket.recipientEmailMasked })}</p>
          {needsVerification && <p className="muted" style={{ margin: '6px 0 0' }}>{t('ticket.recipient.verifyFirst')}</p>}
          <div style={{ display: 'flex', gap: '8px', marginTop: '8px', flexWrap: 'wrap' }}>
            <button type="button" className="button primary small" onClick={revoke} disabled={busy || needsVerification}>
              {pending === 'revoke' ? t('ticket.sending') : t('ticket.recipient.revokeConfirm')}
            </button>
            <button type="button" className="button outline small" onClick={() => setConfirmRevoke(false)} disabled={busy}>
              {t('ticket.recipient.revokeCancel')}
            </button>
          </div>
        </div>
      )}

      <div style={{ marginTop: '10px' }}>
        <label style={{ display: 'block' }}>
          {sent ? t('ticket.recipient.newEmail') : t('ticket.recipient.email')}
          <input
            type="email"
            value={recipientEmail}
            onChange={event => { setRecipientEmail(event.target.value); setSuccess(null); setError(null); }}
            onBlur={check}
            disabled={busy || limitReached}
          />
        </label>
        {emailTouched && recipientEmail.trim() && !isValidEmail(recipientEmail) && (
          <p role="alert" style={{ color: '#b00', margin: '6px 0 0', fontSize: '13px' }}>{emailError(language)}</p>
        )}
        {duplicate && <p role="alert" style={{ color: '#b00', margin: '6px 0 0', fontSize: '13px' }}>{duplicateMessage(duplicate)}</p>}
        {limitReached && (
          <p role="note" style={{ color: '#874d00', margin: '6px 0 0', fontSize: '13px' }}>{t('ticket.recipient.limitReached')}</p>
        )}
      </div>

      <div style={{ display: 'flex', gap: '8px', marginTop: '10px', flexWrap: 'wrap' }}>
        <button
          type="button"
          className="button primary small"
          onClick={send}
          disabled={busy || limitReached || needsVerification || Boolean(duplicate) || !isValidEmail(recipientEmail)}
        >
          {pending === 'send' ? t('ticket.sending') : (sent ? t('ticket.recipient.change') : t('ticket.recipient.send'))}
        </button>
        <button type="button" className="button outline small" onClick={() => { onOpenChange?.(false); setSuccess(null); setError(null); setConfirmRevoke(false); }} disabled={busy}>
          {t('ticket.close')}
        </button>
      </div>
      {success && <p role="status" style={{ color: '#0b5c34', marginTop: '8px', fontSize: '13px' }}>{success}</p>}
      {error && <p role="alert" style={{ color: '#b00', marginTop: '8px', fontSize: '13px' }}>{error}</p>}
    </div>
  );
}

/**
 * Every ticket booking of a group with its own facts (003.1 FR-042, FR-049): status, price, amount collected at
 * booking, balance left at checkout, collection kind, masked recipient, attendance and — for the buyer only — the QR
 * reference. An action on one ticket never touches another ticket of the group (FR-030).
 */
function ticketStatusTone(ticket, noShow) {
  if (noShow) return 'bad';
  const att = ticket.attendanceStatus;
  if (att === 'ATTENDED' || att === 'COMPLETED') return 'done';
  const st = ticket.ticketStatus;
  if (st === 'CONFIRMED') return 'ok';
  if (st === 'COMPLETED') return 'done';
  if (st === 'PENDING_PAYMENT' || st === 'HOLDING') return 'warn';
  return 'bad';
}

function formatTicketSessionStart(startIso, language) {
  const start = new Date(startIso);
  if (Number.isNaN(start.getTime())) return String(startIso || '');
  const pad = n => String(n).padStart(2, '0');
  const hh = pad(start.getHours());
  const min = pad(start.getMinutes());
  const dd = pad(start.getDate());
  const mm = pad(start.getMonth() + 1);
  const yyyy = start.getFullYear();
  if (language === 'en') {
    const weekday = start.toLocaleDateString('en-US', { weekday: 'short' });
    return `${hh}:${min} - ${weekday}, ${dd}/${mm}/${yyyy}`;
  }
  const dayNames = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
  const weekday = dayNames[start.getDay()];
  return `${hh}:${min} - ${weekday}, ${dd}/${mm}/${yyyy}`;
}

function shortTicketCode(ticketCode) {
  const raw = String(ticketCode || '').trim();
  const match = raw.match(/(L\d+-.+)$/);
  return match ? match[1] : raw;
}

function isDepositTicket(ticket, group) {
  return ticket?.collectionKind === 'DEPOSIT' || group?.paymentMode === 'DEPOSIT';
}

/** The folio still holds only the deposit: nothing was paid after booking and something is left to pay. */
function onlyDepositPaid(ticket, group) {
  return isDepositTicket(ticket, group)
    && Number(ticket.currentPaidVnd) <= Number(ticket.collectedAtBookingVnd)
    && (ticket.ticketStatus === 'CANCELLED' || Number(ticket.currentBalanceDueVnd) > 0);
}

export function GroupTicketList({ group, authorization, proof, onTicketUpdated, allowRecipientChange = true, allowCancel = true, allowChange = allowCancel, renderTicketAction }) {
  const t = useT(messages);
  const { language } = useLanguage();
  // BUG-E2E-0053: a recipient command's own TicketRecipient answer redraws its ticket until the next successful group
  // read (a new `group`), so a failed or rate-limited reload never leaves the old recipient on the card.
  const [patches, setPatches] = useState({});
  const [activeActions, setActiveActions] = useState({});
  // Tickets cancelled on this screen: their result notice stays after the group is read again.
  const [cancelledCodes, setCancelledCodes] = useState({});
  useEffect(() => { setPatches({}); }, [group]);
  // The page reads the group again by itself; only another group closes a form the buyer is filling in.
  useEffect(() => { setActiveActions({}); setCancelledCodes({}); }, [group?.groupCode]);
  const toggleAction = (ticketCode, actionKey) => {
    setActiveActions(prev => ({ ...prev, [ticketCode]: prev[ticketCode] === actionKey ? null : actionKey }));
  };
  const setActionOpen = (ticketCode, actionKey, nextOpen) => {
    setActiveActions(prev => {
      if (nextOpen) return { ...prev, [ticketCode]: actionKey };
      if (prev[ticketCode] === actionKey) return { ...prev, [ticketCode]: null };
      return prev;
    });
  };
  const onRecipientUpdated = (action, updated) => {
    if (updated?.ticketCode) {
      setPatches(prev => ({
        ...prev,
        [updated.ticketCode]: {
          ...prev[updated.ticketCode],
          recipient: true,
          recipientEmailMasked: updated.recipientEmailMasked || null,
          onlineRecipientChangesRemaining: updated.onlineRecipientChangesRemaining,
          // The answer carries no QR: back with the buyer, the new QR comes only from the next group read.
          qrPending: !updated.recipientEmailMasked,
        },
      }));
    }
    // A Guest's group read counts against the lookup limit: after a send or change the answer is enough.
    if (authorization || action === 'revoke' || !updated?.ticketCode) onTicketUpdated?.(updated);
  };
  // A cancellation answer marks its ticket cancelled until the next successful group read, so a failed or rate-limited
  // reload (a Guest read counts against the lookup limit) never leaves recipient or change actions on a cancelled ticket.
  const onTicketCancelled = ticketCode => {
    setPatches(prev => ({ ...prev, [ticketCode]: { ...prev[ticketCode], cancelledHere: true } }));
    setCancelledCodes(prev => ({ ...prev, [ticketCode]: true }));
  };
  const tickets = (group?.tickets || []).map(ticket => {
    const patch = patches[ticket.ticketCode];
    if (!patch) return ticket;
    const cancelled = patch.cancelledHere ? { ticketStatus: 'CANCELLED', cancelledHere: true } : {};
    if (!patch.recipient) return { ...ticket, ...cancelled };
    return {
      ...ticket,
      ...cancelled,
      recipientEmailMasked: patch.recipientEmailMasked,
      onlineRecipientChangesRemaining: patch.onlineRecipientChangesRemaining,
      qrReference: patch.recipientEmailMasked || patch.qrPending ? null : ticket.qrReference,
      qrPending: patch.qrPending,
    };
  });
  if (tickets.length === 0) {
    return <p className="muted">{t('ticket.list.empty')}</p>;
  }

  return (
    <div className="group-tickets wkl-ticket-grid">
      {tickets.map(ticket => {
        const attendance = ticketAttendanceLabel(ticket, language);
        const noShow = isTicketNoShow(ticket);
        const tone = ticketStatusTone(ticket, noShow);
        const isPaid = group.groupStatus === 'CONFIRMED'
          || group.groupStatus === 'COMPLETED'
          || ticket.ticketStatus === 'CONFIRMED'
          || ticket.ticketStatus === 'COMPLETED'
          || hasCurrentMoney(ticket);
        return (
          <article key={ticket.ticketCode} className="wkl-ticket-card">
            {/* div 1: H2 short ticket code (L0-...) + status badge, full code below */}
            <div className="wkl-ticket-head">
              <div className="wkl-ticket-head-row">
                <h2 className="wkl-ticket-title">{t('ticket.shortHeading', { shortCode: shortTicketCode(ticket.ticketCode) })}</h2>
                <span className={`status wkl-ticket-status is-${tone}`}>
                  {attendance || ticketStatusLabel(ticket.ticketStatus, language) || ticket.ticketStatus}
                </span>
              </div>
              <h4 className="wkl-ticket-fullcode">{ticket.ticketCode}</h4>
            </div>

            {/* div 2: H2 package name (no "Gói:" prefix, no person ordinal); H3 location line (if any); H3 time, weekday, date */}
            <div className="wkl-ticket-info">
              <h2 className="wkl-ticket-package">
                {ticket.packageName || t('ticket.package', { id: ticket.packageId })}
              </h2>
              {Array.isArray(ticket.sessions) && ticket.sessions.length > 0 && (
                <div className="wkl-ticket-sessions">
                  {ticket.sessions.map(session => (
                    <React.Fragment key={session.sessionReference}>
                      {session.locationName && (
                        <h3 className="wkl-ticket-location-line">{session.locationName}</h3>
                      )}
                      <h3 className="wkl-ticket-session-line">
                        {formatTicketSessionStart(session.scheduledStart, language)}
                      </h3>
                    </React.Fragment>
                  ))}
                </div>
              )}
            </div>

            {/* div 3: Line 1 Giá vé; Line 2 Đã cọc / Đã thanh toán; Line 3 Còn trả (+ Dịch vụ thêm when > 0) */}
            <dl className="wkl-ticket-money">
              {!isPaid ? (
                <>
                  <dt>{t('ticket.price')}</dt><dd>{vnd(ticket.finalPriceVnd, language)}</dd>
                </>
              ) : hasCurrentMoney(ticket) ? (
                <>
                  <dt>{t('ticket.price')}</dt><dd>{vnd(ticket.finalPriceVnd, language)}</dd>
                  {Number(ticket.currentAddOnVnd) > 0 && (
                    <><dt>{t('ticket.addOn')}</dt><dd>{vnd(ticket.currentAddOnVnd, language)}</dd></>
                  )}
                  <dt>{onlyDepositPaid(ticket, group) ? t('ticket.deposited') : t('ticket.paidSoFar')}</dt><dd>{vnd(ticket.currentPaidVnd, language)}</dd>
                  <dt>{t('ticket.remaining')}</dt><dd>{ticket.ticketStatus === 'CANCELLED' ? t('ticket.notCollected') : vnd(ticket.currentBalanceDueVnd, language)}</dd>
                </>
              ) : (
                <>
                  <dt>{t('ticket.price')}</dt><dd>{vnd(ticket.finalPriceVnd, language)}</dd>
                  <dt>{isDepositTicket(ticket, group) ? t('ticket.deposited') : t('ticket.paidAtBooking')}</dt><dd>{vnd(ticket.collectedAtBookingVnd, language)}</dd>
                  <dt>{t('ticket.remaining')}</dt><dd>{ticket.ticketStatus === 'CANCELLED' ? t('ticket.notCollected') : vnd(ticket.remainingVnd, language)}</dd>
                </>
              )}
            </dl>

            {isPaid && (
              <p className="muted" style={{ margin: '8px 0 0', fontSize: '12px' }}>
                {t('ticket.recipientLabel')} {ticket.recipientEmailMasked || t('ticket.recipientBuyer')}
              </p>
            )}

            {ticket.qrReference && <TicketQrCode value={ticket.qrReference} ticketCode={ticket.ticketCode} />}
            {ticket.qrPending && (
              <p role="note" style={{ margin: '8px 0 0', fontSize: '12px', color: '#874d00' }}>{t('ticket.qrPending')}</p>
            )}

            {noShow && (
              <p role="note" style={{ margin: '8px 0 0', fontSize: '12px', color: '#874d00' }}>{ticketNoShowNote(language)}</p>
            )}

            {ticket.mlandRemedyPending && (
              <p role="note" style={{ margin: '10px 0 0', padding: '10px 12px', background: '#fff8e1', border: '1px solid #f0d58c', fontSize: '13px' }}>
                {t('ticket.remedyNote')}{' '}
                <a className="text-link" href={`/workshop-tickets/${encodeURIComponent(ticket.ticketCode)}/remedy`}>{t('ticket.remedyLink')}</a>
              </p>
            )}

            {(ticket.ticketStatus === 'CONFIRMED' || ticket.ticketStatus === 'COMPLETED') && (
              <p style={{ margin: '10px 0 0' }}>
                {/* rel="opener" (same site) gives the new tab a copy of sessionStorage, so a Guest is not asked for the contact again. */}
                <a className="text-link" href={`/workshop-tickets/${encodeURIComponent(ticket.ticketCode)}/folio`} target="_blank" rel="opener" onClick={() => saveGuestContact(group.groupCode, proof)}>{t('ticket.folioLink')}</a>
              </p>
            )}

            {(() => {
              const sessions = ticket.sessions || [];
              const firstStart = sessions.map(s => new Date(s.scheduledStart).getTime()).filter(Number.isFinite).sort((a, b) => a - b)[0];
              const cancelStarted = firstStart !== undefined && firstStart <= Date.now();
              const startedSessionsCount = sessions.filter(s => new Date(s.scheduledStart).getTime() <= Date.now()).length;
              const allSessionsStarted = startedSessionsCount > 0 && startedSessionsCount === sessions.length;
              const showChangeBtn = allowChange && ticket.ticketStatus === 'CONFIRMED' && !noShow && !ticket.attendanceStatus && !allSessionsStarted;
              const showCancelBtn = allowCancel && ticket.ticketStatus === 'CONFIRMED' && !ticket.cancelledHere && !noShow && !ticket.attendanceStatus && !cancelStarted;
              const showRecipientBtn = allowRecipientChange && ticket.ticketStatus === 'CONFIRMED' && !noShow && !ticket.attendanceStatus;
              const remedyPending = Boolean(ticket.mlandRemedyPending);
              const activeAction = remedyPending ? null : (activeActions[ticket.ticketCode] || null);
              const reviewNode = renderTicketAction ? renderTicketAction(ticket) : null;
              return (
                <>
                  {/* div 8: action button grid (max 3 per row, left-to-right, top-to-bottom); disabled when remedy is pending */}
                  {(showChangeBtn || showCancelBtn || showRecipientBtn) && (
                    <div className="wkl-ticket-actions">
                      {showChangeBtn && (
                        <button
                          type="button"
                          className={`button outline small wkl-ticket-action-btn${activeAction === 'change' ? ' is-active' : ''}`}
                          aria-expanded={activeAction === 'change'}
                          disabled={remedyPending}
                          onClick={() => toggleAction(ticket.ticketCode, 'change')}
                        >
                          {t('ticket.change.open')}
                        </button>
                      )}
                      {showCancelBtn && (
                        <button
                          type="button"
                          className={`button outline small wkl-ticket-action-btn${activeAction === 'cancel' ? ' is-active' : ''}`}
                          aria-expanded={activeAction === 'cancel'}
                          disabled={remedyPending}
                          onClick={() => toggleAction(ticket.ticketCode, 'cancel')}
                        >
                          {t('ticket.cancel.open')}
                        </button>
                      )}
                      {showRecipientBtn && (
                        <button
                          type="button"
                          className={`button outline small wkl-ticket-action-btn${activeAction === 'recipient' ? ' is-active' : ''}`}
                          aria-expanded={activeAction === 'recipient'}
                          disabled={remedyPending}
                          onClick={() => toggleAction(ticket.ticketCode, 'recipient')}
                        >
                          {ticket.recipientEmailMasked ? t('ticket.recipient.manage') : t('ticket.recipient.open')}
                        </button>
                      )}
                    </div>
                  )}

                  {/* div 8.5: expandable full-width panel inside ticket card (at most 1 active form) */}
                  <div className="wkl-ticket-action-panel">
                    {allowChange && ticket.ticketStatus === 'CONFIRMED' && !noShow && !ticket.attendanceStatus && (
                      <ChangeScheduleForm
                        ticket={ticket}
                        groupCode={group.groupCode}
                        authorization={authorization}
                        proof={proof}
                        onUpdated={onTicketUpdated}
                        open={activeAction === 'change'}
                        onOpenChange={next => setActionOpen(ticket.ticketCode, 'change', next)}
                      />
                    )}

                    {allowCancel && (ticket.ticketStatus === 'CONFIRMED' || cancelledCodes[ticket.ticketCode]) && !noShow && !ticket.attendanceStatus && (
                      <CancelTicketForm
                        ticket={ticket}
                        groupCode={group.groupCode}
                        authorization={authorization}
                        proof={proof}
                        onUpdated={onTicketUpdated}
                        onCancelled={onTicketCancelled}
                        open={activeAction === 'cancel'}
                        onOpenChange={next => setActionOpen(ticket.ticketCode, 'cancel', next)}
                      />
                    )}

                    {allowRecipientChange && ticket.ticketStatus === 'CONFIRMED' && !noShow && !ticket.attendanceStatus && (
                      <RecipientForm
                        ticket={ticket}
                        groupCode={group.groupCode}
                        authorization={authorization}
                        proof={proof}
                        onUpdated={onRecipientUpdated}
                        open={activeAction === 'recipient'}
                        onOpenChange={next => setActionOpen(ticket.ticketCode, 'recipient', next)}
                      />
                    )}
                  </div>

                  {/* div 9: dedicated review workshop action slot */}
                  {reviewNode ? (
                    <div className="wkl-ticket-review-slot">
                      {reviewNode}
                    </div>
                  ) : null}
                </>
              );
            })()}
          </article>
        );
      })}
    </div>
  );
}
