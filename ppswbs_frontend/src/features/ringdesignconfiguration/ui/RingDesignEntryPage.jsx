import React from 'react';
import { useParams, useNavigate } from 'react-router';
import { useAuth } from '../../../shared/auth/AuthProvider';
import { useT } from '../../../shared/i18n/I18nProvider';
import { messages } from '../messages';
import '../ring-design.css';

export default function RingDesignEntryPage() {
  const { packageReference } = useParams();
  const navigate = useNavigate();
  const { status, userId } = useAuth();
  const isAuthenticated = status === 'signed-in' || Boolean(userId);
  const t = useT(messages);

  return (
    <div className="ring-design-container" data-testid="ring-design-entry-page">
      <div className="ring-design-header">
        <h1 className="ring-design-title">{t('featureTitle')}</h1>
        <p className="ring-design-subtitle">{t('featureSubtitle')}</p>
        <div className="ring-notice-banner" role="note">
          <span>ℹ️</span>
          <span>{t('workshopOnlyNotice')}</span>
        </div>
        {!isAuthenticated && (
          <div className="ring-notice-banner" role="note" style={{ background: '#eff6ff', borderColor: '#bfdbfe', color: '#1e40af', marginTop: '0.75rem' }}>
            <span>💡</span>
            <span>
              {t('entry.guestBannerBefore')}
              <a href={`/login?returnTo=${encodeURIComponent(window.location.pathname)}`} style={{ color: '#2563eb', fontWeight: 600 }}>
                {t('entry.guestBannerLink')}
              </a>
              {t('entry.guestBannerAfter')}
            </span>
          </div>
        )}
      </div>

      <div style={{ maxWidth: '1100px', margin: '2rem auto 0' }}>
        <h2 style={{ fontSize: '1.4rem', fontWeight: 600, marginBottom: '1.5rem', textAlign: 'center' }}>
          {t('chooseStartingPoint')}
        </h2>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1.5rem' }}>
          {/* Card 1: Choose from models */}
          <div
            className="ring-section-card"
            style={{
              cursor: 'pointer',
              border: '2px solid #e2e8f0',
              transition: 'all 0.2s ease',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
            onClick={() => navigate(`/workshops/${encodeURIComponent(packageReference)}/design/models`)}
          >
            <div>
              <div style={{ fontSize: '2.5rem', marginBottom: '1rem' }}>💍</div>
              <h3 style={{ fontSize: '1.2rem', fontWeight: 600, color: '#0f172a', margin: '0 0 0.5rem' }}>
                {t('modelChoiceTitle')}
              </h3>
              <p style={{ fontSize: '0.9rem', color: '#64748b', lineHeight: 1.5, margin: 0 }}>
                {t('modelChoiceDesc')}
              </p>
            </div>
            <button
              type="button"
              className="ring-btn-primary"
              style={{ marginTop: '1.5rem' }}
              onClick={(e) => {
                e.stopPropagation();
                navigate(`/workshops/${encodeURIComponent(packageReference)}/design/models`);
              }}
            >
              {t('selectModel')}
            </button>
          </div>

          {/* Card 2: Blank 2D design */}
          <div
            className="ring-section-card"
            style={{
              cursor: 'pointer',
              border: '2px solid #e2e8f0',
              transition: 'all 0.2s ease',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
            onClick={() => navigate(`/workshops/${encodeURIComponent(packageReference)}/design/configure?mode=BLANK`)}
          >
            <div>
              <div style={{ fontSize: '2.5rem', marginBottom: '1rem' }}>✨</div>
              <h3 style={{ fontSize: '1.2rem', fontWeight: 600, color: '#0f172a', margin: '0 0 0.5rem' }}>
                {t('blankChoiceTitle')}
              </h3>
              <p style={{ fontSize: '0.9rem', color: '#64748b', lineHeight: 1.5, margin: 0 }}>
                {t('blankChoiceDesc')}
              </p>
            </div>
            <button
              type="button"
              className="ring-btn-secondary"
              style={{ marginTop: '1.5rem', width: '100%' }}
              onClick={(e) => {
                e.stopPropagation();
                navigate(`/workshops/${encodeURIComponent(packageReference)}/design/configure?mode=BLANK`);
              }}
            >
              {t('startConfiguring')}
            </button>
          </div>

          {/* Card 3: Interactive 3D design */}
          <div
            className="ring-section-card"
            data-testid="entry-3d-card"
            style={{
              cursor: 'pointer',
              border: '2px solid #f59e0b',
              background: 'linear-gradient(180deg, #fffbeb 0%, #ffffff 100%)',
              transition: 'all 0.2s ease',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
            onClick={() => navigate(`/workshops/${encodeURIComponent(packageReference)}/design/configure-3d`)}
          >
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <span style={{ fontSize: '2.5rem' }}>🧊</span>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, padding: '0.2rem 0.6rem', borderRadius: '999px', background: '#0f172a', color: '#fbbf24' }}>
                  3D STUDIO
                </span>
              </div>
              <h3 style={{ fontSize: '1.2rem', fontWeight: 600, color: '#0f172a', margin: '0 0 0.5rem' }}>
                {t('threeDChoiceTitle')}
              </h3>
              <p style={{ fontSize: '0.9rem', color: '#64748b', lineHeight: 1.5, margin: 0 }}>
                {t('threeDChoiceDesc')}
              </p>
            </div>
            <button
              type="button"
              className="ring-btn-primary"
              data-testid="entry-3d-start-btn"
              style={{ marginTop: '1.5rem', background: '#b45309' }}
              onClick={(e) => {
                e.stopPropagation();
                navigate(`/workshops/${encodeURIComponent(packageReference)}/design/configure-3d`);
              }}
            >
              {t('start3DConfiguring')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

