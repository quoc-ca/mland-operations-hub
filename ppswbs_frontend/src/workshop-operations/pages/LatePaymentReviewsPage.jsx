import React, { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../shared/auth/AuthProvider';
import { useEnumLabel, useFormat, useT } from '../../shared/i18n/I18nProvider';
import { sharedMessages } from '../../shared/ui/messages';
import { messages } from '../messages';
import { useRole } from '../../shared/auth/useRole';
import { bearer } from '../../shared/auth/bearer';
import { ConfirmDialog, ErrorNotice, Loading, useCommand } from '../../shared/ui/components';
import { OperationsAuthWorkspace } from '../../shared/ui/OperationsAuthWorkspace';
import { decideLatePaymentReview, listLatePaymentReviews } from '../../api/workshops';
import '../../shared/ui/workspace.css';
import '../workshop-operations.css';

// Standardized decision reasons (003.1 FR-040a decisions need a reason).
const REASONS = [
  { code: 'PROVIDER_CONFIRMED_LATE_DEPOSIT' },
  { code: 'CUSTOMER_PRESENTED_RECEIPT' },
  { code: 'DISPUTE_ESCALATION_FINANCE' },
  { code: 'OTHER_REQUIRES_NOTE' },
];

/** Manager queue of late payments waiting for a decision (003.1 FR-040a); the backend decides who may read or decide. */
export default function LatePaymentReviewsPage() {
  const t = useT(messages);
  const ts = useT(sharedMessages);
  const fmt = useFormat();
  const conditionLabel = useEnumLabel(messages, 'lateCondition');
  const { status, getIdToken } = useAuth();
  const role = useRole();
  const command = useCommand();
  const [reviews, setReviews] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  // The decision being confirmed ({ review, decision }) with its own reason: every review and decision asks again.
  const [deciding, setDeciding] = useState(null);
  const [reasonCode, setReasonCode] = useState(REASONS[0].code);
  const [note, setNote] = useState('');
  const [noteError, setNoteError] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setReviews(await listLatePaymentReviews({ status: 'PENDING_MANAGER', authorization: await bearer(getIdToken) }));
    } catch (e) {
      setReviews(null);
      setError(e?.detail || e?.message || t('late.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [getIdToken]);

  useEffect(() => {
    if (status === 'signed-in' && role === 'MANAGER') load();
  }, [status, role, load]);

  if (status === 'loading') return <Loading />;
  if (status !== 'signed-in') {
    return <OperationsAuthWorkspace topline={t('topline.operations')} message={t('late.signIn')} />;
  }

  const noteMissing = reasonCode === 'OTHER_REQUIRES_NOTE' && !note.trim();
  const openDecision = (review, decision) => {
    setMessage('');
    setReasonCode(REASONS[0].code);
    setNote('');
    setNoteError(false);
    setDeciding({ review, decision });
  };
  const fullReason = () => (reasonCode === 'OTHER_REQUIRES_NOTE' ? note.trim()
    : (note.trim() ? `${reasonCode}: ${note.trim()}` : reasonCode));

  async function decide(review, decision) {
    setMessage('');
    setDeciding(null);
    const result = await command.run(async key => decideLatePaymentReview(review.groupCode, review.reviewId, {
      decision, reason: fullReason(), authorization: await bearer(getIdToken), idempotencyKey: key,
    }));
    if (result.ok) {
      setMessage(decision === 'CONFIRM' ? t('late.confirmed') : t('late.refundOpened'));
      load();
    }
  }

  return <div className="wsp-workspace"><main className="wsp-main">
    <div className="wsp-topline">{t('topline.latePayments')} <span>· {t('authorized')}</span></div>
    <header className="wsp-page-heading">
      <div>
        <p className="muted">
          {t('late.intro')}
        </p>
      </div>
    </header>
    <article className="wsp-panel">
      {loading && !reviews && <Loading />}
      {message && <p role="status">{message}</p>}
      <ErrorNotice error={command.error} messages={messages} onRetry={command.retry} onReload={load} />
      {error && (
        <>
          <p role="alert" style={{ color: '#b00' }}>{error}</p>
          <div className="ops-actions">
            <button className="button outline" disabled={loading} onClick={load}>{loading ? ts('loading') : t('late.reload')}</button>
          </div>
        </>
      )}
      {Array.isArray(reviews) && reviews.length === 0 && (
        <p className="muted">{t('late.empty')}</p>
      )}
      {Array.isArray(reviews) && reviews.length > 0 && (
        <ul style={{ listStyle: 'none', margin: '12px 0 0', padding: 0, display: 'grid', gap: '10px' }}>
          {reviews.map(review => (
            <li key={review.reviewId} style={{ border: '1px solid #dcdfe6', padding: '12px' }}>
              <strong>{review.groupCode}</strong>
              <p className="muted" style={{ margin: '4px 0', fontSize: '13px' }}>
                {t('late.amount', { amount: fmt.money(review.amount) })} · {t('late.failedConditions', { list: (review.failedConditions || []).map(conditionLabel).join(', ') || '—' })}
                {review.resultDueAt ? ` · ${t('late.due', { time: fmt.dateTime(review.resultDueAt) })}` : ''}
              </p>
              <p className="muted" style={{ margin: '4px 0', fontSize: '13px' }}>
                {review.arrivedAt ? t('late.arrived', { time: fmt.dateTime(review.arrivedAt) }) : ''}
                {review.arrivedAt && review.earliestSessionAt ? ' · ' : ''}
                {review.earliestSessionAt ? t('late.sessionAt', { time: fmt.dateTime(review.earliestSessionAt) }) : ''}
              </p>
              {!review.confirmAllowed && <p className="muted small" role="note">{t('late.confirmBlocked')}</p>}
              <div className="ops-actions">
                <button className="button outline" disabled={command.pending || !review.confirmAllowed}
                  onClick={() => openDecision(review, 'CONFIRM')}>{t('late.confirm')}</button>
                <button className="button warning" disabled={command.pending}
                  onClick={() => openDecision(review, 'REFUND')}>{t('late.refund')}</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </article>
    <ConfirmDialog
      open={Boolean(deciding)}
      title={deciding?.decision === 'CONFIRM' ? t('late.dialog.confirmTitle') : t('late.dialog.refundTitle')}
      confirmLabel={deciding?.decision === 'CONFIRM' ? t('late.confirm') : t('late.refund')}
      danger={deciding?.decision === 'REFUND'}
      pending={command.pending}
      onCancel={() => setDeciding(null)}
      onConfirm={() => {
        if (noteMissing) { setNoteError(true); return; }
        decide(deciding.review, deciding.decision);
      }}
    >
      {deciding && (
        <>
          <p>{t('late.dialog.body', { group: deciding.review.groupCode, amount: fmt.money(deciding.review.amount) })}</p>
          <div className="wsp-form-grid" style={{ marginBottom: '12px' }}>
            <label className="full-width">
              {t('late.reasonLabel')}
              <select value={reasonCode} onChange={e => { setReasonCode(e.target.value); setNoteError(false); }}>
                {REASONS.map(r => <option key={r.code} value={r.code}>{t(`late.reason.${r.code}`)}</option>)}
              </select>
            </label>
            <label className="full-width">
              {t('late.noteLabel', { mark: reasonCode === 'OTHER_REQUIRES_NOTE' ? '*' : t('late.noteOptional') })}
              <textarea value={note} onChange={e => { setNote(e.target.value); setNoteError(false); }} />
            </label>
          </div>
          {noteError && <p role="alert" style={{ color: '#b00' }}>{t('late.dialog.noteRequired')}</p>}
        </>
      )}
    </ConfirmDialog>
  </main></div>;
}
