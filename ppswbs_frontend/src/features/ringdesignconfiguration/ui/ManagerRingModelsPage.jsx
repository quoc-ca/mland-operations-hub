import React, { useState } from 'react';
import { useNavigate } from 'react-router';
import { useT } from '../../../shared/i18n/I18nProvider';
import { useManagerRingModels } from '../application/useManagerRingModels';
import { RingModelImage } from './RingModelImage';
import '../ring-design.css';

const MESSAGES = {
  vi: {
    title: 'Quản lý mẫu nhẫn gợi ý',
    subtitle: 'Tạo, chỉnh sửa (khóa theo phiên), kích hoạt hoặc xóa mẫu nhẫn thiết kế workshop 2D & 3D.',
    loading: 'Đang tải danh sách mẫu nhẫn...',
    loadError: 'Không thể tải danh sách mẫu nhẫn.',
    retry: 'Tải lại',
    tab2d: 'Mẫu 2D',
    tab3d: 'Mẫu 3D',
    createNew: 'Thêm mới',
    confirmEdit: 'Sửa mẫu',
    deleteBtn: 'Xóa vĩnh viễn',
    lockedBadge: 'Đang khóa sửa bởi {owner}',
    referencedHint: 'Đã có thiết kế của khách hàng tham chiếu',
    savedNotice: 'Thao tác mẫu nhẫn thành công.',
    emptyTab: 'Chưa có mẫu nhẫn {mode} nào.',
  },
  en: {
    title: 'Suggested Ring Models',
    subtitle: 'Create, edit (pessimistic lock), activate, or delete 2D & 3D workshop suggested ring models.',
    loading: 'Loading suggested ring models...',
    loadError: 'Unable to load suggested ring models.',
    retry: 'Reload',
    tab2d: '2D Models',
    tab3d: '3D Models',
    createNew: 'Add new',
    confirmEdit: 'Edit',
    deleteBtn: 'Delete permanently',
    lockedBadge: 'Locked by {owner}',
    referencedHint: 'Referenced by saved Member designs',
    savedNotice: 'Ring model updated successfully.',
    emptyTab: 'No {mode} models yet.',
  },
};

export default function ManagerRingModelsPage() {
  const navigate = useNavigate();
  const t = useT(MESSAGES);
  const mgr = useManagerRingModels({ skipTierMappings: true });
  const [activeTab, setActiveTab] = useState('2D');

  if (mgr.loading) {
    return (
      <div className="mgr-models-page" role="status">
        <div className="mgr-models-col">
          <p>{t('loading')}</p>
        </div>
      </div>
    );
  }

  if (mgr.loadError) {
    return (
      <div className="mgr-models-page" role="alert">
        <div className="mgr-models-col">
          <div className="ring-error-card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
            <span>{t('loadError')}</span>
            <button type="button" className="ring-btn-secondary" style={{ width: 'auto' }} onClick={mgr.loadModels}>
              {t('retry')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const tabModels = mgr.models.filter((m) => (m.renderMode || '2D') === activeTab);

  return (
    <div className="mgr-models-page" data-testid="manager-ring-models-page">
      {/* Div 1: Header (col 2 - col 11) */}
      <div className="mgr-models-col mgr-models-header" data-testid="manager-models-div1">
        <h1 className="mgr-models-title">{t('title')}</h1>
        <p className="mgr-models-subtitle">{t('subtitle')}</p>
      </div>

      {/* Div 2: Tabs & Create action (col 2 - col 11) */}
      <div className="mgr-models-col mgr-models-toolbar" data-testid="manager-models-div2">
        <div role="tablist" aria-label="Model Render Modes" className="mgr-models-tabs">
          {['2D', '3D'].map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={activeTab === tab}
              data-testid={`manager-tab-${tab.toLowerCase()}`}
              onClick={() => setActiveTab(tab)}
              className={`mgr-tab-btn ${activeTab === tab ? 'is-active' : ''}`}
            >
              {tab === '2D' ? t('tab2d') : t('tab3d')}
            </button>
          ))}
        </div>

        <button
          type="button"
          data-testid="manager-create-toggle-btn"
          className="ring-btn-primary"
          style={{ width: 'auto', marginLeft: 'auto' }}
          onClick={() => navigate(`/catalogue-management/ring-models/new?renderMode=${activeTab}`)}
        >
          + {t('createNew')}
        </button>
      </div>

      {/* Alerts (col 2 - col 11) */}
      {(mgr.actionNotice || mgr.actionError) && (
        <div className="mgr-models-col mgr-models-alerts">
          {mgr.actionNotice && (
            <div role="status" className="mgr-notice-banner">
              {t('savedNotice')}
            </div>
          )}
          {mgr.actionError && (
            <div role="alert" className="ring-error-card">
              <strong>{mgr.actionError.code}</strong>: {mgr.actionError.message}
            </div>
          )}
        </div>
      )}

      {/* Div 3: Model list (col 2 - col 11) */}
      <div className="mgr-models-col" data-testid="manager-models-div3">
        {tabModels.length === 0 ? (
          <div className="mgr-empty-state">
            {t('emptyTab', { mode: activeTab })}
          </div>
        ) : (
          <div className="mgr-models-list">
            {tabModels.map((m) => {
              const isUpdating = m.editStatus === 'UPDATING';
              const modeBadge = m.renderMode === '3D' ? '3D' : '2D';
              return (
                <article
                  key={m.modelCode}
                  data-testid={`ring-model-card-${m.modelCode}`}
                  className="mgr-model-card"
                >
                  <div className="mgr-model-card-main">
                    <RingModelImage mediaId={m.imageMediaId} alt={m.name} />
                    <div className="mgr-model-card-info">
                      <div className="mgr-model-card-title-row">
                        <span className={`mgr-mode-badge ${modeBadge === '3D' ? 'is-3d' : 'is-2d'}`}>
                          {modeBadge}
                        </span>
                        <strong>{m.name}</strong>
                        <code className="mgr-model-code">{m.modelCode}</code>
                      </div>
                      <div className="mgr-model-meta">
                        <span className={`mgr-status-pill ${m.active ? 'is-active' : 'is-inactive'}`}>
                          {m.active ? 'ACTIVE' : 'INACTIVE'}
                        </span>
                        {m.difficultyLevel && (
                          <span>· {m.difficultyLevel} ({m.difficultyScore})</span>
                        )}
                        {m.estimatedPrice && <span>· {m.estimatedPrice}</span>}
                      </div>
                      {isUpdating && (
                        <div className="mgr-lock-hint">
                          {t('lockedBadge', { owner: m.lockedByName || m.lockedBy || 'Manager' })}
                        </div>
                      )}
                      {m.referencedByDesigns && (
                        <div className="mgr-ref-hint">
                          {t('referencedHint')}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="mgr-model-card-actions">
                    <button
                      type="button"
                      className="ring-btn-secondary"
                      style={{ width: 'auto' }}
                      disabled={mgr.submitting || isUpdating}
                      onClick={() => navigate(`/catalogue-management/ring-models/${encodeURIComponent(m.modelCode)}/edit`)}
                    >
                      {t('confirmEdit')}
                    </button>
                    <button
                      type="button"
                      className="mgr-btn-danger"
                      disabled={mgr.submitting || m.referencedByDesigns || isUpdating}
                      onClick={() => mgr.deleteModel(m.modelCode)}
                    >
                      {t('deleteBtn')}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
