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
import { hasWorkshopOffers, WorkshopOfferModal } from './WorkshopOfferModal';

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
            const hasOffers = hasWorkshopOffers(offers);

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
        <WorkshopOfferModal
          pkg={activeOfferModal.pkg}
          offers={activeOfferModal.offers}
          onClose={() => setActiveOfferModal(null)}
        />
      )}

      <PackageReviewSummary allPackages />
    </main>
  );
}
