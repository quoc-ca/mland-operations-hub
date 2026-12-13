import React from 'react';
import { useNavigate } from 'react-router';
import { useT } from '../../../shared/i18n/I18nProvider';
import { messages } from '../messages';
import '../ring-design.css';

export default function RingDesignEntryPage() {
  const navigate = useNavigate();
  const t = useT(messages);

  return (
    <div className="ring-design-container ring-entry-page" data-testid="ring-design-entry-page">
      <div className="ring-entry-grid">
        {/* Div 1: col 1 - col 12 */}
        <div className="ring-entry-col-12 ring-design-header">
          <h1 className="ring-design-title">{t('featureTitle')}</h1>
          <p className="ring-design-subtitle">{t('featureSubtitle')}</p>
          {/* Sub div 1: col 1 - col 12 */}
          <div className="ring-entry-col-12">
            <div className="ring-notice-banner" role="note">
              <span>{t('workshopOnlyNotice')}</span>
            </div>
          </div>
        </div>

        {/* Div 2: col 1 - col 12 */}
        <div className="ring-entry-col-12 ring-entry-starting-section">
          <h2 className="ring-entry-section-title">{t('chooseStartingPoint')}</h2>

          {/* Sub div 1: col 1 - col 12 (3 boxes, 4 cols each on laptop/tablet) */}
          <div className="ring-entry-col-12 ring-entry-cards-grid">
            {/* Box 1: Package Suggested Models */}
            <div
              className="ring-entry-card ring-entry-card--plain"
              data-testid="entry-models-card"
              onClick={() => navigate('/design/rings/models')}
            >
              <div className="ring-entry-card-body">
                <h3 className="ring-entry-card-title">{t('modelChoiceTitle')}</h3>
                <p className="ring-entry-card-desc">{t('modelChoiceDesc')}</p>
              </div>
              <div className="ring-entry-card-actions">
                <button
                  type="button"
                  className="ring-btn-primary"
                  data-testid="entry-models-start-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate('/design/rings/models');
                  }}
                >
                  {t('selectModel')}
                </button>
              </div>
            </div>

            {/* Box 2: 2D Configuration */}
            <div
              className="ring-entry-card ring-entry-card--bg"
              data-testid="entry-2d-card"
              style={{ '--ring-entry-bg-image': "url('/ring-design/entry-2d.jpg')" }}
              onClick={() => navigate('/design/rings/configure?mode=BLANK')}
            >
              <div className="ring-entry-card-body">
                <h3 className="ring-entry-card-title">{t('blankChoiceTitle')}</h3>
                <p className="ring-entry-card-desc">{t('blankChoiceDesc')}</p>
              </div>
              <div className="ring-entry-card-actions">
                <button
                  type="button"
                  className="ring-btn-primary"
                  data-testid="entry-2d-start-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate('/design/rings/configure?mode=BLANK');
                  }}
                >
                  {t('startConfiguring')}
                </button>
              </div>
            </div>

            {/* Box 3: 3D Configuration */}
            <div
              className="ring-entry-card ring-entry-card--bg"
              data-testid="entry-3d-card"
              style={{ '--ring-entry-bg-image': "url('/ring-design/entry-3d.jpg')" }}
              onClick={() => navigate('/design/rings/configure-3d')}
            >
              <div className="ring-entry-card-body">
                <h3 className="ring-entry-card-title">{t('threeDChoiceTitle')}</h3>
                <p className="ring-entry-card-desc">{t('threeDChoiceDesc')}</p>
              </div>
              <div className="ring-entry-card-actions">
                <button
                  type="button"
                  className="ring-btn-primary"
                  data-testid="entry-3d-start-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate('/design/rings/configure-3d');
                  }}
                >
                  {t('start3DConfiguring')}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
