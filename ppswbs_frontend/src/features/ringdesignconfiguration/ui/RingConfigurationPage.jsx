import React, { useEffect, useRef, useState } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router';
import { useLanguage, useT } from '../../../shared/i18n/I18nProvider';
import { useWorkshopDesignOptions } from '../application/useWorkshopDesignOptions';
import { useWorkshopDesignDraft } from '../application/useWorkshopDesignDraft';
import { useCtrlZShortcut } from '../application/useDraftHistory';
import { useWorkshopDesignCommand } from '../application/useWorkshopDesignCommand';
import { useWorkshopRingDesignApi } from '../api/useWorkshopRingDesignApi';
import { useAuth } from '../../../shared/auth/AuthProvider';
import {
  isEmailNotVerifiedError,
  useEmailVerificationGate,
} from '../../accountmanagement';
import { setStoredGuestSession, getStoredGuestSession } from '../api/workshopRingDesignApi';
import {
  clearLocalTempDraft,
  readLocalTempDraft,
  saveLocalTempDraft,
} from '../domain/localTempDraftStorage';
import RingPreview, { RingDimensionSliders } from './RingPreview';
import DesignControlField from './DesignControlField';
import LaserEngravingImageCropper from './LaserEngravingImageCropper';
import Ring2dGuidelineTour, { GUIDELINE_STORAGE_KEY } from './Ring2dGuidelineTour';
import RingTabHelpButton from './RingTabHelpButton';
import { getRingCircumferenceMm, getRingDiameterMm, materialCardBackground, MATERIAL_PALETTES } from '../domain/designPreview';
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
  const [activeTab, setActiveTab] = useState(null);
  const [renderedTab, setRenderedTab] = useState(null);
  const [isTabMenuOpen, setIsTabMenuOpen] = useState(false);
  const [pendingTab, setPendingTab] = useState(null);
  const [pendingBackToMenu, setPendingBackToMenu] = useState(false);
  const [isNearTrigger, setIsNearTrigger] = useState(false);
  const [isOnTrigger, setIsOnTrigger] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const pageRef = useRef(null);
  const div3Ref = useRef(null);
  const mobileMenuRef = useRef(null);
  const phoneDrawerRef = useRef(null);
  const tabMenuBackdropRef = useRef(null);
  const tabDrawerRef = useRef(null);
  const [sizeInput, setSizeInput] = useState('10');
  const [sizeInputError, setSizeInputError] = useState('');
  const [showGuidelineTour, setShowGuidelineTour] = useState(false);
  const [restoredDraftNotice, setRestoredDraftNotice] = useState(false);
  const [undoAnnouncement, setUndoAnnouncement] = useState('');
  const hasRestoredTempDraftRef = useRef(false);
  const restoredForKeyRef = useRef(null);

  useEffect(() => {
    try {
      if (typeof window !== 'undefined' && window.localStorage && !window.localStorage.getItem(GUIDELINE_STORAGE_KEY)) {
        setShowGuidelineTour(true);
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const closeGuidelineTour = () => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(GUIDELINE_STORAGE_KEY, '1');
      }
    } catch {
      // Ignore storage access errors
    }
    setShowGuidelineTour(false);
  };

  const { options, loading: optionsLoading, error: optionsError } = useWorkshopDesignOptions(packageReference);
  const {
    draft,
    isDirty,
    canUndo,
    undo,
    restoreDraft,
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
    swapGemstones,
    toggleAttachment,
    updateEngraving,
    resetDraftFromModel,
    resetFromSavedDesign,
    getPayloadForSave,
  } = useWorkshopDesignDraft(packageReference, null, t);

  const { loading: saving, error: commandError, executeCreate, executeSave } = useWorkshopDesignCommand(isAuthenticated);

  useEffect(() => {
    if (draft.ringSize !== undefined && draft.ringSize !== null) {
      setSizeInput(String(draft.ringSize));
      setSizeInputError('');
    }
  }, [draft.ringSize]);

  useEffect(() => {
    if (activeTab) setRenderedTab(activeTab);
  }, [activeTab]);

  useEffect(() => {
    if (!mobileMenuOpen && phoneDrawerRef.current?.contains(document.activeElement)) {
      document.activeElement?.blur?.();
    }
  }, [mobileMenuOpen]);

  useEffect(() => {
    if (!isTabMenuOpen && tabMenuBackdropRef.current?.contains(document.activeElement)) {
      document.activeElement?.blur?.();
    }
  }, [isTabMenuOpen]);

  useEffect(() => {
    if (!activeTab && tabDrawerRef.current?.contains(document.activeElement)) {
      document.activeElement?.blur?.();
    }
  }, [activeTab]);

  useEffect(() => {
    const handleMouseMove = (e) => {
      if (!pageRef.current) return;
      const rect = pageRef.current.getBoundingClientRect();
      const col9Start = rect.left + (rect.width * 8) / 12;
      setIsNearTrigger(e.clientX >= col9Start && e.clientX <= window.innerWidth);
    };
    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  useEffect(() => {
    if (!isTabMenuOpen && !activeTab) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setPendingTab(null);
        setPendingBackToMenu(false);
        setIsTabMenuOpen(false);
        setActiveTab(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isTabMenuOpen, activeTab]);

  useEffect(() => {
    if (!pendingTab || isTabMenuOpen) return undefined;
    const timer = setTimeout(() => {
      setActiveTab(pendingTab);
      setPendingTab(null);
    }, 260);
    return () => clearTimeout(timer);
  }, [pendingTab, isTabMenuOpen]);

  useEffect(() => {
    if (!pendingBackToMenu || activeTab) return undefined;
    const timer = setTimeout(() => {
      setRenderedTab(null);
      setPendingBackToMenu(false);
      setIsTabMenuOpen(true);
    }, 260);
    return () => clearTimeout(timer);
  }, [pendingBackToMenu, activeTab]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleOutsideMenu = (e) => {
      if (mobileMenuRef.current && !mobileMenuRef.current.contains(e.target)) {
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideMenu);
    return () => document.removeEventListener('mousedown', handleOutsideMenu);
  }, [mobileMenuOpen]);

  useEffect(() => {
    if (!activeTab) return;
    const handleOutside = (e) => {
      if (div3Ref.current && !div3Ref.current.contains(e.target)) {
        setActiveTab(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [activeTab]);

  // Restore temporary draft saved before login / reload (when not editing an existing saved designId)
  useEffect(() => {
    if (targetDesignId) {
      hasRestoredTempDraftRef.current = false;
      setRestoredDraftNotice(false);
      return;
    }
    const scopeKey = `2D:${mode === 'MODEL' && modelRef ? modelRef : 'BLANK'}`;
    if (restoredForKeyRef.current === scopeKey) return;
    restoredForKeyRef.current = scopeKey;
    const stored = readLocalTempDraft({
      renderMode: '2D',
      modelRef: mode === 'MODEL' ? modelRef : null,
    });
    if (stored?.draft) {
      hasRestoredTempDraftRef.current = true;
      restoreDraft(stored.draft, { markDirty: true });
      setRestoredDraftNotice(true);
    } else {
      hasRestoredTempDraftRef.current = false;
      setRestoredDraftNotice(false);
    }
  }, [targetDesignId, mode, modelRef, restoreDraft]);

  // Persist working draft automatically while editing unsaved designs (survives Guest -> Login -> Return)
  useEffect(() => {
    if (targetDesignId || !isDirty) return undefined;
    const timer = setTimeout(() => {
      saveLocalTempDraft(
        { renderMode: '2D', modelRef: mode === 'MODEL' ? modelRef : null },
        draft,
      );
    }, 180);
    return () => clearTimeout(timer);
  }, [draft, isDirty, targetDesignId, mode, modelRef]);

  const handleUndo = () => {
    if (!canUndo) return false;
    const ok = undo();
    if (ok) {
      setUndoAnnouncement(`${t.undoAnnounced} (${Date.now() % 1000})`);
    }
    return ok;
  };

  useCtrlZShortcut(handleUndo, !showSizeGuideModal && !showGuidelineTour);

  const handleResetTempDraft = () => {
    const selectedModel = mode === 'MODEL' && modelRef
      ? options?.models?.find((m) => m.modelReference === modelRef)
      : null;
    hasRestoredTempDraftRef.current = false;
    clearLocalTempDraft({ renderMode: '2D', modelRef: mode === 'MODEL' ? modelRef : null });
    resetDraftFromModel(selectedModel && selectedModel.renderMode !== '3D' ? selectedModel : null);
    setRestoredDraftNotice(false);
  };

  // Initialize draft when model is selected (skip if we already restored a modified temp draft)
  useEffect(() => {
    if (targetDesignId || hasRestoredTempDraftRef.current) return;
    if (options && mode === 'MODEL' && modelRef) {
      const selectedModel = options.models?.find((m) => m.modelReference === modelRef);
      if (selectedModel && selectedModel.renderMode !== '3D') {
        resetDraftFromModel(selectedModel);
      }
    }
  }, [options, mode, modelRef, targetDesignId, resetDraftFromModel]);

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

  const handleSaveAndEvaluate = async () => {
    if (!isAuthenticated) {
      if (!targetDesignId) {
        saveLocalTempDraft(
          { renderMode: '2D', modelRef: mode === 'MODEL' ? modelRef : null },
          draft,
        );
      }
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

      if (!targetDesignId) {
        clearLocalTempDraft({ renderMode: '2D', modelRef: mode === 'MODEL' ? modelRef : null });
      }
      navigate(`/design/rings/${encodeURIComponent(targetId)}?saved=true`);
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
        <p>{t('cfg.loading')}</p>
      </div>
    );
  }

  const hasStonesOnOuter = (draft.components || []).some((c) => (Number(c.quantity) || 1) > 0);
  const totalStones = (draft.components || []).reduce((sum, c) => sum + (Number(c.quantity) || 1), 0);

  const parsedSize = Number(sizeInput);
  const isSizeInputValid = sizeInput !== '' && Number.isInteger(parsedSize) && parsedSize >= 6 && parsedSize <= 29;
  const effectiveCanSave = clientValidation.isValid && isSizeInputValid && !sizeInputError && !saving;

  const handleSizeInputChange = (raw) => {
    setSizeInput(raw);
    if (raw.trim() === '') {
      setSizeInputError(t.ringSizeRangeError);
      return;
    }
    const n = Number(raw);
    if (!Number.isInteger(n) || n < 6 || n > 29) {
      setSizeInputError(t.ringSizeRangeError);
      return;
    }
    setSizeInputError('');
    updateRingSize(String(n));
  };

  const handleSizeInputBlur = () => {
    const n = Number(sizeInput);
    if (sizeInput.trim() === '' || Number.isNaN(n)) {
      setSizeInput(String(draft.ringSize || '10'));
      setSizeInputError('');
      return;
    }
    const clamped = Math.min(29, Math.max(6, Math.round(n)));
    setSizeInput(String(clamped));
    setSizeInputError('');
    updateRingSize(String(clamped));
  };

  const stepRingSize = (delta) => {
    const base = Number(draft.ringSize) || 10;
    const next = Math.min(29, Math.max(6, base + delta));
    setSizeInput(String(next));
    setSizeInputError('');
    updateRingSize(String(next));
  };

  const backTarget = mode === 'MODEL'
    ? '/design/rings/models'
    : '/design/rings';

  const tabErrors = {
    materials: Boolean(clientValidation.errors.materialReference),
    shapes: Boolean(clientValidation.errors.shapeReference),
    gemstones: Boolean(clientValidation.errors.components),
    attachments: false,
    engraving: Boolean(clientValidation.errors.engravingText || clientValidation.errors.engraving),
    laser: false,
  };

  const tabs = [
    { id: 'materials', label: tFn('tab.materials') },
    { id: 'shapes', label: tFn('tab.shapes') },
    { id: 'gemstones', label: tFn('tab.gemstones') },
    { id: 'attachments', label: tFn('tab.attachments') },
    { id: 'engraving', label: tFn('tab.engraving') },
    { id: 'laser', label: tFn('tab.laser') },
  ];

  return (
    <div ref={pageRef} className="ring-design-container ring-2d-redesign" data-testid="ring-configuration-page">
      {/* DIV 0: Top Action & Status Bar (12 cols) */}
      <div className="ring-div0-bar" data-testid="ring-div0-bar">
        <div className="ring-div0-left">
          <button
            type="button"
            className="ring-back-btn"
            onClick={() => navigate(backTarget)}
            aria-label={tFn('back')}
            title={tFn('back')}
            data-testid="ring-back-btn"
          >
            <span aria-hidden="true">←</span>
            <span className="ring-btn-text"> {tFn('back')}</span>
          </button>
          <span className="ring-status-badge draft">{tFn('status.DRAFT')}</span>
          <button
            type="button"
            className="ring-guide-trigger-btn"
            onClick={() => setShowGuidelineTour(true)}
            aria-label={tFn('guide.openAria')}
            title={tFn('guide.openAria')}
            data-testid="open-guideline-tour-btn"
          >
            <span className="ring-guide-trigger-icon" aria-hidden="true">?</span>
            <span className="ring-btn-text">{tFn('guide.openBtn')}</span>
          </button>
        </div>

        <div
          className="ring-div0-actions"
          role="toolbar"
          aria-label={lang === 'en' ? 'Design toolbar actions' : 'Thanh công cụ thiết kế'}
        >
          <button
            type="button"
            className="ring-btn-secondary ring-undo-btn"
            aria-disabled={!canUndo}
            onClick={() => {
              if (canUndo) handleUndo();
            }}
            aria-label={t.undoAria}
            title={t.undoAria}
            data-testid="undo-design-btn"
          >
            <span className="material-symbols-outlined" aria-hidden="true" style={{ fontSize: '1.05rem', lineHeight: 1 }}>
              undo
            </span>
            <span className="ring-btn-text">{t.undoAction}</span>
            <kbd className="ring-kbd-hint" aria-hidden="true">Ctrl+Z</kbd>
          </button>
          <button
            type="button"
            className="ring-btn-primary"
            disabled={!effectiveCanSave}
            onClick={handleSaveAndEvaluate}
            aria-label={saving ? t.saving : t.saveAndEvaluate}
            title={saving ? t.saving : t.saveAndEvaluate}
            data-testid="save-and-evaluate-btn"
          >
            <span className="ring-btn-icon" aria-hidden="true">✓</span>
            <span className="ring-btn-text">{saving ? t.saving : t.saveAndEvaluate}</span>
          </button>
        </div>
        <span className="ring-visually-hidden" role="status" aria-live="polite" data-testid="undo-status-live-2d">
          {undoAnnouncement ? t.undoAnnounced : ''}
        </span>
      </div>

      {/* PHONE HAMBURGER BAR (sticky below Div 0 on < 768px) */}
      <div ref={mobileMenuRef} className="ring-phone-hamburger-wrap">
        <div className="ring-phone-hamburger-bar">
          <button
            type="button"
            className="ring-phone-hamburger-btn"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            data-testid="phone-hamburger-btn"
          >
            <span aria-hidden="true">☰</span>
            <span>{activeTab ? tabs.find((tb) => tb.id === activeTab)?.label : (lang === 'en' ? 'Design Options' : 'Tùy chọn thiết kế')}</span>
            {Object.values(tabErrors).some(Boolean) && <span className="ring-tab-error-dot" aria-label="error" />}
          </button>
        </div>

        <div
          ref={phoneDrawerRef}
          className={`ring-phone-menu-drawer ${mobileMenuOpen ? 'is-open' : ''}`}
          aria-hidden={!mobileMenuOpen}
          inert={!mobileMenuOpen}
          data-testid="phone-hamburger-drawer"
        >
          <div className="ring-phone-menu-list">
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id;
              const hasErr = tabErrors[tab.id];
              return (
                <button
                  key={tab.id}
                  type="button"
                  className={`ring-phone-menu-item ${isActive ? 'is-active' : ''}`}
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setActiveTab(tab.id);
                  }}
                  data-testid={`phone-menu-tab-${tab.id}`}
                >
                  <span>{tab.label}</span>
                  {hasErr && <span className="ring-tab-error-dot" aria-label="error" />}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Thin status/error banners right below Div 0 */}
      {restoredDraftNotice && (
        <div className="ring-thin-banner ring-thin-banner-info ring-temp-draft-banner" role="status" data-testid="temp-draft-restored-banner">
          <span>{t.tempDraftRestored}</span>
          <div className="ring-temp-draft-banner-actions">
            <button
              type="button"
              className="ring-temp-draft-reset-btn"
              onClick={handleResetTempDraft}
              data-testid="reset-temp-draft-btn"
            >
              {t.resetTempDraft}
            </button>
            <button
              type="button"
              className="ring-thin-banner-close"
              onClick={() => setRestoredDraftNotice(false)}
              aria-label={tFn('guide.close')}
              data-testid="dismiss-restored-draft-btn"
            >
              ×
            </button>
          </div>
        </div>
      )}
      {optionsError && (
        <div className="ring-error-card" role="alert">
          {optionsError.message || t('cfg.optionsError')}
        </div>
      )}
      {commandError && (
        <div className="ring-error-card" role="alert">
          {commandError}
        </div>
      )}

      {/* WORKSPACE: (Div 1 + Div 2) & Div 3 */}
      <div className="ring-2d-workspace">
      {/* TOP 12-COL GRID: Div 1 (col 1-6) + Div 2 (col 7-12) */}
      <div className="ring-2d-top-grid">
        {/* DIV 1: Front / Top View Preview */}
        <section className="ring-div1-card" data-testid="ring-div1-front">
          <RingPreview
            previewModel={previewModel}
            onGemstoneMove={moveGemstone}
            onGemstoneSwap={swapGemstones}
            viewMode="front"
          />
        </section>

        {/* DIV 2: Side View + Sliders/Size + Summary */}
        <section className="ring-div2-card" data-testid="ring-div2-panel">
          {/* Sub div 1: Side View */}
          <div className="ring-div2-sub1" data-testid="ring-div2-sub1">
            <RingPreview previewModel={previewModel} viewMode="side" />
          </div>

          {/* Sub div 2: 2 Sliders + Ring Size input & Size Guide */}
          <div className="ring-div2-sub2" data-testid="ring-div2-sub2">
            <RingDimensionSliders
              thicknessMm={previewModel.thicknessMm}
              bandWidthMm={previewModel.bandWidthMm}
              onThicknessChange={updateThickness}
              onBandWidthChange={updateBandWidth}
            />

            <div className="ring-size-input-block">
              <div className="ring-size-input-head">
                <label htmlFor="ring-size-number-input" className="ring-slider-label">
                  {t.ringSizeLabel} <span style={{ color: '#dc2626' }}>*</span>
                </label>
                <button
                  type="button"
                  onClick={() => setShowSizeGuideModal(true)}
                  className="ring-size-guide-btn"
                  data-testid="open-size-guide-modal-btn"
                  title={lang === 'en' ? 'Open ring size guide and conversion chart' : 'Bấm để xem ảnh bảng quy đổi và hướng dẫn đo size nhẫn'}
                >
                  <span className="material-symbols-outlined" aria-hidden="true" style={{ fontSize: '1rem', verticalAlign: 'middle', marginRight: '4px' }}>straighten</span>
                  {lang === 'en' ? 'Ring Size Guide & Chart' : 'Bảng quy đổi kích cỡ nhẫn'}
                </button>
              </div>

              <div className="ring-size-stepper-row">
                <div className="ring-size-stepper">
                  <button
                    type="button"
                    className="ring-stepper-btn"
                    onClick={() => stepRingSize(-1)}
                    disabled={Number(draft.ringSize) <= 6}
                    aria-label={lang === 'en' ? 'Decrease ring size' : 'Giảm cỡ nhẫn'}
                    data-testid="ring-size-decrease"
                  >
                    −
                  </button>
                  <input
                    id="ring-size-number-input"
                    type="number"
                    min={6}
                    max={29}
                    step={1}
                    value={sizeInput}
                    onChange={(e) => handleSizeInputChange(e.target.value)}
                    onBlur={handleSizeInputBlur}
                    className="ring-size-number-input"
                    data-testid="ring-size-input"
                    aria-label={t.ringSizeLabel}
                  />
                  <button
                    type="button"
                    className="ring-stepper-btn"
                    onClick={() => stepRingSize(1)}
                    disabled={Number(draft.ringSize) >= 29}
                    aria-label={lang === 'en' ? 'Increase ring size' : 'Tăng cỡ nhẫn'}
                    data-testid="ring-size-increase"
                  >
                    +
                  </button>
                </div>

                <span className="ring-size-mm-caption" data-testid="ring-size-mm-caption">
                  Ø ~{getRingDiameterMm(draft.ringSize)} mm · C {getRingCircumferenceMm(draft.ringSize)} mm (6–29)
                </span>
              </div>

              {(sizeInputError || clientValidation.errors.ringSize) && (
                <div className="ring-field-error" role="alert" data-testid="ring-size-error">
                  {sizeInputError || clientValidation.errors.ringSize}
                </div>
              )}
            </div>
          </div>

          {/* Sub div 3: Summary (overflow-y auto) */}
          <div className="ring-div2-sub3" data-testid="ring-div2-summary">
            <div className="ring-summary-box ring-summary-compact">
              <div className="ring-summary-item">
                <span className="ring-summary-label">{t.materialSummary}</span>
                <span className="ring-summary-value">{previewModel.material?.label}</span>
              </div>
              <div className="ring-summary-item">
                <span className="ring-summary-label">{t.shapeSummary}</span>
                <span className="ring-summary-value">{previewModel.shape?.label}</span>
              </div>
              <div className="ring-summary-item">
                <span className="ring-summary-label">{t.weightSummary}</span>
                <span className="ring-summary-value" data-testid="weight-summary-value">
                  ~{previewModel.estimatedWeightGrams?.toFixed(2)} g
                  {previewModel.excessWeightGrams > 0 ? (
                    <span className="ring-summary-sub ring-summary-sub-warn">
                      (+{previewModel.excessWeightGrams.toFixed(2)}g)
                    </span>
                  ) : (
                    <span className="ring-summary-sub ring-summary-sub-ok">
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
                  {previewModel.customImages?.length > 0 && (
                    <span className="ring-summary-sub ring-summary-sub-info" data-testid="summary-custom-images">
                      {previewModel.customImages.length} {lang === 'en' ? 'laser image(s)' : 'ảnh laser'}
                    </span>
                  )}
                </span>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* DIV 3: Floating Edge Trigger, 6-Tab Selector Drawer & 6-Col Tab Content Drawer */}
      <section ref={div3Ref} className="ring-div3-tabs-shell" data-testid="ring-div3-tabs">
        <button
          type="button"
          data-testid="ring-drawer-trigger"
          className={`ring-drawer-trigger${isNearTrigger ? ' is-near' : ''}${isOnTrigger ? ' is-hovered' : ''}`}
          onMouseEnter={() => setIsOnTrigger(true)}
          onMouseLeave={() => setIsOnTrigger(false)}
          onClick={() => {
            setPendingTab(null);
            setPendingBackToMenu(false);
            setActiveTab(null);
            setIsTabMenuOpen(true);
          }}
          aria-label={lang === 'en' ? 'Open design options' : 'Mở tùy chọn thiết kế'}
          title={lang === 'en' ? 'Design Options' : 'Tùy chọn thiết kế'}
        >
          <span className="material-symbols-outlined ring-drawer-trigger-icon" aria-hidden="true">
            tune
          </span>
          {Object.values(tabErrors).some(Boolean) && (
            <span className="ring-tab-error-dot ring-drawer-trigger-dot" aria-label="error" />
          )}
        </button>

        {/* 6-Tab Selector Drawer (100vh, right-aligned) */}
        <div
          ref={tabMenuBackdropRef}
          className={`ring-tab-menu-backdrop${isTabMenuOpen ? ' is-open' : ''}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setPendingTab(null);
              setIsTabMenuOpen(false);
            }
          }}
          aria-hidden={!isTabMenuOpen}
          inert={!isTabMenuOpen}
        >
          <aside
            className="ring-tab-menu-drawer"
            role="dialog"
            aria-modal="true"
            aria-label={lang === 'en' ? 'Ring configuration tabs' : 'Các mục cấu hình nhẫn'}
            data-testid="ring-tab-menu-drawer"
            onTransitionEnd={(e) => {
              if (e.target === e.currentTarget && !isTabMenuOpen && pendingTab) {
                setActiveTab(pendingTab);
                setPendingTab(null);
              }
            }}
          >
            <div className="ring-tab-menu-header">
              <h3 className="ring-section-title" style={{ margin: 0 }}>
                {lang === 'en' ? 'Design Options' : 'Tùy chọn thiết kế'}
              </h3>
              <button
                type="button"
                className="ring-drawer-close-btn"
                onClick={() => {
                  setPendingTab(null);
                  setIsTabMenuOpen(false);
                }}
                aria-label={lang === 'en' ? 'Close menu' : 'Đóng menu'}
                data-testid="close-tab-menu-btn"
              >
                ×
              </button>
            </div>
            <div className="ring-tab-menu-list" role="tablist" aria-label={lang === 'en' ? 'Ring configuration tabs' : 'Các mục cấu hình nhẫn'}>
              {tabs.map((tab) => {
                const isActive = activeTab === tab.id;
                const hasErr = tabErrors[tab.id];
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`ring-tab-menu-item${isActive ? ' is-active' : ''}`}
                    onClick={() => {
                      setPendingTab(tab.id);
                      setIsTabMenuOpen(false);
                    }}
                    data-testid={`ring-tab-${tab.id}`}
                  >
                    <span>{tab.label}</span>
                    {hasErr && <span className="ring-tab-error-dot" aria-label="error" data-testid={`ring-tab-error-${tab.id}`} />}
                  </button>
                );
              })}
            </div>
          </aside>
        </div>

        {/* 6-Col Tab Content Drawer (col 12 -> col 7 on Laptop/Tablet; bottom sheet on Phone) */}
        <div
          className={`ring-tab-drawer-backdrop${activeTab ? ' is-open' : ''}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setPendingBackToMenu(false);
              setActiveTab(null);
            }
          }}
        >
        <div
          ref={tabDrawerRef}
          className={`ring-tab-drawer ${activeTab ? 'is-open' : ''}`}
          role="tabpanel"
          aria-hidden={!activeTab}
          inert={!activeTab}
          data-testid="ring-tab-drawer"
          onTransitionEnd={(e) => {
            if (e.target === e.currentTarget && !activeTab) {
              setRenderedTab(null);
              if (pendingBackToMenu) {
                setPendingBackToMenu(false);
                setIsTabMenuOpen(true);
              }
            }
          }}
        >
          {renderedTab && (
            <div className="ring-tab-panel">
              <div className="ring-drawer-actions-bar">
                <button
                  type="button"
                  className="ring-drawer-back-btn"
                  onClick={() => {
                    setPendingBackToMenu(true);
                    setActiveTab(null);
                  }}
                  aria-label={lang === 'en' ? 'Back to options menu' : 'Quay lại danh sách mục'}
                  data-testid="back-to-tab-menu-btn"
                >
                  <span aria-hidden="true">←</span>
                  <span>{lang === 'en' ? 'All Options' : 'Tất cả mục'}</span>
                </button>
                <button
                  type="button"
                  className="ring-drawer-close-btn"
                  onClick={() => {
                    setPendingBackToMenu(false);
                    setActiveTab(null);
                  }}
                  aria-label={lang === 'en' ? 'Close panel' : 'Đóng bảng tùy chọn'}
                  data-testid="close-tab-drawer-btn"
                >
                  ×
                </button>
              </div>
          {/* Sub div 1 — Tab 1: Ring Materials (3-col grid: 4 cols/card) */}
          {renderedTab === 'materials' && (
            <div className="ring-subdiv" data-testid="tab-panel-materials">
              <div className="ring-tab-header-row">
                <h3 className="ring-section-title" style={{ margin: 0 }}>{tFn('tab.materials')}</h3>
                <RingTabHelpButton tabId="materials" tabLabel={tFn('tab.materials')} tFn={tFn} />
              </div>
              <div className="ring-materials-grid">
                {(options?.materials || []).map((mat) => {
                  const isSelected = draft.materialReference === mat.reference;
                  const isDisabled = mat.selectable === false;
                  const palette = MATERIAL_PALETTES[mat.reference];
                  return (
                    <div
                      key={mat.reference}
                      className={`ring-option-card ${isSelected ? 'selected' : ''} ${isDisabled ? 'disabled' : ''}`}
                      onClick={() => { if (!isDisabled) updateMaterial(mat.reference); }}
                      role="button"
                      tabIndex={isDisabled ? -1 : 0}
                      aria-pressed={isSelected}
                      aria-disabled={isDisabled}
                      style={{
                        ...(isDisabled ? { opacity: 0.55, cursor: 'not-allowed' } : {}),
                        ...(palette ? { background: materialCardBackground(palette) } : {}),
                      }}
                      data-testid={`material-card-${mat.reference}`}
                    >
                      <div style={{ width: '100%' }}>
                        <div className="ring-material-head" style={{ justifyContent: 'space-between', width: '100%' }}>
                          <h4 className="ring-option-name" style={{ margin: 0 }}>{mat.name}</h4>
                        </div>
                        {isDisabled && mat.unavailableReason === 'DIFFICULTY_SCORE_PENDING' && (
                          <div style={{ fontSize: '0.75rem', color: '#b45309', marginTop: '0.25rem' }} data-testid={`option-pending-${mat.reference}`}>
                            {lang === 'en' ? 'Difficulty score pending Admin publication' : 'Đang chờ Admin cập nhật điểm độ khó'}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Sub div 2 — Tab 2: Band Shape (1 horizontal scrollable row) */}
          {renderedTab === 'shapes' && (
            <div className="ring-subdiv" data-testid="tab-panel-shapes">
              <div className="ring-tab-header-row">
                <h3 className="ring-section-title" style={{ margin: 0 }}>{tFn('tab.shapes')}</h3>
                <RingTabHelpButton tabId="shapes" tabLabel={tFn('tab.shapes')} demoVariant="shapes" tFn={tFn} />
              </div>
              {clientValidation.errors.shapeReference && (
                <div className="ring-field-error" role="alert">{clientValidation.errors.shapeReference}</div>
              )}
              <div className="ring-horizontal-scroll-row">
                {(options?.shapes || []).map((shp) => {
                  const isSelected = draft.shapeReference === shp.reference;
                  const isDisabled = shp.selectable === false;
                  return (
                    <div
                      key={shp.reference}
                      className={`ring-option-card ring-shape-card-item ${isSelected ? 'selected' : ''} ${isDisabled ? 'disabled' : ''}`}
                      onClick={() => { if (!isDisabled) updateShape(shp.reference); }}
                      role="button"
                      tabIndex={isDisabled ? -1 : 0}
                      aria-pressed={isSelected}
                      aria-disabled={isDisabled}
                      style={isDisabled ? { opacity: 0.55, cursor: 'not-allowed' } : undefined}
                      data-testid={`shape-card-${shp.reference}`}
                    >
                      <div>
                        <h4 className="ring-option-name" style={{ margin: '0 0 0.35rem' }}>{shp.name}</h4>
                        <div className="ring-option-desc" style={{ marginBottom: 0 }}>{shp.description}</div>
                        {isDisabled && shp.unavailableReason === 'DIFFICULTY_SCORE_PENDING' && (
                          <div style={{ fontSize: '0.75rem', color: '#b45309', marginTop: '0.25rem' }} data-testid={`option-pending-${shp.reference}`}>
                            {lang === 'en' ? 'Difficulty score pending Admin publication' : 'Đang chờ Admin cập nhật điểm độ khó'}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Sub div 3 — Tab 3: Gemstones */}
          {renderedTab === 'gemstones' && (
            <div className="ring-subdiv" data-testid="tab-panel-gemstones">
              <div className="ring-tab-header-row">
                <h3 className="ring-section-title" style={{ margin: 0 }}>{tFn('tab.gemstones')}</h3>
                <RingTabHelpButton
                  tabId="gemstones"
                  tabLabel={tFn('tab.gemstones')}
                  demoVariant="gemstones"
                  tFn={tFn}
                />
              </div>

              <div className="ring-horizontal-scroll-row">
                {(options?.components || []).map((gem) => {
                  const selectedItem = draft.components.find((c) => c.reference === gem.reference);
                  const isSelected = Boolean(selectedItem);
                  const currentQty = selectedItem ? Number(selectedItem.quantity) || 1 : 0;
                  const maxQty = gem.maxQuantity || 10;
                  const isTotalLimitReached = totalStones >= 10;

                  return (
                    <div
                      key={gem.reference}
                      className={`ring-option-card ring-gemstone-box ${isSelected ? 'selected' : ''}`}
                      data-testid={`gemstone-card-${gem.reference}`}
                    >
                      {/* a: 2-line info (name top, description bottom) */}
                      <div className="ring-gemstone-box-info">
                        <div className="ring-option-name" style={{ marginBottom: '0.25rem' }}>{gem.name}</div>
                        <div className="ring-option-desc" style={{ marginBottom: 0 }}>{gem.description}</div>
                      </div>

                      {/* b: Add button or - qty + stepper */}
                      <div className="ring-gemstone-box-action">
                        {!isSelected ? (
                          <button
                            type="button"
                            className="ring-gem-btn-add"
                            disabled={isTotalLimitReached}
                            onClick={() => {
                              if (!isTotalLimitReached) setComponentQuantity(gem.reference, 1, maxQty);
                            }}
                            data-testid={`add-gemstone-${gem.reference}`}
                          >
                            {lang === 'en' ? '+ Add' : '+ Thêm đá'}
                          </button>
                        ) : (
                          <div className="ring-gemstone-stepper">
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
                              {currentQty}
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
          )}

          {/* Sub div 4 — Tab 4: Decorative Attachments (horizontal scroll, 4 cols/card) */}
          {renderedTab === 'attachments' && (
            <div className="ring-subdiv" data-testid="tab-panel-attachments">
              <div className="ring-tab-header-row">
                <h3 className="ring-section-title" style={{ margin: 0 }}>{tFn('tab.attachments')}</h3>
                <RingTabHelpButton
                  tabId="attachments"
                  tabLabel={tFn('tab.attachments')}
                  tFn={tFn}
                />
              </div>

              <div className="ring-horizontal-scroll-row">
                {(options?.attachments || []).map((att) => {
                  const isSelected = draft.attachments.some((a) => a.reference === att.reference);
                  const isDisabled = att.selectable === false;
                  return (
                    <div
                      key={att.reference}
                      className={`ring-option-card ring-attachment-card-4col ${isSelected ? 'selected' : ''} ${isDisabled ? 'disabled' : ''}`}
                      onClick={() => { if (!isDisabled) toggleAttachment(att.reference); }}
                      role="button"
                      tabIndex={isDisabled ? -1 : 0}
                      aria-pressed={isSelected}
                      aria-disabled={isDisabled}
                      style={isDisabled ? { opacity: 0.55, cursor: 'not-allowed' } : undefined}
                      data-testid={`attachment-card-${att.reference}`}
                    >
                      <div>
                        <h4 className="ring-option-name" style={{ margin: '0 0 0.35rem' }}>{att.name}</h4>
                        <div className="ring-option-desc" style={{ marginBottom: 0 }}>{att.description}</div>
                        {isDisabled && att.unavailableReason === 'DIFFICULTY_SCORE_PENDING' && (
                          <div style={{ fontSize: '0.75rem', color: '#b45309', marginTop: '0.25rem' }} data-testid={`option-pending-${att.reference}`}>
                            {lang === 'en' ? 'Difficulty score pending Admin publication' : 'Đang chờ Admin cập nhật điểm độ khó'}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Sub div 5 — Tab 5: Engraving */}
          {renderedTab === 'engraving' && (
            <div className="ring-subdiv" data-testid="tab-panel-engraving">
              {previewModel.showSurfaceTextureWarning && (
                <div
                  style={{
                    padding: '0.85rem 1rem',
                    borderRadius: '8px',
                    background: '#fffbeb',
                    border: '1.5px solid #f59e0b',
                    color: '#92400e',
                    fontSize: '0.875rem',
                    lineHeight: 1.5,
                  }}
                  data-testid="surface-texture-warning"
                >
                  <span>{t.surfaceTextureWarning}</span>
                </div>
              )}

              <div className="ring-tab-header-row">
                <h3 className="ring-section-title" style={{ margin: 0 }}>{tFn('tab.engraving')}</h3>
                <RingTabHelpButton
                  tabId="engraving"
                  tabLabel={tFn('tab.engraving')}
                  demoVariant="engraving"
                  tFn={tFn}
                />
              </div>

              <div>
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
                  <span>{t.standardEngravingTitle || 'Khắc chữ & biểu tượng tiêu chuẩn'}</span>
                </label>
              </div>

                {draft.engraving?.enabled && (() => {
                  const rawItems = draft.engraving?.items || [];
                  const totalCount = rawItems.length;
                  const isLimitReached = totalCount >= 2;

                  return (
                    <div style={{ marginLeft: '1.5rem' }}>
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

                      {rawItems.map((item, idx) => {
                        const updateItem = (patch) => {
                          const currentItems = [...rawItems];
                          currentItems[idx] = { ...currentItems[idx], ...patch };
                          const firstText = currentItems[0]?.content || '';
                          const firstPlacement = currentItems[0]?.placement || 'INNER_BAND';
                          updateEngraving({ items: currentItems, text: firstText, placement: firstPlacement });
                        };

                        const removeItem = () => {
                          const currentItems = rawItems.filter((_, i) => i !== idx);
                          const firstText = currentItems[0]?.content || '';
                          const firstPlacement = currentItems[0]?.placement || 'INNER_BAND';
                          updateEngraving({ items: currentItems, text: firstText, placement: firstPlacement });
                        };

                        const isItemEmpty = !(item.content || '').trim();
                        const isItemTooLong = (item.content || '').length > 50;
                        const itemErrorText = clientValidation.errors.engravingText
                          ? (isItemTooLong || isItemEmpty ? clientValidation.errors.engravingText : undefined)
                          : undefined;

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
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                              <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155' }}>
                                {lang === 'en' ? `Placement #${idx + 1}` : `Vị trí #${idx + 1}`}
                              </span>
                              <button
                                type="button"
                                onClick={removeItem}
                                style={{ background: 'none', border: 'none', color: '#ef4444', fontSize: '0.8rem', cursor: 'pointer' }}
                                data-testid={`remove-engraving-item-${idx}`}
                              >
                                {t.removeEngravingItem || 'Xóa'}
                              </button>
                            </div>

                            <DesignControlField
                              label={t.engravingTextInputLabel || (lang === 'en' ? 'Engraving text' : 'Nội dung khắc')}
                              errorText={itemErrorText}
                            >
                              <input
                                type="text"
                                maxLength={50}
                                placeholder={t.engravingPlaceholder || 'Ví dụ: Forever Love 2026 ♥'}
                                value={item.content || ''}
                                onChange={(e) => updateItem({ content: e.target.value })}
                                style={{ width: '100%', padding: '0.6rem 0.8rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.9rem' }}
                                data-testid={idx === 0 ? 'engraving-input' : `engraving-input-${idx}`}
                              />
                              <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', marginTop: '0.35rem', fontSize: '0.78rem', color: '#64748b' }}>
                                <span style={{ fontWeight: 600, color: (item.content?.length || 0) > 50 ? '#dc2626' : '#475569' }}>
                                  {item.content?.length || 0}/50 ký tự
                                </span>
                              </div>
                            </DesignControlField>

                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: '0.35rem', marginBottom: '0.65rem' }}>
                              <span style={{ fontSize: '0.75rem', color: '#64748b' }}>{t.quickSymbols || 'Ký hiệu nhanh:'}</span>
                              {['♥', '∞', '★', '✿'].map((sym) => (
                                <button
                                  key={sym}
                                  type="button"
                                  onClick={() => {
                                    const current = item.content || '';
                                    if (current.length + sym.length <= 50) updateItem({ content: `${current}${sym}` });
                                  }}
                                  style={{ border: '1px solid #cbd5e1', background: '#ffffff', borderRadius: '4px', padding: '0.15rem 0.4rem', fontSize: '0.85rem', cursor: 'pointer' }}
                                  title={lang === 'en' ? `Insert ${sym}` : `Chèn ${sym}`}
                                >
                                  {sym}
                                </button>
                              ))}
                            </div>

                            <DesignControlField label={t.engravingPlacementLabel}>
                              <div className="ring-pills-row" style={{ alignItems: 'center' }}>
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
                                  onClick={() => { if (!hasStonesOnOuter) updateItem({ placement: 'OUTER_BAND' }); }}
                                  style={hasStonesOnOuter ? { opacity: 0.5, cursor: 'not-allowed' } : undefined}
                                  data-testid={idx === 0 ? 'placement-outer' : `placement-outer-${idx}`}
                                >
                                  {t.outerBand}
                                </button>
                                {hasStonesOnOuter && (
                                  <span
                                    className="ring-tooltip-trigger"
                                    tabIndex={0}
                                    aria-label={lang === 'en' ? 'Outer laser engraving is disabled because gemstones are mounted on the outer surface.' : 'Do mẫu thiết kế có đính đá ở ngoài nên không thể khắc lazer'}
                                    data-testid="outer-engraving-blocked-notice"
                                  >
                                    i
                                    <span className="ring-tooltip-box">
                                      {lang === 'en'
                                        ? 'Outer laser engraving is disabled because gemstones are mounted on the outer surface.'
                                        : 'Do mẫu thiết kế có đính đá ở ngoài nên không thể khắc lazer'}
                                    </span>
                                  </span>
                                )}
                              </div>
                            </DesignControlField>
                          </div>
                        );
                      })}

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
                          updateEngraving({
                            items: currentItems,
                            text: currentItems[0]?.content || '',
                            placement: currentItems[0]?.placement || 'INNER_BAND',
                          });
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
                  );
                })()}
            </div>
          )}

          {/* Sub div 6 — Tab 6: Laser */}
          {renderedTab === 'laser' && (
            <div className="ring-subdiv" data-testid="tab-panel-laser">
              <div className="ring-tab-header-row">
                <h3 className="ring-section-title" style={{ margin: 0 }}>{tFn('tab.laser')}</h3>
                <RingTabHelpButton
                  tabId="laser"
                  tabLabel={tFn('tab.laser')}
                  demoVariant="laser"
                  tFn={tFn}
                />
              </div>
              <LaserEngravingImageCropper
                customImages={draft.engraving?.customImages || []}
                onChangeCustomImages={(customImages) => updateEngraving({ customImages })}
                hasStonesOnOuter={hasStonesOnOuter}
                collapsibleItems
                t={t}
              />
            </div>
          )}
            </div>
          )}
        </div>
        </div>
      </section>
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
                <span className="material-symbols-outlined" aria-hidden="true" style={{ fontSize: '1.15rem', verticalAlign: 'middle', marginRight: '6px' }}>straighten</span>
                {lang === 'en' ? 'Ring Size Guide & Conversion Chart' : 'Bảng Quy Đổi Kích Cỡ Nhẫn & Hướng Dẫn Đo'}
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
                                  onClick={() => updateRingSize(size)}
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

      <Ring2dGuidelineTour
        isOpen={showGuidelineTour}
        onClose={closeGuidelineTour}
        tFn={tFn}
      />
    </div>
  );
}

