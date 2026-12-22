import React, { useCallback, useId, useMemo, useState } from 'react';
import { useEnumLabel, useLanguage, useT } from '../../../../shared/i18n/I18nProvider';
import { cardToggleProps, useDisplayTime } from '../orderCode';
import {
  appointmentReached, attemptsLine, bookableDates, bookableSlots, dayMonth, failureReasons, INSPECTION_REASONS, MAX_CUSTOMER_RESCHEDULES, SHOP_CHANGE_REASONS,
  slotOnDate, slotOption, windowName,
} from '../shopDelivery';
import { messages as retailMessages } from '../../messages';
import { sharedMessages } from '../../../../shared/ui/messages';
import { useRetailApi } from '../../application/useRetailApi';
import { ProofPhotoGallery, ProofPhotoPicker, proofMinimum, useProofPhotos } from '../ProofPhotos';

const APPOINTMENT_STEPS = ['SCHEDULE', 'RESCHEDULE_CUSTOMER', 'RESCHEDULE_SHOP'];
/** History moves whose new state alone does not say what happened. */
const NAMED_MOVES = ['FAIL', 'RESCHEDULE_CUSTOMER', 'RESCHEDULE_SHOP', 'INSPECTION_FAILED'];
/** The message group of a history reason by its action. */
const REASON_GROUP = { RESCHEDULE_SHOP: 'delivery.shopChange', INSPECTION_FAILED: 'delivery.inspection' };

/**
 * FE-08 T100 (FR-08-059 to FR-08-064, FR-08-077): a shop delivery on the Staff page. Each state offers only its steps,
 * with the labels, slots and reasons of Session 2026-12-10. Packing is Staff or Manager; every later step is Staff
 * only. A step that needs facts opens its form inside the card; the server checks every step again.
 */
export function ShopDeliveryCard({ item, open, onToggle, busy, format, branchName, detail, staff, packer, onAct }) {
  const t = useT(retailMessages);
  const ts = useT(sharedMessages);
  const time = useDisplayTime();
  const statusLabel = useEnumLabel(retailMessages, 'staff.shipment');
  const [form, setForm] = useState(null);
  const { row } = item;
  const facts = row.shopDelivery || {};
  // T132 (FR-08-092): the proof photos are read when the open card's history has any; a new step reads them again.
  const api = useRetailApi();
  const photoCount = (detail?.history || []).reduce((sum, entry) => sum + (entry.proofPhotoCount || 0), 0);
  const loadPhotos = useCallback(() => api.listStaffProofPhotos(row.id), [api, row.id]);
  const openPhoto = useCallback(photoId => api.staffProofPhoto(row.id, photoId), [api, row.id]);
  const proof = useProofPhotos(loadPhotos, open && photoCount > 0, photoCount);
  // A one-press step asks first; a form step is confirmed by the form's own button.
  const press = (action, next) => onAct(item, { action }, next, true);
  const submit = async body => { if (await onAct(item, body, null, false)) setForm(null); };
  const openForm = kind => () => setForm(kind);
  const button = (key, onClick, primary = false, blocked = false) => <button key={key} type="button" className={`button ${primary ? 'primary' : 'outline'}`}
    disabled={busy || blocked} onClick={onClick}>{busy && primary ? t('common.saving') : t(key === 'PACKED' ? 'staff.nextAction.PREPARING' : `delivery.action.${key}`)}</button>;

  // FR-08-063: no departure before the appointment date and slot start; the reason is shown under the buttons.
  const notYet = staff && row.status === 'SCHEDULED' && !appointmentReached(facts.appointmentDate, facts.appointmentSlot);
  const actions = [];
  if (row.status === 'PREPARING' && packer) actions.push(button('PACKED', () => press('PACKED', 'AWAITING_SHIPPER'), true));
  if (staff && row.status === 'AWAITING_SHIPPER') actions.push(button('TAKE', () => press('TAKE', 'SCHEDULING'), true));
  if (staff && row.status === 'SCHEDULING') actions.push(button('FAIL', openForm('FAIL')), button('SCHEDULE', openForm('SCHEDULE'), true));
  if (staff && row.status === 'SCHEDULED') {
    actions.push(button('FAIL', openForm('FAIL')), button('RESCHEDULE_SHOP', openForm('RESCHEDULE_SHOP')));
    // The third customer request is a failure with its own reason, not a reschedule (FR-08-062).
    if ((facts.customerReschedules || 0) < MAX_CUSTOMER_RESCHEDULES) actions.push(button('RESCHEDULE_CUSTOMER', openForm('RESCHEDULE_CUSTOMER')));
    actions.push(button('DEPART', () => press('DEPART', 'OUT_FOR_DELIVERY'), true, notYet));
  }
  // T103 (FR-08-065): a failed inspection returns the goods and cancels the order, as the third failure does.
  if (staff && row.status === 'OUT_FOR_DELIVERY') {
    actions.push(button('FAIL', openForm('FAIL')), button('INSPECTION_FAILED', openForm('INSPECTION_FAILED')), button('DELIVERED', openForm('DELIVERED'), true));
  }

  // FR-08-073: the goods are back in the shop; asked again before it is recorded.
  if (staff && row.status === 'RETURNING') actions.push(button('RECEIVED_BACK', () => press('RECEIVED_BACK', 'RETURNED'), true));

  const lines = [];
  if (facts.deliveryWindow) lines.push(<li key="window">{t('delivery.window', { window: windowName(facts.deliveryWindow, t) })}</li>);
  if (facts.shipperName) lines.push(<li key="shipper">{t('delivery.shipper', { name: facts.shipperName, phone: facts.shipperPhone || '—' })}</li>);
  if (facts.appointmentDate && facts.appointmentSlot) {
    lines.push(<li key="appointment">{t('delivery.appointment', { appointment: slotOnDate(facts.appointmentDate, facts.appointmentSlot, t) })}</li>);
  }
  if (facts.shipperName) lines.push(<li key="attempt">{attemptsLine((facts.failedAttempts || 0) + 1, facts.customerReschedules, t)}</li>);

  const historyLine = entry => {
    const reason = entry.reason && t(`${REASON_GROUP[entry.action] || 'delivery.failure'}.${entry.reason}`);
    const appointment = APPOINTMENT_STEPS.includes(entry.action) && entry.appointmentDate && entry.appointmentSlot
      && slotOnDate(entry.appointmentDate, entry.appointmentSlot, t);
    const what = NAMED_MOVES.includes(entry.action) ? t(`delivery.action.${entry.action}`) : statusLabel(entry.status);
    return <><strong>{what}</strong> · {time(entry.createdAt)} · {entry.actorLabel}{[reason, appointment].filter(Boolean).map(text => ` · ${text}`).join('')}</>;
  };

  return <article className={`order-card${open ? ' open' : ''}`} {...cardToggleProps(open, onToggle)}>
    <div className="order-card-top">
      <span className="order-code">{item.code}</span>
      <span className="order-branch">{branchName(row.locationId)} · {t('delivery.byShop')}</span>
      <span className={`order-pill pill-${item.tab.toLowerCase()}`}>{statusLabel(row.status)}</span>
    </div>
    <div className="order-recipient">
      <span className="order-thumb" aria-hidden="true">⛟</span>
      <span className="order-item-name"><strong>{row.recipientName || t('staff.noRecipientName')}</strong><small>{[row.wardName, row.districtName, row.provinceName].filter(Boolean).join(', ')}</small></span>
      {row.itemQuantity ? <b>{row.itemQuantity} {t('staff.items')}</b> : null}
    </div>
    {lines.length > 0 && <ul className="order-delivery">{lines}</ul>}
    {open && <dl className="order-detail">
      <div><dt>{t('common.orderCode')}</dt><dd>{item.code}</dd></div>
      {detail ? <>
        <div><dt>{t('staff.phone')}</dt><dd>{detail.recipientPhone || '—'}</dd></div>
        <div className="wide"><dt>{t('staff.address')}</dt><dd>{[detail.recipientAddress, detail.wardName, detail.districtName, detail.provinceName].filter(Boolean).join(', ')}</dd></div>
        <div className="wide"><dt>{t('staff.history')}</dt><dd><ol className="order-timeline">{(detail.history || []).map((entry, index) => <li key={index}>
          {historyLine(entry)}
          {entry.proofPhotoCount > 0 && !proof.error
            && <ProofPhotoGallery photos={proof.photos.filter(photo => photo.historyId === entry.id)} open={openPhoto} />}
        </li>)}</ol>
        {photoCount > 0 && proof.error && <p className="proof-notice" role="alert">{t('proof.loadFailed')}</p>}</dd></div>
      </> : <div className="wide"><dt>{t('staff.details')}</dt><dd>{ts('loading')}</dd></div>}
    </dl>}
    <div className="order-card-bottom">
      <span className="order-more">{open ? t('common.showLess') : t('common.clickForDetails')}</span>
      {row.payableAmount && <span className="order-sum">{t('common.total')} <strong>{format.money(row.payableAmount)}</strong></span>}
    </div>
    {form
      ? <DeliveryForm key={form} kind={form} row={row} busy={busy} onSubmit={submit} onCancel={() => setForm(null)} />
      : actions.length > 0 && <>
        {notYet && <p className="order-hint warn" role="note">
          {t('delivery.notYet', { appointment: slotOnDate(facts.appointmentDate, facts.appointmentSlot, t) })}</p>}
        <div className="order-actions">{actions}</div>
      </>}
  </article>;
}

/** A labelled select or text box; the label is not wrapped around the control so its name stays the label. */
function Field({ label, children }) {
  const id = useId();
  return <div className="delivery-field"><label htmlFor={id}>{label}</label>{React.cloneElement(children, { id })}</div>;
}

/**
 * The facts of one step. Appointment: a bookable date and slot for the customer's window (FR-08-061, FR-08-062).
 * Failure: the reasons the state accepts (FR-08-063). "Giao thành công": the joint inspection; the goods are handed
 * to the recipient on the order, the screen offers no substitute receiver (FR-08-064, Session 2026-12-12).
 */
function DeliveryForm({ kind, row, busy, onSubmit, onCancel }) {
  const t = useT(retailMessages);
  const ts = useT(sharedMessages);
  const { language } = useLanguage();
  const facts = row.shopDelivery || {};
  const appointment = APPOINTMENT_STEPS.includes(kind);
  const dates = useMemo(() => (appointment ? bookableDates(facts.deliveryWindow) : []), [appointment, facts.deliveryWindow]);
  const [date, setDate] = useState(dates[0] || '');
  const [slot, setSlot] = useState('');
  const slots = appointment && date ? bookableSlots(date, facts.deliveryWindow) : [];
  const chosenSlot = slots.includes(slot) ? slot : '';
  const reasons = kind === 'FAIL' ? failureReasons(row.status, facts.customerReschedules)
    : kind === 'RESCHEDULE_SHOP' ? SHOP_CHANGE_REASONS : kind === 'INSPECTION_FAILED' ? INSPECTION_REASONS : [];
  const [reason, setReason] = useState(reasons.length === 1 ? reasons[0] : '');
  const [inspected, setInspected] = useState(false);
  // T132 (FR-08-088 amended 2026-12-20, FR-08-091): "Giao thành công" 1–3 photos, "Đồng kiểm không đạt" 2–3, the
  // third failure (the goods go back to the shop) 1–3; a first or second failure takes none.
  const minimum = proofMinimum(kind, facts.failedAttempts);
  const takesPhotos = minimum !== undefined;
  const [photos, setPhotos] = useState({ ids: [], ready: !minimum });
  // A failed inspection shows the photos of its reason once one is chosen.
  const photoHint = !takesPhotos ? '' : t(`proof.hint.${kind === 'INSPECTION_FAILED' && reason ? reason : kind}`);
  const weekday = useMemo(() => new Intl.DateTimeFormat(language === 'en' ? 'en-GB' : 'vi-VN', { weekday: 'long', timeZone: 'UTC' }), [language]);
  const dayLabel = isoDate => `${weekday.format(new Date(`${isoDate}T00:00:00Z`))} ${dayMonth(isoDate)}`;
  const ready = (kind === 'DELIVERED'
    ? inspected
    : (!appointment || chosenSlot !== '') && (reasons.length === 0 || reason !== '')) && (!takesPhotos || photos.ready);
  const send = event => {
    event.preventDefault();
    if (!ready || busy) return;
    const body = { action: kind };
    if (appointment) Object.assign(body, { date, slot: chosenSlot });
    if (reasons.length) body.reason = reason;
    if (kind === 'DELIVERED') {
      Object.assign(body, { inspectionConfirmed: true, receivedByRecipient: true });
    }
    if (photos.ids.length) body.proofPhotoIds = photos.ids;
    onSubmit(body);
  };
  const group = `${kind}-${row.id}`;
  const radio = (name, checked, onChange, label) => <label key={label}><input type="radio" name={name} checked={checked} onChange={onChange} />{label}</label>;
  // The form's clicks stay inside it, so choosing a date or a reason does not fold the card.
  return <form className="delivery-form" aria-label={t(`delivery.action.${kind}`)} onSubmit={send} onClick={event => event.stopPropagation()}>
    {appointment && <>
      <Field label={t('delivery.date')}>
        <select value={date} onChange={event => setDate(event.target.value)}>{dates.map(value => <option key={value} value={value}>{dayLabel(value)}</option>)}</select>
      </Field>
      <fieldset><legend>{t('delivery.slot')}</legend>{slots.map(value => radio(`${group}-slot`, chosenSlot === value, () => setSlot(value), slotOption(value, t)))}</fieldset>
    </>}
    {reasons.length > 0 && <fieldset><legend>{t('delivery.reason')}</legend>
      {reasons.map(value => radio(`${group}-reason`, reason === value, () => setReason(value), t(`${kind === 'FAIL' ? 'delivery.failure' : REASON_GROUP[kind]}.${value}`)))}
    </fieldset>}
    {kind === 'DELIVERED' && <label><input type="checkbox" checked={inspected} onChange={event => setInspected(event.target.checked)} />{t('delivery.inspectionConfirmed')}</label>}
    {takesPhotos && <ProofPhotoPicker shipmentId={row.id} minimum={minimum} hint={photoHint} onChange={setPhotos} />}
    <div className="order-actions">
      <button type="button" className="button outline" disabled={busy} onClick={onCancel}>{ts('cancel')}</button>
      <button type="submit" className="button primary" disabled={!ready || busy}>{busy ? t('common.saving') : t(`delivery.action.${kind}`)}</button>
    </div>
  </form>;
}
