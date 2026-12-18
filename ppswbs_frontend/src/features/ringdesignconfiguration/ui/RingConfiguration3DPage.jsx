import React, { useEffect, useRef, useState } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router';
import { useLanguage, useT, useFormat } from '../../../shared/i18n/I18nProvider';
import { useWorkshopDesignOptions } from '../application/useWorkshopDesignOptions';
import { useWorkshopDesign3dDraft } from '../application/useWorkshopDesign3dDraft';
import { useCtrlZShortcut } from '../application/useDraftHistory';
import { useWorkshopDesignCommand } from '../application/useWorkshopDesignCommand';
import { useWorkshopRingDesignApi } from '../api/useWorkshopRingDesignApi';
import { useAuth } from '../../../shared/auth/AuthProvider';
import {
  isEmailNotVerifiedError,
  useEmailVerificationGate,
} from '../../accountmanagement';
import { getStoredGuestSession } from '../api/workshopRingDesignApi';
import {
  clearLocalTempDraft,
  readLocalTempDraft,
  saveLocalTempDraft,
} from '../domain/localTempDraftStorage';
import { getRingCircumferenceMm, getRingDiameterMm, materialCardBackground, MATERIAL_PALETTES } from '../domain/designPreview';
import { localizeBilingualName, wholeMoney } from '../domain/designFormat';
import { messages } from '../messages';
import RingCanvas3D from './threed/RingCanvas3D';
import SectorControls3D from './threed/SectorControls3D';
import GemstoneControls3D from './threed/GemstoneControls3D';
import AttachmentControls3D from './threed/AttachmentControls3D';
import EngravingControls3D from './threed/EngravingControls3D';
import RingTabHelpButton from './RingTabHelpButton';
import Ring3dGuidelineTour, { GUIDELINE_3D_STORAGE_KEY } from './Ring3dGuidelineTour';
import '../ring-design.css';

export default function RingConfiguration3DPage() {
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
  const fmt = useFormat();

  const mode = searchParams.get('mode') || 'BLANK_3D';
  const modelRef = searchParams.get('modelRef') || null;
  const targetDesignId = searchParams.get('designId') || null;
  const api = useWorkshopRingDesignApi();
  const captureSnapshotRef = useRef(null);
  const demoControllerRef = useRef(null);
  const savedOpenSectionsRef = useRef(null);
  const [crossModeError, setCrossModeError] = useState(null);

  const [loadedDesign, setLoadedDesign] = useState(null);
  const [initialLoading, setInitialLoading] = useState(Boolean(targetDesignId));
  const [selectedSectorIndices, setSelectedSectorIndices] = useState([0]);
  const [selectedGemstoneId, setSelectedGemstoneId] = useState(null);
  const [selectedEngravingKey, setSelectedEngravingKey] = useState(null);
  const [dragBlocked, setDragBlocked] = useState(false);
  const [showSizeGuideModal, setShowSizeGuideModal] = useState(false);
  const [summaryDrawerOpen, setSummaryDrawerOpen] = useState(false);
  const [openSections, setOpenSections] = useState({
    material: true,
    profiles: true,
    gemstones: false,
    decoratives: false,
    engraving: false,
    laser: false,
  });
  const toggleSection = (key) => setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  const [sizeInput, setSizeInput] = useState('10');
  const [sizeInputError, setSizeInputError] = useState('');
  const [showGuidelineTour, setShowGuidelineTour] = useState(false);
  const [restoredDraftNotice, setRestoredDraftNotice] = useState(false);
  const [undoAnnouncement, setUndoAnnouncement] = useState('');
  const hasRestoredTempDraftRef = useRef(false);
  const restoredForKeyRef = useRef(null);

  useEffect(() => {
    try {
      if (typeof window !== 'undefined' && window.localStorage && !window.localStorage.getItem(GUIDELINE_3D_STORAGE_KEY)) {
        setShowGuidelineTour(true);
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const closeGuidelineTour = () => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(GUIDELINE_3D_STORAGE_KEY, '1');
      }
    } catch {
      // Ignore storage access errors
    }
    setShowGuidelineTour(false);
  };

  const handleFocusTourSection = (sectionKey) => {
    setOpenSections((prev) => {
      if (!savedOpenSectionsRef.current) {
        savedOpenSectionsRef.current = prev;
      }
      return {
        material: false,
        profiles: false,
        gemstones: false,
        decoratives: false,
        engraving: false,
        laser: false,
        [sectionKey]: true,
      };
    });
  };

  const handleRestoreTourSections = () => {
    if (savedOpenSectionsRef.current) {
      setOpenSections(savedOpenSectionsRef.current);
      savedOpenSectionsRef.current = null;
    }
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
    updateRingSize,
    setSectorCount,
    updateSectorsBatch,
    addGemstone,
    moveGemstone,
    updateGemstoneReference,
    removeGemstone,
    toggleAttachment,
    updateEngraving,
    moveEngravingTransform,
    autoPlaceOuterEngraving,
    resetDraftFromModel,
    resetFromSavedDesign,
    getPayloadForSave,
  } = useWorkshopDesign3dDraft(packageReference, t);

  const { loading: saving, error: commandError, executeCreate, executeSave } = useWorkshopDesignCommand(isAuthenticated);

  useEffect(() => {
    setSizeInput(String(draft.ringSize || '10'));
  }, [draft.ringSize]);

  useEffect(() => {
    if (!summaryDrawerOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setSummaryDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [summaryDrawerOpen]);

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

  // Restore temporary 3D draft saved before login / reload (when not editing an existing saved designId)
  useEffect(() => {
    if (targetDesignId) {
      hasRestoredTempDraftRef.current = false;
      setRestoredDraftNotice(false);
      return;
    }
    const scopeKey = `3D:${mode === 'MODEL' && modelRef ? modelRef : 'BLANK'}`;
    if (restoredForKeyRef.current === scopeKey) return;
    restoredForKeyRef.current = scopeKey;
    const stored = readLocalTempDraft({
      renderMode: '3D',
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

  // Persist working 3D draft automatically while editing unsaved designs (survives Guest -> Login -> Return)
  useEffect(() => {
    if (targetDesignId || !isDirty) return undefined;
    const timer = setTimeout(() => {
      saveLocalTempDraft(
        { renderMode: '3D', modelRef: mode === 'MODEL' ? modelRef : null },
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
    clearLocalTempDraft({ renderMode: '3D', modelRef: mode === 'MODEL' ? modelRef : null });
    resetDraftFromModel(selectedModel && selectedModel.renderMode === '3D' ? selectedModel : null);
    setRestoredDraftNotice(false);
  };

  useEffect(() => {
    if (!options || mode !== 'MODEL' || !modelRef || targetDesignId || hasRestoredTempDraftRef.current) return;
    const selectedModel = options.models?.find((m) => m.modelReference === modelRef);
    if (!selectedModel) return;
    if (selectedModel.renderMode !== '3D') {
      setCrossModeError(
        lang === 'en'
          ? 'Selected model is 2D-only and cannot be opened in 3D Studio.'
          : 'Mẫu đã chọn là mẫu 2D, không thể mở trong 3D Studio.'
      );
      return;
    }
    setCrossModeError(null);
    resetDraftFromModel(selectedModel);
  }, [options, mode, modelRef, targetDesignId, resetDraftFromModel, lang]);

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
        console.error('Không thể tải thiết kế 3D:', err);
      } finally {
        if (active) setInitialLoading(false);
      }
    }
    loadExisting();
    return () => { active = false; };
  }, [targetDesignId, isAuthenticated, resetFromSavedDesign]);

  const handleSaveAndEvaluate = async () => {
    if (!isAuthenticated) {
      if (!targetDesignId) {
        saveLocalTempDraft(
          { renderMode: '3D', modelRef: mode === 'MODEL' ? modelRef : null },
          draft,
        );
      }
      const returnUrl = `${window.location.pathname}${window.location.search}`;
      navigate(`/login?returnTo=${encodeURIComponent(returnUrl)}`);
      return;
    }

    const verified = await ensureVerifiedEmail({ role: 'MEMBER' });
    if (!verified) return;

    if (!clientValidation.isValid) return;

    try {
      let currentDesignId = targetDesignId || loadedDesign?.designId;
      let currentVersion = loadedDesign?.designVersion;

      if (!currentDesignId) {
        const isModelHydration = mode === 'MODEL' && modelRef && !crossModeError;
        const created = await executeCreate({
          startMode: isModelHydration ? 'PUBLISHED_MODEL' : 'BLANK_3D',
          ...(isModelHydration ? { sourceModelReference: modelRef } : {}),
          renderMode: '3D',
          ...(packageReference ? { packageReference } : {}),
        });
        currentDesignId = created.designId;
        currentVersion = created.designVersion;
        setLoadedDesign(created);
      }

      const snapshotUrl = captureSnapshotRef.current ? captureSnapshotRef.current() : null;
      const payload = getPayloadForSave(snapshotUrl);
      const saved = await executeSave(currentDesignId, payload, currentVersion, true);
      if (!targetDesignId) {
        clearLocalTempDraft({ renderMode: '3D', modelRef: mode === 'MODEL' ? modelRef : null });
      }
      navigate(`/design/rings/${encodeURIComponent(saved.designId)}?saved=true`);
    } catch (err) {
      if (isEmailNotVerifiedError(err)) {
        openVerificationRequiredNotice();
      }
    }
  };

  if (optionsLoading || initialLoading) {
    return (
      <div className="ring-design-container" style={{ textAlign: 'center', padding: '4rem' }}>
        <p>{t('threed.loading')}</p>
      </div>
    );
  }

  if (optionsError || crossModeError) {
    return (
      <div className="ring-design-container">
        <div className="ring-error-card" role="alert">{crossModeError || optionsError?.message || String(optionsError)}</div>
      </div>
    );
  }

  const materials = options?.materials || [];
  const components = options?.components || [];
  const attachments = options?.attachments || [];
  const firstValidationMsg = Object.values(clientValidation.errors)[0] || null;
  const specStoneCount = (draft.gemstones3d || []).length;
  const specAttCount = (draft.attachments || []).length;
  const specEngCount = (draft.engraving?.enabled ? (draft.engraving?.items || []).length : 0) + (draft.engraving?.customImages || []).length;

  return (
    <div className="ring-3d-redesign" data-testid="ring-configuration-3d-page">
      {/* Sub Div 1: 3D Preview (col 1 - col 8 on Laptop) */}
      <div className="ring-3d-sub1" data-testid="ring-3d-sub1">
        <button
          type="button"
          className="ring-3d-floating-back-btn"
          onClick={() => navigate(`/workshops/${encodeURIComponent(packageReference)}/design`)}
          data-testid="back-3d-btn"
        >
          <span className="material-symbols-outlined" aria-hidden="true" style={{ fontSize: '1.05rem' }}>
            arrow_back
          </span>
          <span>{tFn('back')}</span>
        </button>

        {dragBlocked && (
          <div
            role="alert"
            data-testid="drag-blocked-5mm-banner"
            className="ring-3d-drag-blocked-banner"
          >
            {t('threed.dragBlockedBanner')}
          </div>
        )}

        <RingCanvas3D
          config={draft}
          selectedGemstoneId={selectedGemstoneId}
          selectedEngravingKey={selectedEngravingKey}
          selectedSectorIndices={selectedSectorIndices}
          onSelectGemstone={(id) => {
            setSelectedGemstoneId(id);
            if (id) setSelectedEngravingKey(null);
          }}
          onSelectEngraving={(key) => {
            setSelectedEngravingKey(key);
            if (key) setSelectedGemstoneId(null);
          }}
          onGemstoneMove={moveGemstone}
          onEngravingMove={(id, isCustom, theta, vOffset) => moveEngravingTransform(id, isCustom, { theta, vOffset })}
          onEngravingTransform={moveEngravingTransform}
          onDragBlockedChange={setDragBlocked}
          captureSnapshotRef={captureSnapshotRef}
          demoControllerRef={demoControllerRef}
          height="100%"
        />

        <button
          type="button"
          className="ring-3d-summary-trigger-pill"
          onClick={() => setSummaryDrawerOpen(true)}
          data-testid="open-summary-drawer-3d"
        >
          {lang === 'en' ? 'Summary' : 'Tóm tắt'}
        </button>

        <button
          type="button"
          className="ring-3d-guideline-trigger-pill"
          onClick={() => setShowGuidelineTour(true)}
          aria-label={tFn('guide3d.openAria')}
          data-testid="open-guideline-tour-3d-btn"
        >
          <span className="material-symbols-outlined" aria-hidden="true" style={{ fontSize: '1rem' }}>
            help
          </span>
          <span>{tFn('guide3d.openBtn')}</span>
        </button>

        {summaryDrawerOpen && (
          <div
            className="ring-3d-summary-backdrop"
            onClick={() => setSummaryDrawerOpen(false)}
            aria-hidden="true"
          />
        )}
        <div
          className={`ring-3d-summary-drawer ${summaryDrawerOpen ? 'is-open' : ''}`}
          role="dialog"
          aria-modal="false"
          aria-label={lang === 'en' ? 'Design summary' : 'Tóm tắt thiết kế'}
          data-testid="ring-3d-summary-drawer"
        >
          <div className="ring-3d-summary-drawer-header">
            <h3 className="ring-3d-summary-drawer-title">
              {lang === 'en' ? 'Design Summary' : 'Tóm tắt thiết kế'}
            </h3>
            <button
              type="button"
              className="ring-3d-summary-drawer-close"
              onClick={() => setSummaryDrawerOpen(false)}
              aria-label={lang === 'en' ? 'Close summary' : 'Đóng tóm tắt'}
              data-testid="close-summary-drawer-3d"
            >
              ×
            </button>
          </div>
          <div className="ring-3d-summary-drawer-body">
            <div className="ring-3d-summary-row">
              <span className="ring-3d-summary-label">{t('threed.summaryMaterial')}</span>
              <span className="ring-3d-summary-value">
                {localizeBilingualName(previewModel.material?.label, lang)}
              </span>
            </div>
            <div className="ring-3d-summary-row">
              <span className="ring-3d-summary-label">{t('threed.summaryStructure')}</span>
              <span className="ring-3d-summary-value">
                {lang === 'en' && draft.sectorCount === 1
                  ? `1 sector · Size ${draft.ringSize} (${previewModel.circumferenceMm} mm)`
                  : t('threed.summaryStructureValue', { count: draft.sectorCount, size: draft.ringSize, circ: previewModel.circumferenceMm })}
              </span>
            </div>
            <div className="ring-3d-summary-row">
              <span className="ring-3d-summary-label">{t('threed.summaryWeight')}</span>
              <span className="ring-3d-summary-value">
                <strong>{previewModel.estimatedWeightGrams.toFixed(2)} g</strong>
                {previewModel.excessMaterialCost > 0 && (
                  <span className="ring-3d-over-quota">
                    {t('threed.overQuota', { amount: wholeMoney(fmt, previewModel.excessMaterialCost) })}
                  </span>
                )}
              </span>
            </div>
            <div className="ring-3d-summary-row">
              <span className="ring-3d-summary-label">{t('threed.summarySpecs')}</span>
              <span className="ring-3d-summary-value">
                {t('threed.summarySpecsValue', { gems: specStoneCount, atts: specAttCount, engs: specEngCount })}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Sub Div 2: Control Sidebar (col 9 - col 12 on Laptop) */}
      <aside className="ring-3d-sub2" data-testid="ring-3d-sub2">
        {/* sub div 0: Sticky Action & Status Bar */}
        <div className="ring-3d-sub0" data-testid="ring-3d-sub0">
          <div
            className="ring-3d-sub0-actions"
            role="toolbar"
            aria-label={lang === 'en' ? '3D design toolbar actions' : 'Thanh công cụ thiết kế 3D'}
          >
            <button
              type="button"
              className="ring-btn-secondary ring-undo-btn ring-3d-undo-btn"
              aria-disabled={!canUndo}
              onClick={() => {
                if (canUndo) handleUndo();
              }}
              aria-label={t.undoAria}
              title={t.undoAria}
              data-testid="undo-design-3d-btn"
            >
              <span className="material-symbols-outlined" aria-hidden="true" style={{ fontSize: '1.05rem', lineHeight: 1 }}>
                undo
              </span>
              <span className="ring-3d-undo-label">{t.undoAction}</span>
            </button>
            <button
              type="button"
              className="ring-btn-primary ring-3d-save-btn ring-3d-save-btn-three-fifths"
              disabled={saving || !clientValidation.isValid}
              onClick={handleSaveAndEvaluate}
              data-testid="save-and-evaluate-3d-btn"
            >
              {saving ? t.saving : t.saveAndEvaluate}
            </button>
          </div>
          <span className="ring-visually-hidden" role="status" aria-live="polite" data-testid="undo-status-live-3d">
            {undoAnnouncement ? t.undoAnnounced : ''}
          </span>

          {restoredDraftNotice && (
            <div className="ring-thin-banner ring-thin-banner-info ring-temp-draft-banner ring-3d-temp-draft-banner" role="status" data-testid="temp-draft-restored-3d-banner">
              <span>{t.tempDraftRestored}</span>
              <div className="ring-temp-draft-banner-actions">
                <button
                  type="button"
                  className="ring-temp-draft-reset-btn"
                  onClick={handleResetTempDraft}
                  data-testid="reset-temp-draft-3d-btn"
                >
                  {t.resetTempDraft}
                </button>
                <button
                  type="button"
                  className="ring-thin-banner-close"
                  onClick={() => setRestoredDraftNotice(false)}
                  aria-label={tFn('guide.close')}
                  data-testid="dismiss-restored-draft-3d-btn"
                >
                  ×
                </button>
              </div>
            </div>
          )}

          {commandError && (
            <div className="ring-3d-inline-alert" role="alert">
              {commandError}
            </div>
          )}

          {firstValidationMsg && (
            <div className="ring-3d-inline-alert" role="alert">
              {firstValidationMsg}
            </div>
          )}
        </div>

        {/* sub div 1: Material */}
        <section className="ring-3d-sub-section" data-testid="ring-3d-sub1-material">
          <div
            className="ring-3d-sub-heading-row is-clickable"
            onClick={() => toggleSection('material')}
            role="button"
            tabIndex={0}
            aria-expanded={openSections.material}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleSection('material'); } }}
            data-testid="toggle-section-material"
          >
            <div className="ring-3d-sub-heading-left">
              <span className="ring-3d-collapse-chevron" aria-hidden="true">{openSections.material ? '▾' : '▸'}</span>
              <h3 className="ring-3d-sub-heading">{lang === 'en' ? 'Material' : 'Chất liệu'}</h3>
            </div>
            <RingTabHelpButton tabId="3d_material" tabLabel={lang === 'en' ? 'Material' : 'Chất liệu'} tFn={tFn} />
          </div>
          <div className={`ring-3d-collapse-body ${openSections.material ? 'is-open' : ''}`}>
          <div className="ring-3d-collapse-inner">
          <div className="ring-3d-1col-list">
            {materials.map((m) => {
              const selected = draft.materialReference === m.reference;
              const palette = MATERIAL_PALETTES?.[m.reference];
              return (
                <button
                  key={m.reference}
                  type="button"
                  disabled={!m.selectable}
                  onClick={() => updateMaterial(m.reference)}
                  data-testid={`mat-3d-${m.reference}`}
                  className={`ring-3d-option-card ${selected ? 'is-selected' : ''} ${!m.selectable ? 'is-disabled' : ''}`}
                  style={palette ? { background: materialCardBackground(palette) } : undefined}
                >
                  <div className="ring-3d-material-header" style={{ justifyContent: 'space-between', width: '100%' }}>
                    <h4 className="ring-3d-option-title">{localizeBilingualName(m.name, lang)}</h4>
                    <span
                      className="ring-tooltip-trigger"
                      tabIndex={0}
                      aria-label={`${wholeMoney(fmt, m.unitPrice)} ${t('threed.perQuota')}`}
                      onClick={(e) => e.stopPropagation()}
                    >
                      i
                      <span className="ring-tooltip-box ring-3d-tooltip-box">
                        {wholeMoney(fmt, m.unitPrice)} {t('threed.perQuota')}
                      </span>
                    </span>
                  </div>
                  {!m.selectable && (
                    <div className="ring-3d-pending-note">
                      {t('threed.pendingDifficulty')}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
          </div>
          </div>
        </section>

        {/* sub div 2: Ring Size & Profiles */}
        <section className="ring-3d-sub-section" data-testid="ring-3d-sub2-profiles">
          <div
            className="ring-3d-sub-heading-row is-clickable"
            onClick={() => toggleSection('profiles')}
            role="button"
            tabIndex={0}
            aria-expanded={openSections.profiles}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleSection('profiles'); } }}
            data-testid="toggle-section-profiles"
          >
            <div className="ring-3d-sub-heading-left">
              <span className="ring-3d-collapse-chevron" aria-hidden="true">{openSections.profiles ? '▾' : '▸'}</span>
              <h3 className="ring-3d-sub-heading">{lang === 'en' ? 'Ring Size & Profiles' : 'Cỡ nhẫn & Dáng đai'}</h3>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <button
                type="button"
                className="ring-size-guide-btn"
                onClick={(e) => { e.stopPropagation(); setShowSizeGuideModal(true); }}
                data-testid="open-size-guide-3d"
              >
                <span className="material-symbols-outlined" aria-hidden="true" style={{ fontSize: '0.95rem' }}>straighten</span>
                <span>{lang === 'en' ? 'Size Guide' : 'Bảng size'}</span>
              </button>
              <RingTabHelpButton tabId="3d_profiles" tabLabel={lang === 'en' ? 'Ring Size & Profiles' : 'Cỡ nhẫn & Dáng đai'} tFn={tFn} />
            </div>
          </div>

          <div className={`ring-3d-collapse-body ${openSections.profiles ? 'is-open' : ''}`}>
            <div className="ring-3d-collapse-inner">
              <div className="ring-3d-size-block">
                <div className="ring-size-stepper-row">
                  <div className="ring-size-stepper">
                    <button
                      type="button"
                      className="ring-stepper-btn"
                      onClick={() => stepRingSize(-1)}
                      disabled={Number(draft.ringSize) <= 6}
                      aria-label={lang === 'en' ? 'Decrease ring size' : 'Giảm cỡ nhẫn'}
                      data-testid="ring-size-decrease-3d"
                    >
                      −
                    </button>
                    <input
                      id="ring-size-3d-input"
                      type="number"
                      min={6}
                      max={29}
                      step={1}
                      value={sizeInput}
                      onChange={(e) => handleSizeInputChange(e.target.value)}
                      onBlur={handleSizeInputBlur}
                      className="ring-size-number-input"
                      data-testid="ring-size-input-3d"
                      aria-label={t.ringSizeLabel}
                    />
                    <button
                      type="button"
                      className="ring-stepper-btn"
                      onClick={() => stepRingSize(1)}
                      disabled={Number(draft.ringSize) >= 29}
                      aria-label={lang === 'en' ? 'Increase ring size' : 'Tăng cỡ nhẫn'}
                      data-testid="ring-size-increase-3d"
                    >
                      +
                    </button>
                  </div>
                  <span className="ring-size-mm-caption" data-testid="ring-size-mm-caption-3d">
                    Ø ~{getRingDiameterMm(draft.ringSize)} mm · C {getRingCircumferenceMm(draft.ringSize)} mm
                  </span>
                </div>

                {(sizeInputError || clientValidation.errors.ringSize) && (
                  <div className="ring-field-error" role="alert" data-testid="ring-size-error-3d">
                    {sizeInputError || clientValidation.errors.ringSize}
                  </div>
                )}
              </div>

              <SectorControls3D
                sectorCount={draft.sectorCount}
                sectors={draft.sectors}
                selectedIndices={selectedSectorIndices}
                onSelectIndices={(nextIndices) => {
                  setSelectedSectorIndices(nextIndices);
                  if (Array.isArray(nextIndices) && nextIndices.length === 1 && draft.sectorCount > 1) {
                    const midTheta = ((nextIndices[0] + 0.5) * 2 * Math.PI) / draft.sectorCount;
                    demoControllerRef.current?.focusTheta?.(midTheta);
                  }
                }}
                onSetSectorCount={setSectorCount}
                onUpdateSectors={updateSectorsBatch}
              />
            </div>
          </div>
        </section>

        {/* sub div 3: Gemstones */}
        <section className="ring-3d-sub-section" data-testid="ring-3d-sub3-gemstones">
          <div
            className="ring-3d-sub-heading-row is-clickable"
            onClick={() => toggleSection('gemstones')}
            role="button"
            tabIndex={0}
            aria-expanded={openSections.gemstones}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleSection('gemstones'); } }}
            data-testid="toggle-section-gemstones"
          >
            <div className="ring-3d-sub-heading-left">
              <span className="ring-3d-collapse-chevron" aria-hidden="true">{openSections.gemstones ? '▾' : '▸'}</span>
              <h3 className="ring-3d-sub-heading">{lang === 'en' ? 'Gemstones' : 'Đá quý'}</h3>
            </div>
            <RingTabHelpButton tabId="3d_gemstones" tabLabel={lang === 'en' ? 'Gemstones' : 'Đá quý'} tFn={tFn} />
          </div>
          <div className={`ring-3d-collapse-body ${openSections.gemstones ? 'is-open' : ''}`}>
            <div className="ring-3d-collapse-inner">
              <GemstoneControls3D
                componentsOptions={components}
                draft={draft}
                selectedGemstoneId={selectedGemstoneId}
                onSelectGemstone={setSelectedGemstoneId}
                onAddGemstone={(reference, maxQty) => {
                  const res = addGemstone(reference, maxQty);
                  if (res?.added && res?.gemstone) {
                    setSelectedGemstoneId(res.gemstone.id);
                    demoControllerRef.current?.focusTheta?.(res.gemstone.theta);
                  }
                  return res;
                }}
                onUpdateGemstoneRef={updateGemstoneReference}
                onRemoveGemstone={removeGemstone}
              />
            </div>
          </div>
        </section>

        {/* sub div 4: Decoratives */}
        <section className="ring-3d-sub-section" data-testid="ring-3d-sub4-decoratives">
          <div
            className="ring-3d-sub-heading-row is-clickable"
            onClick={() => toggleSection('decoratives')}
            role="button"
            tabIndex={0}
            aria-expanded={openSections.decoratives}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleSection('decoratives'); } }}
            data-testid="toggle-section-decoratives"
          >
            <div className="ring-3d-sub-heading-left">
              <span className="ring-3d-collapse-chevron" aria-hidden="true">{openSections.decoratives ? '▾' : '▸'}</span>
              <h3 className="ring-3d-sub-heading">{lang === 'en' ? 'Decoratives' : 'Chi tiết trang trí'}</h3>
            </div>
            <RingTabHelpButton tabId="3d_decoratives" tabLabel={lang === 'en' ? 'Decoratives' : 'Chi tiết trang trí'} tFn={tFn} />
          </div>
          <div className={`ring-3d-collapse-body ${openSections.decoratives ? 'is-open' : ''}`}>
            <div className="ring-3d-collapse-inner">
              <AttachmentControls3D
                attachmentOptions={attachments}
                selectedAttachments={draft.attachments}
                onToggleAttachment={toggleAttachment}
              />
            </div>
          </div>
        </section>

        {/* sub div 5: Engraving */}
        <section className="ring-3d-sub-section" data-testid="ring-3d-sub5-engraving">
          <div
            className="ring-3d-sub-heading-row is-clickable"
            onClick={() => toggleSection('engraving')}
            role="button"
            tabIndex={0}
            aria-expanded={openSections.engraving}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleSection('engraving'); } }}
            data-testid="toggle-section-engraving"
          >
            <div className="ring-3d-sub-heading-left">
              <span className="ring-3d-collapse-chevron" aria-hidden="true">{openSections.engraving ? '▾' : '▸'}</span>
              <h3 className="ring-3d-sub-heading">{lang === 'en' ? 'Text Engraving' : 'Khắc chữ'}</h3>
            </div>
            <RingTabHelpButton tabId="3d_engraving" tabLabel={lang === 'en' ? 'Text Engraving' : 'Khắc chữ'} tFn={tFn} />
          </div>
          <div className={`ring-3d-collapse-body ${openSections.engraving ? 'is-open' : ''}`}>
            <div className="ring-3d-collapse-inner">
              <EngravingControls3D
                mode="engraving"
                draft={draft}
                selectedEngravingKey={selectedEngravingKey}
                onSelectEngraving={setSelectedEngravingKey}
                onUpdateEngraving={updateEngraving}
                onMoveEngravingTransform={moveEngravingTransform}
                onAutoPlaceOuterEngraving={autoPlaceOuterEngraving}
                showSurfaceTextureWarning={previewModel.showSurfaceTextureWarning}
              />
            </div>
          </div>
        </section>

        {/* sub div 6: Laser Images */}
        <section className="ring-3d-sub-section" data-testid="ring-3d-sub6-laser">
          <div
            className="ring-3d-sub-heading-row is-clickable"
            onClick={() => toggleSection('laser')}
            role="button"
            tabIndex={0}
            aria-expanded={openSections.laser}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleSection('laser'); } }}
            data-testid="toggle-section-laser"
          >
            <div className="ring-3d-sub-heading-left">
              <span className="ring-3d-collapse-chevron" aria-hidden="true">{openSections.laser ? '▾' : '▸'}</span>
              <h3 className="ring-3d-sub-heading">{lang === 'en' ? 'Laser Images' : 'Khắc ảnh Laser'}</h3>
            </div>
            <RingTabHelpButton tabId="3d_laser" tabLabel={lang === 'en' ? 'Laser Images' : 'Khắc ảnh Laser'} tFn={tFn} />
          </div>
          <div className={`ring-3d-collapse-body ${openSections.laser ? 'is-open' : ''}`}>
            <div className="ring-3d-collapse-inner">
              <EngravingControls3D
                mode="laser"
                draft={draft}
                selectedEngravingKey={selectedEngravingKey}
                onSelectEngraving={setSelectedEngravingKey}
                onUpdateEngraving={updateEngraving}
                onMoveEngravingTransform={moveEngravingTransform}
                onAutoPlaceOuterEngraving={autoPlaceOuterEngraving}
                showSurfaceTextureWarning={previewModel.showSurfaceTextureWarning}
              />
            </div>
          </div>
        </section>
        <div className="ring-3d-sub2-end-spacer" aria-hidden="true" />
      </aside>

      {/* Size Guide Modal */}
      {showSizeGuideModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.6)',
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem',
          }}
          onClick={() => setShowSizeGuideModal(false)}
        >
          <div
            style={{
              background: '#ffffff',
              borderRadius: '12px',
              maxWidth: '640px',
              width: '100%',
              padding: '1.5rem',
              maxHeight: '85vh',
              overflowY: 'auto',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h3 style={{ margin: 0 }}>{t('threed.sizeGuideModalTitle')}</h3>
              <button type="button" className="ring-btn-secondary" onClick={() => setShowSizeGuideModal(false)}>{t('threed.close')}</button>
            </div>
            <img
              src="/size-guide/bang-size.jpg"
              alt={t('threed.sizeGuideModalTitle')}
              style={{ width: '100%', borderRadius: '8px', marginBottom: '0.75rem' }}
            />
            <p style={{ fontSize: '0.85rem', color: '#475569' }}>
              {t('threed.sizeGuideFormula')}
            </p>
          </div>
        </div>
      )}

      <Ring3dGuidelineTour
        isOpen={showGuidelineTour}
        onClose={closeGuidelineTour}
        demoControllerRef={demoControllerRef}
        onFocusSection={handleFocusTourSection}
        onRestoreSections={handleRestoreTourSections}
        tFn={tFn}
      />
    </div>
  );
}
