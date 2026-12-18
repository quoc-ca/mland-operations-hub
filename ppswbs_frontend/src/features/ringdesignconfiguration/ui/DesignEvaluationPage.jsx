import React, { useEffect, useState, useMemo } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router';
import { useWorkshopRingDesignApi, getStoredGuestSession } from '../api/useWorkshopRingDesignApi';
import { useWorkshopDesignCommand } from '../application/useWorkshopDesignCommand';
import { useAuth } from '../../../shared/auth/AuthProvider';
import { useRole } from '../../../shared/auth/useRole';
import {
  isEmailNotVerifiedError,
  useEmailVerificationGate,
} from '../../accountmanagement';
import { RequireSession } from '../../../shared/auth/RequireSession';
import { useLanguage, useT, useFormat, useEnumLabel } from '../../../shared/i18n/I18nProvider';
import { wholeMoney } from '../domain/designFormat';
import { listWorkshopPackages } from '../../../api/workshops';
import RingPreview from './RingPreview';
import RingCanvas3D from './threed/RingCanvas3D';
import ProtectedMediaImg from '../../../shared/ui/ProtectedMediaImg';
import { derivePreviewModel, derive3dPreviewModel, getDifficultyMeta } from '../domain/designPreview';
import { getErrorMessage } from '../domain/designErrors';
import { messages } from '../messages';
import '../ring-design.css';

function hasVietnameseDiacritics(value) {
  return typeof value === 'string' && /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(value);
}

function localizeRecommendationText(text, lang, enFallback) {
  if (lang !== 'en') return text || '';
  if (!text) return enFallback;
  if (hasVietnameseDiacritics(text)) return enFallback;
  return text;
}

export default function DesignEvaluationPage() {
  const { packageReference, designId } = useParams();
  const [searchParams] = useSearchParams();
  const isJustSaved = searchParams.get('saved') === 'true';
  const navigate = useNavigate();
  const { status, userId } = useAuth();
  const isAuthenticated = status === 'signed-in' || Boolean(userId);
  const role = useRole();
  const canConsult = !role || role === 'MEMBER';
  const api = useWorkshopRingDesignApi();
  const { ensureVerifiedEmail, openVerificationRequiredNotice } = useEmailVerificationGate();

  const [design, setDesign] = useState(null);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(null);
  const [showArchiveConfirm, setShowArchiveConfirm] = useState(false);
  const [publishedPackages, setPublishedPackages] = useState([]);

  const { loading: archiving, error: archiveError, executeArchive } = useWorkshopDesignCommand(isAuthenticated);

  useEffect(() => {
    listWorkshopPackages()
      .then((data) => setPublishedPackages(Array.isArray(data) ? data : []))
      .catch(() => { });
  }, []);

  useEffect(() => {
    if (status === 'loading') return;
    async function load() {
      setLoading(true);
      setFetchError(null);
      try {
        const res = await api.getDesign(designId, getStoredGuestSession(), isAuthenticated);
        setDesign(res);
      } catch (err) {
        setFetchError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [api, designId, isAuthenticated, status]);

  const { language } = useLanguage();
  const lang = language === 'en' ? 'en' : 'vi';
  const tFn = useT(messages);
  const t = Object.assign((k, p) => tFn(k, p), messages[lang]);
  const fmt = useFormat();
  const statusLabel = useEnumLabel(messages, 'status');

  const is3dMode = design?.componentSnapshot?.renderMode === '3D';
  const previewModel = useMemo(() => {
    if (!design?.componentSnapshot) return derivePreviewModel(null, t);
    return is3dMode
      ? derive3dPreviewModel(design.componentSnapshot, t)
      : derivePreviewModel(design.componentSnapshot, t);
  }, [design, is3dMode, t]);

  const recommendation = useMemo(() => {
    const evalData = design?.evaluation || {};
    const code = evalData.recommendationCode;
    const difficultyLevel = evalData.difficultyLevel || 'EASY';

    if (code === 'TOO_RISKY' || difficultyLevel === 'TOO_RISKY') {
      return {
        packageId: null,
        packageUrl: null,
        packageName: null,
        isTooRisky: true,
        noMappedPackage: false,
        reason: localizeRecommendationText(
          evalData.recommendationReason,
          lang,
          lang === 'en'
            ? 'This ring design is too complex to craft safely in a self-guided manual workshop.'
            : 'Mẫu nhẫn quá rủi ro để người dùng tự tay chế tạo'
        ),
        note: localizeRecommendationText(
          evalData.materialDisclosure,
          lang,
          lang === 'en'
            ? 'Technical complexity exceeds manual workshop safety thresholds. Please submit a custom design request so Mland artisans can craft it for you.'
            : 'Độ khó kỹ thuật vượt quá khả năng thực hiện an toàn tại workshop thủ công. Quý khách vui lòng gửi yêu cầu thiết kế riêng để nghệ nhân Mland gia công chuyên nghiệp.'
        ),
      };
    }

    if (code === 'NO_MAPPED_PACKAGE' || !evalData.recommendedPackageReference) {
      return {
        packageId: null,
        packageUrl: '/workshops',
        packageName: null,
        isTooRisky: false,
        noMappedPackage: true,
        reason: localizeRecommendationText(
          evalData.recommendationReason,
          lang,
          lang === 'en'
            ? 'This difficulty level does not currently have a mapped workshop package open for booking; please explore our general workshop packages.'
            : 'Hiện chưa có gói workshop tự làm được cấu hình cho mức độ khó này.'
        ),
        note: evalData.materialDisclosure
          ? localizeRecommendationText(
              evalData.materialDisclosure,
              lang,
              lang === 'en'
                ? 'Material weight or crafting difficulty advisory applies to this configuration.'
                : evalData.materialDisclosure
            )
          : null,
      };
    }

    const ref = evalData.recommendedPackageReference;
    const matched = publishedPackages.find(
      (p) =>
        String(p.packageId ?? '') === String(ref) ||
        String(p.id ?? '') === String(ref) ||
        String(p.packageReference ?? '') === String(ref) ||
        String(p.code ?? '') === String(ref)
    );
    const resolvedPackageId = matched?.packageId ?? matched?.id ?? ref;
    const resolvedUrl = evalData.packageUrl || (resolvedPackageId ? `/workshops/${encodeURIComponent(resolvedPackageId)}` : '/workshops');

    return {
      packageId: resolvedPackageId,
      packageUrl: resolvedUrl,
      packageName: matched?.name || ref,
      isTooRisky: false,
      noMappedPackage: false,
      reason: localizeRecommendationText(
        matched?.description || evalData.recommendationReason || '',
        lang,
        lang === 'en'
          ? `Recommended workshop package matching difficulty level ${difficultyLevel}.`
          : (matched?.description || evalData.recommendationReason || '')
      ),
      note: evalData.materialDisclosure
        ? localizeRecommendationText(
            evalData.materialDisclosure,
            lang,
            lang === 'en'
              ? 'Material weight or crafting difficulty advisory applies to this configuration.'
              : evalData.materialDisclosure
          )
        : null,
    };
  }, [design, publishedPackages, lang]);

  const handleArchive = async () => {
    if (isAuthenticated) {
      const verified = await ensureVerifiedEmail({ role: 'MEMBER' });
      if (!verified) return;
    }
    try {
      const res = await executeArchive(designId, design.designVersion);
      setDesign(res);
      setShowArchiveConfirm(false);
    } catch (err) {
      if (isEmailNotVerifiedError(err)) {
        setShowArchiveConfirm(false);
        openVerificationRequiredNotice();
      }
      // Other errors handled by command hook
    }
  };

  const handleProceedBooking = () => {
    navigate('/workshops');
  };

  const handleCustomDesignRequest = () => {
    if (!design) return;
    const ref = design.designId || designId;
    navigate(`/design-requests/new?designReference=${encodeURIComponent(ref)}`);
  };

  if (!isAuthenticated && status !== 'loading') {
    return (
      <div className="ring-design-container">
        <RequireSession
          requiredText={
            lang === 'en'
              ? 'Please sign in to view your saved ring design.'
              : 'Vui lòng đăng nhập để xem thông tin mẫu thiết kế đã lưu.'
          }
        />
      </div>
    );
  }

  if (loading) {
    return (
      <div className="ring-design-container" style={{ textAlign: 'center', padding: '4rem' }}>
        <p>{lang === 'en' ? 'Loading design evaluation results...' : 'Đang tải kết quả thẩm định thiết kế...'}</p>
      </div>
    );
  }

  if (fetchError) {
    return (
      <div className="ring-design-container">
        <div className="ring-error-card" role="alert">
          {fetchError}
        </div>
        <button
          type="button"
          className="ring-btn-secondary"
          onClick={() => navigate(`/workshops/${encodeURIComponent(packageReference)}/design`)}
        >
          {t.restartFlow}
        </button>
      </div>
    );
  }

  const evalData = design?.evaluation || {};

  const evaluationMetricsBlock = (
    <div className="ring-section-card">
      <h2 className="ring-section-title">{t('eval.metricsHeading')}</h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(180px, 100%), 1fr))', gap: '1rem', marginTop: '1rem' }}>
        <div style={{ background: '#f8fafc', padding: '1.25rem', borderRadius: '8px', border: '1px solid #e2e8f0', minWidth: 0 }}>
          <div style={{ fontSize: '0.85rem', color: '#64748b', marginBottom: '0.35rem' }}>
            {t.estimatedPriceLabel}
          </div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#b45309' }}>
            {evalData.estimatedPrice
              ? wholeMoney(fmt, evalData.estimatedPrice)
              : t('eval.perPackage')}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '0.25rem' }}>
            {t.advisoryBadge} {t('eval.depositUnchanged')}
          </div>
        </div>

        {(() => {
          const effExcessCost = Number(evalData.excessMaterialCost || previewModel.excessMaterialCost || 0);
          return (
            <div style={{ background: '#f8fafc', padding: '1.25rem', borderRadius: '8px', border: '1px solid #e2e8f0', minWidth: 0 }}>
              <div style={{ fontSize: '0.85rem', color: '#64748b', marginBottom: '0.35rem' }}>
                {t.weightSummary}
              </div>
              <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#0f172a' }}>
                {evalData.estimatedWeightGrams
                  ? `${evalData.estimatedWeightGrams} g`
                  : `${previewModel.estimatedWeightGrams?.toFixed(2) || '3.00'} g`}
              </div>
              <div style={{ fontSize: '0.75rem', color: effExcessCost > 0 ? '#b45309' : '#166534', marginTop: '0.25rem' }}>
                {effExcessCost > 0
                  ? t('eval.overQuota', { amount: wholeMoney(fmt, effExcessCost) })
                  : t('eval.withinQuota')}
              </div>
            </div>
          );
        })()}

        {(() => {
          const diffMeta = getDifficultyMeta(evalData.difficultyScore, t);
          const levelLabel = evalData.difficultyLevel ? (t(`difficulty.${evalData.difficultyLevel}`) || diffMeta.label) : diffMeta.label;
          return (
            <div
              style={{ background: '#f8fafc', padding: '1.25rem', borderRadius: '8px', border: '1px solid #e2e8f0', minWidth: 0 }}
              data-testid="evaluation-difficulty-card"
            >
              <div style={{ fontSize: '0.85rem', color: '#64748b', marginBottom: '0.35rem' }}>
                {t.difficultyLabel}
              </div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.5rem' }}>
                <span style={{ fontSize: '1.5rem', fontWeight: 700, color: '#0f172a' }}>
                  {diffMeta.score}
                </span>
                <span
                  style={{
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    color: diffMeta.badgeColor,
                    backgroundColor: diffMeta.badgeBg,
                    padding: '0.15rem 0.5rem',
                    borderRadius: '4px',
                  }}
                  data-testid="difficulty-badge"
                >
                  {levelLabel}
                </span>
              </div>
              <div style={{ fontSize: '0.75rem', color: '#475569', marginTop: '0.35rem', lineHeight: 1.4 }} data-testid="difficulty-note">
                {diffMeta.isVeryHard ? (
                  <span style={{ color: '#b91c1c', fontWeight: 600 }}>
                    ⚠️ {t('eval.note')}: {diffMeta.note}
                  </span>
                ) : (
                  <span>{t('eval.note')}: {diffMeta.note}</span>
                )}
              </div>
              {evalData.rulesVersion && (
                <div style={{ fontSize: '0.7rem', color: '#94a3b8', marginTop: '0.25rem' }}>
                  {t.rulesVersionLabel}: {evalData.rulesVersion}
                </div>
              )}
              {diffMeta.isVeryHard && (
                <div
                  style={{
                    marginTop: '0.6rem',
                    padding: '0.5rem 0.75rem',
                    background: '#fef2f2',
                    border: '1px solid #fecaca',
                    borderRadius: '6px',
                    color: '#991b1b',
                    fontSize: '0.75rem',
                    lineHeight: 1.4,
                  }}
                  data-testid="difficulty-very-hard-warning"
                >
                  💡 <strong>{t('eval.advicePrefix')}</strong> {diffMeta.advice}
                </div>
              )}
            </div>
          );
        })()}
      </div>
    </div>
  );

  return (
    <div className="ring-design-container ring-eval-page" data-testid="design-evaluation-page">
      {/* DIV 0: Header */}
      <div className="ring-design-header">
        <div className="ring-eval-top-nav">
          <button
            type="button"
            className="ring-back-btn"
            onClick={() => navigate('/my/designs')}
            data-testid="eval-back-to-list-btn"
          >
            <span aria-hidden="true">←</span>{' '}
            <span>{lang === 'en' ? 'Back to Designs List' : 'Quay lại danh sách'}</span>
          </button>
          <button
            type="button"
            className="ring-btn-secondary ring-eval-top-saved-btn"
            onClick={() => navigate('/my/designs')}
            data-testid="eval-top-saved-designs-btn"
          >
            <span className="material-symbols-outlined" aria-hidden="true" style={{ fontSize: '1.05rem', lineHeight: 1 }}>
              collections_bookmark
            </span>
            <span>{t.viewSavedDesigns}</span>
          </button>
        </div>
        {isJustSaved && (
          <div className="ring-eval-just-saved-banner" role="status" data-testid="eval-just-saved-banner">
            <span>✓ {t.designSavedSuccess}</span>
            <button
              type="button"
              className="ring-btn-secondary ring-eval-banner-saved-btn"
              onClick={() => navigate('/my/designs')}
              data-testid="eval-banner-saved-designs-btn"
            >
              {t.viewSavedDesigns} →
            </button>
          </div>
        )}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', minWidth: 0, maxWidth: '100%' }}>
          <div style={{ minWidth: 0, maxWidth: '100%' }}>
            <h1 className="ring-design-title">{t.evaluationTitle}</h1>
            <p className="ring-design-subtitle">
              {t('eval.designCode')}: <strong>{design?.designId}</strong> · {t('versionLabel')} {design?.designVersion}
            </p>
          </div>
          <div>
            <span className={`ring-status-badge ${design?.status?.toLowerCase() || 'draft'}`}>
              {statusLabel(design?.status)}
            </span>
          </div>
        </div>
        <div className="ring-notice-banner" role="note">
          <span>ℹ️</span>
          <span>{t.advisoryWarning}</span>
        </div>
      </div>

      {archiveError && (
        <div className="ring-error-card" role="alert">
          {archiveError}
        </div>
      )}

      {/* Surface Texture Warning */}
      {(evalData.warnings?.length > 0 || previewModel.showSurfaceTextureWarning) && (
        <div
          style={{
            marginBottom: '1rem',
            padding: '0.85rem 1rem',
            borderRadius: '8px',
            background: '#fffbeb',
            border: '1.5px solid #f59e0b',
            color: '#92400e',
            fontSize: '0.875rem',
            lineHeight: 1.5,
          }}
          data-testid="evaluation-surface-texture-warning"
        >
          {evalData.warnings?.[0] || t.surfaceTextureWarning}
        </div>
      )}

      {/* DIV 1 (col 1-6) & DIV 2 (col 7-12) */}
      <div className="ring-eval-top-grid">
        <section className="ring-eval-div1" data-testid="eval-div1">
          {is3dMode ? (
            <RingCanvas3D
              config={design.componentSnapshot}
              readOnly={true}
              fallbackImageUrl={design.componentSnapshot?.previewImageUrl}
              height={420}
            />
          ) : (
            <RingPreview previewModel={previewModel} readOnly={true} viewMode="front" />
          )}
        </section>

        <section className="ring-eval-div2" data-testid="eval-div2">
          {is3dMode ? (
            evaluationMetricsBlock
          ) : (
            <>
              <RingPreview previewModel={previewModel} readOnly={true} viewMode="side" />
              <div className="ring-section-card ring-eval-dims-card">
                <h3 className="ring-section-title" style={{ marginBottom: '0.75rem' }}>{t('dimensionsHeading')}</h3>
                <div className="ring-summary-box" style={{ background: 'transparent', padding: 0 }}>
                  <div className="ring-summary-item">
                    <span className="ring-summary-label">{t.sizeSummary}</span>
                    <span className="ring-summary-value">Size {previewModel.ringSize} ({previewModel.circumferenceMm} mm)</span>
                  </div>
                  <div className="ring-summary-item">
                    <span className="ring-summary-label">{t.thicknessSummary}</span>
                    <span className="ring-summary-value">{previewModel.thicknessMm?.toFixed(1)} mm</span>
                  </div>
                  <div className="ring-summary-item">
                    <span className="ring-summary-label">{t.bandWidthSummary}</span>
                    <span className="ring-summary-value">{previewModel.bandWidthMm?.toFixed(1)} mm</span>
                  </div>
                </div>
              </div>
            </>
          )}
        </section>
      </div>

      {/* DIV 3 (col 1-12): Metrics (2D), Workshop Recommendation, Summary & Horizontal Action Buttons */}
      <section className="ring-eval-div3" data-testid="eval-div3">
        {!is3dMode && evaluationMetricsBlock}

        {/* Workshop Recommendation or Too Risky */}
        {recommendation.isTooRisky ? (
          <div
            className="ring-section-card"
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '0.65rem',
              background: '#fef2f2',
              borderColor: '#fecaca',
            }}
            data-testid="too-risky-recommendation-card"
          >
            <div style={{ fontWeight: 700, fontSize: '1rem', color: '#991b1b', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              {lang === 'en' ? '⚠️ Craftsmanship Difficulty Warning' : '⚠️ Cảnh báo độ khó chế tác'}
            </div>
            <div
              style={{
                fontSize: '0.9rem',
                color: '#991b1b',
                fontWeight: 600,
                lineHeight: 1.45,
              }}
              data-testid="recommended-workshop-reason"
            >
              {recommendation.reason}
            </div>
            {recommendation.note && (
              <div
                style={{
                  fontSize: '0.8rem',
                  color: '#7f1d1d',
                  lineHeight: 1.4,
                }}
                data-testid="recommended-workshop-note"
              >
                {recommendation.note}
              </div>
            )}
            <div>
              <button
                type="button"
                className="ring-btn-secondary"
                style={{
                  color: '#0284c7',
                  borderColor: '#bae6fd',
                  backgroundColor: '#ffffff',
                }}
                onClick={() => navigate(`/design-requests/new?designReference=${encodeURIComponent(designId)}`)}
              >
                {lang === 'en' ? 'Submit custom design request for this ring →' : 'Gửi yêu cầu thiết kế cho mẫu này →'}
              </button>
            </div>
          </div>
        ) : recommendation.noMappedPackage ? (
          <div className="ring-section-card" data-testid="no-mapped-package-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
              <div style={{ fontWeight: 700, fontSize: '1rem', color: '#0f172a' }}>
                {t('rec.heading')}
              </div>
              <button
                type="button"
                className="ring-btn-secondary"
                style={{ width: 'auto' }}
                onClick={() => navigate('/workshops')}
                data-testid="browse-workshops-btn"
              >
                {lang === 'en' ? 'Browse Workshops →' : 'Xem các gói Workshop →'}
              </button>
            </div>
            <p
              style={{
                margin: '0.6rem 0 0',
                fontSize: '0.85rem',
                color: '#475569',
                lineHeight: 1.45,
              }}
              data-testid="recommended-workshop-reason"
            >
              {recommendation.reason}
            </p>
            {recommendation.note && (
              <p
                style={{
                  margin: '0.45rem 0 0',
                  fontSize: '0.8rem',
                  color: '#b45309',
                  fontWeight: 600,
                  lineHeight: 1.4,
                }}
                data-testid="recommended-workshop-note"
              >
                {lang === 'en' ? '⚠️ Note:' : '⚠️ Ghi chú:'} {recommendation.note}
              </p>
            )}
          </div>
        ) : (
          <div className="ring-section-card" data-testid="workshop-recommendation-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
              <div style={{ fontWeight: 700, fontSize: '1rem', color: '#0f172a' }}>
                {t('rec.heading')}
              </div>
              <button
                type="button"
                className="ring-btn-primary"
                style={{
                  backgroundColor: '#0284c7',
                  borderColor: '#0284c7',
                  color: '#ffffff',
                  width: 'auto',
                }}
                onClick={() => navigate(recommendation.packageUrl || `/workshops/${encodeURIComponent(recommendation.packageId)}`)}
                data-testid="recommended-workshop-btn"
              >
                {recommendation.packageName}
              </button>
            </div>
            <p
              style={{
                margin: '0.6rem 0 0',
                fontSize: '0.85rem',
                color: '#475569',
                lineHeight: 1.45,
              }}
              data-testid="recommended-workshop-reason"
            >
              {recommendation.reason}
            </p>
            {recommendation.note && (
              <p
                style={{
                  margin: '0.45rem 0 0',
                  fontSize: '0.8rem',
                  color: '#b45309',
                  fontWeight: 600,
                  lineHeight: 1.4,
                }}
                data-testid="recommended-workshop-note"
              >
                {lang === 'en' ? '⚠️ Note:' : '⚠️ Ghi chú:'} {recommendation.note}
              </p>
            )}
          </div>
        )}

        {/* Configuration Breakdown (Summary) */}
        <div className="ring-section-card">
          <h2 className="ring-section-title">{t.summaryHeading}</h2>
          <div className="ring-summary-box" style={{ background: 'transparent', padding: 0 }}>
            <div className="ring-summary-item">
              <span className="ring-summary-label">{t.materialSummary}</span>
              <span className="ring-summary-value">{previewModel.material?.label}</span>
            </div>
            <div className="ring-summary-item">
              <span className="ring-summary-label">{t.shapeSummary}</span>
              <span className="ring-summary-value">
                {is3dMode
                  ? (lang === 'en' && previewModel.sectorCount === 1
                    ? '3D Design (1 sector)'
                    : t('eval.design3dBadge', { count: previewModel.sectorCount }))
                  : previewModel.shape?.label}
              </span>
            </div>
            {is3dMode && previewModel.sectors?.length > 0 && (
              <div className="ring-summary-item">
                <span className="ring-summary-label">{t('eval.sectorDetailsTitle')}</span>
                <div className="ring-summary-value" style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                  {previewModel.sectors.map((s, idx) => (
                    <div key={idx} style={{ fontSize: '0.8rem', color: '#334155' }}>
                      {t('eval.sectorLine', {
                        idx: idx + 1,
                        profile: t(`threed.profile.${s.profileShape}`) || s.profileShape,
                        texture: t(`threed.texture.${s.surfaceTexture}`) || s.surfaceTexture,
                        thickness: s.thicknessMm,
                        width: s.bandWidthMm,
                      })}
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div className="ring-summary-item">
              <span className="ring-summary-label">{t.sizeSummary}</span>
              <span className="ring-summary-value">Size {previewModel.ringSize} ({previewModel.circumferenceMm} mm)</span>
            </div>
            <div className="ring-summary-item">
              <span className="ring-summary-label">{t.thicknessSummary}</span>
              <span className="ring-summary-value">{previewModel.thicknessMm?.toFixed(1)} mm</span>
            </div>
            <div className="ring-summary-item">
              <span className="ring-summary-label">{t.bandWidthSummary}</span>
              <span className="ring-summary-value">{previewModel.bandWidthMm?.toFixed(1)} mm</span>
            </div>
            <div className="ring-summary-item">
              <span className="ring-summary-label">{t.weightSummary}</span>
              <span className="ring-summary-value">
                {evalData.estimatedWeightGrams || previewModel.estimatedWeightGrams?.toFixed(2)} g
                {(Number(evalData.excessMaterialCost || previewModel.excessMaterialCost || 0) > 0) && (
                  <span style={{ fontSize: '0.8rem', color: '#b45309', display: 'block' }}>
                    {t('eval.excessSurcharge', { amount: wholeMoney(fmt, evalData.excessMaterialCost || previewModel.excessMaterialCost) })}
                  </span>
                )}
              </span>
            </div>
            <div className="ring-summary-item">
              <span className="ring-summary-label">{t.gemstonesSummary}</span>
              <span className="ring-summary-value">
                {previewModel.gemstoneGroups?.length > 0
                  ? previewModel.gemstoneGroups.map((g) => `${g.quantity}x ${g.label}`).join(', ')
                  : previewModel.gemstones?.length > 0
                    ? previewModel.gemstones.map((g) => `${g.quantity || 1}x ${g.label}`).join(', ')
                    : t.none}
              </span>
            </div>
            <div className="ring-summary-item">
              <span className="ring-summary-label">{t.attachmentsSummary}</span>
              <span className="ring-summary-value">
                {previewModel.attachments.length > 0
                  ? previewModel.attachments.map((a) => `${a.quantity}x ${a.reference}`).join(', ')
                  : t.none}
              </span>
            </div>
            <div className="ring-summary-item" data-testid="eval-engraving-items">
              <span className="ring-summary-label">{t.engravingSummary}</span>
              <div className="ring-summary-value">
                {previewModel.engravingItems && previewModel.engravingItems.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                    {previewModel.engravingItems.map((item, idx) => (
                      <div key={item.id || idx} style={{ fontSize: '0.85rem' }} data-testid={`eval-engraving-item-${idx}`}>
                        <span style={{
                          display: 'inline-block',
                          fontSize: '0.7rem',
                          padding: '1px 5px',
                          borderRadius: '4px',
                          background: '#e0e7ff',
                          color: '#3730a3',
                          marginRight: '0.35rem',
                          fontWeight: 600
                        }}>
                          {lang === 'en' ? `Pos #${idx + 1}` : `Vị trí #${idx + 1}`}
                        </span>
                        <strong>"{item.content}"</strong>
                        <span style={{ color: '#64748b', fontSize: '0.75rem', marginLeft: '0.35rem' }}>
                          ({item.placement === 'OUTER_BAND' ? (lang === 'en' ? 'Outer band' : 'Mặt ngoài') : (lang === 'en' ? 'Inner band' : 'Mặt trong')})
                        </span>
                      </div>
                    ))}
                  </div>
                ) : previewModel.engravingText ? (
                  `"${previewModel.engravingText}"`
                ) : (
                  t.none
                )}
                {previewModel.standardEngravingCost > 0 && (
                  <span style={{ fontSize: '0.8rem', color: '#0369a1', display: 'block', fontWeight: 500, marginTop: '0.25rem' }}>
                    (+{wholeMoney(fmt, 80000)})
                  </span>
                )}
              </div>
            </div>
            {previewModel.customImages?.length > 0 && (
              <div className="ring-summary-item" data-testid="eval-custom-images">
                <span className="ring-summary-label">{lang === 'en' ? 'Laser images' : 'Ảnh khắc laser'}</span>
                <div className="ring-summary-value">
                  <span>
                    {previewModel.customImages.length} {lang === 'en' ? 'image(s)' : 'ảnh'}
                    <span style={{ fontSize: '0.8rem', color: '#0369a1', display: 'block', fontWeight: 500 }}>
                      (+{wholeMoney(fmt, previewModel.customImages.length * 100000)})
                    </span>
                  </span>
                  <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem', flexWrap: 'wrap' }}>
                    {previewModel.customImages.map((img, idx) => {
                      const imgUrl = img.previewDataUrl || img.processedPreviewReference || img.imageReference || img.imageUrl;
                      return (
                        <div key={img.id || idx} style={{ border: '1px solid #cbd5e1', borderRadius: '4px', padding: '4px', background: '#f8fafc', textAlign: 'center' }}>
                          {imgUrl ? (
                            <ProtectedMediaImg
                              src={imgUrl}
                              alt={`Laser ${idx + 1}`}
                              style={{ width: '56px', height: '56px', objectFit: 'contain', imageRendering: 'pixelated', display: 'block', margin: '0 auto' }}
                            />
                          ) : (
                            <div style={{ width: '56px', height: '56px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.65rem', color: '#ef4444' }}>
                              {lang === 'en' ? 'Image error' : 'Lỗi ảnh'}
                            </div>
                          )}
                          <div style={{ fontSize: '0.65rem', color: '#64748b', marginTop: '2px' }}>
                            C:{img.contrast ?? 50} S:{img.sharpness ?? 50}
                          </div>
                          <div style={{ fontSize: '0.65rem', color: '#94a3b8' }}>
                            {img.placement === 'OUTER_BAND' ? (lang === 'en' ? 'Outer' : 'Ngoài') : (lang === 'en' ? 'Inner' : 'Trong')}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Saved Status Badge + Action Buttons (Horizontal on >= 768px, Vertical on < 768px) */}
        <div
          style={{
            background: '#f0fdf4',
            border: '1px solid #bbf7d0',
            borderRadius: '8px',
            padding: '0.75rem 1rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            color: '#166534',
            fontSize: '0.9rem',
            fontWeight: 600,
          }}
          data-testid="design-saved-status-badge"
        >
          <span>✓</span>
          <span>{t.designSavedSuccess}</span>
        </div>

        <div className="ring-eval-actions-row" data-testid="eval-actions-row">
          <button
            type="button"
            className="ring-btn-primary"
            onClick={handleProceedBooking}
            data-testid="proceed-booking-btn"
          >
            {t.proceedToBooking}
          </button>

          <button
            type="button"
            className="ring-btn-secondary"
            style={{
              background: '#f0fdf4',
              borderColor: '#86efac',
              color: '#166534',
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.4rem',
            }}
            onClick={() => navigate('/my/designs')}
            data-testid="view-saved-designs-btn"
          >
            💍 {t.viewSavedDesigns}
          </button>

          {design?.status !== 'LOCKED' && design?.status !== 'ARCHIVED' && (
            <button
              type="button"
              className="ring-btn-secondary"
              onClick={() =>
                navigate(
                  `/design/rings/${is3dMode ? 'configure-3d' : 'configure'}?mode=EDIT&designId=${encodeURIComponent(
                    designId
                  )}`
                )
              }
            >
              {t.editDesign}
            </button>
          )}

          {canConsult && (
            <button
              type="button"
              className="ring-btn-secondary"
              onClick={handleCustomDesignRequest}
              data-testid="request-custom-order-btn"
            >
              {lang === 'en' ? 'Request Custom Manufacturing' : 'Yêu cầu chế tác theo mẫu này'}
            </button>
          )}

          {design?.status !== 'ARCHIVED' && design?.status !== 'LOCKED' && design?.status !== 'ATTACHED_TO_BOOKING' && (
            <button
              type="button"
              className="ring-btn-secondary"
              style={{ color: '#ef4444', borderColor: '#fca5a5' }}
              disabled={archiving}
              onClick={() => setShowArchiveConfirm(true)}
              data-testid="archive-design-btn"
            >
              {archiving ? t.archiving : t.archiveDesign}
            </button>
          )}
        </div>
      </section>

      {showArchiveConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          data-testid="archive-confirm-dialog"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
          }}
        >
          <div
            style={{
              backgroundColor: '#fff',
              borderRadius: '8px',
              padding: '1.5rem',
              maxWidth: '420px',
              width: '90%',
              boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
            }}
          >
            <h3 style={{ fontSize: '1.125rem', fontWeight: 600, color: '#1e293b', marginBottom: '0.75rem' }}>
              {lang === 'en' ? 'Remove from Saved' : 'Xóa khỏi danh sách đã lưu'}
            </h3>
            <p style={{ fontSize: '0.875rem', color: '#64748b', marginBottom: '1.25rem', lineHeight: 1.5 }}>
              {lang === 'en'
                ? 'Are you sure you want to remove this design from your saved list? It will be moved to archive.'
                : 'Bạn có chắc chắn muốn xóa mẫu thiết kế này khỏi danh sách đã lưu không? Mẫu thiết kế sẽ được chuyển vào lưu kho/lưu trữ và ẩn khỏi danh sách chính.'}
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
              <button
                type="button"
                className="ring-btn-secondary"
                onClick={() => setShowArchiveConfirm(false)}
                disabled={archiving}
                data-testid="cancel-archive-btn"
              >
                {lang === 'en' ? 'Cancel' : 'Hủy'}
              </button>
              <button
                type="button"
                className="ring-btn-primary"
                style={{ backgroundColor: '#ef4444', borderColor: '#ef4444', color: '#fff' }}
                onClick={handleArchive}
                disabled={archiving}
                data-testid="confirm-archive-btn"
              >
                {archiving ? t.archiving : (lang === 'en' ? 'Confirm Archive' : 'Xác nhận lưu trữ')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

