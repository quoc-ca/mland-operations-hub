import React, { useCallback, useEffect, useState } from 'react';
import { useT } from '../../../shared/i18n/I18nProvider';
import { useBannerStudio } from '../application/useBannerStudio';
import {
  MAX_ACTIVE_SLIDES,
  MAX_SCRIM_OPACITY,
  MIN_SCRIM_OPACITY,
  VIEWPORTS,
} from '../domain/gridRules';
import { BannerMediaImage } from './BannerMediaImage';
import { ImageCropModal } from './ImageCropModal';
import { Layer2GridEditor } from './Layer2GridEditor';
import { SlidePreviewFrame } from './SlidePreviewFrame';
import { bannerMessages } from './messages';
import './homepage-banners.css';

function isPhoneViewport() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(max-width: 767px)').matches;
}

export default function BannerStudioPage() {
  const t = useT(bannerMessages);
  const studio = useBannerStudio();
  const [phoneViewport, setPhoneViewport] = useState(isPhoneViewport);
  const [overflowBySlideKey, setOverflowBySlideKey] = useState({});
  const [previewViewport, setPreviewViewport] = useState('laptop');
  const [previewLang, setPreviewLang] = useState('vi');
  const [activeLayerTab, setActiveLayerTab] = useState('layer1');
  const [overviewSlideIdx, setOverviewSlideIdx] = useState(0);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [cropTask, setCropTask] = useState(null);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
    const mq = window.matchMedia('(max-width: 767px)');
    const onChange = () => setPhoneViewport(mq.matches);
    onChange();
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  const handleOverflowReport = useCallback((slideKey, map) => {
    setOverflowBySlideKey((prev) => ({ ...prev, [slideKey]: map }));
  }, []);

  if (studio.loading) {
    return (
      <div className="hbs-grid-12" role="status">
        <div className="hbs-col-1-12">
          <p>{t('studio.loading')}</p>
        </div>
      </div>
    );
  }

  if (studio.loadError) {
    return (
      <div className="hbs-grid-12">
        <div className="hbs-col-1-12 hbs-banner-alert hbs-banner-alert--error" role="alert">
          <p>{t('studio.loadError')}</p>
          <button type="button" onClick={studio.loadStudio}>
            {t('studio.retry')}
          </button>
        </div>
      </div>
    );
  }

  if (phoneViewport) {
    return (
      <div className="hbs-grid-12">
        <div className="hbs-col-1-12 hbs-banner-alert hbs-banner-alert--warn" role="alert">
          <h2>{t('studio.phoneBlockedTitle')}</h2>
          <p>{t('studio.phoneBlockedDesc')}</p>
        </div>
      </div>
    );
  }

  const state = studio.studioState || {};
  const editable = Boolean(state.editableByCaller);
  const publishedSlides = Array.isArray(state.publishedSlides) ? state.publishedSlides : [];
  const hasPublishedBanner = publishedSlides.length > 0;

  const selectedIdx = Math.max(
    0,
    studio.slides.findIndex((s) => s.slideKey === studio.selectedSlideKey),
  );
  const selectedSlide = studio.slides[selectedIdx] || studio.slides[0] || null;
  const hasNextSlide = selectedIdx >= 0 && selectedIdx < studio.slides.length - 1;

  const hasAnyOverflow = studio.slides
    .filter((s) => s.active)
    .some((s) => {
      const ov = overflowBySlideKey[s.slideKey];
      return ov && (ov.laptop || ov.tablet || ov.phone);
    });

  const handleCancelEditor = () => {
    if (studio.dirty && typeof window !== 'undefined' && !window.confirm(t('studio.discardConfirm'))) {
      return;
    }
    studio.cancelEditor();
  };

  return (
    <div className="hbs-grid-12">
      {/* Div 1: h1 Banner studio */}
      <div className="hbs-col-1-12" style={{ paddingBottom: 14 }}>
        <h1 style={{ margin: 0 }}>Banner studio</h1>
      </div>

      {/* Status / Lock / Error alerts */}
      {!editable && state.hasDraft && (
        <div className="hbs-col-1-12 hbs-banner-alert hbs-banner-alert--warn" role="status" style={{ marginBottom: 12 }}>
          {t('studio.lockedByOther', { owner: state.draftOwnerName || state.draftOwnerId || 'Manager' })}
        </div>
      )}

      {Array.isArray(state.staleWarnings) && state.staleWarnings.length > 0 && (
        <div className="hbs-col-1-12 hbs-banner-alert hbs-banner-alert--warn" role="status" style={{ marginBottom: 12 }}>
          <strong>{t('studio.staleWarningsTitle')}</strong>
          <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
            {state.staleWarnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      {studio.actionNotice && (
        <div className="hbs-col-1-12 hbs-banner-alert hbs-banner-alert--success" role="status" style={{ marginBottom: 12 }}>
          {studio.actionNotice === 'saved' && t('studio.savedSuccess')}
          {studio.actionNotice === 'discarded' && t('studio.discardedSuccess')}
          {studio.actionNotice === 'published' && t('studio.publishedSuccess')}
        </div>
      )}

      {studio.actionError && (
        <div className="hbs-col-1-12 hbs-banner-alert hbs-banner-alert--error" role="alert" style={{ marginBottom: 12 }}>
          {studio.actionError.code === 'LAST_ACTIVE_SLIDE_GUARD'
            ? t('studio.cannotHideOrDeleteLastActive')
            : studio.actionError.code === 'MAX_SLIDES_REACHED'
              ? t('studio.maxSlidesReached')
              : studio.actionError.code === 'CONFLICT'
                ? t('studio.conflictError')
                : studio.actionError.message || t('layer1.uploadFailed')}
        </div>
      )}

      {studio.validationErrors.length > 0 && (
        <div className="hbs-col-1-12 hbs-banner-alert hbs-banner-alert--error" role="alert" style={{ marginBottom: 12 }}>
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            {studio.validationErrors.map((err, idx) => (
              <li key={idx}>{t(err.messageKey, { n: err.slideNumber || '' })}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Div 2 */}
      {!studio.editorOpen ? (
        <>
          {state.hasDraft && (
            <div
              className="hbs-col-1-12 hbs-panel"
              style={{
                marginBottom: 14,
                background: '#fefce8',
                borderColor: '#eedc35',
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
              }}
            >
              <div>
                <strong>
                  Bản nháp (Draft) đang lưu ({Array.isArray(state.draftSlides) ? state.draftSlides.length : 0} slide)
                </strong>
                {state.draftOwnerName && (
                  <span style={{ marginLeft: 8, fontSize: 13, color: '#5b636e' }}>
                    — Người tạo: {state.draftOwnerName}
                  </span>
                )}
              </div>
              {editable && (
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" className="hbs-cta-primary" onClick={studio.resumeDraft}>
                    Tiếp tục chỉnh sửa Draft
                  </button>
                  <button
                    type="button"
                    disabled={studio.discarding}
                    onClick={() => {
                      if (typeof window === 'undefined' || window.confirm(t('studio.discardConfirm'))) {
                        studio.discardDraft();
                      }
                    }}
                  >
                    {t('studio.discardDraft')}
                  </button>
                </div>
              )}
            </div>
          )}

          {!hasPublishedBanner ? (
            /* Chưa có banner nào -> btn Tạo mới banner (col 1 - col 3) */
            <div className="hbs-col-1-12 hbs-subgrid-12">
              {editable && (
                <button
                  type="button"
                  className="hbs-col-1-3 hbs-cta-primary"
                  onClick={studio.startNewBanner}
                >
                  Tạo mới banner
                </button>
              )}
            </div>
          ) : (
          /* Đã có banner -> sub div 1 + sub div 2 */
          <>
            {/* sub div 1: width col 1-12, btn Tạo banner mới width col 1-3 */}
            <div className="hbs-col-1-12 hbs-subgrid-12" style={{ marginBottom: 14 }}>
              {editable && (
                <button
                  type="button"
                  className="hbs-col-1-3 hbs-cta-primary"
                  onClick={studio.startNewBanner}
                >
                  Tạo banner mới
                </button>
              )}
            </div>

            {/* sub div 2: width col 1-12, 3 tab preview + btn Xem chi tiết (col 10-12) */}
            <div className="hbs-col-1-12 hbs-panel" style={{ padding: 14 }}>
              <div className="hbs-subgrid-12" style={{ marginBottom: 12 }}>
                <div style={{ gridColumn: '1 / 10', display: 'flex', gap: 8 }}>
                  {VIEWPORTS.map((vp) => (
                    <button
                      key={vp}
                      type="button"
                      className={previewViewport === vp ? 'hbs-cta-primary' : ''}
                      onClick={() => setPreviewViewport(vp)}
                    >
                      {t(`preview.${vp}`)}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className="hbs-col-10-12"
                  onClick={() => setDetailsOpen(true)}
                >
                  Xem chi tiết
                </button>
              </div>

              <div className="hbs-subgrid-12">
                <div className="hbs-editor-arrow-left">
                  <button
                    type="button"
                    aria-label="Slide trước"
                    disabled={overviewSlideIdx <= 0}
                    onClick={() => setOverviewSlideIdx((i) => Math.max(0, i - 1))}
                  >
                    ‹
                  </button>
                </div>
                <div className="hbs-editor-preview-center">
                  {publishedSlides[overviewSlideIdx] && (
                    <SlidePreviewFrame
                      slide={publishedSlides[overviewSlideIdx]}
                      viewport={previewViewport}
                      onViewportChange={setPreviewViewport}
                      hideViewportTabs
                      compact
                    />
                  )}
                </div>
                <div className="hbs-editor-arrow-right">
                  <button
                    type="button"
                    aria-label="Slide tiếp theo"
                    disabled={overviewSlideIdx >= publishedSlides.length - 1}
                    onClick={() =>
                      setOverviewSlideIdx((i) => Math.min(publishedSlides.length - 1, i + 1))
                    }
                  >
                    ›
                  </button>
                </div>
              </div>
            </div>
          </>
        )
      }
        </>
      ) : (
        /* Editor Mode: sub div 1 + sub div 2 + sub div 3 */
        <>
          {/* sub div 1: Trên (Hủy / Lưu / Xuất bản, right align, 1.5 col mỗi nút) + Dưới (Preview col 2-11, mũi tên 2 bên, col 12 là + nếu cuối) */}
          <div className="hbs-col-1-12" style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 14 }}>
            <div className="hbs-subgrid-24">
              <button
                type="button"
                className="hbs-btn-15col-1"
                disabled={studio.saving || studio.publishing || studio.discarding}
                onClick={handleCancelEditor}
                style={{ padding: '8px 6px' }}
              >
                Hủy
              </button>
              <button
                type="button"
                className="hbs-btn-15col-2"
                disabled={studio.saving || studio.publishing || studio.discarding || studio.slides.length === 0}
                onClick={studio.saveDraft}
                style={{ padding: '8px 6px' }}
              >
                {studio.saving ? t('studio.saving') : 'Lưu'}
              </button>
              <button
                type="button"
                className="hbs-btn-15col-3 hbs-cta-primary"
                disabled={
                  studio.saving ||
                  studio.publishing ||
                  studio.discarding ||
                  hasAnyOverflow ||
                  studio.slides.length === 0
                }
                onClick={() => studio.publishDraft(overflowBySlideKey)}
                style={{ padding: '8px 6px', borderRadius: 6 }}
              >
                {studio.publishing ? t('studio.publishing') : 'Xuất bản'}
              </button>
            </div>

            {hasAnyOverflow && (
              <div className="hbs-banner-alert hbs-banner-alert--error" role="alert">
                {t('studio.overflowPublishBlocked')}
              </div>
            )}

            {/* Sub div chuyển ngôn ngữ preview EN / VI */}
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 13, fontWeight: 600 }}>{t('preview.langToggle')}</span>
              {['vi', 'en'].map((langCode) => (
                <button
                  key={langCode}
                  type="button"
                  className={previewLang === langCode ? 'hbs-cta-primary' : ''}
                  style={{ padding: '4px 12px', borderRadius: 6 }}
                  onClick={() => setPreviewLang(langCode)}
                >
                  {langCode.toUpperCase()}
                </button>
              ))}
            </div>

            <div className="hbs-subgrid-12">
              <div className="hbs-editor-arrow-left">
                <button
                  type="button"
                  aria-label="Slide trước"
                  disabled={studio.slides.length === 0 || selectedIdx <= 0}
                  onClick={() => {
                    const prevSlide = studio.slides[selectedIdx - 1];
                    if (prevSlide) studio.setSelectedSlideKey(prevSlide.slideKey);
                  }}
                >
                  ‹
                </button>
              </div>

              <div className="hbs-editor-preview-center">
                {selectedSlide ? (
                  <div>
                    <SlidePreviewFrame
                      slide={selectedSlide}
                      viewport={previewViewport}
                      onViewportChange={setPreviewViewport}
                      previewLang={previewLang}
                      onPreviewLangChange={setPreviewLang}
                      hideViewportTabs
                      compact
                      onOverflowReport={handleOverflowReport}
                    />
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '6px 10px',
                        background: '#f8fafc',
                        border: '1px solid #e2e8f0',
                        borderTop: 'none',
                        fontSize: 13,
                      }}
                    >
                      <span>
                        Slide {selectedIdx + 1} / {studio.slides.length}
                        {!selectedSlide.active ? ` (${t('studio.slideHidden')})` : ''}
                      </span>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          disabled={selectedIdx === 0}
                          onClick={() => studio.moveSlide(selectedSlide.slideKey, -1)}
                        >
                          {t('studio.moveUp')}
                        </button>
                        <button
                          type="button"
                          disabled={selectedIdx === studio.slides.length - 1}
                          onClick={() => studio.moveSlide(selectedSlide.slideKey, 1)}
                        >
                          {t('studio.moveDown')}
                        </button>
                        <button
                          type="button"
                          onClick={() => studio.deleteSlide(selectedSlide.slideKey)}
                        >
                          {t('studio.deleteSlide')}
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="hbs-panel" style={{ textAlign: 'center', padding: 32 }}>
                    <p style={{ margin: 0 }}>{t('studio.emptyTitle')}</p>
                    <p style={{ margin: 0, color: '#64748b', fontSize: 13 }}>{t('studio.emptyDesc')}</p>
                  </div>
                )}
              </div>

              <div className="hbs-editor-arrow-right">
                {hasNextSlide ? (
                  <button
                    type="button"
                    aria-label="Slide tiếp theo"
                    title="Slide tiếp theo"
                    onClick={() => {
                      const nextSlide = studio.slides[selectedIdx + 1];
                      if (nextSlide) studio.setSelectedSlideKey(nextSlide.slideKey);
                    }}
                  >
                    ›
                  </button>
                ) : (
                  <button
                    type="button"
                    aria-label="Thêm mới slide"
                    title="Thêm mới slide"
                    disabled={studio.slides.length >= MAX_ACTIVE_SLIDES}
                    onClick={studio.addSlide}
                  >
                    +
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* sub div 2: 3 btn center align, mỗi btn width 2 cols: Laptop, Tablet, Phone */}
          <div className="hbs-col-1-12 hbs-subgrid-12" style={{ marginBottom: 14 }}>
            {VIEWPORTS.map((vp, idx) => {
              const hasOv = Boolean(selectedSlide && overflowBySlideKey[selectedSlide.slideKey]?.[vp]);
              return (
                <button
                  key={vp}
                  type="button"
                  className={`hbs-vp-btn-${idx + 1} ${previewViewport === vp ? 'hbs-cta-primary' : ''}`}
                  style={{ padding: '8px 6px' }}
                  onClick={() => setPreviewViewport(vp)}
                >
                  {vp === 'laptop' ? 'Laptop' : vp === 'tablet' ? 'Tablet' : 'Phone'}
                  {hasOv ? ` (${t('preview.overflowBadge')})` : ''}
                </button>
              );
            })}
          </div>

          {/* sub div 3: 2 tab Layer 1 & Layer 2, width col 1-12 */}
          <div className="hbs-col-1-12">
            <div className="hbs-tab-bar">
              <button
                type="button"
                className={`hbs-tab-btn${activeLayerTab === 'layer1' ? ' hbs-tab-btn--active' : ''}`}
                onClick={() => setActiveLayerTab('layer1')}
              >
                Layer 1
              </button>
              <button
                type="button"
                className={`hbs-tab-btn${activeLayerTab === 'layer2' ? ' hbs-tab-btn--active' : ''}`}
                onClick={() => setActiveLayerTab('layer2')}
              >
                Layer 2
              </button>
            </div>

            {selectedSlide && activeLayerTab === 'layer1' && (
              <section className="hbs-panel" aria-label={t('layer1.title')} style={{ borderTop: 'none', borderRadius: '0 0 10px 10px' }}>
                <div className="hbs-layer1-grid">
                  <div className="hbs-media-box">
                    <strong>{t('layer1.primaryImage')}</strong>
                    <BannerMediaImage
                      mediaId={selectedSlide.primaryMediaId}
                      alt={t('layer1.primaryImage')}
                      className="hbs-media-thumb"
                    />
                    {studio.uploadingSlot?.slideKey === selectedSlide.slideKey &&
                      studio.uploadingSlot?.slot === 'primary' && (
                        <div className="hbs-upload-loading" role="status">
                          <span className="hbs-upload-spinner" aria-hidden="true" />
                          <span>{t('layer1.uploading')}</span>
                        </div>
                      )}
                    <label>
                      <span>{t('layer1.uploadPrimary')}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        disabled={Boolean(studio.uploadingSlot)}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) setCropTask({ slideKey: selectedSlide.slideKey, slot: 'primary', file: f });
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>

                  <div className="hbs-media-box">
                    <strong>{t('layer1.phoneImage')}</strong>
                    <BannerMediaImage
                      mediaId={selectedSlide.phoneMediaId}
                      alt={t('layer1.phoneImage')}
                      className="hbs-media-thumb"
                    />
                    {studio.uploadingSlot?.slideKey === selectedSlide.slideKey &&
                      studio.uploadingSlot?.slot === 'phone' && (
                        <div className="hbs-upload-loading" role="status">
                          <span className="hbs-upload-spinner" aria-hidden="true" />
                          <span>{t('layer1.uploading')}</span>
                        </div>
                      )}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <label>
                        <span>{t('layer1.uploadPhone')}</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          disabled={Boolean(studio.uploadingSlot)}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) setCropTask({ slideKey: selectedSlide.slideKey, slot: 'phone', file: f });
                            e.target.value = '';
                          }}
                        />
                      </label>
                      {selectedSlide.phoneMediaId && (
                        <button
                          type="button"
                          onClick={() =>
                            studio.updateSlide(selectedSlide.slideKey, (s) => ({
                              ...s,
                              phoneMediaId: null,
                            }))
                          }
                        >
                          {t('layer1.clearPhone')}
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <label>
                  {t('layer1.scrimOpacity', { value: selectedSlide.scrimOpacity ?? 40 })}
                  <input
                    type="range"
                    min={MIN_SCRIM_OPACITY}
                    max={MAX_SCRIM_OPACITY}
                    value={selectedSlide.scrimOpacity ?? 40}
                    onChange={(e) =>
                      studio.updateSlide(selectedSlide.slideKey, (s) => ({
                        ...s,
                        scrimOpacity: Number(e.target.value),
                      }))
                    }
                    style={{ width: '100%' }}
                  />
                </label>
              </section>
            )}

            {selectedSlide && activeLayerTab === 'layer2' && (
              <div style={{ borderTop: 'none' }}>
                <Layer2GridEditor
                  slide={selectedSlide}
                  editable={editable}
                  ctaAllowlist={state.ctaAllowlist}
                  onChangeSlide={(updater) => studio.updateSlide(selectedSlide.slideKey, updater)}
                />
              </div>
            )}
          </div>
        </>
      )}

      {cropTask && (
        <ImageCropModal
          file={cropTask.file}
          slot={cropTask.slot}
          onCancel={() => setCropTask(null)}
          onConfirm={(finalFile) => {
            const { slideKey, slot } = cropTask;
            setCropTask(null);
            studio.uploadMedia(slideKey, slot, finalFile);
          }}
        />
      )}

      {/* Read-only Detail Modal for Xem chi tiết */}
      {detailsOpen && (
        <div className="hbs-modal-backdrop" role="dialog" aria-modal="true" aria-label="Chi tiết banner">
          <div className="hbs-modal-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h2 style={{ margin: 0 }}>Chi tiết banner đang chạy</h2>
              <button type="button" onClick={() => setDetailsOpen(false)}>
                Đóng
              </button>
            </div>
            <p>{t('studio.publishedRevision', { rev: state.publishedRevision ?? 0 })}</p>
            <p>Số slide đang phát: {publishedSlides.length}</p>
            {state.hasDraft && (
              <p>
                Trạng thái Draft: Đang khóa bởi {state.draftOwnerName || state.draftOwnerId || 'Manager'}
              </p>
            )}
            <ul>
              {publishedSlides.map((s, idx) => (
                <li key={s.slideKey || idx}>
                  Slide #{idx + 1} — Layout: {s.layoutMode}, Scrim: {s.scrimOpacity}%, Heading:{' '}
                  {s.content?.heading?.vi || '(Không có tiêu đề)'}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
