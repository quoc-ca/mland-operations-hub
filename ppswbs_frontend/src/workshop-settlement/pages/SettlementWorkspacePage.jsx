import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { QRCodeSVG } from 'qrcode.react';
import { useHttp } from '../../shared/api/useHttp';
import { useRole } from '../../shared/auth/useRole';
import { ConfirmDialog, Field, Loading, SuccessNotice, useCommand, useResource } from '../../shared/ui/components';
import { createSettlementApi } from '../api/settlementApi';
import FolioCorrectionPanel from '../FolioCorrectionPanel';
import WaitingFolioList from './WaitingFolioList';
import { OpsPage } from '../OpsPage';
import { useEnumLabel, useFormat, useT } from '../../shared/i18n/I18nProvider';
import { sharedMessages } from '../../shared/ui/messages';
import { messages } from '../messages';
import { statusTone } from '../../shared/ui/statusTone';
import { ProblemNotice, ReasonDialog, asList, isWholeVnd } from '../ui';

const METHOD_ORDER = { BOOKING_TIME: 0, VNPAY: 1, CASH: 2 };
const VNPAY_MINIMUM = 5000;
const CASH_STEP = 1000; // cash is taken in whole thousands of VND only (2026-12-01)
// Dev-only: when VITE_PAYMENT_SIMULATOR_BASE_URL (a public tunnel to the backend) is set, the customer scans a QR that
// opens the backend's fake VNPay page instead of the staff browser being taken to VNPay.
// The simulator is opt-in: VITE_PAYMENT_QR_MODE=simulator. Otherwise the QR carries the real VNPay checkout link, so the
// customer pays on their own phone and VNPay (sandbox) records the transaction.
const SIMULATOR_BASE_URL = import.meta.env.VITE_PAYMENT_QR_MODE === 'simulator'
  ? (import.meta.env.VITE_PAYMENT_SIMULATOR_BASE_URL || '').replace(/\/$/, '') : '';
export function paymentQrValue(paymentUrl, simulatorBaseUrl = SIMULATOR_BASE_URL) {
  return simulatorLink(paymentUrl, simulatorBaseUrl) || paymentUrl || '';
}
export function simulatorLink(paymentUrl, baseUrl = SIMULATOR_BASE_URL) {
  if (!baseUrl || !paymentUrl) return '';
  try {
    const ref = new URL(paymentUrl).searchParams.get('vnp_TxnRef');
    return ref ? `${baseUrl.replace(/\/$/, '')}/api/v1/integrations/payments/simulator/${encodeURIComponent(ref)}` : '';
  } catch { return ''; }
}
// The 409 codes of the folio commands; their text is ws.problem.<CODE>.
const WORKSPACE_PROBLEMS = [
  'FINAL_BILL_NOT_OPEN', 'COLLECTION_UNDER_REFUND', 'COLLECTION_ALREADY_VOIDED',
  'COLLECTION_NOT_CONFIRMED', 'VNPAY_COLLECTION_NOT_VOIDABLE',
];

/** Collections in the order VNPay, cash, bank transfer (booking-time payment first); the amounts are the server's. */
export const orderedCollections = collections => [...(collections || [])]
  .map((item, index) => ({ item, index }))
  .sort((a, b) => (METHOD_ORDER[a.item.method] ?? 9) - (METHOD_ORDER[b.item.method] ?? 9) || a.index - b.index)
  .map(entry => entry.item);

/**
 * FR-033: say so BEFORE collecting when a VNPay part would be under 5,000 VND. The screen never raises or hides an
 * amount; it only warns (the server refuses a VNPay part under the minimum). `t` is the module translator.
 */
export function vnpayWarning(method, amountText, balanceDue, t) {
  const amount = Number(amountText);
  if (!isWholeVnd(amountText)) return '';
  if (method === 'VNPAY' && amount < VNPAY_MINIMUM) {
    return t('ws.warn.vnpayMin');
  }
  const balance = Number(balanceDue);
  // A remainder under 5,000 that is a whole thousand can still be collected in cash (a warning); one that is not is blocked below.
  if (method !== 'VNPAY' && Number.isFinite(balance) && balance > amount && balance - amount < VNPAY_MINIMUM && (balance - amount) % CASH_STEP === 0) {
    return t('ws.warn.remainder');
  }
  return '';
}

/**
 * 2026-12-01: a cash or VNPay collection may never leave a remainder under 5,000 VND that is not a whole thousand (nobody
 * could collect it: cash takes whole thousands, VNPay at least 5,000). Returns '' when the remainder is fine.
 */
export function remainderNotice(method, amountText, unassigned, t, fmtMoney) {
  if ((method !== 'CASH' && method !== 'VNPAY') || !isWholeVnd(amountText) || !Number.isFinite(unassigned)) return '';
  const amount = Number(amountText);
  const rest = unassigned - amount;
  if (amount <= 0 || rest <= 0 || rest >= VNPAY_MINIMUM || rest % CASH_STEP === 0) return '';
  const lines = [t('ws.remainder.stuck', { rest: fmtMoney(rest) })];
  if (unassigned >= VNPAY_MINIMUM) lines.push(t('ws.remainder.suggestAll', { all: fmtMoney(unassigned) }));
  return lines.join(' ');
}

/**
 * 2026-12-01: the amount recorded can never exceed what is still unassigned. Money handed over above it belongs in the
 * "cash received" box (the change is computed). Returns '' when the amount is fine. The screen never changes the amount.
 */
export function overBalanceNotice(amountText, unassigned, t, fmtMoney) {
  if (!isWholeVnd(amountText) || !Number.isFinite(unassigned) || unassigned <= 0) return '';
  return Number(amountText) > unassigned ? t('ws.overBalance', { due: fmtMoney(unassigned) }) : '';
}

/**
 * 2026-12-01 (cash is never odd): cash is taken only in whole thousands of VND. An odd amount must go through VNPay
 * (at least 5,000). Returns '' when the amount is fine, else the notice: the reason plus what the counter can do.
 * `fmtMoney` formats a VND number. The screen never changes the amount; it only blocks the cash submit and says why.
 */
export function cashRoundNotice(method, amountText, t, fmtMoney, unassigned) {
  if (method !== 'CASH' || !isWholeVnd(amountText)) return '';
  const amount = Number(amountText);
  if (amount <= 0 || amount % CASH_STEP === 0) return '';
  if (cashRounding(method, amountText, unassigned)) return '';
  const lines = [t('ws.cashRound.notRound', { amount: fmtMoney(amount) })];
  // The most cash in whole thousands that still leaves at least 5,000 for VNPay.
  const cash = Math.floor((amount - VNPAY_MINIMUM) / CASH_STEP) * CASH_STEP;
  if (cash >= CASH_STEP) lines.push(t('ws.cashRound.suggest', { cash: fmtMoney(cash), rest: fmtMoney(amount - cash) }));
  else if (amount >= VNPAY_MINIMUM) lines.push(t('ws.cashRound.vnpayOnly'));
  else lines.push(t('ws.cashRound.noOption'));
  return lines.join(' ');
}

/**
 * T243 (2026-12-09): the whole balance still owed is under 5,000 and not a whole thousand, so neither VNPay nor
 * whole-thousand cash can take it. Cash is then taken as the next whole thousand and the difference is kept.
 * Returns { cash, rounding } in VND, or null when this is not that case.
 */
export function cashRounding(method, amountText, unassigned) {
  if (method !== 'CASH' || !isWholeVnd(amountText)) return null;
  const amount = Number(amountText);
  if (amount <= 0 || amount >= VNPAY_MINIMUM || amount % CASH_STEP === 0 || amount !== Number(unassigned)) return null;
  const cash = Math.ceil(amount / CASH_STEP) * CASH_STEP;
  return { cash, rounding: cash - amount };
}

/**
 * FR-060, T187: a Manager sees the catalogue add-ons sold at a location the ticket no longer belongs to. Read only;
 * rendered only when the list is not empty. A non-Manager never calls the route.
 */
function PreviousLocationAddOns({ api, ticketCode, enabled }) {
  const t = useT(messages);
  const fmt = useFormat();
  const list = useResource(() => (enabled && ticketCode ? api.listPreviousLocationAddOns(ticketCode) : Promise.resolve([])), [ticketCode, enabled]);
  if (!enabled) return null;
  if (list.loading) return <p className="muted small" role="status">{t('ws.prev.loading')}</p>;
  if (list.error) {
    return (
      <div className="notice error" role="note">
        <p>{t('ws.prev.error')}</p>
        <button type="button" className="button outline small" onClick={list.reload}>{t('ws.prev.retry')}</button>
      </div>
    );
  }
  const items = asList(list.data);
  if (items.length === 0) return null;
  return (
    <section aria-label={t('ws.prev.aria')} className="wsp-panel">
      <h3>{t('ws.prev.title')}</h3>
      <ul>
        {items.map(item => (
          <li key={item.chargeReference}>
            {t('ws.prev.item', { description: item.description, amount: fmt.money(item.amount), from: item.addOnLocationReference, to: item.ticketLocationReference })}
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function SettlementWorkspacePage() {
  const tShared = useT(sharedMessages);
  const t = useT(messages);
  const fmt = useFormat();
  const folioStatus = useEnumLabel(messages, 'folioStatus');
  const collectionStatus = useEnumLabel(messages, 'collectionStatus');
  const methodLabel = useEnumLabel(messages, 'method');
  const lineStatus = useEnumLabel(messages, 'lineStatus');
  const http = useHttp();
  const api = createSettlementApi(http);
  const role = useRole();
  const isManager = role === 'MANAGER';
  // A link from another screen (the attendance roster) opens the folio of a ticket: ?ticket=GRP-…-L1-T1.
  const [searchParams, setSearchParams] = useSearchParams();
  const linkedTicket = (searchParams.get('ticket') || '').trim();
  const [ticketInput, setTicketInput] = useState(linkedTicket);
  const [ticketCode, setTicketCode] = useState(linkedTicket);
  const [message, setMessage] = useState('');
  const [collection, setCollection] = useState({ method: 'VNPAY', amount: '' });
  const [checkout, setCheckout] = useState(null);
  const [finalizing, setFinalizing] = useState(false);
  const [failing, setFailing] = useState(null);
  const [voiding, setVoiding] = useState(null); // { kind: 'line' | 'collection', id, label }
  const [addOn, setAddOn] = useState([]); // catalogue references the customer agreed to
  const [customCharge, setCustomCharge] = useState(false); // the "other charge" row is ticked
  const [consent, setConsent] = useState(false);
  const chargeKeys = useRef({}); // Idempotency-Key of each item not yet confirmed as added
  const [charge, setCharge] = useState({ description: '', amount: '', reason: '' });
  const command = useCommand();

  const folio = useResource(() => (ticketCode ? api.getFolio(ticketCode) : Promise.resolve(null)), [ticketCode]);
  const open = folio.data?.status === 'OPEN';
  const addOns = useResource(() => (ticketCode && open ? api.listAddOns(ticketCode) : Promise.resolve([])), [ticketCode, open]);

  const bill = folio.data;
  const warning = vnpayWarning(collection.method, collection.amount, bill?.balanceDue, t);
  // The amount defaults to what is still unassigned (balance due minus pending parts), so it is never typed by hand.
  const unassignedDue = bill ? Math.max(0, Number(bill.balanceDue) - Number(bill.pendingAmount || 0)) : 0;
  const cashNotice = cashRoundNotice(collection.method, collection.amount, t, value => fmt.money(String(value)), unassignedDue);
  const rounding = cashRounding(collection.method, collection.amount, unassignedDue);
  // Cash is judged against the whole balance due (the server records cash in full), VNPay against what is unassigned.
  const amountLimit = collection.method === 'CASH' ? (bill ? Number(bill.balanceDue) : 0) : unassignedDue;
  const overNotice = overBalanceNotice(collection.amount, amountLimit, t, value => fmt.money(String(value)));
  const stuckNotice = remainderNotice(collection.method, collection.amount, unassignedDue, t, value => fmt.money(String(value)));
  useEffect(() => {
    setCollection(v => ({ ...v, amount: unassignedDue > 0 ? String(unassignedDue) : '' }));
  }, [ticketCode, unassignedDue]);

  // While a VNPay QR is on screen the customer pays on their phone, so read the folio quietly every few seconds
  // (no loading flash) and drop the QR as soon as that collection leaves PENDING_VERIFICATION.
  const checkoutId = checkout?.collectionId;
  useEffect(() => {
    if (!checkout || !ticketCode) return undefined;
    let stopped = false;
    const timer = setInterval(async () => {
      try {
        const next = await api.getFolio(ticketCode);
        if (stopped || !next) return;
        folio.setData(next);
        const mine = checkoutId ? (next.collections || []).find(c => c.collectionId === checkoutId) : null;
        if (mine && mine.status !== 'PENDING_VERIFICATION') {
          setCheckout(null);
          if (mine.status === 'CONFIRMED') setMessage(t('ws.msg.vnpayPaid'));
        }
      } catch { /* keep the QR; the next tick retries */ }
    }, 4000);
    return () => { stopped = true; clearInterval(timer); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkout, checkoutId, ticketCode]);

  async function run(send, success, onDone) {
    setMessage('');
    const out = await command.run(send);
    if (out.ok) { setMessage(success); onDone?.(out.result); folio.reload(); }
    return out;
  }

  // FR-066a: a row of the waiting list opens that folio; "back" closes it and shows the list again.
  const openTicket = code => { setSearchParams(code ? { ticket: code } : {}, { replace: true }); setTicketInput(code); setTicketCode(code); setCheckout(null); setMessage(''); command.reset(); };
  const lookup = event => { event.preventDefault(); setSearchParams(ticketInput.trim() ? { ticket: ticketInput.trim() } : {}, { replace: true }); setTicketCode(ticketInput.trim()); setCheckout(null); setMessage(''); command.reset(); };

  const submitCollection = event => {
    event.preventDefault();
    const body = { method: collection.method, amount: collection.amount.trim() };
    run(key => api.recordCollection(ticketCode, body, key), t('ws.msg.collectionRecorded'), result => {
      setCheckout(result?.paymentUrl ? { url: result.paymentUrl, expiresAt: result.paymentExpiresAt, collectionId: result.collectionId } : null);
      setCollection(v => ({ ...v, amount: '' }));
    });
  };

  // The dialog closes either way: a refusal is explained at the top of the page.
  const confirmFinalize = async () => {
    await run(key => api.finalize(ticketCode, key), t('ws.msg.finalized'));
    setFinalizing(false);
  };

  const confirmDangerous = async reason => {
    if (failing) {
      const out = await run(key => api.failCollection(ticketCode, failing.collectionId, { reason }, key), t('ws.msg.notPaid'));
      if (out.ok) setFailing(null);
    } else if (voiding) {
      const send = voiding.kind === 'line' ? api.voidLine : api.voidCollection;
      const out = await run(key => send(ticketCode, voiding.id, { reason }, key), voiding.kind === 'line' ? t('ws.msg.lineVoided') : t('ws.msg.collectionVoided'));
      if (out.ok) setVoiding(null);
    }
  };

  // One charge per request (the contract takes a single item); stops at the first refusal. What was added is unticked,
  // also by "Retry". An item whose answer was lost keeps its Idempotency-Key, so sending it again never adds it twice.
  const addItem = (body, onAdded) => {
    const item = ticketCode + JSON.stringify(body);
    return command.run(key => {
      chargeKeys.current[item] = chargeKeys.current[item] || key;
      return api.addCharge(ticketCode, { ...body, customerConsentConfirmed: true }, chargeKeys.current[item]);
    }, () => { delete chargeKeys.current[item]; onAdded(); });
  };
  async function submitCharges(event) {
    event.preventDefault();
    setMessage('');
    const items = addOn.map(reference => [{ catalogueAddOnReference: reference }, () => setAddOn(v => v.filter(entry => entry !== reference))]);
    if (customCharge) {
      items.push([{ description: charge.description.trim(), amount: Number(charge.amount), reason: charge.reason.trim() },
        () => { setCharge({ description: '', amount: '', reason: '' }); setCustomCharge(false); }]);
    }
    let count = 0;
    for (const [body, onAdded] of items) {
      const out = await addItem(body, onAdded);
      if (!out.ok) break;
      count += 1;
    }
    if (count === 0) return;
    if (count > 1) setMessage(t('ws.msg.itemsAdded', { count }));
    else setMessage(t(addOn.length === 0 ? 'ws.msg.chargeAdded' : 'ws.msg.addonAdded'));
    if (count === items.length) setConsent(false);
    folio.reload();
  }
  const retryCommand = async () => { const out = await command.retry(); if (out?.ok) folio.reload(); };

  const dialogOpen = Boolean(failing || voiding);
  const dialogTitle = failing ? t('ws.dlg.failTitle')
    : t(voiding?.kind === 'line' ? 'ws.dlg.voidLine' : 'ws.dlg.voidCollection');
  const notStarted = bill?.sessionStarted === false;
  // FR-067: collecting, adding services and finalizing wait for the check-in; the server refuses them too.
  const notCheckedIn = bill?.checkedIn === false;
  const addOnOptions = asList(addOns.data);
  // The server refuses to finalize while money is owed or a collection is still being verified.
  let finalizeBlocked = '';
  if (Number(bill?.pendingAmount || 0) > 0) finalizeBlocked = 'ws.finalizePending';
  else if (Number(bill?.balanceDue || 0) > 0) finalizeBlocked = 'ws.finalizeOwing';
  const chargeReady = Boolean(charge.description.trim() && isWholeVnd(charge.amount) && charge.reason.trim());
  // Said under the amount as soon as something typed there is not a whole positive VND amount.
  const chargeAmountInvalid = customCharge && charge.amount.trim() !== '' && !isWholeVnd(charge.amount);
  const chargesTotal = addOnOptions.filter(option => addOn.includes(option.catalogueAddOnReference)).reduce((sum, option) => sum + Number(option.price), 0)
    + (customCharge && isWholeVnd(charge.amount) ? Number(charge.amount) : 0);
  // What still keeps the add button locked, said next to it.
  let chargesMissing = '';
  if (addOn.length === 0 && !customCharge) chargesMissing = 'ws.need.item';
  else if (customCharge && !chargeReady) chargesMissing = 'ws.need.charge';
  else if (!consent) chargesMissing = 'ws.need.consent';

  return (
    <OpsPage title={t('ws.title')} intro={t('ws.intro')}>
      <SuccessNotice>{message}</SuccessNotice>
      {WORKSPACE_PROBLEMS.includes(command.error?.code) && (
        <div className="notice error" role="alert"><p>{t(`ws.problem.${command.error.code}`)}</p></div>
      )}
      <ProblemNotice error={folio.error || command.error} onRetry={retryCommand} onReload={folio.reload} />
      <section className="wsp-panel">
        <form className="wsp-inline-form settlement-lookup" onSubmit={lookup}>
          <label>{t('ws.ticketCode')}<input value={ticketInput} onChange={event => setTicketInput(event.target.value)} placeholder="GRP-…-L0-T1" /></label>
          <button className="button primary" type="submit" disabled={!ticketInput.trim() || ticketInput.trim() === ticketCode}>{t(ticketCode ? 'ws.findOther' : 'ws.openFolio')}</button>
          {ticketCode ? <button className="button" type="button" onClick={() => openTicket('')}>{t('ws.backToList')}</button> : null}
        </form>
      </section>
      {!ticketCode ? <WaitingFolioList api={api} onOpen={openTicket} /> : null}

      {folio.loading && ticketCode ? <Loading /> : null}
      {ticketCode && bill ? <PreviousLocationAddOns api={api} ticketCode={ticketCode} enabled={isManager} /> : null}
      {ticketCode && bill ? (
        <section className="settlement-grid">
          <article className="wsp-panel settlement-summary">
            <div className="wsp-panel-head"><h2>{bill.ticketCode || ticketCode}</h2><span className={`ops-status ${statusTone(bill.status)}`}>{folioStatus(bill.status)}</span></div>
            <div className="settlement-amount"><span>{t('ws.balanceDue')}</span><strong>{fmt.money(bill.balanceDue)}</strong></div>
            <div className="settlement-amounts">
              <div><span>{t('ws.total')}</span><strong>{fmt.money(bill.totalAmount)}</strong></div>
              <div><span>{t('ws.paid')}</span><strong>{fmt.money(bill.paidAmount)}</strong></div>
              <div><span>{t('ws.pending')}</span><strong>{fmt.money(bill.pendingAmount)}</strong></div>
            </div>
            <div className="ops-actions">
              <button className="button primary" type="button" disabled={command.pending || bill.status === 'FINALIZED' || bill.status === 'CLOSED' || notStarted || notCheckedIn || Boolean(finalizeBlocked)} onClick={() => setFinalizing(true)}>{t('ws.finalize')}</button>
            </div>
            {notCheckedIn && open && (
              <div className="notice warning" role="note">
                <p>{t('ws.notCheckedIn')}</p>
                <button className="button outline" type="button" onClick={folio.reload}>{t('ws.checkedInReload')}</button>
              </div>
            )}
            {notStarted && !notCheckedIn && open && <p className="muted" role="note">{t('ws.finalizeNotStarted')}</p>}
            {finalizeBlocked && !notStarted && !notCheckedIn && open && <p className="muted" role="note">{t(finalizeBlocked)}</p>}
          </article>

          <article className="wsp-panel">
            <div className="wsp-panel-head"><h2>{t('ws.collections')}</h2><span className="muted">{t('ws.collectionsHint')}</span></div>
            {(bill.collections || []).length === 0 ? <p className="muted">{t('ws.noCollection')}</p> : (
              <div className="ops-table-wrap"><table className="ops-table fl-table">
                <colgroup><col className="c-main" /><col className="c-desc" /><col className="c-amount" /><col className="c-status" /><col className="c-actions" /></colgroup>
                <thead><tr><th colSpan={2}>{t('ws.col.method')}</th><th>{t('ws.col.amount')}</th><th>{t('ws.col.status')}</th><th>{t('ws.col.actions')}</th></tr></thead>
                <tbody>
                  {orderedCollections(bill.collections).map(item => (
                    <tr key={item.collectionId}>
                      <td colSpan={2}>{methodLabel(item.method)}{item.method === 'BOOKING_TIME' && <small className="muted"> {t('ws.bookingTimeNote')}</small>}</td>
                      <td>{fmt.money(item.amount)}{item.changeReturned && item.changeReturned !== '0' ? <small> ({t('ws.change', { amount: fmt.money(item.changeReturned) })})</small> : null}{item.roundingKept ? <small> ({t('ws.roundingKept', { amount: fmt.money(item.roundingKept) })})</small> : null}</td>
                      <td>
                        <span className={`ops-status ${statusTone(item.status)}`}>{collectionStatus(item.status)}</span>
                        {item.cashReversed ? <small className="muted"> {t('ws.cashWasReversed')}</small> : null}
                        {item.status === 'PENDING_VERIFICATION' ? <small className="muted"> {t('ws.awaitingVerification')}</small> : null}
                      </td>
                      <td>
                        {item.status === 'PENDING_VERIFICATION' && isManager && (
                          <button type="button" className="button danger" onClick={() => setFailing(item)}>{t('ws.markFailed')}</button>
                        )}
                        {item.status === 'PENDING_VERIFICATION' && !isManager && <small className="muted">{t('ws.managerVerifies')}</small>}
                        {open && isManager && item.method !== 'BOOKING_TIME' && item.method !== 'VNPAY' && item.status === 'CONFIRMED' && (
                          <button type="button" className="button outline" onClick={() => setVoiding({ kind: 'collection', id: item.collectionId })}>{t('ws.void')}</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table></div>
            )}
            {(bill.charges || []).length > 0 && (
              <>
              <h3 className="fl-subtitle">{t('ws.lines')}</h3>
              <p className="muted small">{t('ws.linesHint')}</p>
              <div className="ops-table-wrap"><table className="ops-table fl-table" aria-label={t('ws.lines')}>
                <colgroup><col className="c-main" /><col className="c-desc" /><col className="c-amount" /><col className="c-status" /><col className="c-actions" /></colgroup>
                <thead><tr><th colSpan={2}>{t('ws.col.description')}</th><th>{t('ws.col.amount')}</th><th>{t('ws.col.status')}</th><th>{t('ws.col.actions')}</th></tr></thead>
                <tbody>
                  {bill.charges.map(line => (
                    <tr key={line.chargeReference}>
                      <td colSpan={2} className="fl-wrap" title={line.chargeReference}>{line.description}</td>
                      <td>{fmt.money(line.amount)}</td>
                      <td><span className={`ops-status ${statusTone(line.status)}`}>{lineStatus(line.status)}</span></td>
                      <td>
                        {open && isManager && line.status !== 'VOIDED' && (
                          <button type="button" className="button outline" onClick={() => setVoiding({ kind: 'line', id: line.chargeReference })}>{t('ws.voidLine')}</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table></div>
              </>
            )}
            {checkout ? (
              <div className="settlement-payment-state pending" role="status">
                <strong>{t('ws.checkoutCreated')}</strong>
                <p>{t('ws.checkoutValid', { time: fmt.dateTime(checkout.expiresAt) })}</p>
                {paymentQrValue(checkout.url) ? (
                  <div className="settlement-sim-qr">
                    <QRCodeSVG value={paymentQrValue(checkout.url)} size={200} includeMargin />
                    <p>{t('ws.checkoutScan')}</p>
                  </div>
                ) : null}
                <a className="button primary" href={checkout.url} target="_blank" rel="noreferrer">{t('ws.checkoutOpen')}</a>
              </div>
            ) : null}
            {open && (
              <form className="wsp-form settlement-form" aria-label={t('ws.recordCollectionAria')} onSubmit={submitCollection}>
                <h3>{t('ws.recordCollection')}</h3>
                <label>{t('ws.method')}
                  <select value={collection.method} onChange={event => setCollection(v => ({ ...v, method: event.target.value }))}>
                    <option value="VNPAY">{methodLabel('VNPAY')}</option>
                    <option value="CASH">{methodLabel('CASH')}</option>
                    {/* Direct bank transfer was removed 2026-12-09 (FR-031 amended): a folio is collected by VNPay or cash. */}
                  </select>
                </label>
                <label>{t('ws.amountVnd')}<input inputMode="numeric" value={collection.amount} onChange={event => setCollection(v => ({ ...v, amount: event.target.value }))} /></label>
                {warning && <p className="notice warning" role="alert">{warning}</p>}
                {overNotice && <p className="notice error" role="alert">{overNotice}</p>}
                {cashNotice && <p className="notice error" role="alert">{cashNotice}</p>}
                {rounding && <p className="notice" role="status">{t('ws.cashRound.roundUp', { cash: fmt.money(String(rounding.cash)), amount: fmt.money(collection.amount), rounding: fmt.money(String(rounding.rounding)) })}</p>}
                {stuckNotice && <p className="notice error" role="alert">{stuckNotice}</p>}
                <p className="muted small">{t('ws.collectionNote')}</p>
                <button className="button primary" type="submit" disabled={command.pending || notCheckedIn || !isWholeVnd(collection.amount) || Boolean(cashNotice) || Boolean(overNotice) || Boolean(stuckNotice)}>{t('ws.recordCollectionAria')}</button>
              </form>
            )}
          </article>

          {open && (
            <article className="wsp-panel settlement-addons">
              <div className="wsp-panel-head"><h2>{t('ws.addonsTitle')}</h2></div>
              {notStarted && !notCheckedIn && <p className="muted" role="note">{t('ws.addonsNotStarted')}</p>}
              <form className="wsp-form settlement-form" aria-label={t('ws.addonsTitle')} onSubmit={submitCharges}>
                {addOns.loading && <p className="muted">{t('ws.addonsLoading')}</p>}
                {!addOns.loading && addOns.error && <p className="muted" role="status">{t('ws.addonsError')}</p>}
                {!addOns.loading && !addOns.error && addOnOptions.length === 0 && <p className="muted">{t('ws.addonsNone')}</p>}
                <fieldset className="settlement-addon-options">
                  <legend className="muted">{t('ws.addonsTick')}</legend>
                  {addOnOptions.map(option => (
                    <label key={option.catalogueAddOnReference} className="settlement-addon-option">
                      <input type="checkbox" name="catalogue-add-on" value={option.catalogueAddOnReference} checked={addOn.includes(option.catalogueAddOnReference)} onChange={event => setAddOn(v => (event.target.checked ? [...v, option.catalogueAddOnReference] : v.filter(reference => reference !== option.catalogueAddOnReference)))} />
                      <span>{option.name}</span><strong>{fmt.money(option.price)}</strong>
                    </label>
                  ))}
                  <label className="settlement-addon-option">
                    <input type="checkbox" checked={customCharge} onChange={event => setCustomCharge(event.target.checked)} />
                    <span>{t('ws.otherCharge')}</span>
                  </label>
                  {customCharge && (
                    <div className="settlement-other-charge">
                      <label>{t('ws.description')}<input value={charge.description} maxLength={200} onChange={event => setCharge(v => ({ ...v, description: event.target.value }))} /></label>
                      <label>{t('ws.amountVnd')}<input inputMode="numeric" value={charge.amount} aria-invalid={chargeAmountInvalid ? 'true' : undefined} aria-describedby={chargeAmountInvalid ? 'ws-charge-amount-error' : undefined} onChange={event => setCharge(v => ({ ...v, amount: event.target.value }))} />
                        {chargeAmountInvalid && <span className="field-error" id="ws-charge-amount-error">{t('ws.amountInvalid')}</span>}</label>
                      <label>{t('ws.reasonField')}<input value={charge.reason} maxLength={255} onChange={event => setCharge(v => ({ ...v, reason: event.target.value }))} /></label>
                    </div>
                  )}
                </fieldset>
                {chargesTotal > 0 && <p>{t('ws.chargesTotal')} <strong>{fmt.money(String(chargesTotal))}</strong></p>}
                <label className="settlement-addon-consent"><input type="checkbox" checked={consent} onChange={event => setConsent(event.target.checked)} /><span>{t('ws.consent')}</span></label>
                <button className="button primary" type="submit" disabled={command.pending || notStarted || notCheckedIn || Boolean(chargesMissing)}>{t('ws.addToBill')}</button>
                {chargesMissing && !notStarted && !notCheckedIn && <p className="muted small" role="note">{t(chargesMissing)}</p>}
              </form>
            </article>
          )}


          {isManager && bill.status === 'FINALIZED' && <FolioCorrectionPanel key={ticketCode} api={api} ticketCode={ticketCode} />}
        </section>
      ) : null}
      {ticketCode && !folio.loading && !bill && !folio.error ? <div className="empty-state"><p>{t('ws.noFolio')}</p></div> : null}

      <ConfirmDialog open={finalizing} title={t('ws.dlg.finalizeTitle')} confirmLabel={t('ws.finalize')} pending={command.pending}
        onCancel={() => setFinalizing(false)} onConfirm={confirmFinalize}>
        <p>{t('ws.dlg.finalizeBody', { code: ticketCode, total: fmt.money(bill?.totalAmount) })}</p>
        <p>{t('ws.dlg.finalizeWarning')}</p>
      </ConfirmDialog>
      <ReasonDialog open={dialogOpen} title={dialogTitle} confirmLabel={tShared('confirm')} pending={command.pending}
        onCancel={() => { setFailing(null); setVoiding(null); }} onConfirm={confirmDangerous}>
        <p>{voiding ? t('ws.dlg.voidBody') : failing ? t('ws.dlg.failBody') : t('ws.dlg.defaultBody')}</p>
      </ReasonDialog>
    </OpsPage>
  );
}
