import React, { useEffect } from 'react';
import { Link } from 'react-router';
import { useFormat, useT } from '../shared/i18n/I18nProvider';
import { messages } from './messages';
import { VoucherUseHint } from './VoucherUseHint';
import './workshopOfferModal.css';

function formatDiscountValue(discount, format) {
  if (!discount) return '';
  if (discount.kind === 'PERCENT') return `${discount.percentage}%`;
  return format.money(discount.amount);
}

/**
 * Checks whether a workshop package has any automatic discount or voucher badges to show.
 */
export function hasWorkshopOffers(offers) {
  return Boolean(
    offers &&
      (offers.auto ||
        (offers.autoForBiggerOrder && offers.autoForBiggerOrder.length > 0) ||
        (offers.vouchers && offers.vouchers.length > 0)),
  );
}

/**
 * Voucher & auto-discount detail modal for workshop packages.
 * Shared by /workshops (WorkshopListPage) and / (HomePage Div 2).
 */
export function WorkshopOfferModal({ pkg, offers, onClose }) {
  const t = useT(messages);
  const format = useFormat();

  useEffect(() => {
    if (!pkg) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [pkg, onClose]);

  if (!pkg || !offers) return null;

  const entries = [
    ...(offers.auto ? [{ kind: 'auto', program: offers.auto }] : []),
    ...(offers.autoForBiggerOrder || []).map((program) => ({ kind: 'auto', program })),
    ...(offers.vouchers || []).map((program) => ({ kind: 'voucher', program })),
  ];

  const packageTitle = pkg.name || pkg.title || '';

  return (
    <div
      className="wk-modal-backdrop"
      onClick={onClose}
      role="presentation"
    >
      <div
        className="wk-modal-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="wk-voucher-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="wk-modal-head">
          <h2 id="wk-voucher-modal-title" className="wk-modal-title">
            {t('list.popupTitle', { name: packageTitle })}
          </h2>
          <button
            type="button"
            className="wk-modal-close"
            onClick={onClose}
            aria-label={t('list.popupClose')}
          >
            ×
          </button>
        </div>

        <ul className="wk-modal-list">
          {entries.map(({ kind, program }) => {
            const minAmt = Number(program.minimumEligibleAmount || 0);
            return (
              <li key={`${kind}-${program.id}`} className="wk-modal-item">
                <div className="wk-modal-item-top">
                  <span className={`wk-modal-tag ${kind === 'voucher' ? 'is-voucher' : 'is-auto'}`}>
                    {kind === 'voucher' ? t('list.popupVoucher') : t('list.popupAuto')}
                  </span>
                  <strong className="wk-modal-discount">
                    -{formatDiscountValue(program.discount, format)}
                  </strong>
                </div>
                <div className="wk-modal-item-name">{program.name}</div>
                {program.code && (
                  <div className="wk-modal-item-meta">
                    {t('list.popupCode', { code: program.code })}
                  </div>
                )}
                <div className="wk-modal-item-meta">
                  {minAmt > 0
                    ? t('list.popupMinSpend', { amount: format.money(program.minimumEligibleAmount) })
                    : t('list.popupNoMin')}
                </div>
                {kind === 'voucher' && <VoucherUseHint program={program} className="wk-modal-item-meta" />}
              </li>
            );
          })}
        </ul>

        <div className="wk-modal-foot">
          <Link
            to="/promotions"
            className="wk-modal-link"
            onClick={onClose}
          >
            {t('list.popupViewAll')}
          </Link>
          <button
            type="button"
            className="wk-modal-close-btn"
            onClick={onClose}
          >
            {t('list.popupClose')}
          </button>
        </div>
      </div>
    </div>
  );
}
