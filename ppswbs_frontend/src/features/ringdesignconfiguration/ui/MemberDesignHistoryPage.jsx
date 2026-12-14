import React, { useEffect, useState } from 'react';
import ProtectedMediaImg from '../../../shared/ui/ProtectedMediaImg';
import { useNavigate, useSearchParams } from 'react-router';
import { useWorkshopRingDesignApi, getStoredGuestSession } from '../api/useWorkshopRingDesignApi';
import { useDesignReviewApi } from '../../designreview/api/useDesignReviewApi';
import { useWorkshopDesignCommand } from '../application/useWorkshopDesignCommand';
import { useAuth } from '../../../shared/auth/AuthProvider';
import {
  isEmailNotVerifiedError,
  useEmailVerificationGate,
} from '../../accountmanagement';
import { useLanguage, useT, useFormat } from '../../../shared/i18n/I18nProvider';
import { MATERIAL_PALETTES, SHAPE_STROKES, getDifficultyMeta, materialLabel, shapeLabel as resolveShapeLabel } from '../domain/designPreview';
import { wholeMoney } from '../domain/designFormat';
import { messages } from '../messages';
import '../ring-design.css';

const ITEMS_PER_PAGE = 5;

function formatDayMonth(isoOrDate) {
  if (!isoOrDate) return 'Na/Na';
  const date = new Date(isoOrDate);
  if (Number.isNaN(date.getTime())) return 'Na/Na';
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}`;
}

function matchesDayMonthFilter(isoOrDate, rawQuery) {
  const q = (rawQuery || '').trim().toLowerCase();
  if (!q) return true;
  const formatted = formatDayMonth(isoOrDate).toLowerCase();
  if (formatted.includes(q)) return true;
  if (!isoOrDate) return false;
  const date = new Date(isoOrDate);
  if (Number.isNaN(date.getTime())) return false;
  const unpadded = `${date.getDate()}/${date.getMonth() + 1}`;
  return unpadded.includes(q);
}

export default function MemberDesignHistoryPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const ringApi = useWorkshopRingDesignApi();
  const designReviewApi = useDesignReviewApi();
  const { status, userId } = useAuth();
  const isAuthenticated = status === 'signed-in' || Boolean(userId);
  const { ensureVerifiedEmail, openVerificationRequiredNotice } = useEmailVerificationGate();
  const { language } = useLanguage();
  const lang = language === 'en' ? 'en' : 'vi';
  const tFn = useT(messages);
  const t = Object.assign((k, p) => tFn(k, p), messages[lang]);
  const fmt = useFormat();

  const activeTab = searchParams.get('tab') === 'custom' ? 'custom' : 'workshop';

  const [designs, setDesigns] = useState([]);
  const [customRequests, setCustomRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lookupCode, setLookupCode] = useState('');
  const [lookupError, setLookupError] = useState('');
  const [dateFilter, setDateFilter] = useState('');

  // Pagination states
  const [workshopPage, setWorkshopPage] = useState(1);
  const [customPage, setCustomPage] = useState(1);

  // Soft delete state
  const [designToDelete, setDesignToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(null);
  const [includeArchived, setIncludeArchived] = useState(false);
  const { executeArchive, executeRestore } = useWorkshopDesignCommand(isAuthenticated);

  useEffect(() => {
    let active = true;
      async function loadData(silent = false) {
        if (!silent) setLoading(true);
        setError(null);
        try {
          if (activeTab === 'workshop') {
            const guestSession = getStoredGuestSession();
            const list = await ringApi.listMyDesigns(guestSession, isAuthenticated, includeArchived);
            if (active) {
              setDesigns(Array.isArray(list) ? list : []);
            }
          } else {
            // Tab Custom Design Requests
            if (isAuthenticated) {
              const list = await designReviewApi.getMyDesignRequests();
              if (active) {
                setCustomRequests(Array.isArray(list) ? list : []);
              }
            }
          }
        } catch (err) {
            if (active && !silent) {
              setError(err.message || 'Không thể tải lịch sử thiết kế.');
            }
          } finally {
            if (active && !silent) setLoading(false);
          }
        }
        loadData();

        // Polling every 4s and sync on focus/visibility change
        const interval = setInterval(() => {
          if (document.visibilityState === 'visible') {
            loadData(true);
          }
        }, 4000);

        const handleFocus = () => loadData(true);
        const handleVisibility = () => {
          if (document.visibilityState === 'visible') loadData(true);
        };

        window.addEventListener('focus', handleFocus);
        document.addEventListener('visibilitychange', handleVisibility);

        return () => {
          active = false;
          clearInterval(interval);
          window.removeEventListener('focus', handleFocus);
          document.removeEventListener('visibilitychange', handleVisibility);
        };
      }, [ringApi, designReviewApi, isAuthenticated, activeTab, includeArchived]);

  const filteredDesigns = designs.filter((d) => matchesDayMonthFilter(d.createdAt, dateFilter));

  const totalWorkshopPages = Math.max(1, Math.ceil(filteredDesigns.length / ITEMS_PER_PAGE));
  const totalCustomPages = Math.max(1, Math.ceil(customRequests.length / ITEMS_PER_PAGE));

  useEffect(() => {
    if (workshopPage > totalWorkshopPages) {
      setWorkshopPage(totalWorkshopPages);
    }
  }, [filteredDesigns.length, totalWorkshopPages, workshopPage]);

  useEffect(() => {
    if (customPage > totalCustomPages) {
      setCustomPage(totalCustomPages);
    }
  }, [customRequests.length, totalCustomPages, customPage]);

  const paginatedDesigns = filteredDesigns.slice(
    (workshopPage - 1) * ITEMS_PER_PAGE,
    workshopPage * ITEMS_PER_PAGE
  );

  const paginatedCustomRequests = customRequests.slice(
    (customPage - 1) * ITEMS_PER_PAGE,
    customPage * ITEMS_PER_PAGE
  );

  const handleTabChange = (newTab) => {
    setSearchParams(newTab === 'custom' ? { tab: 'custom' } : {});
  };

  const handleLookupSubmit = (e) => {
    e.preventDefault();
    const code = lookupCode.trim();
    if (!code) {
      setLookupError('Vui lòng nhập mã yêu cầu thiết kế để tra cứu.');
      return;
    }
    setLookupError('');
    navigate(`/design-requests/${encodeURIComponent(code)}`);
  };

  const handleConfirmDelete = async () => {
    if (!designToDelete) return;
    if (isAuthenticated) {
      const verified = await ensureVerifiedEmail({ role: 'MEMBER' });
      if (!verified) return;
    }
    setDeleting(true);
    setDeleteError(null);
    try {
      await executeArchive(designToDelete.designId, designToDelete.designVersion);
      setDesigns((prev) => prev.filter((d) => d.designId !== designToDelete.designId));
      setDesignToDelete(null);
    } catch (err) {
      if (isEmailNotVerifiedError(err)) {
        setDesignToDelete(null);
        openVerificationRequiredNotice();
        return;
      }
      setDeleteError(err?.message || (lang === 'en' ? 'Failed to delete design.' : 'Không thể xóa mẫu thiết kế.'));
    } finally {
      setDeleting(false);
    }
  };

  const handleRestoreDesign = async (design) => {
    if (isAuthenticated) {
      const verified = await ensureVerifiedEmail({ role: 'MEMBER' });
      if (!verified) return;
    }
    try {
      await executeRestore(design.designId, design.designVersion);
      setDesigns((prev) =>
        prev.map((d) => (d.designId === design.designId ? { ...d, status: 'SAVED' } : d))
      );
    } catch (err) {
      if (isEmailNotVerifiedError(err)) {
        openVerificationRequiredNotice();
        return;
      }
      setError(err?.message || (lang === 'en' ? 'Failed to restore design.' : 'Không thể khôi phục mẫu thiết kế.'));
    }
  };

  const getReviewStatusBadge = (reviewStatus) => {
    switch (reviewStatus) {
      case 'ACCEPTED':
        return {
          label: 'Đã được chấp thuận',
          className: 'ring-status-badge active',
          cardStyle: {
            borderColor: '#86efac',
            borderLeft: '4px solid #16a34a',
            backgroundColor: '#f0fdf4',
          },
        };
      case 'REJECTED':
        return {
          label: 'Đã từ chối',
          className: 'ring-status-badge archived',
          cardStyle: {
            borderColor: '#fca5a5',
            borderLeft: '4px solid #dc2626',
            backgroundColor: '#fef2f2',
          },
        };
      case 'CLARIFICATION_REQUIRED':
        return {
          label: 'Cần làm rõ thêm',
          className: 'ring-status-badge draft',
          cardStyle: {
            borderColor: '#fde68a',
            borderLeft: '4px solid #d97706',
            backgroundColor: '#fffbeb',
          },
        };
      case 'NEED_REVIEW':
      default:
        return {
          label: 'Đang đợi phản hồi của nhân viên',
          className: 'ring-status-badge validated',
          cardStyle: {
            borderColor: '#bfdbfe',
            borderLeft: '4px solid #2563eb',
            backgroundColor: '#eff6ff',
          },
        };
    }
  };

  const renderPagination = (currentPage, totalPages, totalItems, onPageChange, testPrefix) => {
    if (totalItems === 0) return null;
    const startIdx = (currentPage - 1) * ITEMS_PER_PAGE + 1;
    const endIdx = Math.min(currentPage * ITEMS_PER_PAGE, totalItems);

    return (
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginTop: '1.5rem',
          padding: '0.85rem 0',
          borderTop: '1px solid #e2e8f0',
          flexWrap: 'wrap',
          gap: '0.75rem',
        }}
        data-testid={`${testPrefix}-pagination`}
      >
        <div style={{ fontSize: '0.875rem', color: '#64748b' }} data-testid={`${testPrefix}-pagination-info`}>
          {lang === 'en'
            ? `Showing ${startIdx}–${endIdx} of ${totalItems} items`
            : `Hiển thị ${startIdx}–${endIdx} trên tổng số ${totalItems} mục`}
        </div>

        <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => onPageChange(currentPage - 1)}
            style={{
              padding: '0.4rem 0.75rem',
              borderRadius: '6px',
              border: '1px solid #cbd5e1',
              background: currentPage <= 1 ? '#f8fafc' : '#ffffff',
              color: currentPage <= 1 ? '#94a3b8' : '#334155',
              cursor: currentPage <= 1 ? 'not-allowed' : 'pointer',
              fontSize: '0.85rem',
              fontWeight: 500,
            }}
            data-testid={`${testPrefix}-pagination-prev`}
          >
            ‹ {lang === 'en' ? 'Previous' : 'Trước'}
          </button>

          {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => onPageChange(p)}
              style={{
                minWidth: '34px',
                height: '34px',
                padding: '0 0.5rem',
                borderRadius: '6px',
                border: p === currentPage ? '1px solid #b45309' : '1px solid #cbd5e1',
                background: p === currentPage ? '#b45309' : '#ffffff',
                color: p === currentPage ? '#ffffff' : '#334155',
                fontWeight: p === currentPage ? 700 : 500,
                fontSize: '0.85rem',
                cursor: 'pointer',
              }}
              data-testid={`${testPrefix}-pagination-page-${p}`}
            >
              {p}
            </button>
          ))}

          <button
            type="button"
            disabled={currentPage >= totalPages}
            onClick={() => onPageChange(currentPage + 1)}
            style={{
              padding: '0.4rem 0.75rem',
              borderRadius: '6px',
              border: '1px solid #cbd5e1',
              background: currentPage >= totalPages ? '#f8fafc' : '#ffffff',
              color: currentPage >= totalPages ? '#94a3b8' : '#334155',
              cursor: currentPage >= totalPages ? 'not-allowed' : 'pointer',
              fontSize: '0.85rem',
              fontWeight: 500,
            }}
            data-testid={`${testPrefix}-pagination-next`}
          >
            {lang === 'en' ? 'Next' : 'Sau'} ›
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="ring-design-container" data-testid="member-design-history-page">
      <div className="ring-design-header">
        <h1 className="ring-design-title">{t.memberHistoryTitle}</h1>
        <p className="ring-design-subtitle">{t.memberHistorySubtitle}</p>
      </div>

      {/* Top Filter / Lookup Bar */}
      <div
        className="ring-section-card"
        style={{
          marginBottom: '1.5rem',
          padding: '1.25rem',
          backgroundColor: '#f8fafc',
          border: '1px solid #e2e8f0',
        }}
      >
        {activeTab === 'workshop' ? (
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <label
              htmlFor="design-date-filter-input"
              style={{ fontWeight: 600, fontSize: '0.9rem', color: '#1e293b', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
            >
              <span className="material-symbols-outlined" aria-hidden="true" style={{ fontSize: 18 }}>
                calendar_month
              </span>
              <span>Lọc mẫu theo ngày/tháng:</span>
            </label>
            <input
              id="design-date-filter-input"
              type="text"
              value={dateFilter}
              onChange={(e) => {
                setDateFilter(e.target.value);
                setWorkshopPage(1);
              }}
              placeholder="Nhập ngày/tháng (VD: 14/12 hoặc 12)"
              data-testid="design-date-filter-input"
              style={{
                flex: '1',
                minWidth: '220px',
                padding: '0.5rem 0.75rem',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                fontSize: '0.9rem',
              }}
            />
            {dateFilter && (
              <button
                type="button"
                className="ring-btn-secondary"
                style={{ padding: '0.5rem 1rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                data-testid="clear-design-date-filter-btn"
                onClick={() => {
                  setDateFilter('');
                  setWorkshopPage(1);
                }}
              >
                <span className="material-symbols-outlined" aria-hidden="true" style={{ fontSize: 16 }}>
                  close
                </span>
                <span>Xóa lọc</span>
              </button>
            )}
          </div>
        ) : (
          <>
            <form onSubmit={handleLookupSubmit} style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
              <label
                htmlFor="quick-lookup-input"
                style={{ fontWeight: 600, fontSize: '0.9rem', color: '#1e293b', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
              >
                <span className="material-symbols-outlined" aria-hidden="true" style={{ fontSize: 18 }}>
                  search
                </span>
                <span>Tra cứu nhanh yêu cầu custom bằng mã:</span>
              </label>
              <input
                id="quick-lookup-input"
                type="text"
                value={lookupCode}
                onChange={(e) => {
                  setLookupCode(e.target.value);
                  if (lookupError) setLookupError('');
                }}
                placeholder="Nhập mã yêu cầu (VD: REQ-... hoặc DR-...)"
                style={{
                  flex: '1',
                  minWidth: '220px',
                  padding: '0.5rem 0.75rem',
                  borderRadius: '6px',
                  border: '1px solid #cbd5e1',
                  fontSize: '0.9rem',
                }}
              />
              <button type="submit" className="ring-btn-secondary" style={{ padding: '0.5rem 1rem' }}>
                Tra cứu
              </button>
            </form>
            {lookupError && <div style={{ color: '#dc2626', fontSize: '0.85rem', marginTop: '0.5rem' }}>{lookupError}</div>}
          </>
        )}
      </div>

      {/* Tabs */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          borderBottom: '2px solid #e2e8f0',
          marginBottom: '1.5rem',
        }}
      >
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button
            type="button"
            onClick={() => handleTabChange('workshop')}
            style={{
              padding: '0.75rem 1.25rem',
              fontWeight: 600,
              fontSize: '1rem',
              border: 'none',
              background: 'none',
              cursor: 'pointer',
              borderBottom: activeTab === 'workshop' ? '3px solid #b45309' : '3px solid transparent',
              color: activeTab === 'workshop' ? '#b45309' : '#64748b',
              marginBottom: '-2px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
            }}
          >
            <span className="material-symbols-outlined" aria-hidden="true" style={{ fontSize: 18 }}>
              diamond
            </span>
            <span>{t['history.tabWorkshop'] || 'Mẫu nhẫn đã lưu'}</span>
          </button>
          <button
            type="button"
            onClick={() => handleTabChange('custom')}
            style={{
              padding: '0.75rem 1.25rem',
              fontWeight: 600,
              fontSize: '1rem',
              border: 'none',
              background: 'none',
              cursor: 'pointer',
              borderBottom: activeTab === 'custom' ? '3px solid #b45309' : '3px solid transparent',
              color: activeTab === 'custom' ? '#b45309' : '#64748b',
              marginBottom: '-2px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
            }}
          >
            <span className="material-symbols-outlined" aria-hidden="true" style={{ fontSize: 18 }}>
              edit_note
            </span>
            <span>Yêu cầu thiết kế</span>
          </button>
        </div>

        {activeTab === 'workshop' && (
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.85rem', color: '#475569', cursor: 'pointer', paddingRight: '0.5rem' }}>
            <input
              type="checkbox"
              checked={includeArchived}
              onChange={(e) => setIncludeArchived(e.target.checked)}
              data-testid="toggle-include-archived"
            />
            <span>{t.showArchivedDesigns}</span>
          </label>
        )}
      </div>

      {loading && (
        <div style={{ textAlign: 'center', padding: '3rem', color: '#64748b' }}>
          Đang tải dữ liệu thiết kế...
        </div>
      )}

      {error && (
        <div className="ring-error-card" role="alert">
          {error}
        </div>
      )}

      {/* Tab 1: Workshop Ring Designs */}
      {activeTab === 'workshop' && (
        <>
          {!loading && !error && designs.length === 0 && (
            <div style={{ textAlign: 'center', padding: '3rem', color: '#64748b' }}>
              <p>{t.noDesignsYet}</p>
              <button
                type="button"
                className="ring-btn-primary"
                style={{ width: 'auto', marginTop: '1rem' }}
                onClick={() => navigate('/design/rings/configure')}
              >
                {t.createFirstDesign}
              </button>
            </div>
          )}

          {!loading && !error && designs.length > 0 && filteredDesigns.length === 0 && (
            <div style={{ textAlign: 'center', padding: '2.5rem', color: '#64748b' }}>
              <p>Không tìm thấy mẫu nhẫn nào khớp với ngày/tháng &ldquo;{dateFilter}&rdquo;.</p>
              <button
                type="button"
                className="ring-btn-secondary"
                style={{ marginTop: '0.5rem' }}
                onClick={() => {
                  setDateFilter('');
                  setWorkshopPage(1);
                }}
              >
                Xóa bộ lọc
              </button>
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            {paginatedDesigns.map((d) => {
              const snapshot = d.componentSnapshot || {};
              const is3d = snapshot.renderMode === '3D';
              const matLabel = materialLabel(snapshot.materialReference, t) || snapshot.materialReference || '—';
              const shapeLabel = is3d
                ? t('history.shape3d', { count: snapshot.sectorCount || snapshot.sectors?.length || 1 })
                : (resolveShapeLabel(snapshot.shapeReference, t) || snapshot.shapeReference || '—');
              const sizeVal = snapshot.ringSize || '8';
              const rawDifficulty = d.evaluation?.difficultyScore ?? d.difficultyScore;
              const diffMeta = rawDifficulty != null ? getDifficultyMeta(rawDifficulty, t) : null;
              const gemCount = (snapshot.components || []).reduce((sum, c) => sum + (Number(c.quantity) || 1), 0);

              return (
                <div
                  key={d.designId}
                  className="ring-section-card"
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '1.25rem',
                    minHeight: '88px',
                    boxSizing: 'border-box',
                    padding: '1.25rem',
                    cursor: 'pointer',
                    transition: 'background-color 0.15s ease',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = '#f8fafc';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = '#ffffff';
                  }}
                  onClick={() => navigate(`/design/rings/${encodeURIComponent(d.designId)}`)}
                  data-testid={`design-item-${d.designId}`}
                >
                  {is3d && snapshot.previewImageUrl && (
                    <ProtectedMediaImg
                      src={snapshot.previewImageUrl}
                      alt={`3D ${d.designId}`}
                      style={{ width: '64px', height: '48px', borderRadius: '8px', objectFit: 'cover', flexShrink: 0, border: '1px solid #cbd5e1', background: '#0f172a' }}
                    />
                  )}
                  <div style={{ flex: '1 1 260px', minWidth: 0, overflow: 'hidden' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.35rem', flexWrap: 'wrap' }}>
                      <span style={{ fontWeight: 700, fontSize: '1.1rem', color: '#0f172a' }}>
                        {`${is3d ? 'Mẫu nhẫn 3D' : 'Mẫu nhẫn 2D'} - ${formatDayMonth(d.createdAt)}`}
                      </span>
                      {is3d && (
                        <span style={{ padding: '0.15rem 0.5rem', borderRadius: '999px', background: '#0f172a', color: '#fbbf24', fontSize: '0.72rem', fontWeight: 700 }}>
                          {shapeLabel}
                        </span>
                      )}
                      <span className={`ring-status-badge ${d.status?.toLowerCase()}`}>{t[`status.${d.status}`] || t[d.status] || d.status}</span>
                      <span style={{ fontSize: '0.85rem', color: '#64748b' }}>
                        {t.versionLabel} {d.designVersion}
                      </span>
                    </div>
                    <div
                      style={{
                        fontSize: '0.9rem',
                        color: '#64748b',
                        lineHeight: '1.4',
                        maxHeight: '2.8em',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        wordBreak: 'break-word',
                      }}
                      title={`${t('history.package')}: ${d.packageReference} · ${t.materialSummary}: ${matLabel} · ${t('history.shape')}: ${shapeLabel} · ${t.sizeSummary}: ${sizeVal}${gemCount > 0 ? ` · ${t('history.gems')}: ${t('stoneCount', { count: gemCount })}` : ''}`}
                    >
                      {t('history.package')}: <strong>{d.packageReference}</strong> · {t.materialSummary}: <strong>{matLabel}</strong> · {t('history.shape')}: <strong>{shapeLabel}</strong> · {t.sizeSummary}: <strong>{sizeVal}</strong>
                      {gemCount > 0 && <span> · {t('history.gems')}: <strong>{t('stoneCount', { count: gemCount })}</strong></span>}
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap', flex: '0 1 auto', maxWidth: '100%' }}>
                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                      <div style={{ fontSize: '0.8rem', color: '#64748b', marginBottom: '0.2rem' }}>
                        {t('models.estimatedDifficulty') || 'Độ khó ước tính'}
                      </div>
                      {diffMeta ? (
                        <span
                          data-testid={`design-difficulty-${d.designId}`}
                          style={{
                            display: 'inline-block',
                            padding: '0.2rem 0.65rem',
                            borderRadius: '999px',
                            backgroundColor: diffMeta.badgeBg,
                            color: diffMeta.badgeColor,
                            fontSize: '0.85rem',
                            fontWeight: 700,
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {diffMeta.label} ({diffMeta.score})
                        </span>
                      ) : (
                        <span style={{ fontSize: '0.9rem', fontWeight: 600, color: '#64748b' }}>
                          {lang === 'en' ? 'Not available' : 'Chưa có'}
                        </span>
                      )}
                    </div>

                    <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="ring-btn-secondary"
                        style={{ whiteSpace: 'nowrap', flexShrink: 0, display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(
                            `/design/rings/${is3d ? 'configure-3d' : 'configure'}?mode=EDIT&designId=${encodeURIComponent(
                              d.designId
                            )}`
                          );
                        }}
                      >
                        <span className="material-symbols-outlined" aria-hidden="true" style={{ fontSize: 16 }}>
                          edit
                        </span>
                        <span>{lang === 'en' ? 'Edit' : 'Chỉnh sửa'}</span>
                      </button>
                      <button
                        type="button"
                        className="ring-btn-secondary"
                        style={{ whiteSpace: 'nowrap', flexShrink: 0, color: '#0284c7', borderColor: '#bae6fd', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/design-requests/new?designReference=${encodeURIComponent(d.designId)}`);
                        }}
                        data-testid={`craft-request-btn-${d.designId}`}
                        title={lang === 'en' ? 'Request custom crafting' : 'Gửi yêu cầu thiết kế từ mẫu này'}
                      >
                        <span className="material-symbols-outlined" aria-hidden="true" style={{ fontSize: 16 }}>
                          design_services
                        </span>
                        <span>{lang === 'en' ? 'Craft' : 'Yêu cầu thiết kế'}</span>
                      </button>
                      {d.status === 'ARCHIVED' ? (
                        <button
                          type="button"
                          style={{
                            background: '#16a34a',
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: '6px',
                            padding: '0.45rem 0.85rem',
                            fontSize: '0.85rem',
                            fontWeight: 600,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            whiteSpace: 'nowrap',
                            flexShrink: 0,
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRestoreDesign(d);
                          }}
                          data-testid={`restore-design-btn-${d.designId}`}
                          title={lang === 'en' ? 'Restore design' : 'Khôi phục thiết kế'}
                        >
                          <span className="material-symbols-outlined" aria-hidden="true" style={{ fontSize: 16 }}>
                            restore
                          </span>
                          <span>{t.restoreDesign}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          style={{
                            background: '#dc2626',
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: '6px',
                            padding: '0.45rem 0.85rem',
                            fontSize: '0.85rem',
                            fontWeight: 600,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            whiteSpace: 'nowrap',
                            flexShrink: 0,
                            transition: 'background 0.15s ease',
                          }}
                          onMouseEnter={(e) => (e.currentTarget.style.background = '#b91c1c')}
                          onMouseLeave={(e) => (e.currentTarget.style.background = '#dc2626')}
                          onClick={(e) => {
                            e.stopPropagation();
                            setDesignToDelete(d);
                          }}
                          data-testid={`delete-design-btn-${d.designId}`}
                          title={lang === 'en' ? 'Delete design' : 'Xóa thiết kế'}
                        >
                          <span className="material-symbols-outlined" aria-hidden="true" style={{ fontSize: 16 }}>
                            delete
                          </span>
                          <span>{lang === 'en' ? 'Delete' : 'Xóa'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {renderPagination(workshopPage, totalWorkshopPages, filteredDesigns.length, setWorkshopPage, 'workshop')}
        </>
      )}

      {/* Tab 2: Custom Design Requests */}
      {activeTab === 'custom' && (
        <>
          {!loading && !error && customRequests.length === 0 && (
            <div style={{ textAlign: 'center', padding: '3rem', color: '#64748b' }}>
              <p>Bạn chưa gửi yêu cầu thiết kế tùy chỉnh nào.</p>
              <button
                type="button"
                className="ring-btn-primary"
                style={{ width: 'auto', marginTop: '1rem' }}
                onClick={() => navigate('/design-requests/new')}
              >
                Tạo yêu cầu thiết kế mới
              </button>
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {paginatedCustomRequests.map((req) => {
              const statusInfo = getReviewStatusBadge(req.reviewStatus);
              const marker = '--- [Phản hồi làm rõ từ khách hàng] ---';
              const rawDesc = req.description || '';
              const shortDesc = (rawDesc.includes(marker) ? rawDesc.split(marker)[0] : rawDesc).trim();
              return (
                <div
                  key={req.id}
                  className="ring-section-card"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.65rem',
                    boxSizing: 'border-box',
                    padding: '1.1rem 1.25rem',
                    ...statusInfo.cardStyle,
                  }}
                  data-testid={`custom-req-item-${req.id}`}
                >
                  {/* Div 1: ID design request + status */}
                  <div
                    data-testid={`custom-req-header-${req.id}`}
                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                      <span style={{ fontWeight: 700, fontSize: '1.08rem', color: '#0f172a' }}>
                        {req.requestReference || req.id}
                      </span>
                      <span className={statusInfo.className}>
                        {statusInfo.label}
                      </span>
                    </div>
                    {req.decisionExplanation && (
                      <span style={{ fontSize: '0.82rem', color: '#0369a1', fontWeight: 500 }}>
                        (Đã có phản hồi)
                      </span>
                    )}
                  </div>

                  {/* Div 2: Nội dung mô tả bản rút gọn */}
                  <div data-testid={`custom-req-desc-${req.id}`} style={{ minWidth: 0 }}>
                    {shortDesc ? (
                      <p
                        style={{
                          margin: 0,
                          fontSize: '0.9rem',
                          color: '#334155',
                          lineHeight: '1.45',
                          maxHeight: '2.9em',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          display: '-webkit-box',
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: 'vertical',
                          wordBreak: 'break-word',
                        }}
                      >
                        {shortDesc}
                      </p>
                    ) : (
                      <p style={{ margin: 0, fontSize: '0.85rem', color: '#64748b', fontStyle: 'italic' }}>
                        Không có mô tả văn bản.
                      </p>
                    )}
                  </div>

                  {/* Div 3: Nút chi tiết */}
                  <div
                    data-testid={`custom-req-actions-${req.id}`}
                    style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center' }}
                  >
                    <button
                      type="button"
                      className="ring-btn-secondary"
                      style={{ whiteSpace: 'nowrap' }}
                      onClick={() => navigate(`/design-requests/${encodeURIComponent(req.id)}`)}
                    >
                      Xem chi tiết →
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {renderPagination(customPage, totalCustomPages, customRequests.length, setCustomPage, 'custom')}
        </>
      )}

      {/* Soft Delete Warning Modal Dialog */}
      {designToDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-dialog-title"
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(3px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
            padding: '1rem',
          }}
          data-testid="delete-confirm-modal"
        >
          <div
            style={{
              background: '#ffffff',
              borderRadius: '12px',
              maxWidth: '460px',
              width: '100%',
              padding: '1.75rem',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2), 0 10px 10px -5px rgba(0, 0, 0, 0.08)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
              <div
                style={{
                  width: '42px',
                  height: '42px',
                  borderRadius: '50%',
                  backgroundColor: '#fee2e2',
                  color: '#dc2626',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '1.35rem',
                  flexShrink: 0,
                }}
              >
                🗑️
              </div>
              <h3 id="delete-dialog-title" style={{ margin: 0, fontSize: '1.15rem', fontWeight: 700, color: '#1e293b' }}>
                {lang === 'en' ? 'Confirm Design Deletion' : 'Xác nhận xóa mẫu thiết kế'}
              </h3>
            </div>

            <p style={{ fontSize: '0.925rem', color: '#475569', lineHeight: 1.5, margin: '0 0 1.25rem 0' }}>
              {lang === 'en'
                ? `Warning: Design ${designToDelete.designId} will be permanently removed from your list and cannot be undone. Are you sure you want to proceed?`
                : `Cảnh báo: Mẫu thiết kế ${designToDelete.designId} của bạn sẽ bị xóa vĩnh viễn khỏi danh sách và không thể hoàn tác. Bạn có chắc chắn muốn xóa không?`}
            </p>

            {deleteError && (
              <div style={{ color: '#dc2626', fontSize: '0.875rem', marginBottom: '1rem', fontWeight: 500 }}>
                {deleteError}
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
              <button
                type="button"
                onClick={() => {
                  setDesignToDelete(null);
                  setDeleteError(null);
                }}
                disabled={deleting}
                style={{
                  padding: '0.5rem 1.1rem',
                  borderRadius: '6px',
                  border: '1px solid #cbd5e1',
                  background: '#ffffff',
                  color: '#475569',
                  fontWeight: 600,
                  fontSize: '0.875rem',
                  cursor: 'pointer',
                }}
                data-testid="cancel-delete-btn"
              >
                {lang === 'en' ? 'Cancel' : 'Hủy'}
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleting}
                style={{
                  padding: '0.5rem 1.1rem',
                  borderRadius: '6px',
                  border: 'none',
                  background: '#dc2626',
                  color: '#ffffff',
                  fontWeight: 600,
                  fontSize: '0.875rem',
                  cursor: deleting ? 'not-allowed' : 'pointer',
                  opacity: deleting ? 0.7 : 1,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                }}
                data-testid="confirm-delete-btn"
              >
                <span>🗑️</span>
                <span>{deleting ? (lang === 'en' ? 'Deleting...' : 'Đang xóa...') : (lang === 'en' ? 'Delete Permanently' : 'Đồng ý xóa')}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
