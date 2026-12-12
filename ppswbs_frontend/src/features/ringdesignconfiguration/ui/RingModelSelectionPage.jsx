import React from 'react';
import { useParams, useNavigate } from 'react-router';
import { useWorkshopDesignOptions } from '../application/useWorkshopDesignOptions';
import { getDifficultyMeta } from '../domain/designPreview';
import { useT } from '../../../shared/i18n/I18nProvider';
import { messages } from '../messages';
import '../ring-design.css';

export default function RingModelSelectionPage() {
  const { packageReference } = useParams();
  const navigate = useNavigate();
  const { options, loading, error } = useWorkshopDesignOptions(packageReference);
  const t = useT(messages);

  const models = options?.models || [];

  return (
    <div className="ring-design-container" data-testid="ring-model-selection-page">
      <div className="ring-design-header">
        <h1 className="ring-design-title">{t('modelChoiceTitle')}</h1>
        <p className="ring-design-subtitle">{t('modelChoiceDesc')}</p>
        <button
          type="button"
          className="ring-btn-secondary"
          onClick={() => navigate(`/workshops/${encodeURIComponent(packageReference)}/design`)}
        >
          ← {t('backToModels')}
        </button>
      </div>

      {loading && (
        <div style={{ textAlign: 'center', padding: '3rem', color: '#64748b' }}>
          {t('models.loading')}
        </div>
      )}

      {error && (
        <div className="ring-error-card" role="alert">
          {error.message || t('models.loadError')}
        </div>
      )}

      {!loading && !error && models.length === 0 && (
        <div style={{ textAlign: 'center', padding: '3rem', color: '#64748b' }}>
          {t('models.empty')}
          <div style={{ marginTop: '1rem' }}>
            <button
              type="button"
              className="ring-btn-primary"
              style={{ width: 'auto' }}
              onClick={() => navigate(`/workshops/${encodeURIComponent(packageReference)}/design/configure?mode=BLANK`)}
            >
              {t('blankChoiceTitle')}
            </button>
          </div>
        </div>
      )}

      <div className="ring-cards-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))' }}>
        {models.map((model) => (
          <div
            key={model.modelReference}
            className="ring-section-card"
            style={{
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              cursor: 'pointer',
              border: '2px solid #e2e8f0',
            }}
            onClick={() => {
              navigate(
                `/workshops/${encodeURIComponent(packageReference)}/design/configure?mode=MODEL&modelRef=${encodeURIComponent(
                  model.modelReference
                )}`
              );
            }}
          >
            <div>
              {model.imageUrl && (
                <div
                  style={{
                    width: '100%',
                    height: '180px',
                    borderRadius: '8px',
                    overflow: 'hidden',
                    marginBottom: '1rem',
                    background: '#f1f5f9',
                  }}
                >
                  <img
                    src={model.imageUrl}
                    alt={model.name}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                </div>
              )}
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '8px' }}>
                <span
                  style={{
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    padding: '2px 8px',
                    borderRadius: '4px',
                    background: model.materialReference === 'MAT-COPPER' ? '#ffedd5' : model.materialReference === 'MAT-STAINLESS-STEEL' ? '#f1f5f9' : '#e0f2fe',
                    color: model.materialReference === 'MAT-COPPER' ? '#c2410c' : model.materialReference === 'MAT-STAINLESS-STEEL' ? '#334155' : '#0369a1',
                  }}
                >
                  {model.materialReference === 'MAT-COPPER' ? t('models.copper') : model.materialReference === 'MAT-STAINLESS-STEEL' ? t('models.steel') : t('material.silver925')}
                </span>
              </div>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 600, color: '#0f172a', margin: '0 0 0.4rem' }}>
                {model.name}
              </h3>
              <p style={{ fontSize: '0.85rem', color: '#64748b', lineHeight: 1.4, margin: '0 0 0.5rem' }}>
                {model.description}
              </p>
              {model.thicknessMm && model.bandWidthMm && (
                <div style={{ fontSize: '0.8rem', color: '#475569', marginBottom: '0.35rem' }}>
                  📐 {model.ringSize ? `Size ${model.ringSize} · ` : ''}Dày {model.thicknessMm}mm · Rộng {model.bandWidthMm}mm
                </div>
              )}
              {!model.isStaticFallback && model.estimatedPrice != null ? (
                <div style={{ fontSize: '0.88rem', fontWeight: 600, color: '#0369a1', marginBottom: '0.4rem' }}>
                  💰 Ước tính: {Number(model.estimatedPrice).toLocaleString('vi-VN')} đ
                </div>
              ) : (
                <div style={{ fontSize: '0.88rem', fontWeight: 600, color: '#64748b', marginBottom: '0.4rem' }}>
                  {t('models.pricePending')}
                </div>
              )}
              {model.difficultyScore !== undefined && (() => {
                const diff = getDifficultyMeta(model.difficultyScore, t);
                const levelLabel = model.difficultyLevel ? (t(`difficulty.${model.difficultyLevel}`) || diff.label) : diff.label;
                return (
                  <div style={{ fontSize: '0.8rem', color: '#64748b', marginBottom: '0.5rem' }}>
                    {t('models.estimatedDifficulty')}: <strong>{diff.score}</strong> ({levelLabel})
                  </div>
                );
              })()}
            </div>
            <button
              type="button"
              className="ring-btn-primary"
              onClick={(e) => {
                e.stopPropagation();
                navigate(
                  `/workshops/${encodeURIComponent(packageReference)}/design/configure?mode=MODEL&modelRef=${encodeURIComponent(
                    model.modelReference
                  )}`
                );
              }}
            >
              {t('selectModel')}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
