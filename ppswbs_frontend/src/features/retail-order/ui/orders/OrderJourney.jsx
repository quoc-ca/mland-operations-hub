import React from 'react';
import { useFormat, useT } from '../../../../shared/i18n/I18nProvider';
import { useDisplayTime } from '../orderCode';
import { MAX_ATTEMPTS, slotOnDate } from '../shopDelivery';
import { MemberDeliveryPhotosLink } from '../ProofPhotos';
import { messages as retailMessages } from '../../messages';

/** Steps that went wrong for the Member: shown in the warning colour. */
const WARN = new Set(['DELIVERY_FAILED', 'INSPECTION_FAILED', 'CANCELLED', 'PAYMENT_EXPIRED', 'PAYMENT_CANCELLED', 'RETURNING', 'CARRIER_CANCELLED']);

/** The words of one step; an unknown kind from a newer server is left out (null). */
function stepText(step, t, format) {
  const key = `journey.${step.kind}`;
  switch (step.kind) {
    case 'SCHEDULED':
    case 'RESCHEDULED':
      return step.appointmentDate && step.appointmentSlot
        ? t(key, { appointment: slotOnDate(step.appointmentDate, step.appointmentSlot, t) })
        : t(`${key}.noDate`);
    case 'OUT_FOR_DELIVERY':
      return step.attempt ? t(key, { attempt: step.attempt, max: MAX_ATTEMPTS }) : t(`${key}.noAttempt`);
    case 'DELIVERY_FAILED':
      return t(step.attempt >= MAX_ATTEMPTS ? 'journey.DELIVERY_FAILED.last' : key, {
        attempt: step.attempt ?? '?', max: MAX_ATTEMPTS, reason: t(`delivery.failure.${step.reason}`),
      });
    case 'INSPECTION_FAILED':
      return t(key, { reason: t(`delivery.inspection.${step.reason}`) });
    case 'CANCELLED':
      return step.reason ? t(key, { cause: t(`refund.cause.${step.reason}`) }) : t(`${key}.noCause`);
    case 'REFUND_REQUESTED':
    case 'REFUNDED':
      return t(key, { amount: format.money(step.amount), cause: t(`refund.cause.${step.reason}`) });
    default: {
      const text = t(key);
      return text === key ? null : text;
    }
  }
}

/**
 * FR-08-095 (Session 2026-12-20): "Hành trình đơn hàng" of the Member's own order, newest first like a delivery app,
 * for pickup, GHTK and shop delivery orders alike. The newest step is highlighted; the delivered step of a shop delivery
 * opens its delivery photos. No Staff name or note is ever part of a step.
 */
export function OrderJourney({ order }) {
  const t = useT(retailMessages);
  const format = useFormat();
  const time = useDisplayTime();
  const steps = (order.journey || [])
    .map((step, index) => ({ step, index, text: stepText(step, t, format) }))
    .filter(line => line.text);
  if (!steps.length) return null;
  const photos = order.fulfilmentMethod === 'SHOP_DELIVERY' && order.delivery?.proofPhotoCount > 0;
  return <ol className="order-journey" aria-label={t('journey.title')}>
    {steps.map(({ step, index, text }, position) => <li key={`${step.kind}-${index}`}
      className={[position === 0 ? 'current' : '', WARN.has(step.kind) ? 'warn' : ''].filter(Boolean).join(' ') || undefined}>
      <time className="journey-time" dateTime={step.at}>{time(step.at)}</time>
      <span className="journey-text">{text}
        {step.kind === 'DELIVERED' && photos && <> <MemberDeliveryPhotosLink orderId={order.id} count={order.delivery.proofPhotoCount} /></>}
      </span>
    </li>)}
  </ol>;
}
