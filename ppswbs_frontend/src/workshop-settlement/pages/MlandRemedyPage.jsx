import React, { useState } from 'react';
import { useParams } from 'react-router';
import { useAuth } from '../../shared/auth/AuthProvider';
import { useRole } from '../../shared/auth/useRole';
import { useHttp } from '../../shared/api/useHttp';
import { ConfirmDialog, Loading, SuccessNotice, useCommand, useResource } from '../../shared/ui/components';
import { createSettlementApi } from '../api/settlementApi';
import { CustomerPage } from '../OpsPage';
import { useFormat, useLanguage, useT } from '../../shared/i18n/I18nProvider';
import { SessionCalendarPicker } from '../../shared/ui/SessionCalendarPicker';
import { sharedMessages } from '../../shared/ui/messages';
import { messages } from '../messages';
import { BuyerProof, ProblemNotice, VoucherNotRestoredNotice } from '../ui';

const REFUND_TEXT = { REFUNDED: 'mr.outcomeRefunded', NOT_REQUIRED: 'mr.outcomeNoRefund' };
// The text of each refusal is mr.problem.<CODE>.
const KNOWN_CODES = ['REPLACEMENT_SESSION_UNAVAILABLE', 'REPLACEMENT_SESSION_NOT_OFFERED', 'ANSWER_DEADLINE_EXPIRED'];

/**
 * Buyer answer to an Mland cancellation (FR-043): move to one offered equivalent session or take a refund. A Member is
 * proven by the sign-in; a Guest verifies with a code sent to the booking's contact. Only the buyer can answer, and the
 * offer carries no money; a refund goes to the bank account the buyer gives later through the emailed link.
 */
export default function MlandRemedyPage() {
  const t = useT(messages);
  const { language } = useLanguage();
  const tShared = useT(sharedMessages);
  const fmt = useFormat();
  const { ticketCode } = useParams();
  const { status } = useAuth();
  const role = useRole();
  const authenticated = status === 'signed-in';
  const member = authenticated && role === 'MEMBER';
  const operator = authenticated && (role === 'STAFF' || role === 'MANAGER');
  const opts = { auth: authenticated };
  // FR-043: Staff or a Manager answers for the buyer at the counter, so the wording names the buyer, not "me".
  const forBuyer = (key) => (operator ? `${key}Staff` : key);
  const api = createSettlementApi(useHttp());
  const [mode, setMode] = useState('REFUND'); // 'REFUND' | 'REPLACE'
  const [choice, setChoice] = useState('');
  const [proof, setProof] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState('');
  const [place, setPlace] = useState('');
  const command = useCommand();
  const offer = useResource(() => (status === 'loading' ? Promise.resolve(null) : api.getMlandRemedy(ticketCode, opts)), [ticketCode, status]);

  if (status === 'loading' || offer.loading) return <CustomerPage title={t('mr.titleTicket')}><Loading /></CustomerPage>;
  const data = offer.data;
  if (offer.error || !data) {
    return (
      <CustomerPage title={t('mr.titleTicket')}>
        {offer.error?.status === 404 || offer.error?.status === 403
          ? <div className="notice error" role="alert"><p>{t('mr.notFound')}</p></div>
          : <ProblemNotice error={offer.error} onRetry={offer.reload} onReload={offer.reload} />}
      </CustomerPage>
    );
  }

  const pending = data.outcome === 'PENDING_ANSWER';
  const selectable = (data.offeredSessions || []).filter(session => session.selectable);
  const places = [...new Set(selectable.map(session => session.locationName).filter(Boolean))];
  // Default to the first available branch so every Time x Date matrix cell holds a single dot.
  const activePlace = places.includes(place) ? place : (places[0] || '');
  // A session without a location name (an old offer) belongs to no branch, so every branch keeps it choosable.
  const shown = selectable.filter(session => !activePlace || !session.locationName || session.locationName === activePlace);
  // A choice the location filter hides is no longer the visible answer.
  const changePlace = value => { setPlace(value); setChoice(''); };
  const refund = mode === 'REFUND';
  const chosenLocation = refund ? null : (data.offeredSessions || []).find(session => session.sessionReference === choice)?.locationName;
  const canSend = pending && (refund || Boolean(choice)) && (member || ((operator || !authenticated) && proof));

  const send = async () => {
    const body = refund ? { answer: 'REFUND' } : { answer: 'ACCEPT_REPLACEMENT', replacementSessionReference: choice };
    if (proof) body.buyerVerificationReference = proof;
    const out = await command.run(key => api.answerMlandRemedy(ticketCode, body, key, opts));
    if (out.ok) { setConfirming(false); setProof(null); setMessage(t(refund ? 'mr.msg.refund' : 'mr.msg.moved')); offer.reload(); }
    else setConfirming(false);
  };

  const error = command.error;
  const known = error && KNOWN_CODES.includes(error.code) ? t(`mr.problem.${error.code}`) : '';
  return (
    <CustomerPage title={t('mr.titleCancelled')} intro={t(forBuyer('mr.intro'))}>
      <SuccessNotice>{message}</SuccessNotice>
      {known ? <div className="notice error" role="alert"><p>{known}</p></div> : <ProblemNotice error={error} onRetry={command.retry} onReload={offer.reload} />}
      <section className="wsp-panel">
        <p>{t('mr.ticket', { code: data.ticketCode })}</p>
        {pending ? <p>{t('mr.answerBefore')}<strong>{fmt.dateTime(data.answerDeadlineAt)}</strong>{t('mr.answerAfter')}</p>
          : <p role="status">{t(data.outcome === 'MOVED' ? 'mr.outcomeMoved' : REFUND_TEXT[data.refundState] || 'mr.outcomeRefund')}</p>}
        <VoucherNotRestoredNotice voucherRestoration={data.voucherRestoration} />
        {pending && (
          <fieldset className="rmd-options">
            <legend>{t('mr.chooseOne')}</legend>

            {/* Option 1: Refund 100% */}
            <div className={`rmd-option-card${refund ? ' is-selected' : ''}`}>
              <label className="rmd-option-head">
                <input
                  type="radio"
                  name="remedyMode"
                  value="REFUND"
                  checked={refund}
                  onChange={() => setMode('REFUND')}
                />
                <span>{t(forBuyer('mr.refundOption'))}</span>
              </label>
            </div>

            {/* Option 2: Replacement session with smooth collapsible calendar picker */}
            {selectable.length > 0 && (
              <div className={`rmd-option-card${!refund ? ' is-selected' : ''}`}>
                <label className="rmd-option-head">
                  <input
                    type="radio"
                    name="remedyMode"
                    value="REPLACE"
                    checked={!refund}
                    onChange={() => setMode('REPLACE')}
                  />
                  <span>{t('mr.replaceOption')}</span>
                </label>

                <div className={`rmd-option-collapse${!refund ? ' is-open' : ''}`} aria-hidden={refund}>
                  <div className="rmd-option-collapse-inner">
                    <div className="rmd-option-body">
                      <SessionCalendarPicker
                        sessions={shown}
                        places={places}
                        selectedPlace={activePlace}
                        onPlaceChange={changePlace}
                        value={choice}
                        onChange={ref => { setMode('REPLACE'); setChoice(ref); }}
                        language={language}
                        disabled={refund}
                        emptyText={t('mr.noSession')}
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </fieldset>
        )}
        {pending && !member && <BuyerProof groupCode={data.groupCode} onReference={setProof} />}
        {pending && <button className="button primary" type="button" disabled={command.pending || !canSend} onClick={() => setConfirming(true)}>{t('mr.send')}</button>}
      </section>
      <ConfirmDialog open={confirming} title={t('mr.dialogTitle')} confirmLabel={tShared('confirm')} pending={command.pending} onCancel={() => setConfirming(false)} onConfirm={send}>
        <p>{refund ? t(forBuyer('mr.dialogRefund')) : t('mr.dialogMove', { place: chosenLocation ? t('mr.dialogPlace', { place: chosenLocation }) : '' })}{t('mr.dialogFinal')}</p>
      </ConfirmDialog>
    </CustomerPage>
  );
}
