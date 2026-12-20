import React, { useState } from 'react';
import { useFormat, useLanguage, useT } from '../shared/i18n/I18nProvider';
import { messages } from './messages';
import {
  nonRefundableNotice,
  collectionKindLabel,
  deferredNotice,
  formatSessionWindow,
  isDeferredGroup,
  isFreeGroup,
} from './groupDisplay';
import { EMPTY_CONTACT, validateBookingContact } from './contactValidation';
import { FIELD_STYLE, PhoneInput } from './PhoneInput';
import './workshopCheckout.css';

function formatCheckoutSession(startIso, endIso, language) {
  const start = new Date(startIso);
  const end = endIso ? new Date(endIso) : null;
  if (Number.isNaN(start.getTime())) return formatSessionWindow(startIso, endIso, language);
  const pad = n => String(n).padStart(2, '0');
  const startTime = `${pad(start.getHours())}:${pad(start.getMinutes())}`;
  const endTime = end && !Number.isNaN(end.getTime()) ? `${pad(end.getHours())}:${pad(end.getMinutes())}` : '';
  const timePart = endTime ? `${startTime} – ${endTime}` : startTime;
  const dd = pad(start.getDate());
  const mm = pad(start.getMonth() + 1);
  const yyyy = start.getFullYear();
  if (language === 'en') {
    const weekday = start.toLocaleDateString('en-US', { weekday: 'short' });
    return `${timePart} · ${weekday}, ${dd}/${mm}/${yyyy}`;
  }
  const dayNames = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
  const weekday = dayNames[start.getDay()];
  return `${timePart} - ${weekday}, Ngày ${dd} Tháng ${mm} Năm ${yyyy}`;
}

/**
 * The quote of a cart, shown before confirmation (003.1 FR-030, FR-033–FR-037). Every amount is a server fact from
 * `POST /api/v1/workshop-cart-quotes`; this panel only labels it.
 */
export function CartQuotePanel({
  quote,
  autoDiscountName = '',
  contact,
  onContactChange,
  onConfirm,
  onCancel,
  confirming,
  confirmError,
  validationErrors = {},
  failingLines = [],
  failingCode = null,
  packageHrefOf = null,
  branchNameOf = null,
  title,
}) {
  const t = useT(messages);
  const { language } = useLanguage();
  const format = useFormat();
  const [touched, setTouched] = useState({});
  const vnd = value => format.money(String(Math.round(Number(value || 0))));
  if (!quote) return null;

  const heading = title || t('quote.defaultTitle');
  const deferred = isDeferredGroup(quote.paymentMode);
  const free = isFreeGroup(quote.paymentMode);
  const contactValue = contact || EMPTY_CONTACT;
  const liveErrors = validateBookingContact(contactValue, language);
  const contactValid = Object.keys(liveErrors).length === 0;
  const fieldError = field => (touched[field] ? liveErrors[field] : validationErrors[field]);
  const touch = field => () => setTouched(current => (current[field] ? current : { ...current, [field]: true }));

  return (
    <section className="wkc-card cart-quote" aria-label={heading}>
      <h2 className="wkc-h2">{heading}</h2>

      {failingLines.length > 0 && failingCode === 'PACKAGE_NOT_AVAILABLE_AT_LOCATION' && (
        <div role="alert" className="wkc-error-text">
          <p style={{ margin: 0 }}>
            {t('quote.notAvailable', { lines: failingLines.map(index => t('quote.lineN', { n: Number(index) + 1 })).join(', ') })}
          </p>
          {packageHrefOf && failingLines.map(index => (
            <p key={index} style={{ margin: '4px 0 0' }}>
              <a className="text-link" href={packageHrefOf(index)}>{t('quote.pickOther', { n: Number(index) + 1 })}</a>
            </p>
          ))}
        </div>
      )}
      {failingLines.length > 0 && failingCode !== 'PACKAGE_NOT_AVAILABLE_AT_LOCATION' && (
        <p role="alert" className="wkc-error-text" style={{ margin: 0 }}>
          {t('quote.noCapacity', { lines: failingLines.map(index => t('quote.lineLower', { n: Number(index) + 1 })).join(', ') })}
        </p>
      )}

      <div className="wkc-quote-lines">
        {(quote.lines || []).map(line => (
          <article key={line.lineIndex} className="wkc-quote-line-card">
            <div className="wkc-quote-line-head">
              <h3 className="wkc-quote-line-title">{line.packageName || t('quote.package', { id: line.packageId })}</h3>
              <span className="wkc-quote-line-sub">{t('quote.ticketsPrice', { count: line.participantCount, price: vnd(line.pricePerParticipantVnd) })}</span>
            </div>
            {branchNameOf?.(line) && <p className="wkc-quote-line-branch">{branchNameOf(line)}</p>}
            {Array.isArray(line.sessions) && line.sessions.length > 0 && (
              <ul className="wkc-quote-sessions">
                {line.sessions.map(session => (
                  <li key={session.sessionReference}>
                    {formatCheckoutSession(session.scheduledStart, session.scheduledEnd, language)}
                  </li>
                ))}
              </ul>
            )}

            <div className="wkc-table-wrap">
              <table className="wkc-tickets-table cart-quote-tickets">
                <thead>
                  <tr>
                    <th scope="col">{t('quote.th.ticket')}</th>
                    <th scope="col">{t('quote.th.price')}</th>
                    <th scope="col">{t('quote.th.payNow')}</th>
                    <th scope="col">{t('quote.th.remaining')}</th>
                    <th scope="col">{t('quote.th.kind')}</th>
                  </tr>
                </thead>
                <tbody>
                  {(line.tickets || []).map(ticket => (
                    <tr key={`${line.lineIndex}-${ticket.participantOrdinal}`}>
                      <td>{t('quote.person', { n: ticket.participantOrdinal })}</td>
                      <td>{vnd(ticket.finalPriceVnd)}</td>
                      <td>{vnd(ticket.collectedAtBookingVnd)}</td>
                      <td>{vnd(ticket.remainingVnd)}</td>
                      <td><span className="status">{collectionKindLabel(ticket.collectionKind, language)}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>
        ))}
      </div>

      <div className="wkc-totals">
        <div className="wkc-total-row">
          <span>{t('quote.gross')}</span><strong>{vnd(quote.grossVnd)}</strong>
        </div>
        {Number(quote.autoDiscountVnd || 0) > 0 && (
          <div className="wkc-total-row is-auto-discount">
            <span>
              {autoDiscountName ? t('quote.autoNamed', { name: autoDiscountName }) : t('quote.auto')}
              <small style={{ display: 'block', fontWeight: 400, color: '#5b636e' }}>{t('quote.autoHint')}</small>
            </span>
            <span>−{vnd(quote.autoDiscountVnd)}</span>
          </div>
        )}
        {Number(quote.voucherDiscountVnd || 0) > 0 && (
          <div className="wkc-total-row is-voucher-discount">
            <span>{t('quote.voucher')}</span><span>−{vnd(quote.voucherDiscountVnd)}</span>
          </div>
        )}
        {Number(quote.pointDiscountVnd || 0) > 0 && (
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

      {deferred ? (
        <p role="note" className="wkc-notice-info">
          {deferredNotice(quote.remainingAtCheckoutVnd, language)}
        </p>
      ) : (
        <p role="note" className="wkc-notice-warn">
          {free ? t('quote.free') : ''}{nonRefundableNotice(language)}
        </p>
      )}

      <div className="wkc-contact-grid">
        <label className="wkc-field">
          {t('quote.email')}
          <input
            type="email"
            value={contactValue.contactEmail}
            onChange={event => onContactChange({ ...contactValue, contactEmail: event.target.value })}
            onBlur={touch('contactEmail')}
            disabled={confirming}
            required
            style={FIELD_STYLE}
          />
          {fieldError('contactEmail') && <small className="wkc-field-error">{fieldError('contactEmail')}</small>}
        </label>
        <div className="wkc-field">
          <label htmlFor="booking-contact-phone">{t('quote.phone')}</label>
          <PhoneInput
            id="booking-contact-phone"
            country={contactValue.contactPhoneCountry}
            value={contactValue.contactPhone}
            onCountryChange={contactPhoneCountry => onContactChange({ ...contactValue, contactPhoneCountry })}
            onValueChange={contactPhone => onContactChange({ ...contactValue, contactPhone })}
            onBlur={touch('contactPhone')}
            disabled={confirming}
            required
          />
          {fieldError('contactPhone') && <small className="wkc-field-error">{fieldError('contactPhone')}</small>}
        </div>
      </div>
      <p className="muted" style={{ fontSize: '13px', margin: 0 }}>
        {t('quote.companions')}
      </p>

      {confirmError && (
        <div role="alert" className="wkc-error-text">
          <strong>{t('quote.cannotConfirm')}</strong>
          <p style={{ margin: '4px 0 0' }}>{confirmError.messageKey ? t(confirmError.messageKey) : confirmError.message}</p>
          {confirmError.correlationId && (
            <p className="muted" style={{ fontSize: '12px', margin: 0 }}>{t('quote.correlation', { id: confirmError.correlationId })}</p>
          )}
        </div>
      )}

      {!contactValid && !confirming && (
        <p className="muted" role="note" style={{ fontSize: '13px', margin: 0 }}>{t('quote.contactNeeded')}</p>
      )}
      <div className="actions" style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
        <button type="button" className="wkc-btn-dark" onClick={onConfirm} disabled={confirming || !contactValid}>
          {confirming ? t('quote.confirming') : t('quote.confirm')}
        </button>
        {onCancel && (
          <button type="button" className="wkc-btn-outline" onClick={onCancel} disabled={confirming}>
            {t('quote.reselect')}
          </button>
        )}
      </div>
    </section>
  );
}
