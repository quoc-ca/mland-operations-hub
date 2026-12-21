import React from 'react';
import { useFormat, useT } from '../shared/i18n/I18nProvider';
import { messages } from './messages';
import './workshopCheckout.css';

const whole = value => {
  const text = String(value ?? '0');
  return /^-?[0-9]+$/.test(text) ? BigInt(text) : BigInt(Math.round(Number(text) || 0));
};

/** Auto discount + voucher + points of a quote: what the customer saves. */
export const quoteSavings = quote => (quote
  ? whole(quote.autoDiscountVnd) + whole(quote.voucherDiscountVnd) + whole(quote.pointDiscountVnd)
  : 0n);

/**
 * The one price breakdown of a workshop quote (003.1 FR-030, FR-033–FR-037), shared by the booking confirmation,
 * the cart benefits and the cart quote dialog so that every place names the same amount the same way. A discount row
 * shows only when it takes something off; pay-now and remaining always show. Every amount is a server fact.
 */
export function QuoteBreakdown({ quote, autoDiscountName = '', voucherName = '', showAutoHint = true }) {
  const t = useT(messages);
  const format = useFormat();
  if (!quote) return null;
  const vnd = value => format.money(String(whole(value)));
  const takesOff = value => whole(value) > 0n;

  return (
    <div className="wkc-totals" aria-live="polite">
      <div className="wkc-total-row">
        <span>{t('quote.gross')}</span><strong>{vnd(quote.grossVnd)}</strong>
      </div>
      {takesOff(quote.autoDiscountVnd) && (
        <div className="wkc-total-row is-auto-discount">
          <span>
            {autoDiscountName ? t('quote.autoNamed', { name: autoDiscountName }) : t('quote.auto')}
            {showAutoHint && <small style={{ display: 'block', fontWeight: 400, color: '#5b636e' }}>{t('quote.autoHint')}</small>}
          </span>
          <span>−{vnd(quote.autoDiscountVnd)}</span>
        </div>
      )}
      {takesOff(quote.voucherDiscountVnd) && (
        <div className="wkc-total-row is-voucher-discount">
          <span>{voucherName ? t('quote.voucherNamed', { name: voucherName }) : t('quote.voucher')}</span>
          <span>−{vnd(quote.voucherDiscountVnd)}</span>
        </div>
      )}
      {takesOff(quote.pointDiscountVnd) && (
        <div className="wkc-total-row is-point-discount">
          <span>{t('quote.points', { count: format.number(String(quote.pointsUsed || 0)) })}</span>
          <span>−{vnd(quote.pointDiscountVnd)}</span>
        </div>
      )}
      <div className="wkc-total-row is-after-discount">
        <span>{t('quote.finalTotal')}</span><span>{vnd(quote.finalTotalVnd)}</span>
      </div>

      <hr className="wkc-total-divider" />

      <div className="wkc-total-row is-deposit">
        <span>{t('quote.payNow')}</span><span>{vnd(quote.groupCollectionVnd)}</span>
      </div>
      <div className="wkc-total-row is-remaining">
        <span>{t('quote.remaining')}</span><span>{vnd(quote.remainingAtCheckoutVnd)}</span>
      </div>
    </div>
  );
}

/** One line for a page that shows the full breakdown further down: the total the offers take off. */
export function QuoteSavingsLine({ quote }) {
  const t = useT(messages);
  const format = useFormat();
  const saved = quoteSavings(quote);
  if (saved <= 0n) return null;
  return (
    <div className="wkc-total-row is-auto-discount wkc-savings-line" aria-live="polite">
      <span>{t('quote.savings')}</span><span>−{format.money(String(saved))}</span>
    </div>
  );
}
