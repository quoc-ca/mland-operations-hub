import React, { useEffect, useState } from 'react';

const CRAFTABLE_TIERS = ['EASY', 'MEDIUM', 'HARD', 'VERY_HARD'];

export function ManagerTierMappingPanel({
  tierMappings = [],
  publishedPackages = [],
  loading = false,
  saving = false,
  error = null,
  notice = null,
  onSave,
  lang = 'vi',
}) {
  const [editing, setEditing] = useState(false);
  const [showConfirmPopup, setShowConfirmPopup] = useState(false);
  const [draftMap, setDraftMap] = useState({});
  const [validationError, setValidationError] = useState(null);

  useEffect(() => {
    const next = {};
    for (const tier of CRAFTABLE_TIERS) {
      const found = tierMappings.find((m) => m.difficultyLevel === tier);
      next[tier] = found?.packageReference || '';
    }
    setDraftMap(next);
  }, [tierMappings]);

  const selectablePackages = publishedPackages.filter(
    (p) => !p.status || p.status === 'PUBLISHED'
  );

  const getPkgRef = (p) => String(p.packageReference || p.code || p.packageId || p.id || '');
  const getPkgLabel = (p) => p.name || getPkgRef(p);

  const handleSave = async () => {
    const missing = CRAFTABLE_TIERS.filter((t) => !draftMap[t]);
    if (missing.length > 0) {
      setValidationError(
        lang === 'en'
          ? 'All 4 craftable tiers (EASY, MEDIUM, HARD, VERY_HARD) must be mapped to a published package.'
          : 'Bắt buộc chọn đủ gói workshop cho cả 4 mức độ (EASY, MEDIUM, HARD, VERY_HARD).'
      );
      return;
    }
    setValidationError(null);
    const payload = CRAFTABLE_TIERS.map((tier) => ({
      difficultyLevel: tier,
      packageReference: draftMap[tier],
    }));
    const ok = await onSave(payload);
    if (ok) {
      setEditing(false);
    }
  };

  return (
    <section className="mgr-tier-panel" data-testid="tier-recommendation-panel">
      <div className="mgr-tier-panel-head">
        <div>
          <h2 className="mgr-tier-panel-title">
            {lang === 'en'
              ? 'Difficulty-Tier Workshop Recommendation Mapping'
              : 'Phân bổ gói Workshop đề xuất theo độ khó'}
          </h2>
          <p className="mgr-tier-panel-desc">
            {lang === 'en'
              ? 'Map each craftable tier (EASY, MEDIUM, HARD, VERY_HARD) 1-to-1 to a published workshop package. TOO_RISKY is fixed to custom consultation.'
              : 'Ánh xạ 1-1 mỗi mức độ khó (EASY, MEDIUM, HARD, VERY_HARD) tới 1 gói workshop đã xuất bản. Mức TOO_RISKY luôn chuyển tư vấn thiết kế riêng.'}
          </p>
        </div>
        {!editing && (
          <button
            type="button"
            className="ring-btn-primary"
            style={{ width: 'auto' }}
            data-testid="tier-edit-btn"
            disabled={loading || saving}
            onClick={() => setShowConfirmPopup(true)}
          >
            {lang === 'en' ? 'Edit mappings' : 'Chỉnh sửa phân bổ'}
          </button>
        )}
      </div>

      {showConfirmPopup && (
        <div
          role="dialog"
          aria-modal="true"
          data-testid="tier-alignment-popup"
          className="mgr-tier-popup"
        >
          <strong>
            {lang === 'en'
              ? 'Confirm alignment with other Managers'
              : 'Xác nhận đã thống nhất với các Quản lý khác'}
          </strong>
          <p style={{ margin: 0 }}>
            {lang === 'en'
              ? 'Changing tier mappings immediately affects workshop recommendations for all saved customer designs. Please confirm you have aligned with other Managers.'
              : 'Thay đổi phân bổ gói sẽ áp dụng ngay cho toàn bộ thiết kế của khách hàng. Vui lòng xác nhận bạn đã trao đổi và thống nhất với các Quản lý khác.'}
          </p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="ring-btn-primary"
              style={{ width: 'auto' }}
              data-testid="tier-alignment-confirm-btn"
              onClick={() => {
                setShowConfirmPopup(false);
                setEditing(true);
              }}
            >
              {lang === 'en' ? 'Confirm & Edit' : 'Xác nhận & Sửa'}
            </button>
            <button
              type="button"
              className="ring-btn-secondary"
              style={{ width: 'auto' }}
              onClick={() => setShowConfirmPopup(false)}
            >
              {lang === 'en' ? 'Cancel' : 'Hủy'}
            </button>
          </div>
        </div>
      )}

      {notice && (
        <div role="status" className="mgr-notice-banner">
          {lang === 'en' ? 'Tier mappings updated.' : 'Đã cập nhật phân bổ gói workshop theo độ khó.'}
        </div>
      )}

      {(error || validationError) && (
        <div role="alert" className="ring-error-card">
          {validationError || error?.message || 'Error'}
        </div>
      )}

      <div className="mgr-tier-grid">
        {CRAFTABLE_TIERS.map((tier) => {
          const current = tierMappings.find((m) => m.difficultyLevel === tier);
          return (
            <div key={tier} data-testid={`tier-card-${tier}`} className="mgr-tier-card">
              <div className="mgr-tier-card-title">{tier}</div>
              {editing ? (
                <select
                  aria-label={tier}
                  data-testid={`tier-select-${tier}`}
                  value={draftMap[tier] || ''}
                  onChange={(e) => setDraftMap((prev) => ({ ...prev, [tier]: e.target.value }))}
                  className="mgr-input"
                >
                  <option value="">
                    {lang === 'en' ? '-- Select package --' : '-- Chọn gói workshop --'}
                  </option>
                  {selectablePackages.map((pkg) => {
                    const ref = getPkgRef(pkg);
                    return (
                      <option key={ref} value={ref}>
                        {getPkgLabel(pkg)} ({ref})
                      </option>
                    );
                  })}
                </select>
              ) : (
                <div className="mgr-tier-card-value">
                  {current?.packageName || current?.packageReference || (lang === 'en' ? 'Not mapped' : 'Chưa gán')}
                </div>
              )}
              {current?.stalePackageWarning && (
                <div className="mgr-tier-stale" data-testid={`tier-stale-${tier}`}>
                  {lang === 'en' ? 'Stale: package unpublished' : 'Cảnh báo: Gói đã ngừng phát hành'}
                </div>
              )}
            </div>
          );
        })}

        <div className="mgr-tier-card-risky">
          <div className="mgr-tier-card-risky-title">TOO_RISKY</div>
          <div className="mgr-tier-card-risky-desc">
            {lang === 'en' ? 'Fixed: Custom consultation only' : 'Cố định: Tư vấn thiết kế riêng'}
          </div>
        </div>
      </div>

      {editing && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="ring-btn-primary"
            style={{ width: 'auto' }}
            data-testid="tier-save-btn"
            disabled={saving}
            onClick={handleSave}
          >
            {lang === 'en' ? 'Save mappings' : 'Lưu phân bổ'}
          </button>
          <button
            type="button"
            className="ring-btn-secondary"
            style={{ width: 'auto' }}
            disabled={saving}
            onClick={() => {
              setEditing(false);
              setValidationError(null);
            }}
          >
            {lang === 'en' ? 'Cancel' : 'Hủy'}
          </button>
        </div>
      )}
    </section>
  );
}
