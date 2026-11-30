import React, { useEffect, useState } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router';
import { useLanguage, useT } from '../../../shared/i18n/I18nProvider';
import { useWorkshopDesignOptions } from '../application/useWorkshopDesignOptions';
import { useWorkshopDesignDraft } from '../application/useWorkshopDesignDraft';
import { useWorkshopDesignCommand } from '../application/useWorkshopDesignCommand';
import { useWorkshopRingDesignApi } from '../api/useWorkshopRingDesignApi';
import { useAuth } from '../../../shared/auth/AuthProvider';
import {
  isEmailNotVerifiedError,
  useEmailVerificationGate,
} from '../../accountmanagement';
import { setStoredGuestSession, getStoredGuestSession } from '../api/workshopRingDesignApi';
import RingPreview from './RingPreview';
import DesignControlField from './DesignControlField';
import LaserEngravingImageCropper from './LaserEngravingImageCropper';
import { getRingCircumferenceMm, getRingDiameterMm } from '../domain/designPreview';
import { messages } from '../messages';
import '../ring-design.css';

export default function RingConfigurationPage() {
  const { packageReference } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { status, userId } = useAuth();
  const isAuthenticated = status === 'signed-in' || Boolean(userId);
  const { ensureVerifiedEmail, openVerificationRequiredNotice } = useEmailVerificationGate();
  const { language } = useLanguage();
  const lang = language === 'en' ? 'en' : 'vi';
  const tFn = useT(messages);
  const t = Object.assign((key, params) => tFn(key, params), messages[lang]);

  const mode = searchParams.get('mode') || 'BLANK';
  const modelRef = searchParams.get('modelRef') || null;
  const targetDesignId = searchParams.get('designId') || null;
  const api = useWorkshopRingDesignApi();
  const [loadedDesign, setLoadedDesign] = useState(null);
  const [initialLoading, setInitialLoading] = useState(Boolean(targetDesignId));
  const [showSizeGuideModal, setShowSizeGuideModal] = useState(false);
  const [sampleMeasurementImg, setSampleMeasurementImg] = useState(null);
  const [imageNotice, setImageNotice] = useState('');

  const { options, loading: optionsLoading, error: optionsError } = useWorkshopDesignOptions(packageReference);
  const {
    draft,
    isDirty,
    previewModel,
    clientValidation,
    updateMaterial,
    updateShape,
    updateRingSize,
    updateThickness,
    updateBandWidth,
    toggleComponent,
    setComponentQuantity,
    updateComponentQuantity,
    moveGemstone,
    toggleAttachment,
    updateEngraving,
    resetDraftFromModel,
    resetFromSavedDesign,
    getPayloadForSave,
  } = useWorkshopDesignDraft(packageReference, null, t);

  const { loading: saving, error: commandError, executeCreate, executeSave } = useWorkshopDesignCommand(isAuthenticated);

  // Initialize draft when model is selected
  useEffect(() => {
    if (options && mode === 'MODEL' && modelRef) {
      const selectedModel = options.models?.find((m) => m.modelReference === modelRef);
      if (selectedModel) {
        resetDraftFromModel(selectedModel);
      }
    }
  }, [options, mode, modelRef, resetDraftFromModel]);

  // Load existing design when editing an already saved design
  useEffect(() => {
    if (!targetDesignId) return;
    let active = true;
    async function loadExisting() {
      try {
        setInitialLoading(true);
        const res = await api.getDesign(targetDesignId, getStoredGuestSession(), isAuthenticated);
        if (active && res) {
          setLoadedDesign(res);
          resetFromSavedDesign(res);
        }
      } catch (err) {
        console.error('Không thể tải thiết kế cũ:', err);
      } finally {
        if (active) setInitialLoading(false);
      }
    }
    loadExisting();
    return () => {
      active = false;
    };
  }, [targetDesignId, api, isAuthenticated, resetFromSavedDesign]);

  const handleSaveAndEvaluate = async (destination = 'evaluate') => {
    if (!isAuthenticated) {
      navigate(`/login?returnTo=${encodeURIComponent(window.location.pathname + window.location.search)}`);
      return;
    }
    if (!clientValidation.isValid) return;

    const verified = await ensureVerifiedEmail({ role: 'MEMBER' });
    if (!verified) return;

    try {
      const payload = getPayloadForSave();
      let targetId = targetDesignId;
      let currentVersion = loadedDesign?.designVersion || 1;

      if (!targetId) {
        // First creation of configured design draft
        const createRes = await executeCreate({
          packageReference,
          sourceModelReference: mode === 'MODEL' ? modelRef : null,
          startMode: mode === 'MODEL' ? 'PUBLISHED_MODEL' : 'BLANK',
        });

        targetId = createRes.designId;
        currentVersion = createRes.designVersion || 1;
        if (createRes.guestSession) {
          setStoredGuestSession(createRes.guestSession);
        }
      }

      // Then save the customized parameters as next version
      const saveRes = await executeSave(targetId, payload, currentVersion);
      if (saveRes?.designVersion) {
        setLoadedDesign(saveRes);
      }

      // Navigate based on chosen destination
      if (destination === 'history') {
        navigate('/my/designs');
      } else {
        navigate(`/workshops/${encodeURIComponent(packageReference)}/design/${encodeURIComponent(targetId)}?saved=true`);
      }
    } catch (err) {
      if (isEmailNotVerifiedError(err)) {
        openVerificationRequiredNotice();
      }
      // Other errors handled by command hook
    }
  };

  if (optionsLoading || initialLoading) {
    return (
      <div className="ring-design-container" style={{ textAlign: 'center', padding: '4rem' }}>
        <p>Đang tải cấu hình thiết kế...</p>
      </div>
    );
  }

  const hasStonesOnOuter = (draft.components || []).some((c) => (Number(c.quantity) || 1) > 0);

  return (
    <div className="ring-design-container" data-testid="ring-configuration-page">
      <div className="ring-design-header">
        <h1 className="ring-design-title">{t.featureTitle}</h1>
        <p className="ring-design-subtitle">{t.featureSubtitle}</p>
        <div className="ring-notice-banner" role="note">
          <span>⚠️</span>
          <span>{t.advisoryWarning}</span>
        </div>
        {!isAuthenticated && (
          <div className="ring-notice-banner" role="note" style={{ background: '#eff6ff', borderColor: '#bfdbfe', color: '#1e40af', marginTop: '0.75rem' }}>
            <span>ℹ️</span>
            <span>Bạn đang xem trước với tư cách Khách. Vui lòng đăng nhập để lưu hoặc thẩm định thiết kế này.</span>
          </div>
        )}
      </div>

      {optionsError && (
        <div className="ring-error-card" role="alert">
          {optionsError.message || 'Không thể tải tùy chọn gói workshop.'}
        </div>
      )}

      {commandError && (
        <div className="ring-error-card" role="alert">
          {commandError}
        </div>
      )}

      <div className="ring-configurator-layout">
        {/* Left Column: Interactive Controls */}
        <div className="ring-controls-panel">
          {/* Section 1: Material */}
          <div className="ring-section-card">
            <h2 className="ring-section-title">{t.materialSection}</h2>
            <p className="ring-section-desc">{t.materialSectionDesc}</p>
            <div className="ring-cards-grid">
              {(options?.materials || []).map((mat) => {
                const isSelected = draft.materialReference === mat.reference;
                const isDisabled = mat.selectable === false;
                return (
                  <div
                    key={mat.reference}
                    className={`ring-option-card ${isSelected ? 'selected' : ''} ${isDisabled ? 'disabled' : ''}`}
                    onClick={() => { if (!isDisabled) updateMaterial(mat.reference); }}
                    role="button"
                    tabIndex={isDisabled ? -1 : 0}
                    aria-pressed={isSelected}
                    aria-disabled={isDisabled}
                    style={isDisabled ? { opacity: 0.55, cursor: 'not-allowed' } : undefined}
                    data-testid={`material-card-${mat.reference}`}
                  >
                    <div>
                      <div className="ring-option-name">{mat.name}</div>
                      <div className="ring-option-desc">{mat.description}</div>
                      {isDisabled && mat.unavailableReason === 'DIFFICULTY_SCORE_PENDING' && (
                        <div style={{ fontSize: '0.75rem', color: '#b45309', marginTop: '0.25rem' }} data-testid={`option-pending-${mat.reference}`}>
                          {lang === 'en' ? 'Difficulty score pending Admin publication' : 'Đang chờ Admin cập nhật điểm độ khó'}
                        </div>
                      )}
                    </div>
                    {mat.unitPrice && (
                      <div className="ring-option-price">
                        {Number(mat.unitPrice).toLocaleString('vi-VN')} {mat.currency || 'đ'}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Section 2: Shape & Size */}
          <div className="ring-section-card">
            <h2 className="ring-section-title">{t.shapeSection}</h2>
            <p className="ring-section-desc">{t.shapeSectionDesc}</p>

            <DesignControlField label={t.shapeSummary || (lang === 'en' ? 'Band Shape' : 'Dáng đai nhẫn')} required errorText={clientValidation.errors.shapeReference}>
              <div className="ring-cards-grid" style={{ marginBottom: '1.25rem' }}>
                {(options?.shapes || []).map((shp) => {
                  const isSelected = draft.shapeReference === shp.reference;
                  const isDisabled = shp.selectable === false;
                  return (
                    <div
                      key={shp.reference}
                      className={`ring-option-card ${isSelected ? 'selected' : ''} ${isDisabled ? 'disabled' : ''}`}
                      onClick={() => { if (!isDisabled) updateShape(shp.reference); }}
                      role="button"
                      tabIndex={isDisabled ? -1 : 0}
                      aria-pressed={isSelected}
                      aria-disabled={isDisabled}
                      style={isDisabled ? { opacity: 0.55, cursor: 'not-allowed' } : undefined}
                      data-testid={`shape-card-${shp.reference}`}
                    >
                      <div>
                        <div className="ring-option-name">{shp.name}</div>
                        <div className="ring-option-desc">{shp.description}</div>
                        {isDisabled && shp.unavailableReason === 'DIFFICULTY_SCORE_PENDING' && (
                          <div style={{ fontSize: '0.75rem', color: '#b45309', marginTop: '0.25rem' }} data-testid={`option-pending-${shp.reference}`}>
                            {lang === 'en' ? 'Difficulty score pending Admin publication' : 'Đang chờ Admin cập nhật điểm độ khó'}
                          </div>
                        )}
                      </div>
                      {shp.priceAdjustment && Number(shp.priceAdjustment) > 0 && (
                        <div className="ring-option-price">
                          +{Number(shp.priceAdjustment).toLocaleString('vi-VN')} đ
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </DesignControlField>

            <DesignControlField
              label={
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', width: '100%' }}>
                  <span>{t.ringSizeLabel}</span>
                  <button
                    type="button"
                    onClick={() => setShowSizeGuideModal(true)}
                    style={{
                      fontSize: '0.8rem',
                      padding: '0.25rem 0.65rem',
                      color: '#0284c7',
                      border: '1px solid #bae6fd',
                      background: '#f0f9ff',
                      borderRadius: 6,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      fontWeight: 500,
                    }}
                    data-testid="open-size-guide-modal-btn"
                    title="Bấm để xem ảnh bảng quy đổi và hướng dẫn đo size nhẫn"
                  >
                    📏 {lang === 'en' ? 'Ring Size Guide & Chart' : 'Bảng quy đổi kích cỡ nhẫn'}
                  </button>
                </div>
              }
              helperText={`${t.ringSizeHelper} ${lang === 'en' ? 'Selected' : 'Đã chọn'}: Size ${draft.ringSize} — ${lang === 'en' ? 'Circumference' : 'Chu vi'}: ${getRingCircumferenceMm(draft.ringSize)} mm (${lang === 'en' ? 'Inner diameter' : 'Đường kính trong'}: ~${getRingDiameterMm(draft.ringSize)} mm)`}
              required
              errorText={clientValidation.errors.ringSize}
            >
              <div className="ring-pills-row" data-testid="ring-sizes-row">
                {(options?.sizes || Array.from({ length: 24 }, (_, i) => String(i + 6))).map((size) => {
                  const isSelected = draft.ringSize === String(size);
                  const circ = getRingCircumferenceMm(size);
                  return (
                    <button
                      type="button"
                      key={size}
                      className={`ring-size-pill ${isSelected ? 'selected' : ''}`}
                      onClick={() => updateRingSize(size)}
                      data-testid={`size-pill-${size}`}
                      title={`Size ${size} - Chu vi: ${circ} mm`}
                    >
                      <span className="ring-size-pill-num">Size {size}</span>
                      <span className="ring-size-pill-circ">({circ} mm)</span>
                    </button>
                  );
                })}
              </div>
            </DesignControlField>
          </div>

          {/* Section 3: Gemstones */}
          <div className="ring-section-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.25rem' }}>
              <h2 className="ring-section-title" style={{ margin: 0 }}>{t.gemstoneSection}</h2>
              <span className="ring-gemstone-total-badge" data-testid="gemstone-total-counter">
                {(t.gemstoneTotalCount || 'Tổng số đá: {count}/10').replace('{count}', (draft.components || []).reduce((sum, c) => sum + (Number(c.quantity) || 1), 0))}
              </span>
            </div>
            <p className="ring-section-desc">{t.gemstoneSectionDesc}</p>

            {((draft.components || []).reduce((sum, c) => sum + (Number(c.quantity) || 1), 0) >= 10) && (
              <div
                style={{
                  background: '#fee2e2',
                  border: '1px solid #f87171',
                  borderRadius: '8px',
                  padding: '0.65rem 1rem',
                  color: '#b91c1c',
                  fontSize: '0.85rem',
                  fontWeight: 500,
                  marginBottom: '1rem',
                }}
                data-testid="gemstone-limit-reached-message"
              >
                ⚠️ {t.gemstoneTotalLimitReached || 'Đã đạt giới hạn tối đa 10 viên đá quý.'}
              </div>
            )}

            <div className="ring-gemstone-instruction" data-testid="gemstone-drag-instruction">
              {lang === 'en' ? (
                <>✨ <strong>Customize quantity & placement:</strong> Select quantity for each stone, then <strong>drag & drop the stone</strong> directly on the <em>Top View</em> window to position it anywhere along the ring band!</>
              ) : (
                <>✨ <strong>Tùy chỉnh số lượng & vị trí:</strong> Chọn số lượng từng loại đá, sau đó <strong>nhấn giữ & kéo thả viên đá</strong> trực tiếp trên cửa sổ <em>Mặt chính diện (Top View)</em> để đặt vị trí bất kỳ quanh đường tròn nhẫn!</>
              )}
            </div>

            <div className="ring-cards-grid">
              {(options?.components || []).map((gem) => {
                const selectedItem = draft.components.find((c) => c.reference === gem.reference);
                const isSelected = Boolean(selectedItem);
                const currentQty = selectedItem ? Number(selectedItem.quantity) || 1 : 0;
                const maxQty = gem.maxQuantity || 10;
                const totalSelected = (draft.components || []).reduce((sum, c) => sum + (Number(c.quantity) || 1), 0);
                const isTotalLimitReached = totalSelected >= 10;

                return (
                  <div
                    key={gem.reference}
                    className={`ring-option-card ring-gemstone-card ${isSelected ? 'selected' : ''}`}
                    onClick={() => {
                      if (!isSelected && !isTotalLimitReached) {
                        setComponentQuantity(gem.reference, 1, maxQty);
                      }
                    }}
                    role={isSelected ? 'group' : 'button'}
                    tabIndex={isSelected ? -1 : 0}
                    aria-label={gem.name}
                    aria-pressed={isSelected ? true : undefined}
                    data-testid={`gemstone-card-${gem.reference}`}
                  >
                    <div>
                      <div className="ring-option-name">{gem.name}</div>
                      <div className="ring-option-desc">{gem.description}</div>
                    </div>

                    <div className="ring-gemstone-footer">
                      <div className="ring-option-price">
                        {Number(gem.unitPrice).toLocaleString('vi-VN')} đ / {lang === 'en' ? 'stone' : 'viên'}
                        <span className="ring-gem-max-label"> ({lang === 'en' ? `Max ${maxQty}` : `Tối đa ${maxQty}`})</span>
                      </div>

                      {!isSelected ? (
                        <button
                          type="button"
                          className="ring-gem-btn-add"
                          disabled={isTotalLimitReached}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (!isTotalLimitReached) {
                              setComponentQuantity(gem.reference, 1, maxQty);
                            }
                          }}
                          style={{
                            opacity: isTotalLimitReached ? 0.5 : 1,
                            cursor: isTotalLimitReached ? 'not-allowed' : 'pointer',
                          }}
                          data-testid={`add-gemstone-${gem.reference}`}
                        >
                          {lang === 'en' ? '+ Add stone' : '+ Thêm đá'}
                        </button>
                      ) : (
                        <div
                          className="ring-gemstone-stepper"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            className="ring-stepper-btn ring-stepper-minus"
                            onClick={() => setComponentQuantity(gem.reference, currentQty - 1, maxQty)}
                            aria-label={lang === 'en' ? `Decrease quantity of ${gem.name}` : `Giảm số lượng ${gem.name}`}
                            data-testid={`decrease-gem-${gem.reference}`}
                          >
                            −
                          </button>
                          <span className="ring-stepper-value" data-testid={`qty-gem-${gem.reference}`}>
                            {currentQty} {lang === 'en' ? 'stone(s)' : 'viên'}
                          </span>
                          <button
                            type="button"
                            className="ring-stepper-btn ring-stepper-plus"
                            onClick={() => {
                              if (!isTotalLimitReached && currentQty < maxQty) {
                                setComponentQuantity(gem.reference, currentQty + 1, maxQty);
                              }
                            }}
                            disabled={currentQty >= maxQty || isTotalLimitReached}
                            aria-label={lang === 'en' ? `Increase quantity of ${gem.name}` : `Tăng số lượng ${gem.name}`}
                            data-testid={`increase-gem-${gem.reference}`}
                          >
                            +
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Section 4: Attachments */}
          <div className="ring-section-card">
            <h2 className="ring-section-title">{t.attachmentSection}</h2>
            <p className="ring-section-desc">{t.attachmentSectionDesc}</p>
            <div className="ring-cards-grid">
              {(options?.attachments || []).map((att) => {
                const isSelected = draft.attachments.some((a) => a.reference === att.reference);
                return (
                  <div
                    key={att.reference}
                    className={`ring-option-card ${isSelected ? 'selected' : ''}`}
                    onClick={() => toggleAttachment(att.reference)}
                    role="button"
                    tabIndex={0}
                    aria-pressed={isSelected}
                    data-testid={`attachment-card-${att.reference}`}
                  >
                    <div>
                      <div className="ring-option-name">{att.name}</div>
                      <div className="ring-option-desc">{att.description}</div>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div className="ring-option-price">
                        +{Number(att.unitPrice).toLocaleString('vi-VN')} đ
                      </div>
                      {isSelected && (
                        <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#166534' }}>{lang === 'en' ? '✓ Selected' : '✓ Đã chọn'}</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Section 5: Engraving & Custom Image */}
          <div className="ring-section-card">
            <h2 className="ring-section-title">{t.engravingSection}</h2>
            <p className="ring-section-desc">{t.engravingSectionDesc}</p>

            {/* Surface Texture Collision Warning */}
            {previewModel.showSurfaceTextureWarning && (
              <div
                style={{
                  marginBottom: '1.25rem',
                  padding: '0.85rem 1rem',
                  borderRadius: '8px',
                  background: '#fffbeb',
                  border: '1.5px solid #f59e0b',
                  color: '#92400e',
                  fontSize: '0.875rem',
                  lineHeight: 1.5,
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '0.5rem',
                }}
                data-testid="surface-texture-warning"
              >
                <span>{t.surfaceTextureWarning}</span>
              </div>
            )}

            {/* Standard Text/Symbol Engraving Option */}
            <div style={{ marginBottom: '1rem' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontWeight: 600 }}>
                <input
                  type="checkbox"
                  checked={Boolean(draft.engraving?.enabled)}
                  onChange={(e) => {
                    const enabled = e.target.checked;
                    if (enabled && (!draft.engraving?.items || draft.engraving.items.length === 0)) {
                      updateEngraving({
                        enabled: true,
                        items: [
                          {
                            id: 'eng-1',
                            type: 'TEXT',
                            content: draft.engraving?.text || '',
                            placement: draft.engraving?.placement || 'INNER_BAND',
                          },
                        ],
                      });
                    } else {
                      updateEngraving({ enabled });
                    }
                  }}
                  data-testid="engraving-toggle"
                />
                <span>{t.standardEngravingTitle || 'Khắc chữ & biểu tượng tiêu chuẩn (Phí 1 lần: +80.000 đ)'}</span>
              </label>
              <p style={{ margin: '0.25rem 0 0 1.5rem', fontSize: '0.85rem', color: '#64748b' }}>
                {t.standardEngravingDesc ||
                  'Chỉ trả phí 1 lần (+80.000 đ) — Khắc không giới hạn số lượng chữ và ký hiệu cả mặt trong và mặt ngoài nhẫn.'}
              </p>
            </div>

            {draft.engraving?.enabled && (() => {
              const rawItems = draft.engraving?.items || [];
              const totalCount = rawItems.length;
              const isLimitReached = totalCount >= 2;

              return (
                <div style={{ marginLeft: '1.5rem', marginBottom: '1.5rem' }}>
                  {/* Quota Counter */}
                  <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', marginBottom: '0.75rem', flexWrap: 'wrap' }}>
                    <span
                      style={{
                        fontSize: '0.8rem',
                        background: isLimitReached ? '#fee2e2' : '#f1f5f9',
                        color: isLimitReached ? '#e11d48' : '#475569',
                        padding: '0.15rem 0.5rem',
                        borderRadius: '999px',
                        fontWeight: 600,
                      }}
                      data-testid="engraving-text-counter"
                    >
                      {(t.engravingItemsCounter || 'Khắc chữ & biểu tượng: {count}/2').replace('{count}', totalCount)}
                    </span>
                  </div>

                  {isLimitReached && (
                    <div
                      style={{ color: '#e11d48', fontSize: '0.85rem', marginBottom: '0.5rem', fontWeight: 500 }}
                      data-testid="text-engraving-limit-message"
                    >
                      {t.engravingItemsLimitReached || 'Đã đạt tối đa 2 vị trí khắc chữ & biểu tượng.'}
                    </div>
                  )}

                  {/* Standard Engraving Items */}
                  {rawItems.map((item, idx) => {
                    const updateItem = (patch) => {
                      const currentItems = [...rawItems];
                      currentItems[idx] = { ...currentItems[idx], ...patch };
                      const firstText = currentItems[0]?.content || '';
                      const firstPlacement = currentItems[0]?.placement || 'INNER_BAND';
                      updateEngraving({
                        items: currentItems,
                        text: firstText,
                        placement: firstPlacement,
                      });
                    };

                    const removeItem = () => {
                      const currentItems = rawItems.filter((_, i) => i !== idx);
                      const firstText = currentItems[0]?.content || '';
                      const firstPlacement = currentItems[0]?.placement || 'INNER_BAND';
                      updateEngraving({
                        items: currentItems,
                        text: firstText,
                        placement: firstPlacement,
                      });
                    };

                    return (
                      <div
                        key={item.id || idx}
                        style={{
                          padding: '0.75rem',
                          marginBottom: '0.75rem',
                          background: '#f8fafc',
                          border: '1px solid #e2e8f0',
                          borderRadius: '8px',
                        }}
                        data-testid={`engraving-item-${idx}`}
                      >
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            marginBottom: '0.35rem',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                            <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155' }}>
                              {lang === 'en' ? `Placement #${idx + 1}` : `Vị trí #${idx + 1}`}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={removeItem}
                            style={{
                              background: 'none',
                              border: 'none',
                              color: '#ef4444',
                              fontSize: '0.8rem',
                              cursor: 'pointer',
                            }}
                            data-testid={`remove-engraving-item-${idx}`}
                          >
                            {t.removeEngravingItem || 'Xóa'}
                          </button>
                        </div>

                        <DesignControlField
                          label={t.engravingTextInputLabel || (lang === 'en' ? 'Engraving content (up to 50 characters)' : 'Nội dung khắc (tối đa 50 ký tự)')}
                          errorText={idx === 0 ? clientValidation.errors.engravingText : undefined}
                        >
                          <input
                            type="text"
                            maxLength={50}
                            placeholder={t.engravingPlaceholder || 'Ví dụ: Forever Love 2026 ♥'}
                            value={item.content || ''}
                            onChange={(e) => updateItem({ content: e.target.value })}
                            style={{
                              width: '100%',
                              padding: '0.6rem 0.8rem',
                              borderRadius: '6px',
                              border: '1px solid #cbd5e1',
                              fontSize: '0.9rem',
                            }}
                            data-testid={idx === 0 ? 'engraving-input' : `engraving-input-${idx}`}
                          />
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.35rem', fontSize: '0.78rem', color: '#64748b' }}>
                            <span>{lang === 'en' ? 'Note: Maximum 50 characters (including spaces).' : 'Lưu ý: Giới hạn tối đa 50 ký tự (tính cả khoảng trắng).'}</span>
                            <span style={{ fontWeight: 600, color: (item.content?.length || 0) > 50 ? '#dc2626' : '#475569' }}>
                              {item.content?.length || 0}/50 ký tự
                            </span>
                          </div>
                        </DesignControlField>

                        {/* Quick Symbol Buttons */}
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            marginTop: '0.35rem',
                            marginBottom: '0.65rem',
                          }}
                        >
                          <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                            {t.quickSymbols || 'Ký hiệu nhanh:'}
                          </span>
                          {['♥', '∞', '★', '✿', '💍'].map((sym) => (
                            <button
                              key={sym}
                              type="button"
                              onClick={() => {
                                const current = item.content || '';
                                if (current.length + sym.length <= 50) {
                                  updateItem({ content: `${current}${sym}` });
                                }
                              }}
                              style={{
                                border: '1px solid #cbd5e1',
                                background: '#ffffff',
                                borderRadius: '4px',
                                padding: '0.15rem 0.4rem',
                                fontSize: '0.85rem',
                                cursor: 'pointer',
                              }}
                              title={lang === 'en' ? `Insert ${sym}` : `Chèn ${sym}`}
                            >
                              {sym}
                            </button>
                          ))}
                        </div>

                        <DesignControlField label={t.engravingPlacementLabel}>
                          <div className="ring-pills-row">
                            <button
                              type="button"
                              className={`ring-size-pill ring-placement-pill ${item.placement === 'INNER_BAND' ? 'selected' : ''}`}
                              onClick={() => updateItem({ placement: 'INNER_BAND' })}
                              data-testid={idx === 0 ? 'placement-inner' : `placement-inner-${idx}`}
                            >
                              {t.innerBand}
                            </button>
                            <button
                              type="button"
                              disabled={hasStonesOnOuter}
                              className={`ring-size-pill ring-placement-pill ${item.placement === 'OUTER_BAND' ? 'selected' : ''}`}
                              onClick={() => {
                                if (!hasStonesOnOuter) {
                                  updateItem({ placement: 'OUTER_BAND' });
                                }
                              }}
                              style={hasStonesOnOuter ? { opacity: 0.5, cursor: 'not-allowed' } : undefined}
                              data-testid={idx === 0 ? 'placement-outer' : `placement-outer-${idx}`}
                              title={hasStonesOnOuter ? (lang === 'en' ? 'Outer laser engraving is disabled because gemstones are mounted on the outer surface.' : 'Do mẫu thiết kế có đính đá ở ngoài nên không thể khắc lazer') : undefined}
                            >
                              {t.outerBand}
                            </button>
                          </div>
                          {hasStonesOnOuter && (
                            <div style={{ color: '#dc2626', fontSize: '0.8rem', marginTop: '0.35rem', fontWeight: 500 }} data-testid="outer-engraving-blocked-notice">
                              ⚠️ {lang === 'en' ? 'Outer laser engraving is disabled because gemstones are mounted on the outer surface.' : 'Do mẫu thiết kế có đính đá ở ngoài nên không thể khắc lazer'}
                            </div>
                          )}
                        </DesignControlField>
                      </div>
                    );
                  })}

                  {/* Add Button */}
                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.5rem' }}>
                    <button
                      type="button"
                      disabled={isLimitReached}
                      onClick={() => {
                        if (totalCount >= 2) return;
                        const currentItems = [...rawItems];
                        currentItems.push({
                          id: `eng-${Date.now().toString().slice(-4)}`,
                          type: 'TEXT',
                          content: '',
                          placement: 'INNER_BAND',
                        });
                        const firstText = currentItems[0]?.content || '';
                        const firstPlacement = currentItems[0]?.placement || 'INNER_BAND';
                        updateEngraving({ items: currentItems, text: firstText, placement: firstPlacement });
                      }}
                      style={{
                        padding: '0.4rem 0.8rem',
                        background: isLimitReached ? '#f8fafc' : '#f1f5f9',
                        border: '1px dashed #94a3b8',
                        borderRadius: '6px',
                        color: isLimitReached ? '#94a3b8' : '#334155',
                        fontSize: '0.85rem',
                        cursor: isLimitReached ? 'not-allowed' : 'pointer',
                        fontWeight: 500,
                        opacity: isLimitReached ? 0.6 : 1,
                      }}
                      data-testid="add-engraving-item-btn"
                    >
                      {t.addEngravingItem || '+ Thêm vị trí khắc (Tối đa 2)'}
                    </button>
                  </div>
                </div>
              );
            })()}

            {/* Custom Laser Image Cropper */}
            <LaserEngravingImageCropper
              customImages={draft.engraving?.customImages || []}
              onChangeCustomImages={(customImages) => updateEngraving({ customImages })}
              hasStonesOnOuter={hasStonesOnOuter}
              t={t}
            />
          </div>
        </div>

        {/* Right Column: Sticky Live Preview & Summary */}
        <div className="ring-preview-panel">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="ring-status-badge draft">{t.DRAFT}</span>
            <span className="ring-advisory-badge">{t.advisoryBadge}</span>
          </div>

          <RingPreview
            previewModel={previewModel}
            onThicknessChange={updateThickness}
            onBandWidthChange={updateBandWidth}
            onGemstoneMove={moveGemstone}
          />

          {isDirty && (
            <div style={{ fontSize: '0.85rem', color: '#b45309', background: '#fffbeb', padding: '0.5rem 0.75rem', borderRadius: '6px' }}>
              {t.unsavedChangesNotice}
            </div>
          )}

          <div className="ring-summary-box">
            <div className="ring-summary-item">
              <span className="ring-summary-label">{t.materialSummary}</span>
              <span className="ring-summary-value">{previewModel.material?.label}</span>
            </div>
            <div className="ring-summary-item">
              <span className="ring-summary-label">{t.shapeSummary}</span>
              <span className="ring-summary-value">{previewModel.shape?.label}</span>
            </div>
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
              <span className="ring-summary-value" data-testid="weight-summary-value">
                ~{previewModel.estimatedWeightGrams?.toFixed(2)} g
                {previewModel.excessWeightGrams > 0 ? (
                  <span style={{ fontSize: '0.8rem', color: '#b45309', display: 'block', fontWeight: 500 }}>
                    (+{previewModel.excessWeightGrams.toFixed(2)}g: +{previewModel.excessMaterialCost?.toLocaleString('vi-VN')} đ)
                  </span>
                ) : (
                  <span style={{ fontSize: '0.8rem', color: '#166534', display: 'block', fontWeight: 500 }}>
                    ({lang === 'en' ? 'Standard quota ≤ 3.0g' : 'Định mức ≤ 3.0g'})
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
              <span className="ring-summary-label">{t.engravingSummary}</span>
              <span className="ring-summary-value">
                {previewModel.engravingText ? `"${previewModel.engravingText}"` : t.none}
                {previewModel.standardEngravingCost > 0 && (
                  <span style={{ fontSize: '0.8rem', color: '#0369a1', display: 'block', fontWeight: 500 }}>
                    (+80.000 đ)
                  </span>
                )}
              </span>
            </div>
            {previewModel.customImages?.length > 0 && (
              <div className="ring-summary-item" data-testid="summary-custom-images">
                <span className="ring-summary-label">{lang === 'en' ? 'Laser images' : 'Ảnh khắc laser'}</span>
                <span className="ring-summary-value">
                  {previewModel.customImages.length} {lang === 'en' ? 'image(s)' : 'ảnh'}
                  <span style={{ fontSize: '0.8rem', color: '#0369a1', display: 'block', fontWeight: 500 }}>
                    (+{(previewModel.customImages.length * 100000).toLocaleString('vi-VN')} đ)
                  </span>
                </span>
              </div>
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            <button
              type="button"
              className="ring-btn-primary"
              disabled={!clientValidation.isValid || saving}
              onClick={() => handleSaveAndEvaluate('evaluate')}
              data-testid="save-and-evaluate-btn"
            >
              {saving ? t.saving : t.saveAndEvaluate}
            </button>

            <button
              type="button"
              className="ring-btn-secondary"
              style={{
                borderColor: '#0284c7',
                color: '#0369a1',
                fontWeight: 600,
                background: '#f0f9ff',
              }}
              disabled={!clientValidation.isValid || saving}
              onClick={() => handleSaveAndEvaluate('history')}
              data-testid="save-and-go-history-btn"
            >
              💾 {t.saveAndGoToHistory}
            </button>
          </div>

          {commandError && (
            <div className="ring-error-card" style={{ marginTop: '0.75rem' }} role="alert">
              {commandError}
            </div>
          )}
        </div>
      </div>

      {/* Ring Size Guide & Interactive Selection Modal */}
      {showSizeGuideModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="size-guide-modal-title"
          data-testid="size-guide-modal"
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            width: '100vw',
            height: '100vh',
            background: 'rgba(0, 0, 0, 0.65)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
            padding: '1rem',
          }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setShowSizeGuideModal(false);
          }}
        >
          <div
            style={{
              background: '#ffffff',
              borderRadius: '12px',
              maxWidth: '820px',
              width: '100%',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2)',
              overflow: 'hidden',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '1rem 1.5rem',
                borderBottom: '1px solid #e2e8f0',
                background: '#f8fafc',
              }}
            >
              <h2 id="size-guide-modal-title" style={{ margin: 0, fontSize: '1.2rem', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                📏 {lang === 'en' ? 'Ring Size Guide & Conversion Chart' : 'Bảng Quy Đổi Kích Cỡ Nhẫn & Hướng Dẫn Đo'}
              </h2>
              <button
                type="button"
                onClick={() => setShowSizeGuideModal(false)}
                style={{
                  background: 'none',
                  border: 'none',
                  fontSize: '1.5rem',
                  lineHeight: 1,
                  color: '#64748b',
                  cursor: 'pointer',
                  padding: '0.25rem 0.5rem',
                }}
                data-testid="close-size-guide-modal-btn"
                aria-label="Đóng bảng quy đổi"
              >
                ×
              </button>
            </div>

            {/* Modal Body */}
            <div style={{ padding: '1.25rem 1.5rem', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              <p style={{ margin: 0, color: '#475569', fontSize: '0.95rem', lineHeight: 1.5 }}>
                Đo đường kính lòng nhẫn hoặc chu vi ngón tay, rồi đối chiếu với bảng dưới đây để chọn size (ni) phù hợp nhất cho chiếc nhẫn của bạn.
              </p>

              {/* Chart Image */}
              <div style={{ textAlign: 'center', background: '#f8fafc', padding: '0.75rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <img
                  src="/size-guide/bang-size.jpg"
                  alt="Bảng quy đổi kích cỡ size nhẫn chuẩn Mland"
                  style={{
                    maxWidth: '100%',
                    maxHeight: '320px',
                    objectFit: 'contain',
                    borderRadius: '6px',
                    display: 'inline-block',
                  }}
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
              </div>

              {/* Measurement Methods */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem' }}>
                <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '8px', padding: '0.85rem 1rem' }}>
                  <h4 style={{ margin: '0 0 0.5rem 0', color: '#166534', fontSize: '0.95rem' }}>
                    Cách 1: Đo theo đường kính (dùng nhẫn có sẵn)
                  </h4>
                  <ol style={{ margin: 0, paddingLeft: '1.2rem', fontSize: '0.85rem', color: '#334155', lineHeight: 1.5 }}>
                    <li>Chọn chiếc nhẫn bạn đeo vừa ngón muốn đeo nhẫn mới.</li>
                    <li>Đặt nhẫn lên thước kẻ, đo khoảng cách mép trong lòng nhẫn đi qua tâm.</li>
                    <li>Lấy số đo mm đối chiếu cột Đường kính trong bảng phía dưới để bấm chọn size.</li>
                  </ol>
                </div>
                <div style={{ background: '#f0f9ff', border: '1px solid #bae6fd', borderRadius: '8px', padding: '0.85rem 1rem' }}>
                  <h4 style={{ margin: '0 0 0.5rem 0', color: '#0369a1', fontSize: '0.95rem' }}>
                    Cách 2: Đo theo chu vi ngón tay (dùng giấy & thước)
                  </h4>
                  <ol style={{ margin: 0, paddingLeft: '1.2rem', fontSize: '0.85rem', color: '#334155', lineHeight: 1.5 }}>
                    <li>Cắt mảnh giấy dài ~10 cm, rộng ~1 cm quấn sát quanh ngón tay.</li>
                    <li>Đánh dấu điểm giáp mí hai đầu giấy rồi trải ra đo chiều dài bằng thước kẻ.</li>
                    <li>Lấy số đo chu vi mm đối chiếu cột Chu vi trong bảng dưới đây để bấm chọn size.</li>
                  </ol>
                </div>
              </div>

              {/* Interactive Clickable Size Selection Table */}
              <div>
                <h3 style={{ margin: '0 0 0.5rem 0', fontSize: '1rem', color: '#0f172a' }}>
                  Bảng chọn nhanh kích cỡ (Bấm để áp dụng ngay vào thiết kế):
                </h3>
                <div style={{ maxHeight: '220px', overflowY: 'auto', border: '1px solid #cbd5e1', borderRadius: '8px' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem', textAlign: 'left' }}>
                    <thead style={{ position: 'sticky', top: 0, background: '#f1f5f9', zIndex: 1 }}>
                      <tr style={{ borderBottom: '2px solid #cbd5e1' }}>
                        <th style={{ padding: '0.5rem 0.75rem' }}>Size nhẫn (Ni)</th>
                        <th style={{ padding: '0.5rem 0.75rem' }}>Đường kính trong</th>
                        <th style={{ padding: '0.5rem 0.75rem' }}>Chu vi ngón tay</th>
                        <th style={{ padding: '0.5rem 0.75rem', textAlign: 'center' }}>Thao tác</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(options?.sizes || Array.from({ length: 24 }, (_, i) => String(i + 6))).map((size) => {
                        const isCurrent = draft.ringSize === String(size);
                        const circ = getRingCircumferenceMm(size);
                        const diam = getRingDiameterMm(size);
                        return (
                          <tr
                            key={size}
                            style={{
                              borderBottom: '1px solid #e2e8f0',
                              backgroundColor: isCurrent ? '#f0fdf4' : 'transparent',
                            }}
                          >
                            <td style={{ padding: '0.45rem 0.75rem', fontWeight: isCurrent ? 700 : 500 }}>
                              Size {size}
                            </td>
                            <td style={{ padding: '0.45rem 0.75rem' }}>~{diam} mm</td>
                            <td style={{ padding: '0.45rem 0.75rem' }}>{circ} mm</td>
                            <td style={{ padding: '0.45rem 0.75rem', textAlign: 'center' }}>
                              {isCurrent ? (
                                <span style={{ color: '#16a34a', fontWeight: 600, fontSize: '0.85rem' }}>
                                  ✓ Đang chọn
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    updateRingSize(size);
                                    setImageNotice(`Đã cập nhật sang Size ${size} (${circ} mm) thành công.`);
                                  }}
                                  style={{
                                    fontSize: '0.8rem',
                                    padding: '0.2rem 0.6rem',
                                    background: '#0284c7',
                                    color: '#ffffff',
                                    border: 'none',
                                    borderRadius: '4px',
                                    cursor: 'pointer',
                                  }}
                                  data-testid={`select-size-modal-${size}`}
                                >
                                  Chọn size {size}
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Hand/Ruler Reference Image Upload Box */}
              <div style={{ background: '#f8fafc', border: '1px dashed #cbd5e1', borderRadius: '8px', padding: '1rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <div>
                    <h4 style={{ margin: '0 0 0.25rem 0', fontSize: '0.9rem', color: '#334155' }}>
                      📷 Tải ảnh chụp đo ngón tay để đối chiếu (Tùy chọn)
                    </h4>
                    <p style={{ margin: 0, fontSize: '0.8rem', color: '#64748b' }}>
                      Tải ảnh ngón tay đặt cạnh thước kẻ. Bạn có thể quan sát trực quan để bấm chọn size tương ứng ở bảng trên.
                    </p>
                  </div>
                  <div>
                    <label
                      style={{
                        display: 'inline-block',
                        padding: '0.35rem 0.75rem',
                        background: '#ffffff',
                        border: '1px solid #cbd5e1',
                        borderRadius: '6px',
                        fontSize: '0.85rem',
                        cursor: 'pointer',
                        color: '#1e293b',
                        fontWeight: 500,
                      }}
                    >
                      Chọn tệp ảnh
                      <input
                        type="file"
                        accept="image/*"
                        style={{ display: 'none' }}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const url = URL.createObjectURL(file);
                          setSampleMeasurementImg(url);
                          setImageNotice('Ảnh đo ngón tay đã được tải lên thành công. Bạn có thể đối chiếu số đo trên ảnh với bảng kích cỡ phía trên để chọn size chính xác.');
                        }}
                      />
                    </label>
                  </div>
                </div>

                {sampleMeasurementImg && (
                  <div style={{ marginTop: '0.75rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <img
                      src={sampleMeasurementImg}
                      alt="Ảnh đo ngón tay tham chiếu"
                      style={{ width: '80px', height: '80px', objectFit: 'cover', borderRadius: '6px', border: '1px solid #cbd5e1' }}
                    />
                    <div style={{ fontSize: '0.85rem', color: '#0369a1' }}>
                      {imageNotice}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Modal Footer */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '0.75rem 1.5rem',
                borderTop: '1px solid #e2e8f0',
                background: '#f8fafc',
              }}
            >
              <span style={{ fontSize: '0.9rem', color: '#15803d', fontWeight: 600 }}>
                Size hiện tại: Size {draft.ringSize} ({getRingCircumferenceMm(draft.ringSize)} mm)
              </span>
              <button
                type="button"
                onClick={() => setShowSizeGuideModal(false)}
                className="button button-primary"
                style={{
                  padding: '0.45rem 1.25rem',
                  backgroundColor: '#0284c7',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  fontWeight: 600,
                }}
              >
                Xong & Quay lại cấu hình
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

