import React, { useEffect } from 'react';
import { Link } from 'react-router';
import { useFormat, useT } from '../../../../shared/i18n/I18nProvider';
import { messages } from '../messages';

function formatDiscountValue(discount, format) {
  if (!discount) return '';
  return discount.kind === 'PERCENT'
    ? `${discount.percentage}%`
    : format.money(discount.amount);
}

/**
 * Checks whether a product has any automatic discount or voucher badges to show.
 */
export function hasProductOffers(offers) {
  return Boolean(
    offers &&
      (offers.auto ||
        (offers.autoForBiggerOrder && offers.autoForBiggerOrder.length > 0) ||
        (offers.vouchers && offers.vouchers.length > 0)),
  );
}

/**
 * Voucher & auto-discount detail modal matching WorkshopListPage's popup.
 * Shared by /products (PublicProductGrid) and / (HomePage Ready Rings).
 */
export function ProductOfferModal({ product, offers, onClose }) {
  const t = useT(messages);
  const format = useFormat();

  useEffect(() => {
    if (!product) return undefined;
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
  }, [product, onClose]);

  if (!product || !offers) return null;

  const autoProgram = offers.auto?.program || offers.auto;
  const entries = [
    ...(autoProgram ? [{ kind: 'auto', program: autoProgram }] : []),
    ...(offers.autoForBiggerOrder || []).map((program) => ({ kind: 'auto', program })),
    ...(offers.vouchers || []).map((program) => ({ kind: 'voucher', program })),
  ];

  return (
    <div
      className="pm-offer-modal-backdrop"
      onClick={onClose}
      role="presentation"
    >
      <div
        className="pm-offer-modal-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pm-voucher-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pm-offer-modal-head">
          <h2 id="pm-voucher-modal-title" className="pm-offer-modal-title">
            {t('offerModal.title', { name: product.name })}
          </h2>
          <button
            type="button"
            className="pm-offer-modal-close"
            onClick={onClose}
            aria-label={t('offerModal.close')}
          >
            ×
          </button>
        </div>

        <ul className="pm-offer-modal-list">
          {entries.map(({ kind, program }) => {
            const minAmt = Number(program.minimumEligibleAmount || 0);
            return (
              <li key={`${kind}-${program.id}`} className="pm-offer-modal-item">
                <div className="pm-offer-modal-item-top">
                  <span className={`pm-offer-modal-tag ${kind === 'voucher' ? 'is-voucher' : 'is-auto'}`}>
                    {kind === 'voucher' ? t('offerModal.voucher') : t('offerModal.auto')}
                  </span>
                  <strong className="pm-offer-modal-discount">
                    -{formatDiscountValue(program.discount, format)}
                  </strong>
                </div>
                <div className="pm-offer-modal-item-name">{program.name}</div>
                {program.code && (
                  <div className="pm-offer-modal-item-meta">
                    {t('offerModal.code', { code: program.code })}
                  </div>
                )}
                <div className="pm-offer-modal-item-meta">
                  {minAmt > 0
                    ? t('offerModal.minSpend', { amount: format.money(program.minimumEligibleAmount) })
                    : t('offerModal.noMin')}
                </div>
              </li>
            );
          })}
        </ul>

        <div className="pm-offer-modal-foot">
          <Link to="/promotions" className="pm-offer-modal-link" onClick={onClose}>
            {t('offerModal.viewAll')}
          </Link>
          <button type="button" className="pm-offer-modal-close-btn" onClick={onClose}>
            {t('offerModal.close')}
          </button>
        </div>
      </div>
    </div>
  );
}
