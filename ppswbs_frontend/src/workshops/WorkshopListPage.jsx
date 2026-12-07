import React, { useEffect, useState } from 'react';
import { Link } from 'react-router';
import './workshopList.css';
import { listWorkshopPackages } from '../api/workshops';
import { useFormat, useT } from '../shared/i18n/I18nProvider';
import { messages } from './messages';
import { PackageImage } from './PackageImage';
import PackageReviewSummary from '../features/reviewmanagement/ui/PackageReviewSummary';
import {
  offersForPackage,
  usePublicWorkshopPrograms,
  WorkshopOfferBadges,
  WorkshopOfferPrice,
} from '../features/loyalty-promotion/publicOffers';

function formatDiscountValue(discount, format) {
  if (!discount) return '';
  if (discount.kind === 'PERCENT') return `${discount.percentage}%`;
  return format.money(discount.amount);
}

export function WorkshopListPage() {
  const t = useT(messages);
  const format = useFormat();
  const programs = usePublicWorkshopPrograms();
  const [packages, setPackages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeOfferModal, setActiveOfferModal] = useState(null);

  const fetchPackages = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await listWorkshopPackages();
      setPackages(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err?.detail || err?.message || t('list.loadError'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPackages();
  }, []);

  useEffect(() => {
    if (!activeOfferModal) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setActiveOfferModal(null);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [activeOfferModal]);

  const modalEntries = activeOfferModal
    ? [
        ...(activeOfferModal.offers?.auto?.program
          ? [{ kind: 'auto', program: activeOfferModal.offers.auto.program }]
          : []),
        ...(activeOfferModal.offers?.autoForBiggerOrder || []).map((program) => ({
          kind: 'auto',
          program,
        })),
        ...(activeOfferModal.offers?.vouchers || []).map((program) => ({
          kind: 'voucher',
          program,
        })),
      ]
    : [];

  return (
    <main className="wk-page">
      <h1 className="wk-title">{t('list.title')}</h1>

      {loading && (
        <div className="wk-state-box" role="status" aria-live="polite">
          <div className="wk-spinner" aria-hidden="true" />
          <p>{t('list.loading')}</p>
        </div>
      )}

      {error && !loading && (
        <div className="wk-state-box" role="alert">
          <p className="wk-error-text">{error}</p>
          <button type="button" className="wk-retry-btn" onClick={fetchPackages}>
            {t('list.retry')}
          </button>
        </div>
      )}

      {!loading && !error && packages.length === 0 && (
        <div className="wk-state-box">
          <p>{t('list.empty')}</p>
        </div>
      )}

      {!loading && !error && packages.length > 0 && (
        <div className="wk-grid">
          {packages.map((pkg, idx) => {
            const sessionCount = pkg.requiredSessionCount || 1;
            const durationHours = sessionCount * 2;
            const offers = offersForPackage(pkg, programs);
            const hasOffers = Boolean(
              offers &&
                (offers.auto ||
                  (offers.autoForBiggerOrder && offers.autoForBiggerOrder.length > 0) ||
                  (offers.vouchers && offers.vouchers.length > 0)),
            );

            return (
              <article className="wk-card" key={pkg.packageId}>
                <div className="wk-media">
                  <PackageImage
                    packageId={pkg.packageId}
                    imageMediaId={pkg.imageMediaId}
                    alt={pkg.name}
                    fallback={
                      <div
                        className={`ring-visual ${idx % 2 === 0 ? 'gold' : 'pair'}`}
                        aria-label={t('list.visualAria')}
                      >
                        <span />
                      </div>
                    }
                  />
                </div>

                <div className="wk-body">
                  <h2 className="wk-name">{pkg.name}</h2>
                  <p className="wk-desc">{pkg.description}</p>

                  <div className="wk-chips">
                    <span className="wk-chip">
                      {t('list.sessionsHours', { count: sessionCount, hours: durationHours })}
                    </span>
                    {Number(pkg.minParticipants) > 1 && (
                      <span className="wk-chip">👥 {t('list.ticketsMin', { min: pkg.minParticipants })}</span>
                    )}
                    {sessionCount > 1 && pkg.sameLocationRequired && (
                      <span className="wk-chip">{t('list.sameBranch')}</span>
                    )}
                  </div>

                  <p className="wk-price">
                    {pkg.publicPrice != null ? (
                      <>
                        <WorkshopOfferPrice
                          offers={offers}
                          fallback={format.money(String(Math.round(Number(pkg.publicPrice))))}
                        />{' '}
                        <small>{t('list.perPerson')}</small>
                      </>
                    ) : (
                      <span>{t('list.pricePending')}</span>
                    )}
                  </p>

                  {hasOffers && (
                    <button
                      type="button"
                      className="wk-offer-trigger"
                      onClick={() => setActiveOfferModal({ pkg, offers })}
                      aria-label={t('list.offerTapHint')}
                      title={t('list.offerTapHint')}
                    >
                      <WorkshopOfferBadges offers={offers} />
                    </button>
                  )}

                  <div className="wk-actions">
                    <Link
                      className="wk-book-btn"
                      to={`/workshops/${encodeURIComponent(pkg.packageId)}?focus=schedule`}
                    >
                      {t('list.choose')}
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {activeOfferModal && (
        <div
          className="wk-modal-backdrop"
          onClick={() => setActiveOfferModal(null)}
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
                {t('list.popupTitle', { name: activeOfferModal.pkg.name })}
              </h2>
              <button
                type="button"
                className="wk-modal-close"
                onClick={() => setActiveOfferModal(null)}
                aria-label={t('list.popupClose')}
              >
                ×
              </button>
            </div>

            <ul className="wk-modal-list">
              {modalEntries.map(({ kind, program }) => {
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
                  </li>
                );
              })}
            </ul>

            <div className="wk-modal-foot">
              <Link
                to="/promotions"
                className="wk-modal-link"
                onClick={() => setActiveOfferModal(null)}
              >
                {t('list.popupViewAll')}
              </Link>
              <button
                type="button"
                className="wk-modal-close-btn"
                onClick={() => setActiveOfferModal(null)}
              >
                {t('list.popupClose')}
              </button>
            </div>
          </div>
        </div>
      )}

      <PackageReviewSummary allPackages />
    </main>
  );
}
