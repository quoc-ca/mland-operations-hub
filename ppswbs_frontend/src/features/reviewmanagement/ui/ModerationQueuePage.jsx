import React, { useState } from 'react';
import { Link } from 'react-router';
import { useT } from '../../../shared/i18n/I18nProvider';
import { useRole } from '../../../shared/auth/useRole';
import { ErrorNotice, Loading, useResource } from '../../../shared/ui/components';
import { useReviewManagementApi } from '../api/useReviewManagementApi';
import { reviewManagementMessages } from '../messages';
import ReviewCard from './ReviewCard';

export default function ModerationQueuePage() {
  const t = useT(reviewManagementMessages);
  const api = useReviewManagementApi();
  const role = useRole();
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [page, setPage] = useState(0);

  // The server filters and pages the queue, so reviews beyond the first 20 stay reachable.
  const resource = useResource(
    () => api.listModeration({ status: statusFilter === 'ALL' ? undefined : statusFilter, page }),
    [statusFilter, page],
  );
  const items = resource.data?.items || [];
  const totalElements = resource.data?.totalElements ?? items.length;
  const totalPages = resource.data?.totalPages ?? 1;

  return (
    <div className="review-container">
      <header className="page-header">
        <div style={{ marginBottom: '0.75rem' }}>
          <Link to="/home" className="button outline small" style={{ textDecoration: 'none' }}>
            ← {t('backHome')}
          </Link>
        </div>
        <p className="muted">{t('moderationSubtitle')}</p>
      </header>

      <div className="warning-banner">
        {t('staffNotice')}
      </div>

      {role && (
        <div style={{ margin: '0.75rem 0', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span style={{ fontSize: '0.875rem', color: '#6b7280' }}>{t('currentRole')}</span>
          <span className={`badge-tag ${role === 'MANAGER' ? 'badge-status' : 'badge-status-hidden'}`}>
            {role === 'MANAGER' ? t('roleManager') : t('roleStaff')}
          </span>
        </div>
      )}

      <div className="review-toolbar">
        <div className="toolbar-filters">
          <label>
            {t('filterStatus')}
            <select
              value={statusFilter}
              onChange={e => { setStatusFilter(e.target.value); setPage(0); }}
            >
              <option value="ALL">{t('all')}</option>
              <option value="PUBLIC">{t('status_PUBLIC')}</option>
              <option value="HIDDEN">{t('status_HIDDEN')}</option>
              <option value="REMOVED">{t('status_REMOVED')}</option>
            </select>
          </label>
        </div>
        <span className="muted">
          {items.length} / {totalElements}
        </span>
      </div>

      {resource.loading && <Loading />}
      <ErrorNotice
        error={resource.error}
        messages={reviewManagementMessages}
        onReload={resource.reload}
      />

      {!resource.loading && !resource.error && items.length === 0 && (
        <div className="empty-state">{t('noReviews')}</div>
      )}

      <div className="review-grid">
        {items.map(item => (
          <div className="review-card" key={item.id}>
            <ReviewCard review={item} />
            <Link
              className="button outline small"
              to={`/review-moderation/${encodeURIComponent(item.id)}`}
            >
              {t('open')}
            </Link>
          </div>
        ))}
      </div>

      {(totalPages > 1 || page > 0) && (
        <nav className="actions" aria-label={t('queuePages')}>
          <button type="button" className="button outline small" disabled={resource.loading || page === 0} onClick={() => setPage(page - 1)}>
            {t('prevPage')}
          </button>
          <span className="muted">{t('pageOf', { page: page + 1, total: Math.max(totalPages, 1) })}</span>
          <button type="button" className="button outline small" disabled={resource.loading || page + 1 >= totalPages} onClick={() => setPage(page + 1)}>
            {t('nextPage')}
          </button>
        </nav>
      )}
    </div>
  );
}
