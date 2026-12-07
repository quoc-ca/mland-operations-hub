import React, { useEffect, useRef, useState } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router';
import { useLanguage, useT } from '../../../shared/i18n/I18nProvider';
import { useWorkshopDesignOptions } from '../application/useWorkshopDesignOptions';
import { useWorkshopDesign3dDraft } from '../application/useWorkshopDesign3dDraft';
import { useWorkshopDesignCommand } from '../application/useWorkshopDesignCommand';
import { useWorkshopRingDesignApi } from '../api/useWorkshopRingDesignApi';
import { useAuth } from '../../../shared/auth/AuthProvider';
import {
  isEmailNotVerifiedError,
  useEmailVerificationGate,
} from '../../accountmanagement';
import { getStoredGuestSession } from '../api/workshopRingDesignApi';
import { getRingCircumferenceMm, getRingDiameterMm } from '../domain/designPreview';
import { wholeMoney } from '../domain/designFormat';
import { messages } from '../messages';
import RingCanvas3D from './threed/RingCanvas3D';
import SectorControls3D from './threed/SectorControls3D';
import GemstoneControls3D from './threed/GemstoneControls3D';
import AttachmentControls3D from './threed/AttachmentControls3D';
import EngravingControls3D from './threed/EngravingControls3D';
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
  const fmt = lang === 'en' ? 'en-US' : 'vi-VN';

  const targetDesignId = searchParams.get('designId') || null;
  const api = useWorkshopRingDesignApi();
  const captureSnapshotRef = useRef(null);

  const [loadedDesign, setLoadedDesign] = useState(null);
  const [initialLoading, setInitialLoading] = useState(Boolean(targetDesignId));
  const [selectedSectorIndices, setSelectedSectorIndices] = useState([0]);
  const [selectedGemstoneId, setSelectedGemstoneId] = useState(null);
  const [selectedEngravingKey, setSelectedEngravingKey] = useState(null);
  const [dragBlocked, setDragBlocked] = useState(false);
  const [showSizeGuideModal, setShowSizeGuideModal] = useState(false);

  const { options, loading: optionsLoading, error: optionsError } = useWorkshopDesignOptions(packageReference);
  const {
    draft,
    isDirty,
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
    resetFromSavedDesign,
    getPayloadForSave,
  } = useWorkshopDesign3dDraft(packageReference, t);

  const { loading: saving, error: commandError, executeCreate, executeSave } = useWorkshopDesignCommand(isAuthenticated);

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
        const created = await executeCreate({
          startMode: 'BLANK_3D',
          renderMode: '3D',
          packageReference,
        });
        currentDesignId = created.designId;
        currentVersion = created.designVersion;
        setLoadedDesign(created);
      }

      const snapshotUrl = captureSnapshotRef.current ? captureSnapshotRef.current() : null;
      const payload = getPayloadForSave(snapshotUrl);
      const saved = await executeSave(currentDesignId, payload, currentVersion, true);
      navigate(`/workshops/${encodeURIComponent(packageReference)}/design/${encodeURIComponent(saved.designId)}`);
    } catch (err) {
      if (isEmailNotVerifiedError(err)) {
        openVerificationRequiredNotice();
      }
    }
  };

  if (optionsLoading || initialLoading) {
    return (
      <div className="ring-design-container" style={{ textAlign: 'center', padding: '4rem' }}>
        <p>Đang khởi tạo trình cấu hình nhẫn 3D...</p>
      </div>
    );
  }

  if (optionsError) {
    return (
      <div className="ring-design-container">
        <div className="ring-error-card" role="alert">{optionsError}</div>
      </div>
    );
  }

  const materials = options?.materials || [];
  const components = options?.components || [];
  const attachments = options?.attachments || [];
  const sizes = options?.sizes || Array.from({ length: 24 }, (_, i) => String(i + 6));
  const firstValidationMsg = Object.values(clientValidation.errors)[0] || null;

  return (
    <div className="ring-design-container" data-testid="ring-configuration-3d-page">
      <div className="ring-design-header">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
              <h1 className="ring-design-title">Thiết kế nhẫn 3D tương tác</h1>
              <span style={{ padding: '0.2rem 0.6rem', borderRadius: '999px', background: '#0f172a', color: '#fbbf24', fontSize: '0.75rem', fontWeight: 700 }}>
                3D Studio · {draft.sectorCount} phần
              </span>
            </div>
            <p className="ring-design-subtitle">
              Tùy chỉnh từng phần đai nhẫn 3D, đính đá quý khoảng cách chuẩn 5.0 mm và khắc laser tự co kích thước.
            </p>
          </div>
          <button
            type="button"
            className="ring-btn-secondary"
            onClick={() => navigate(`/workshops/${encodeURIComponent(packageReference)}/design`)}
          >
            ← Quay lại điểm bắt đầu
          </button>
        </div>
      </div>

      {commandError && (
        <div className="ring-error-card" role="alert" style={{ marginBottom: '1rem' }}>
          {commandError}
        </div>
      )}

      <div className="ring-config-layout">
        {/* Left column: Controls */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {/* 1. Material */}
          <section className="ring-section-card">
            <h2 className="ring-section-title">{t.materialSection}</h2>
            <p className="ring-section-desc">{t.materialSectionDesc}</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: '0.7rem' }}>
              {materials.map((m) => {
                const selected = draft.materialReference === m.reference;
                return (
                  <button
                    key={m.reference}
                    type="button"
                    disabled={!m.selectable}
                    onClick={() => updateMaterial(m.reference)}
                    data-testid={`mat-3d-${m.reference}`}
                    style={{
                      textAlign: 'left',
                      padding: '0.75rem',
                      borderRadius: '10px',
                      border: selected ? '2px solid #b45309' : '1px solid #e2e8f0',
                      background: !m.selectable ? '#f8fafc' : selected ? '#fffbeb' : '#ffffff',
                      opacity: m.selectable ? 1 : 0.65,
                      cursor: m.selectable ? 'pointer' : 'not-allowed',
                    }}
                  >
                    <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>{m.name}</div>
                    <div style={{ fontSize: '0.8rem', color: '#b45309', fontWeight: 600 }}>
                      {wholeMoney(fmt, m.unitPrice)} (định mức 3g)
                    </div>
                    {!m.selectable && (
                      <div style={{ fontSize: '0.73rem', color: '#9a3412', marginTop: '0.2rem' }}>
                        Chờ Admin chấm điểm độ khó
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          {/* 2. Ring Size + Multi-Sector Shape/Texture/Dimensions */}
          <section className="ring-section-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
              <h2 className="ring-section-title" style={{ margin: 0 }}>2. Size nhẫn, Tiết diện &amp; Phần đai 3D</h2>
              <button
                type="button"
                className="ring-btn-secondary"
                style={{ fontSize: '0.8rem', padding: '0.3rem 0.65rem' }}
                onClick={() => setShowSizeGuideModal(true)}
                data-testid="open-size-guide-3d"
              >
                📏 Hướng dẫn đo size
              </button>
            </div>

            <div style={{ marginBottom: '1rem' }}>
              <div style={{ fontSize: '0.84rem', fontWeight: 600, marginBottom: '0.4rem' }}>
                Size nhẫn VN: <strong>Size {draft.ringSize}</strong> (Chu vi {getRingCircumferenceMm(draft.ringSize)} mm · Đường kính trong {getRingDiameterMm(draft.ringSize)} mm)
              </div>
              <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                {sizes.map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => updateRingSize(sz)}
                    data-testid={`size-3d-${sz}`}
                    style={{
                      minWidth: '38px',
                      padding: '0.3rem 0.45rem',
                      borderRadius: '6px',
                      border: String(draft.ringSize) === String(sz) ? '2px solid #b45309' : '1px solid #cbd5e1',
                      background: String(draft.ringSize) === String(sz) ? '#fef3c7' : '#ffffff',
                      fontWeight: String(draft.ringSize) === String(sz) ? 700 : 500,
                      fontSize: '0.8rem',
                      cursor: 'pointer',
                    }}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            </div>

            <SectorControls3D
              sectorCount={draft.sectorCount}
              sectors={draft.sectors}
              selectedIndices={selectedSectorIndices}
              onSelectIndices={setSelectedSectorIndices}
              onSetSectorCount={setSectorCount}
              onUpdateSectors={updateSectorsBatch}
            />
          </section>

          {/* 3. Gemstones */}
          <section className="ring-section-card">
            <h2 className="ring-section-title">{t.gemstoneSection}</h2>
            <GemstoneControls3D
              componentsOptions={components}
              draft={draft}
              selectedGemstoneId={selectedGemstoneId}
              onSelectGemstone={setSelectedGemstoneId}
              onAddGemstone={addGemstone}
              onUpdateGemstoneRef={updateGemstoneReference}
              onRemoveGemstone={removeGemstone}
              fmt={fmt}
            />
          </section>

          {/* 4. Attachments */}
          <section className="ring-section-card">
            <h2 className="ring-section-title">{t.attachmentSection}</h2>
            <p className="ring-section-desc">Các phụ kiện đều hiển thị hiệu ứng 3D trực tiếp trên nhẫn.</p>
            <AttachmentControls3D
              attachmentOptions={attachments}
              selectedAttachments={draft.attachments}
              onToggleAttachment={toggleAttachment}
              fmt={fmt}
            />
          </section>

          {/* 5. Engraving */}
          <section className="ring-section-card">
            <h2 className="ring-section-title">{t.engravingSection}</h2>
            <EngravingControls3D
              draft={draft}
              selectedEngravingKey={selectedEngravingKey}
              onSelectEngraving={setSelectedEngravingKey}
              onUpdateEngraving={updateEngraving}
              onMoveEngravingTransform={moveEngravingTransform}
              onAutoPlaceOuterEngraving={autoPlaceOuterEngraving}
              showSurfaceTextureWarning={previewModel.showSurfaceTextureWarning}
            />
          </section>
        </div>

        {/* Right column: Sticky Interactive 3D Viewport + Advisory Summary */}
        <div className="ring-preview-panel">
          {dragBlocked && (
            <div
              role="alert"
              data-testid="drag-blocked-5mm-banner"
              style={{
                marginBottom: '0.6rem',
                padding: '0.55rem 0.85rem',
                borderRadius: '8px',
                background: '#fef2f2',
                border: '1px solid #ef4444',
                color: '#991b1b',
                fontSize: '0.82rem',
                fontWeight: 600,
              }}
            >
              ⛔ Giữ nguyên vị trí hợp lệ: Khoảng cách tối thiểu giữa đá và đá/khắc mặt ngoài là 5.0 mm!
            </div>
          )}

          <RingCanvas3D
            config={draft}
            selectedGemstoneId={selectedGemstoneId}
            selectedEngravingKey={selectedEngravingKey}
            onSelectGemstone={setSelectedGemstoneId}
            onSelectEngraving={setSelectedEngravingKey}
            onGemstoneMove={moveGemstone}
            onEngravingMove={moveEngravingTransform}
            onDragBlockedChange={setDragBlocked}
            captureSnapshotRef={captureSnapshotRef}
            height={440}
          />

          <div className="ring-summary-box" style={{ marginTop: '1rem' }}>
            <div className="ring-summary-item">
              <span className="ring-summary-label">Chất liệu</span>
              <span className="ring-summary-value">{previewModel.material?.label}</span>
            </div>
            <div className="ring-summary-item">
              <span className="ring-summary-label">Cấu trúc 3D</span>
              <span className="ring-summary-value">{draft.sectorCount} phần · Size {draft.ringSize} ({previewModel.circumferenceMm} mm)</span>
            </div>
            <div className="ring-summary-item">
              <span className="ring-summary-label">Khối lượng tích phân ước tính</span>
              <span className="ring-summary-value">
                <strong>{previewModel.estimatedWeightGrams.toFixed(2)} g</strong>
                {previewModel.excessMaterialCost > 0 && (
                  <span style={{ color: '#b45309', fontSize: '0.78rem', display: 'block' }}>
                    (+{wholeMoney(fmt, previewModel.excessMaterialCost)} vượt định mức 3.0g)
                  </span>
                )}
              </span>
            </div>
            <div className="ring-summary-item">
              <span className="ring-summary-label">Đá quý / Phụ kiện / Khắc</span>
              <span className="ring-summary-value">
                {(draft.gemstones3d || []).length} đá · {(draft.attachments || []).length} phụ kiện · {(draft.engraving?.enabled ? (draft.engraving?.items || []).length : 0) + (draft.engraving?.customImages || []).length} mục khắc
              </span>
            </div>
          </div>

          {firstValidationMsg && (
            <div role="alert" style={{ marginTop: '0.75rem', padding: '0.6rem 0.85rem', borderRadius: '8px', background: '#fef2f2', color: '#991b1b', fontSize: '0.82rem' }}>
              ⚠️ {firstValidationMsg}
            </div>
          )}

          <button
            type="button"
            className="ring-btn-primary"
            style={{ width: '100%', marginTop: '1rem' }}
            disabled={saving || !clientValidation.isValid}
            onClick={handleSaveAndEvaluate}
            data-testid="save-and-evaluate-3d-btn"
          >
            {saving ? t.saving : t.saveAndEvaluate}
          </button>

          {!isAuthenticated && (
            <p style={{ fontSize: '0.78rem', color: '#64748b', textAlign: 'center', marginTop: '0.5rem' }}>
              💡 Khách cần đăng nhập để lưu &amp; thẩm định mẫu 3D.
            </p>
          )}
        </div>
      </div>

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
              <h3 style={{ margin: 0 }}>Bảng quy đổi Size nhẫn tiêu chuẩn VN (6–29)</h3>
              <button type="button" className="ring-btn-secondary" onClick={() => setShowSizeGuideModal(false)}>Đóng</button>
            </div>
            <img
              src="/size-guide/bang-size.jpg"
              alt="Bảng quy đổi size nhẫn"
              style={{ width: '100%', borderRadius: '8px', marginBottom: '0.75rem' }}
            />
            <p style={{ fontSize: '0.85rem', color: '#475569' }}>
              Chu vi nhẫn (mm) = Số Size + 40. Bạn có thể cuộn dây quanh ngón tay để đo chu vi tính bằng milimét và chọn size tương ứng.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
