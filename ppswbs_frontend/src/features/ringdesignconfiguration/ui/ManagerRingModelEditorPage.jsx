import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { useLanguage, useT, useFormat } from '../../../shared/i18n/I18nProvider';
import { useManagerRingModels } from '../application/useManagerRingModels';
import { useWorkshopDesignOptions } from '../application/useWorkshopDesignOptions';
import { derivePreviewModel, derive3dPreviewModel, MATERIAL_PALETTES } from '../domain/designPreview';
import { localizeBilingualName, wholeMoney } from '../domain/designFormat';
import RingPreview from './RingPreview';
import RingCanvas3D from './threed/RingCanvas3D';
import SectorControls3D from './threed/SectorControls3D';
import GemstoneControls3D from './threed/GemstoneControls3D';
import AttachmentControls3D from './threed/AttachmentControls3D';
import { RingModelImage } from './RingModelImage';
import { createDefaultManager3dConfig } from './ManagerModel3dConfigurator';
import '../ring-design.css';

const MESSAGES = {
  vi: {
    back: 'Quay lại',
    createTitle: 'Tạo mẫu gợi ý',
    editTitle: 'Chỉnh sửa mẫu',
    modelCode: 'Mã mẫu (bất biến)',
    name: 'Tên mẫu nhẫn',
    description: 'Mô tả mẫu nhẫn',
    active: 'Hiển thị (Active)',
    image: 'Ảnh đại diện mẫu',
    uploading: 'Đang tải ảnh...',
    savePublish: 'Lưu & Xuất bản',
    createSubmit: 'Tạo mẫu',
    loading: 'Đang mở trình thiết kế mẫu...',
    lockedInfo: 'Size 8 · Dày 1.8mm · Rộng 3.5mm (cố định)',
    media503Banner: 'Dịch vụ lưu trữ ảnh (Cloudinary) hiện không khả dụng (503). Không thể kích hoạt mẫu nếu chưa tải được ảnh.',
    media3dDraftWarn: 'Không thể chụp/tải ảnh 3D (503) — đã lưu dưới dạng bản nháp chưa kích hoạt.',
    modelInfoSection: 'Thông tin mẫu',
    designOptions: 'Tùy chọn thiết kế',
    allOptions: 'Tất cả mục',
    tabMaterials: 'Chất liệu nhẫn',
    tabShapes: 'Phom dáng đai',
    tabGemstones: 'Đá quý đính kèm',
    tabAttachments: 'Chi tiết trang trí',
    materialLabel: 'Chất liệu',
    shapeLabel: 'Phom dáng',
    gemstonesLabel: 'Đá đính mặc định',
    attachmentsLabel: 'Chi tiết trang trí',
    none: 'Không có',
    pendingDifficulty: 'Đang chờ Admin cập nhật điểm độ khó',
    summaryBtn: 'Tóm tắt',
    summaryTitle: 'Tóm tắt mẫu 3D',
    summaryStructure: 'Cấu trúc',
    summaryWeight: 'Trọng lượng ước tính',
    summarySpecs: 'Chi tiết đính kèm',
    dragBlocked: 'Khoảng cách giữa các viên đá tối thiểu là 5 mm.',
  },
  en: {
    back: 'Back',
    createTitle: 'New Suggested Model',
    editTitle: 'Edit Suggested Model',
    modelCode: 'Model Code (immutable)',
    name: 'Model Name',
    description: 'Description',
    active: 'Active',
    image: 'Model Thumbnail',
    uploading: 'Uploading...',
    savePublish: 'Save & Publish',
    createSubmit: 'Create model',
    loading: 'Opening model configurator...',
    lockedInfo: 'Size 8 · 1.8mm × 3.5mm (locked)',
    media503Banner: 'Media storage (Cloudinary) is unavailable (503). Cannot activate model without a valid image.',
    media3dDraftWarn: '3D snapshot upload failed (503) — saved as inactive draft.',
    modelInfoSection: 'Model Info',
    designOptions: 'Design Options',
    allOptions: 'All Options',
    tabMaterials: 'Ring Materials',
    tabShapes: 'Band Shape',
    tabGemstones: 'Gemstones',
    tabAttachments: 'Decorative Attachments',
    materialLabel: 'Material',
    shapeLabel: 'Band Shape',
    gemstonesLabel: 'Gemstones',
    attachmentsLabel: 'Decoratives',
    none: 'None',
    pendingDifficulty: 'Difficulty score pending Admin publication',
    summaryBtn: 'Summary',
    summaryTitle: '3D Model Summary',
    summaryStructure: 'Structure',
    summaryWeight: 'Estimated Weight',
    summarySpecs: 'Specs',
    dragBlocked: 'Minimum 5 mm spacing required between gemstones.',
  },
};

function dataUrlToFile(dataUrl, fileName) {
  const [header, base64] = dataUrl.split(',');
  const mimeMatch = header.match(/data:(.*?);base64/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/png';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new File([bytes], fileName, { type: mime });
}

export default function ManagerRingModelEditorPage() {
  const { modelCode } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { language } = useLanguage();
  const lang = language === 'en' ? 'en' : 'vi';
  const t = useT(MESSAGES);
  const fmt = useFormat();

  const isEditMode = Boolean(modelCode);
  const initialMode = searchParams.get('renderMode') === '3D' ? '3D' : '2D';

  const mgr = useManagerRingModels({ skipTierMappings: true });
  const { options } = useWorkshopDesignOptions();

  const lockStartedRef = useRef(false);
  const captureSnapshotRef = useRef(null);
  const pageRef = useRef(null);
  const mobileMenuRef = useRef(null);

  // 3D state
  const [selectedSectorIndices, setSelectedSectorIndices] = useState([0]);
  const [selectedGemstoneId, setSelectedGemstoneId] = useState(null);
  const [dragBlocked, setDragBlocked] = useState(false);
  const [summaryDrawerOpen, setSummaryDrawerOpen] = useState(false);
  const [draft3dWarn, setDraft3dWarn] = useState(false);
  const [openSections, setOpenSections] = useState({
    info: true,
    material: true,
    profiles: true,
    gemstones: false,
    decoratives: true,
  });

  // 2D drawer state (matching redesign-ring-design.md)
  const [activeTab, setActiveTab] = useState(null);
  const [renderedTab, setRenderedTab] = useState(null);
  const [isTabMenuOpen, setIsTabMenuOpen] = useState(false);
  const [pendingTab, setPendingTab] = useState(null);
  const [pendingBackToMenu, setPendingBackToMenu] = useState(false);
  const [isNearTrigger, setIsNearTrigger] = useState(false);
  const [isOnTrigger, setIsOnTrigger] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [createForm, setCreateForm] = useState({
    modelCode: '',
    renderMode: initialMode,
    name: '',
    description: '',
    materialReference: 'MAT-SILVER-925',
    shapeReference: 'SHP-CLASSIC-ROUND',
    defaultComponents: { components: [], attachments: [] },
    default3dConfig: initialMode === '3D' ? createDefaultManager3dConfig() : null,
    imageMediaId: null,
    active: false,
  });

  useEffect(() => {
    if (!isEditMode || lockStartedRef.current) return;
    lockStartedRef.current = true;
    mgr.startEdit(modelCode);
  }, [isEditMode, modelCode, mgr.startEdit]);

  const activeForm = isEditMode ? mgr.formState : createForm;
  const updateActiveForm = (patch) => {
    if (isEditMode) {
      mgr.updateForm(patch);
    } else {
      setCreateForm((prev) => ({ ...prev, ...patch }));
    }
  };

  const renderMode = activeForm?.renderMode || initialMode;
  const is3d = renderMode === '3D';

  useEffect(() => {
    if (activeTab) setRenderedTab(activeTab);
  }, [activeTab]);

  useEffect(() => {
    if (is3d) return undefined;
    const handleMouseMove = (e) => {
      if (!pageRef.current) return;
      const rect = pageRef.current.getBoundingClientRect();
      const col9Start = rect.left + (rect.width * 8) / 12;
      setIsNearTrigger(e.clientX >= col9Start && e.clientX <= window.innerWidth);
    };
    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, [is3d]);

  useEffect(() => {
    if (!isTabMenuOpen && !activeTab && !summaryDrawerOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setPendingTab(null);
        setPendingBackToMenu(false);
        setIsTabMenuOpen(false);
        setActiveTab(null);
        setSummaryDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isTabMenuOpen, activeTab, summaryDrawerOpen]);

  useEffect(() => {
    if (!pendingTab || isTabMenuOpen) return undefined;
    const timer = setTimeout(() => {
      setActiveTab(pendingTab);
      setPendingTab(null);
    }, 240);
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
    if (!mobileMenuOpen) return undefined;
    const handleOutside = (e) => {
      if (mobileMenuRef.current && !mobileMenuRef.current.contains(e.target)) {
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [mobileMenuOpen]);

  const cfg3d = activeForm?.default3dConfig || createDefaultManager3dConfig();
  const sectors = Array.isArray(cfg3d.sectors) && cfg3d.sectors.length > 0
    ? cfg3d.sectors
    : createDefaultManager3dConfig().sectors;
  const gemstones3d = Array.isArray(cfg3d.gemstones3d) ? cfg3d.gemstones3d : [];
  const componentsList = activeForm?.defaultComponents?.components || [];
  const attachmentsList = activeForm?.defaultComponents?.attachments || [];
  const gemstonePositions = activeForm?.defaultComponents?.gemstonePositions || [];

  const canvas3dConfig = useMemo(
    () => ({
      renderMode: '3D',
      materialReference: activeForm?.materialReference || 'MAT-SILVER-925',
      shapeReference: activeForm?.shapeReference || 'SHP-CLASSIC-ROUND',
      ringSize: '8',
      sectorCount: cfg3d.sectorCount || sectors.length,
      sectors,
      gemstones3d,
      attachments: attachmentsList,
      engraving: { enabled: false, items: [], customImages: [] },
    }),
    [activeForm?.materialReference, activeForm?.shapeReference, cfg3d.sectorCount, sectors, gemstones3d, attachmentsList],
  );

  const preview2dModel = useMemo(
    () =>
      derivePreviewModel(
        {
          materialReference: activeForm?.materialReference || 'MAT-SILVER-925',
          shapeReference: activeForm?.shapeReference || 'SHP-CLASSIC-ROUND',
          ringSize: '8',
          thicknessMm: 1.8,
          bandWidthMm: 3.5,
          components: componentsList,
          gemstonePositions,
          attachments: attachmentsList,
          engraving: { enabled: false },
        },
        (k) => k,
      ),
    [activeForm?.materialReference, activeForm?.shapeReference, componentsList, gemstonePositions, attachmentsList],
  );

  const preview3dModel = useMemo(
    () => derive3dPreviewModel(canvas3dConfig, (k) => k),
    [canvas3dConfig],
  );

  const handleBack = async () => {
    if (isEditMode && mgr.editingCode) {
      await mgr.cancelEdit();
    }
    navigate('/catalogue-management/ring-models');
  };

  const captureAndUpload3dSnapshot = async (codeHint) => {
    const dataUrl = captureSnapshotRef.current ? captureSnapshotRef.current() : null;
    if (!dataUrl || !dataUrl.startsWith('data:image')) return null;
    const file = dataUrlToFile(dataUrl, `${codeHint || 'ring-3d'}.png`);
    return mgr.uploadImage(file);
  };

  const handleSave = async () => {
    if (!activeForm) return;
    setDraft3dWarn(false);

    if (!isEditMode) {
      let payload = { ...createForm };
      if (is3d) {
        const uploadedId = await captureAndUpload3dSnapshot(payload.modelCode);
        if (!uploadedId && mgr.mediaUnavailableError) {
          if (payload.active) return;
          setDraft3dWarn(true);
        }
        if (uploadedId) payload = { ...payload, imageMediaId: uploadedId };
      } else {
        payload = { ...payload, default3dConfig: null };
      }
      const ok = await mgr.createModel(payload);
      if (ok) {
        navigate('/catalogue-management/ring-models');
      }
      return;
    }

    if (is3d) {
      const uploadedId = await captureAndUpload3dSnapshot(modelCode);
      if (!uploadedId && mgr.mediaUnavailableError) {
        if (activeForm.active) return;
        setDraft3dWarn(true);
        const ok = await mgr.commitEdit({ imageMediaId: null });
        if (ok) navigate('/catalogue-management/ring-models');
        return;
      }
      const ok = await mgr.commitEdit(uploadedId ? { imageMediaId: uploadedId } : null);
      if (ok) navigate('/catalogue-management/ring-models');
      return;
    }

    const ok = await mgr.commitEdit();
    if (ok) navigate('/catalogue-management/ring-models');
  };

  if (isEditMode && !activeForm && !mgr.actionError) {
    return (
      <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }} role="status">
        <p>{t('loading')}</p>
      </div>
    );
  }

  const materials = options?.materials || [];
  const shapes = options?.shapes || [];
  const gemstones = options?.components || [];
  const attachments = options?.attachments || [];
  const totalGemQty = componentsList.reduce((sum, c) => sum + (Number(c.quantity) || 1), 0);

  const set2dGemstoneQty = (ref, nextQty, maxQty = 10) => {
    const othersQty = componentsList
      .filter((c) => c.reference !== ref)
      .reduce((sum, c) => sum + (Number(c.quantity) || 1), 0);
    const clamped = Math.max(0, Math.min(maxQty, 10 - othersQty, nextQty));
    const nextComponents = clamped === 0
      ? componentsList.filter((c) => c.reference !== ref)
      : componentsList.some((c) => c.reference === ref)
        ? componentsList.map((c) => (c.reference === ref ? { ...c, quantity: clamped } : c))
        : [...componentsList, { reference: ref, quantity: clamped, placement: 'TOP_CENTER' }];

    updateActiveForm({
      defaultComponents: {
        components: nextComponents,
        gemstonePositions: nextComponents.length === 0 ? [] : gemstonePositions,
        attachments: attachmentsList,
      },
    });
  };

  const move2dGemstone = (stoneId, newAngleDeg) => {
    const positions = [...gemstonePositions];
    const normalizedAngle = (Math.round(newAngleDeg * 10) / 10 + 360) % 360;
    const existingIndex = positions.findIndex((p) => p.id === stoneId);

    if (existingIndex >= 0) {
      positions[existingIndex] = { ...positions[existingIndex], angleDeg: normalizedAngle };
    } else {
      const match = stoneId.match(/^gem-(.+)-(\d+)$/);
      const ref = match ? match[1] : '';
      const idx = match ? parseInt(match[2], 10) : 0;
      positions.push({
        id: stoneId,
        reference: ref,
        index: idx,
        angleDeg: normalizedAngle,
      });
    }

    updateActiveForm({
      defaultComponents: {
        components: componentsList,
        gemstonePositions: positions,
        attachments: attachmentsList,
      },
    });
  };

  const toggleAttachment = (ref) => {
    const existing = attachmentsList.some((a) => a.reference === ref);
    const nextAtts = existing
      ? attachmentsList.filter((a) => a.reference !== ref)
      : [...attachmentsList, { reference: ref, quantity: 1, placement: 'OUTER_SURFACE' }];
    updateActiveForm({
      defaultComponents: {
        components: componentsList,
        gemstonePositions,
        attachments: nextAtts,
      },
    });
  };

  const handleSetSectorCount = (count) => {
    const clamped = Math.min(8, Math.max(1, Number(count) || 1));
    const nextSectors = Array.from({ length: clamped }, (_, idx) => {
      const existing = sectors[idx];
      return {
        sectorIndex: idx,
        profileShape: existing?.profileShape || 'domed',
        surfaceTexture: existing?.surfaceTexture || 'polished',
        bandWidthMm: 3.5,
        thicknessMm: 1.8,
      };
    });
    updateActiveForm({ default3dConfig: { ...cfg3d, sectorCount: clamped, sectors: nextSectors } });
    setSelectedSectorIndices([0]);
  };

  const handleUpdateSectorsBatch = (indices, patch) => {
    const safePatch = {
      ...(patch.profileShape ? { profileShape: patch.profileShape } : {}),
      ...(patch.surfaceTexture ? { surfaceTexture: patch.surfaceTexture } : {}),
      bandWidthMm: 3.5,
      thicknessMm: 1.8,
    };
    const nextSectors = sectors.map((s, idx) =>
      indices.includes(idx) ? { ...s, ...safePatch, sectorIndex: idx } : s,
    );
    updateActiveForm({ default3dConfig: { ...cfg3d, sectors: nextSectors } });
  };

  const handleAddGemstone3d = (reference) => {
    if (gemstones3d.length >= 10) {
      return { added: false, reason: 'TOTAL_LIMIT' };
    }
    const nextGem = {
      id: `gem3d-${Date.now()}-${gemstones3d.length}`,
      reference,
      theta: (gemstones3d.length * Math.PI) / 4,
      vOffset: 0,
    };
    updateActiveForm({ default3dConfig: { ...cfg3d, gemstones3d: [...gemstones3d, nextGem] } });
    setSelectedGemstoneId(nextGem.id);
    return { added: true };
  };

  const handleUpdateGemstoneRef3d = (id, reference) => {
    const next = gemstones3d.map((g) => (g.id === id ? { ...g, reference } : g));
    updateActiveForm({ default3dConfig: { ...cfg3d, gemstones3d: next } });
  };

  const handleMoveGemstone3d = (id, theta, vOffset) => {
    const next = gemstones3d.map((g) => (g.id === id ? { ...g, theta, vOffset } : g));
    updateActiveForm({ default3dConfig: { ...cfg3d, gemstones3d: next } });
  };

  const handleRemoveGemstone3d = (id) => {
    updateActiveForm({ default3dConfig: { ...cfg3d, gemstones3d: gemstones3d.filter((g) => g.id !== id) } });
    if (selectedGemstoneId === id) setSelectedGemstoneId(null);
  };

  const toggleSection = (key) => setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));

  // =========================================================
  // 3D EDITOR MODE (Follows # 3D Design in redesign-ring-design.md)
  // =========================================================
  if (is3d) {
    return (
      <div className="ring-3d-redesign" data-testid="manager-ring-model-editor-page">
        {/* Sub Div 1: 3D Viewport & Floating Summary (col 1 - col 9 on Laptop) */}
        <div className="ring-3d-sub1" data-testid="ring-3d-sub1">
          {dragBlocked && (
            <div role="alert" className="ring-3d-drag-blocked-banner">
              {t('dragBlocked')}
            </div>
          )}

          <RingCanvas3D
            height="100%"
            config={canvas3dConfig}
            selectedSectorIndices={selectedSectorIndices}
            selectedGemstoneId={selectedGemstoneId}
            onSelectGemstone={setSelectedGemstoneId}
            onGemstoneMove={handleMoveGemstone3d}
            onDragBlockedChange={setDragBlocked}
            captureSnapshotRef={captureSnapshotRef}
          />

          <button
            type="button"
            className="ring-3d-summary-trigger-pill"
            onClick={() => setSummaryDrawerOpen(true)}
            data-testid="open-summary-drawer-3d"
          >
            {t('summaryBtn')}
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
            aria-label={t('summaryTitle')}
          >
            <div className="ring-3d-summary-drawer-header">
              <h3 className="ring-3d-summary-drawer-title">{t('summaryTitle')}</h3>
              <button
                type="button"
                className="ring-3d-summary-drawer-close"
                onClick={() => setSummaryDrawerOpen(false)}
                aria-label="Close"
              >
                ×
              </button>
            </div>
            <div className="ring-3d-summary-drawer-body">
              <div className="ring-3d-summary-row">
                <span className="ring-3d-summary-label">{t('materialLabel')}</span>
                <span className="ring-3d-summary-value">
                  {localizeBilingualName(preview3dModel.material?.label, lang)}
                </span>
              </div>
              <div className="ring-3d-summary-row">
                <span className="ring-3d-summary-label">{t('summaryStructure')}</span>
                <span className="ring-3d-summary-value">
                  {cfg3d.sectorCount || sectors.length} sectors · {t('lockedInfo')}
                </span>
              </div>
              <div className="ring-3d-summary-row">
                <span className="ring-3d-summary-label">{t('summaryWeight')}</span>
                <span className="ring-3d-summary-value">
                  <strong>{preview3dModel.estimatedWeightGrams?.toFixed(2)} g</strong>
                </span>
              </div>
              <div className="ring-3d-summary-row">
                <span className="ring-3d-summary-label">{t('summarySpecs')}</span>
                <span className="ring-3d-summary-value">
                  {gemstones3d.length} {lang === 'en' ? 'stones' : 'đá'} · {attachmentsList.length} {lang === 'en' ? 'decoratives' : 'trang trí'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Sub Div 2: Control Sidebar (col 10 - col 12 on Laptop) */}
        <aside className="ring-3d-sub2" data-testid="ring-3d-sub2">
          {/* sub div 0: Sticky Action & Status Bar */}
          <div className="ring-3d-sub0" data-testid="ring-3d-sub0">
            <div className="ring-3d-sub0-actions">
              <button
                type="button"
                className="ring-btn-secondary ring-3d-back-btn"
                onClick={handleBack}
              >
                ← {t('back')}
              </button>
              <button
                type="button"
                className="ring-btn-primary ring-3d-save-btn"
                disabled={mgr.submitting || mgr.uploading || !activeForm}
                onClick={handleSave}
                data-testid="manager-editor-save-btn"
              >
                {mgr.uploading ? t('uploading') : isEditMode ? t('savePublish') : t('createSubmit')}
              </button>
            </div>

            <div className="ring-3d-sub0-meta">
              <span className="ring-3d-studio-badge">3D</span>
              <strong style={{ fontSize: '0.82rem', color: '#0f172a' }}>
                {isEditMode ? `${t('editTitle')}: ${modelCode}` : t('createTitle')}
              </strong>
              {activeForm && (
                <label className="mgr-active-toggle" style={{ marginLeft: 'auto' }}>
                  <input
                    type="checkbox"
                    checked={Boolean(activeForm.active)}
                    onChange={(e) => updateActiveForm({ active: e.target.checked })}
                  />
                  {t('active')}
                </label>
              )}
            </div>

            <div style={{ fontSize: '0.72rem', color: '#64748b' }}>
              {t('lockedInfo')}
            </div>

            {draft3dWarn && (
              <div role="status" className="ring-3d-inline-alert" style={{ background: '#fef3c7', borderColor: '#fde68a', color: '#92400e' }} data-testid="media-3d-draft-warning">
                {t('media3dDraftWarn')}
              </div>
            )}
            {mgr.mediaUnavailableError && (
              <div role="alert" className="ring-3d-inline-alert" data-testid="media-503-banner">
                {t('media503Banner')}
              </div>
            )}
            {mgr.actionError && (
              <div role="alert" className="ring-3d-inline-alert">
                <strong>{mgr.actionError.code}</strong>: {mgr.actionError.message}
              </div>
            )}
          </div>

          {activeForm && (
            <>
              {/* Model Metadata */}
              <section className="ring-3d-sub-section">
                <div
                  className="ring-3d-sub-heading-row is-clickable"
                  onClick={() => toggleSection('info')}
                  role="button"
                  tabIndex={0}
                  aria-expanded={openSections.info}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleSection('info'); } }}
                >
                  <div className="ring-3d-sub-heading-left">
                    <span className="ring-3d-collapse-chevron" aria-hidden="true">{openSections.info ? '▾' : '▸'}</span>
                    <h3 className="ring-3d-sub-heading">{t('modelInfoSection')}</h3>
                  </div>
                </div>
                {openSections.info && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {!isEditMode && (
                      <label className="mgr-field">
                        {t('modelCode')}
                        <input
                          required
                          className="mgr-input"
                          value={activeForm.modelCode}
                          onChange={(e) => updateActiveForm({ modelCode: e.target.value })}
                        />
                      </label>
                    )}
                    <label className="mgr-field">
                      {t('name')}
                      <input
                        required
                        className="mgr-input"
                        value={activeForm.name}
                        onChange={(e) => updateActiveForm({ name: e.target.value })}
                      />
                    </label>
                    <label className="mgr-field">
                      {t('description')}
                      <textarea
                        rows={2}
                        className="mgr-textarea"
                        value={activeForm.description}
                        onChange={(e) => updateActiveForm({ description: e.target.value })}
                      />
                    </label>
                  </div>
                )}
              </section>

              {/* sub div 1: Material */}
              <section className="ring-3d-sub-section" data-testid="ring-3d-sub1-material">
                <div
                  className="ring-3d-sub-heading-row is-clickable"
                  onClick={() => toggleSection('material')}
                  role="button"
                  tabIndex={0}
                  aria-expanded={openSections.material}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleSection('material'); } }}
                >
                  <div className="ring-3d-sub-heading-left">
                    <span className="ring-3d-collapse-chevron" aria-hidden="true">{openSections.material ? '▾' : '▸'}</span>
                    <h3 className="ring-3d-sub-heading">{t('materialLabel')}</h3>
                  </div>
                </div>
                {openSections.material && (
                  <div className="ring-3d-1col-list">
                    {materials.map((m) => {
                      const selected = activeForm.materialReference === m.reference;
                      const isDisabled = m.selectable === false;
                      const palette = MATERIAL_PALETTES?.[m.reference];
                      return (
                        <button
                          key={m.reference}
                          type="button"
                          disabled={isDisabled}
                          onClick={() => updateActiveForm({ materialReference: m.reference })}
                          className={`ring-3d-option-card ${selected ? 'is-selected' : ''} ${isDisabled ? 'is-disabled' : ''}`}
                        >
                          <div className="ring-3d-material-header">
                            {palette && (
                              <span
                                className="ring-material-swatch"
                                style={{ background: `linear-gradient(135deg, ${palette.highlight}, ${palette.primary}, ${palette.shadow})` }}
                                aria-hidden="true"
                              />
                            )}
                            <h4 className="ring-3d-option-title">{localizeBilingualName(m.name, lang)}</h4>
                          </div>
                          {m.description && (
                            <div className="ring-3d-option-desc">{m.description}</div>
                          )}
                          {m.unitPrice && (
                            <div className="ring-3d-option-price">
                              {wholeMoney(fmt, m.unitPrice)}
                            </div>
                          )}
                          {isDisabled && (
                            <div className="ring-3d-pending-note">{t('pendingDifficulty')}</div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* sub div 2: Sectors & Profiles */}
              <section className="ring-3d-sub-section" data-testid="ring-3d-sub2-profiles">
                <div
                  className="ring-3d-sub-heading-row is-clickable"
                  onClick={() => toggleSection('profiles')}
                  role="button"
                  tabIndex={0}
                  aria-expanded={openSections.profiles}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleSection('profiles'); } }}
                >
                  <div className="ring-3d-sub-heading-left">
                    <span className="ring-3d-collapse-chevron" aria-hidden="true">{openSections.profiles ? '▾' : '▸'}</span>
                    <h3 className="ring-3d-sub-heading">{lang === 'en' ? 'Sectors & Profiles' : 'Sector & Dáng đai'}</h3>
                  </div>
                </div>
                {openSections.profiles && (
                  <SectorControls3D
                    sectorCount={cfg3d.sectorCount || sectors.length}
                    sectors={sectors}
                    selectedIndices={selectedSectorIndices}
                    onSelectIndices={setSelectedSectorIndices}
                    onSetSectorCount={handleSetSectorCount}
                    onUpdateSectors={handleUpdateSectorsBatch}
                    lockDimensions={true}
                  />
                )}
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
                >
                  <div className="ring-3d-sub-heading-left">
                    <span className="ring-3d-collapse-chevron" aria-hidden="true">{openSections.gemstones ? '▾' : '▸'}</span>
                    <h3 className="ring-3d-sub-heading">{t('gemstonesLabel')}</h3>
                  </div>
                </div>
                {openSections.gemstones && (
                  <GemstoneControls3D
                    componentsOptions={gemstones}
                    draft={{
                      ...activeForm,
                      ringSize: '8',
                      sectorCount: cfg3d.sectorCount || sectors.length,
                      sectors,
                      gemstones3d,
                    }}
                    selectedGemstoneId={selectedGemstoneId}
                    onSelectGemstone={setSelectedGemstoneId}
                    onAddGemstone={handleAddGemstone3d}
                    onUpdateGemstoneRef={handleUpdateGemstoneRef3d}
                    onRemoveGemstone={handleRemoveGemstone3d}
                  />
                )}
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
                >
                  <div className="ring-3d-sub-heading-left">
                    <span className="ring-3d-collapse-chevron" aria-hidden="true">{openSections.decoratives ? '▾' : '▸'}</span>
                    <h3 className="ring-3d-sub-heading">{t('attachmentsLabel')}</h3>
                  </div>
                </div>
                {openSections.decoratives && (
                  <AttachmentControls3D
                    attachmentOptions={attachments}
                    selectedAttachments={attachmentsList}
                    onToggleAttachment={toggleAttachment}
                  />
                )}
              </section>
            </>
          )}
        </aside>
      </div>
    );
  }

  // =========================================================
  // 2D EDITOR MODE (Follows # 2D design in redesign-ring-design.md)
  // =========================================================
  const tabs2d = [
    { id: 'materials', label: t('tabMaterials') },
    { id: 'shapes', label: t('tabShapes') },
    { id: 'gemstones', label: t('tabGemstones') },
    { id: 'attachments', label: t('tabAttachments') },
  ];

  return (
    <div ref={pageRef} className="ring-design-container ring-2d-redesign" data-testid="manager-ring-model-editor-page">
      {/* Div 0: Top Action & Status Bar */}
      <div className="ring-div0-bar" data-testid="ring-div0-bar">
        <div className="ring-div0-left">
          <button type="button" className="ring-back-btn" onClick={handleBack}>
            <span aria-hidden="true">←</span>
            <span className="ring-btn-text"> {t('back')}</span>
          </button>
          <span className="mgr-mode-badge is-2d">2D</span>
          <strong style={{ fontSize: '0.95rem', color: '#0f172a' }}>
            {isEditMode ? `${t('editTitle')}: ${modelCode}` : t('createTitle')}
          </strong>
          <span className="ring-advisory-badge">{t('lockedInfo')}</span>
        </div>

        <div className="ring-div0-actions">
          {activeForm && (
            <label className="mgr-active-toggle">
              <input
                type="checkbox"
                checked={Boolean(activeForm.active)}
                onChange={(e) => updateActiveForm({ active: e.target.checked })}
              />
              {t('active')}
            </label>
          )}
          <button
            type="button"
            className="ring-btn-primary"
            style={{ width: 'auto' }}
            disabled={mgr.submitting || mgr.uploading || !activeForm}
            onClick={handleSave}
            data-testid="manager-editor-save-btn"
          >
            {mgr.uploading ? t('uploading') : isEditMode ? t('savePublish') : t('createSubmit')}
          </button>
        </div>
      </div>

      {/* Phone Hamburger Bar (< 768px) */}
      <div ref={mobileMenuRef} className="ring-phone-hamburger-wrap">
        <div className="ring-phone-hamburger-bar">
          <button
            type="button"
            className="ring-phone-hamburger-btn"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
          >
            <span aria-hidden="true">☰</span>
            <span>{activeTab ? tabs2d.find((tb) => tb.id === activeTab)?.label : t('designOptions')}</span>
          </button>
        </div>
        <div className={`ring-phone-menu-drawer ${mobileMenuOpen ? 'is-open' : ''}`} aria-hidden={!mobileMenuOpen}>
          <div className="ring-phone-menu-list">
            {tabs2d.map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`ring-phone-menu-item ${activeTab === tab.id ? 'is-active' : ''}`}
                onClick={() => {
                  setMobileMenuOpen(false);
                  setActiveTab(tab.id);
                }}
              >
                <span>{tab.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Thin Banners below Div 0 */}
      {mgr.mediaUnavailableError && (
        <div className="ring-error-card" role="alert" data-testid="media-503-banner">
          {t('media503Banner')}
        </div>
      )}
      {mgr.actionError && (
        <div className="ring-error-card" role="alert">
          <strong>{mgr.actionError.code}</strong>: {mgr.actionError.message}
        </div>
      )}

      {/* Workspace: Div 1 (Front View) + Div 2 (Side View, Metadata & Summary) */}
      <div className="ring-2d-workspace">
        <div className="ring-2d-top-grid">
          {/* Div 1: Front / Top View Preview (col 1 - col 6) */}
          <section className="ring-div1-card" data-testid="ring-div1-front">
            <RingPreview
              previewModel={preview2dModel}
              onGemstoneMove={move2dGemstone}
              readOnly={false}
              viewMode="front"
            />
          </section>

          {/* Div 2: Side View + Model Metadata + Summary (col 7 - col 12, overflow-y: auto) */}
          <section className="ring-div2-card" data-testid="ring-div2-panel">
            {/* Sub div 1: Side View */}
            <div className="ring-div2-sub1">
              <RingPreview previewModel={preview2dModel} readOnly={true} viewMode="side" />
            </div>

            {/* Sub div 2: Model Metadata & Thumbnail */}
            {activeForm && (
              <div className="ring-div2-sub2">
                <div className="mgr-editor-meta-card">
                  {!isEditMode && (
                    <label className="mgr-field">
                      {t('modelCode')}
                      <input
                        required
                        className="mgr-input"
                        value={activeForm.modelCode}
                        onChange={(e) => updateActiveForm({ modelCode: e.target.value })}
                      />
                    </label>
                  )}

                  <label className="mgr-field">
                    {t('name')}
                    <input
                      required
                      className="mgr-input"
                      value={activeForm.name}
                      onChange={(e) => updateActiveForm({ name: e.target.value })}
                    />
                  </label>

                  <label className="mgr-field">
                    {t('description')}
                    <textarea
                      rows={2}
                      className="mgr-textarea"
                      value={activeForm.description}
                      onChange={(e) => updateActiveForm({ description: e.target.value })}
                    />
                  </label>

                  <label className="mgr-field">
                    {t('image')}
                    <input
                      type="file"
                      className="mgr-file-input"
                      accept="image/jpeg,image/png,image/webp"
                      disabled={mgr.uploading}
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const mediaId = await mgr.uploadImage(file);
                        if (mediaId) updateActiveForm({ imageMediaId: mediaId });
                      }}
                    />
                  </label>
                  <RingModelImage mediaId={activeForm.imageMediaId} alt={activeForm.name} />
                </div>
              </div>
            )}

            {/* Sub div 3: Summary */}
            <div className="ring-div2-sub3">
              <div className="ring-summary-box ring-summary-compact">
                <div className="ring-summary-item">
                  <span className="ring-summary-label">{t('materialLabel')}</span>
                  <span className="ring-summary-value">
                    {localizeBilingualName(preview2dModel.material?.label, lang) || activeForm?.materialReference}
                  </span>
                </div>
                <div className="ring-summary-item">
                  <span className="ring-summary-label">{t('shapeLabel')}</span>
                  <span className="ring-summary-value">
                    {localizeBilingualName(preview2dModel.shape?.label, lang) || activeForm?.shapeReference}
                  </span>
                </div>
                <div className="ring-summary-item">
                  <span className="ring-summary-label">{t('gemstonesLabel')}</span>
                  <span className="ring-summary-value">
                    {preview2dModel.gemstoneGroups?.length > 0
                      ? preview2dModel.gemstoneGroups.map((g) => `${g.quantity}x ${localizeBilingualName(g.label, lang)}`).join(', ')
                      : `${totalGemQty}/10`}
                  </span>
                </div>
                <div className="ring-summary-item">
                  <span className="ring-summary-label">{t('attachmentsLabel')}</span>
                  <span className="ring-summary-value">
                    {attachmentsList.length > 0 ? `${attachmentsList.length}` : t('none')}
                  </span>
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Div 3: Floating Edge Trigger, Tab Selector Drawer & 6-Col Tab Content Drawer */}
        <section className="ring-div3-tabs-shell" data-testid="ring-div3-tabs">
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
            aria-label={t('designOptions')}
            title={t('designOptions')}
          >
            <span className="material-symbols-outlined ring-drawer-trigger-icon" aria-hidden="true">
              tune
            </span>
          </button>

          {/* Tab Selector Drawer */}
          <div
            className={`ring-tab-menu-backdrop${isTabMenuOpen ? ' is-open' : ''}`}
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setPendingTab(null);
                setIsTabMenuOpen(false);
              }
            }}
            aria-hidden={!isTabMenuOpen}
          >
            <aside
              className="ring-tab-menu-drawer"
              role="dialog"
              aria-modal="true"
              aria-label={t('designOptions')}
              onTransitionEnd={(e) => {
                if (e.target === e.currentTarget && !isTabMenuOpen && pendingTab) {
                  setActiveTab(pendingTab);
                  setPendingTab(null);
                }
              }}
            >
              <div className="ring-tab-menu-header">
                <h3 className="ring-section-title" style={{ margin: 0 }}>{t('designOptions')}</h3>
                <button
                  type="button"
                  className="ring-drawer-close-btn"
                  onClick={() => {
                    setPendingTab(null);
                    setIsTabMenuOpen(false);
                  }}
                  aria-label="Close"
                >
                  ×
                </button>
              </div>
              <div className="ring-tab-menu-list" role="tablist">
                {tabs2d.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === tab.id}
                    className={`ring-tab-menu-item${activeTab === tab.id ? ' is-active' : ''}`}
                    onClick={() => {
                      setPendingTab(tab.id);
                      setIsTabMenuOpen(false);
                    }}
                  >
                    <span>{tab.label}</span>
                  </button>
                ))}
              </div>
            </aside>
          </div>

          {/* 6-Col Tab Content Drawer */}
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
              className={`ring-tab-drawer ${activeTab ? 'is-open' : ''}`}
              role="tabpanel"
              aria-hidden={!activeTab}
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
                    >
                      <span aria-hidden="true">←</span>
                      <span>{t('allOptions')}</span>
                    </button>
                    <button
                      type="button"
                      className="ring-drawer-close-btn"
                      onClick={() => {
                        setPendingBackToMenu(false);
                        setActiveTab(null);
                      }}
                      aria-label="Close"
                    >
                      ×
                    </button>
                  </div>

                  {renderedTab === 'materials' && (
                    <div className="ring-subdiv">
                      <h3 className="ring-section-title">{t('tabMaterials')}</h3>
                      <div className="ring-materials-grid">
                        {materials.map((mat) => {
                          const isSelected = activeForm?.materialReference === mat.reference;
                          const isDisabled = mat.selectable === false;
                          const palette = MATERIAL_PALETTES[mat.reference];
                          return (
                            <div
                              key={mat.reference}
                              className={`ring-option-card ${isSelected ? 'selected' : ''} ${isDisabled ? 'disabled' : ''}`}
                              onClick={() => { if (!isDisabled) updateActiveForm({ materialReference: mat.reference }); }}
                              role="button"
                              tabIndex={isDisabled ? -1 : 0}
                              aria-pressed={isSelected}
                              aria-disabled={isDisabled}
                              style={isDisabled ? { opacity: 0.55, cursor: 'not-allowed' } : undefined}
                            >
                              <div>
                                <div className="ring-material-head">
                                  {palette && (
                                    <span
                                      className="ring-material-swatch"
                                      style={{ background: `linear-gradient(135deg, ${palette.highlight}, ${palette.primary}, ${palette.shadow})` }}
                                      aria-hidden="true"
                                    />
                                  )}
                                  <h4 className="ring-option-name" style={{ margin: 0 }}>{localizeBilingualName(mat.name, lang)}</h4>
                                </div>
                                {mat.description && <div className="ring-option-desc">{mat.description}</div>}
                                {isDisabled && mat.unavailableReason === 'DIFFICULTY_SCORE_PENDING' && (
                                  <div style={{ fontSize: '0.75rem', color: '#b45309', marginTop: '0.25rem' }}>
                                    {t('pendingDifficulty')}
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
                  )}

                  {renderedTab === 'shapes' && (
                    <div className="ring-subdiv">
                      <h3 className="ring-section-title">{t('tabShapes')}</h3>
                      <div className="ring-horizontal-scroll-row">
                        {shapes.map((shp) => {
                          const isSelected = activeForm?.shapeReference === shp.reference;
                          const isDisabled = shp.selectable === false;
                          return (
                            <div
                              key={shp.reference}
                              className={`ring-option-card ring-shape-card-item ${isSelected ? 'selected' : ''} ${isDisabled ? 'disabled' : ''}`}
                              onClick={() => { if (!isDisabled) updateActiveForm({ shapeReference: shp.reference }); }}
                              role="button"
                              tabIndex={isDisabled ? -1 : 0}
                              aria-pressed={isSelected}
                              aria-disabled={isDisabled}
                              style={isDisabled ? { opacity: 0.55, cursor: 'not-allowed' } : undefined}
                            >
                              <div>
                                <h4 className="ring-option-name" style={{ margin: '0 0 0.35rem' }}>{localizeBilingualName(shp.name, lang)}</h4>
                                {shp.description && <div className="ring-option-desc" style={{ marginBottom: 0 }}>{shp.description}</div>}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {renderedTab === 'gemstones' && (
                    <div className="ring-subdiv">
                      <h3 className="ring-section-title">{t('tabGemstones')} ({totalGemQty}/10)</h3>
                      <div className="ring-horizontal-scroll-row">
                        {gemstones.map((gem) => {
                          const selectedItem = componentsList.find((c) => c.reference === gem.reference);
                          const isSelected = Boolean(selectedItem);
                          const currentQty = selectedItem ? Number(selectedItem.quantity) || 1 : 0;
                          const maxQty = gem.maxQuantity || 10;
                          const isTotalLimitReached = totalGemQty >= 10;
                          return (
                            <div key={gem.reference} className={`ring-option-card ring-gemstone-box ${isSelected ? 'selected' : ''}`}>
                              <div className="ring-gemstone-box-info">
                                <div className="ring-option-name" style={{ marginBottom: '0.25rem' }}>{localizeBilingualName(gem.name, lang)}</div>
                                {gem.description && <div className="ring-option-desc" style={{ marginBottom: 0 }}>{gem.description}</div>}
                              </div>
                              <div className="ring-gemstone-box-action">
                                {!isSelected ? (
                                  <button
                                    type="button"
                                    className="ring-gem-btn-add"
                                    disabled={isTotalLimitReached}
                                    onClick={() => { if (!isTotalLimitReached) set2dGemstoneQty(gem.reference, 1, maxQty); }}
                                  >
                                    {lang === 'en' ? '+ Add' : '+ Thêm đá'}
                                  </button>
                                ) : (
                                  <div className="ring-gemstone-stepper">
                                    <button
                                      type="button"
                                      className="ring-stepper-btn ring-stepper-minus"
                                      onClick={() => set2dGemstoneQty(gem.reference, currentQty - 1, maxQty)}
                                    >
                                      −
                                    </button>
                                    <span className="ring-stepper-value">{currentQty}</span>
                                    <button
                                      type="button"
                                      className="ring-stepper-btn ring-stepper-plus"
                                      disabled={currentQty >= maxQty || isTotalLimitReached}
                                      onClick={() => {
                                        if (!isTotalLimitReached && currentQty < maxQty) {
                                          set2dGemstoneQty(gem.reference, currentQty + 1, maxQty);
                                        }
                                      }}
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

                  {renderedTab === 'attachments' && (
                    <div className="ring-subdiv">
                      <h3 className="ring-section-title">{t('tabAttachments')}</h3>
                      <div className="ring-horizontal-scroll-row">
                        {attachments.map((att) => {
                          const isSelected = attachmentsList.some((a) => a.reference === att.reference);
                          return (
                            <div
                              key={att.reference}
                              className={`ring-option-card ring-attachment-card-item ${isSelected ? 'selected' : ''}`}
                              onClick={() => toggleAttachment(att.reference)}
                              role="button"
                              tabIndex={0}
                              aria-pressed={isSelected}
                            >
                              <h4 className="ring-option-name" style={{ margin: '0 0 0.35rem' }}>{localizeBilingualName(att.name, lang)}</h4>
                              {att.description && <div className="ring-option-desc" style={{ marginBottom: 0 }}>{att.description}</div>}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
