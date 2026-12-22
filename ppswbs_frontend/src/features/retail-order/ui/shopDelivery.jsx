import React from 'react';
import { useFormat, useT } from '../../../shared/i18n/I18nProvider';
import { useDisplayTime } from './orderCode';
import { messages as retailMessages } from '../messages';

/**
 * FE-08 shop delivery (FR-08-059 to FR-08-064, FR-08-075): the appointment rules the Staff forms offer and the delivery
 * lines the Member card shows, with the wording of Session 2026-12-10. The server checks every step again.
 */
export const MAX_ATTEMPTS = 3;
export const MAX_CUSTOMER_RESCHEDULES = 2;
export const SLOTS = ['MORNING', 'AFTERNOON', 'EVENING'];
export const SHOP_CHANGE_REASONS = ['SHIPPER_UNAVAILABLE', 'SHOP_MISSED_APPOINTMENT'];
/** "Đồng kiểm không đạt" reasons, the shop's fault (FR-08-065, Session 2026-12-10). */
export const INSPECTION_REASONS = ['WRONG_ITEM', 'WRONG_SIZE', 'DAMAGED'];
const SLOT_START_HOUR = { MORNING: 8, AFTERNOON: 12, EVENING: 17 };
const SLOT_END_HOUR = { MORNING: 12, AFTERNOON: 17, EVENING: 20 };
const DAYS_AHEAD = 3;
const WINDOW_NAMES = { ANY_TIME: 'checkout.windowAnyTime', OFFICE_HOURS: 'checkout.windowOfficeHours' };

/** Vietnam calendar date (yyyy-MM-dd) and minutes since midnight. */
function vietnamNow(now) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(now);
  const part = type => parts.find(item => item.type === type).value;
  return { date: `${part('year')}-${part('month')}-${part('day')}`, minutes: Number(part('hour')) * 60 + Number(part('minute')) };
}

const addDays = (isoDate, days) => {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};
const isWeekend = isoDate => [0, 6].includes(new Date(`${isoDate}T00:00:00Z`).getUTCDay());

/**
 * FR-08-063 (Thinh, 2026-12-22, as the custom-order shop delivery): the Staff may depart only from the appointment
 * date and, on that date, the start of its slot (Vietnam time). A missed appointment stays deliverable. The server
 * checks it again.
 */
export function appointmentReached(isoDate, slot, now = new Date()) {
  if (!isoDate || !SLOT_START_HOUR[slot]) return true;
  const today = vietnamNow(now);
  if (today.date !== isoDate) return today.date > isoDate;
  return today.minutes >= SLOT_START_HOUR[slot] * 60;
}

/** "12/12" from "2026-12-12". */
export const dayMonth = isoDate => (isoDate ? `${isoDate.slice(8, 10)}/${isoDate.slice(5, 7)}` : '');

/**
 * Slots the server accepts on that date (FR-08-061): office hours have no evening and no weekend, and a slot of today
 * that has already ended is gone.
 */
export function bookableSlots(isoDate, deliveryWindow, now = new Date()) {
  const office = deliveryWindow === 'OFFICE_HOURS';
  if (office && isWeekend(isoDate)) return [];
  const today = vietnamNow(now);
  return SLOTS.filter(slot => !(office && slot === 'EVENING'))
    .filter(slot => isoDate !== today.date || today.minutes < SLOT_END_HOUR[slot] * 60);
}

/** Today to three days later, Vietnam time, without the days that have no bookable slot. */
export function bookableDates(deliveryWindow, now = new Date()) {
  const today = vietnamNow(now).date;
  return Array.from({ length: DAYS_AHEAD + 1 }, (_, index) => addDays(today, index))
    .filter(date => bookableSlots(date, deliveryWindow, now).length > 0);
}

/** The failure reasons a state accepts, as RetailDeliveryFailureReason.allowedIn (FR-08-063). */
export function failureReasons(status, customerReschedules = 0) {
  if (status === 'OUT_FOR_DELIVERY') return ['NO_ANSWER', 'CUSTOMER_POSTPONED', 'CUSTOMER_ABSENT'];
  if (status === 'SCHEDULED') {
    return customerReschedules >= MAX_CUSTOMER_RESCHEDULES ? ['NO_ANSWER', 'CUSTOMER_RESCHEDULED_TOO_OFTEN'] : ['NO_ANSWER'];
  }
  return status === 'SCHEDULING' ? ['NO_ANSWER'] : [];
}

/** "Sáng (8:00–12:00)". */
export const slotOption = (slot, t) => t('delivery.slotOption', { name: t(`delivery.slotName.${slot}`), hours: t(`delivery.slotHours.${slot}`) });

/** "Sáng 12/12 (8:00–12:00)". */
export const slotOnDate = (isoDate, slot, t) => t('delivery.slotOnDate', {
  name: t(`delivery.slotName.${slot}`), date: dayMonth(isoDate), hours: t(`delivery.slotHours.${slot}`),
});

/** "Bất kỳ lúc nào" / "Giờ hành chính". */
export const windowName = (deliveryWindow, t) => (WINDOW_NAMES[deliveryWindow] ? t(WINDOW_NAMES[deliveryWindow]) : deliveryWindow);

/** "Đang giao lần n/3 · Đã dời lịch k/2" (wording of Session 2026-12-12); n is the counted failures + 1, at most 3. */
export const attemptsLine = (attempt, customerReschedules, t) => t('delivery.attempts', {
  attempt: Math.min(attempt, MAX_ATTEMPTS), max: MAX_ATTEMPTS, reschedules: customerReschedules || 0, maxReschedules: MAX_CUSTOMER_RESCHEDULES,
});

/**
 * FR-08-075 (Session 2026-12-10): the shop delivery lines of the Member's own order. The Member sees the Staff in charge
 * by name and phone only, never a Staff account id or an internal note.
 */
export function MemberDeliveryLines({ delivery }) {
  const t = useT(retailMessages);
  const time = useDisplayTime();
  // Live GHTK (Session 2026-12-11, FR-08-085): the GHTK label as tracking number and GHTK's estimated delivery.
  if (delivery?.method === 'GHTK') {
    const ghtkLines = [];
    if (delivery.trackingNumber) ghtkLines.push(<li key="tracking">{t('delivery.ghtkTracking', { label: delivery.trackingNumber })}</li>);
    if (delivery.estimatedDelivery) ghtkLines.push(<li key="estimate">{t('delivery.ghtkEstimate', { text: delivery.estimatedDelivery })}</li>);
    // Session 2026-12-19: GHTK's latest status in plain words, with its time; an unknown code is left out.
    const statusKey = `ghtk.member.${delivery.ghtkStatusCode}`;
    const status = delivery.trackingNumber && delivery.ghtkStatusCode != null ? t(statusKey) : statusKey;
    if (status !== statusKey) {
      ghtkLines.push(<li key="status">{t('delivery.ghtkStatus', { status })}{delivery.ghtkStatusAt ? ` · ${time(delivery.ghtkStatusAt)}` : ''}</li>);
    }
    return ghtkLines.length ? <ul className="order-delivery">{ghtkLines}</ul> : null;
  }
  if (!delivery || delivery.method !== 'SHOP_DELIVERY') return null;
  const lines = [];
  if (delivery.deliveryWindow) lines.push(<li key="window">{t('delivery.window', { window: windowName(delivery.deliveryWindow, t) })}</li>);
  if (delivery.shipperName) lines.push(<li key="shipper">{t('delivery.shipper', { name: delivery.shipperName, phone: delivery.shipperPhone || '—' })}</li>);
  if (delivery.appointmentDate && delivery.appointmentSlot) {
    lines.push(<li key="appointment">{t('delivery.appointment', { appointment: slotOnDate(delivery.appointmentDate, delivery.appointmentSlot, t) })}</li>);
  }
  if (delivery.shipperName && delivery.attempt) lines.push(<li key="attempt">{attemptsLine(delivery.attempt, delivery.customerReschedules, t)}</li>);
  (delivery.failures || []).forEach(failure => lines.push(<li key={`failure-${failure.attempt}`} className="warn">
    {t('delivery.failed', { attempt: failure.attempt, reason: t(`delivery.failure.${failure.reason}`), at: time(failure.at) })}
  </li>));
  return lines.length ? <ul className="order-delivery">{lines}</ul> : null;
}

/**
 * FR-08-069/071/075 (Session 2026-12-10): what happened after payment on the Member's own order: "Nhận hàng trước"
 * while a pickup waits, the cancellation cause and each refund with its state and, once refunded, the VNPay code.
 */
export function MemberAfterSaleLines({ afterSale, tab }) {
  const t = useT(retailMessages);
  const format = useFormat();
  const time = useDisplayTime();
  if (!afterSale) return null;
  const lines = [];
  if (tab === 'AWAITING_PICKUP' && afterSale.pickupDeadline) lines.push(<li key="deadline" className="warn">{t('orders.pickupBefore', { time: time(afterSale.pickupDeadline) })}</li>);
  if (afterSale.cancellationCause) lines.push(<li key="cause">{t('orders.cancellationCause', { cause: t(`refund.cause.${afterSale.cancellationCause}`) })}</li>);
  (afterSale.refunds || []).forEach(refund => lines.push(<li key={`refund-${refund.cause}`}>{refund.state === 'REFUNDED'
    ? t('orders.refundDone', { amount: format.money(refund.amount), code: refund.refundTransactionCode })
    : t('orders.refundPending', { amount: format.money(refund.amount) })}</li>));
  return lines.length ? <ul className="order-delivery order-after-sale">{lines}</ul> : null;
}
