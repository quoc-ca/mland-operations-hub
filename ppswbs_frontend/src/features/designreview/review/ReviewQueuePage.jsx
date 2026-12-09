import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useT, useFormat } from '../../../shared/i18n/I18nProvider';
import { ErrorNotice, Loading, useResource } from '../../../shared/ui/components';
import { useDesignReviewApi } from '../api/useDesignReviewApi';
import { designReviewMessages } from '../messages';

function sortNewestFirst(list) {
  return [...list].sort((a, b) => {
    const timeA = a?.createdAt ? new Date(a.createdAt).getTime() : 0;
    const timeB = b?.createdAt ? new Date(b.createdAt).getTime() : 0;
    return timeB - timeA;
  });
}

export default function ReviewQueuePage() {
  const t = useT(designReviewMessages);
  const fmt = useFormat();
  const api = useDesignReviewApi();
  const navigate = useNavigate();

  const [statusFilter, setStatusFilter] = useState('');
  const [searchRef, setSearchRef] = useState('');

  const { loading, error, data, reload } = useResource(
    () => api.getReviewQueue(statusFilter || undefined),
    [statusFilter]
  );

  const items = Array.isArray(data) ? data : (data?.items || []);

  const filteredItems = useMemo(() => {
    const sorted = sortNewestFirst(items);
    const q = searchRef.trim().toLowerCase();
    if (!q) return sorted;

    const prefixMatches = [];
    const containsMatches = [];

    sorted.forEach((item) => {
      const ref = String(item.requestReference || item.id || '').toLowerCase();
      if (ref.startsWith(q)) {
        prefixMatches.push(item);
      } else if (ref.includes(q)) {
        containsMatches.push(item);
      }
    });

    return [...prefixMatches, ...containsMatches];
  }, [items, searchRef]);

  const getStatusText = (status) => {
    switch (status) {
      case 'ACCEPTED':
        return <span className="rq-status-text rq-status-text--accepted">Chấp nhận</span>;
      case 'REJECTED':
        return <span className="rq-status-text rq-status-text--rejected">Từ chối</span>;
      case 'QUOTE_PENDING':
        return <span className="rq-status-text rq-status-text--quote-pending">Chờ quản lý</span>;
      case 'CLARIFICATION_REQUIRED':
        return <span className="rq-status-text rq-status-text--clarify">Cần làm rõ</span>;
      case 'NEED_REVIEW':
      default:
        return <span className="rq-status-text rq-status-text--need-review">Chờ duyệt</span>;
    }
  };

  return (
    <div className="design-container">
      <div className="rq-page">
        {/* Div 1 (col 1 - col 12): H1 Các yêu cầu */}
        <header className="rq-div1">
          <h1 className="rq-div1-title">Các yêu cầu</h1>
        </header>

        {/* Div 2 (col 1 - col 12): Filter Bar + Table / Mobile Cards */}
        <section className="rq-div2">
          {/* Sub div 1: Search (col 1-5), Status (col 6-10), Reload (col 11-12) */}
          <div className="rq-filter-bar">
            <div className="rq-search-wrap">
              <span className="material-symbols-outlined rq-search-icon" aria-hidden="true">
                search
              </span>
              <input
                type="text"
                className="rq-search-input"
                data-testid="queue-search-input"
                placeholder="Mã tham chiếu"
                aria-label="Tìm theo mã tham chiếu"
                value={searchRef}
                onChange={(e) => setSearchRef(e.target.value)}
              />
              {searchRef && (
                <button
                  type="button"
                  className="rq-search-clear"
                  data-testid="queue-search-clear"
                  aria-label="Xóa từ khóa tìm kiếm"
                  onClick={() => setSearchRef('')}
                >
                  ×
                </button>
              )}
            </div>

            <select
              id="status-filter"
              className="rq-status-select"
              data-testid="status-filter"
              aria-label="Lọc trạng thái"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">Tất cả trạng thái</option>
              <option value="NEED_REVIEW">Chờ duyệt</option>
              <option value="QUOTE_PENDING">Chờ quản lý</option>
              <option value="ACCEPTED">Chấp nhận</option>
              <option value="REJECTED">Từ chối</option>
              <option value="CLARIFICATION_REQUIRED">Cần làm rõ</option>
            </select>

            <button
              type="button"
              className="rq-reload-btn"
              data-testid="queue-reload-btn"
              onClick={reload}
              disabled={loading}
              title="Làm mới danh sách"
            >
              <span
                className={`material-symbols-outlined rq-reload-icon${loading ? ' is-spinning' : ''}`}
                aria-hidden="true"
              >
                refresh
              </span>
              <span className="rq-reload-label">{loading ? 'Đang tải...' : 'Làm mới'}</span>
            </button>
          </div>

          {loading && <Loading />}
          <ErrorNotice error={error} messages={designReviewMessages} onReload={reload} />

          {!loading && !error && items.length === 0 && (
            <div className="empty-state" role="status">
              <p>{t('queue.empty')}</p>
            </div>
          )}

          {!loading && !error && items.length > 0 && filteredItems.length === 0 && (
            <div className="empty-state" role="status" data-testid="queue-filter-empty">
              <p style={{ marginBottom: '0.75rem' }}>
                Không tìm thấy yêu cầu phù hợp{searchRef.trim() ? ` với mã "${searchRef.trim()}"` : ''}.
              </p>
              <button
                type="button"
                className="button outline small"
                onClick={() => {
                  setSearchRef('');
                  setStatusFilter('');
                }}
              >
                Xóa bộ lọc
              </button>
            </div>
          )}

          {/* Sub div 2: Laptop & Tablet 5-Column Table */}
          {!loading && !error && filteredItems.length > 0 && (
            <>
              <div className="rq-table-wrap">
                <table className="rq-table" data-testid="review-queue-table">
                  <thead>
                    <tr>
                      <th>{t('queue.colRef')}</th>
                      <th>{t('queue.colSubmittedAt')}</th>
                      <th>{t('queue.colSubmitter')}</th>
                      <th>{t('queue.colStatus')}</th>
                      <th>{t('queue.colDescription')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredItems.map((item) => {
                      const detailPath = `/design-review-requests/${encodeURIComponent(item.id)}`;
                      const refCode = item.requestReference || item.id;
                      return (
                        <tr
                          key={item.id}
                          className="rq-row"
                          data-testid={`queue-row-${item.id}`}
                          onClick={() => navigate(detailPath)}
                        >
                          <td>
                            <Link
                              to={detailPath}
                              className="rq-ref-link"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {refCode}
                            </Link>
                          </td>
                          <td className="muted" style={{ fontSize: '0.85rem', whiteSpace: 'nowrap' }}>
                            {fmt.dateTime(item.createdAt)}
                          </td>
                          <td>
                            {item.senderEmail ? (
                              <span style={{ fontSize: '0.875rem', fontWeight: 500, color: '#1e293b' }} title={item.senderEmail}>
                                {item.senderEmail}
                              </span>
                            ) : (
                              <span className="badge-tag badge-status">{t('queue.guest')}</span>
                            )}
                          </td>
                          <td>{getStatusText(item.reviewStatus)}</td>
                          <td>
                            <span className="rq-desc-clamp" title={item.description || ''}>
                              {item.description || '—'}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Phone (<= 767px) Vertical Cards */}
              <div className="rq-mobile-cards" data-testid="review-queue-cards">
                {filteredItems.map((item) => {
                  const detailPath = `/design-review-requests/${encodeURIComponent(item.id)}`;
                  const refCode = item.requestReference || item.id;
                  return (
                    <article
                      key={item.id}
                      className="rq-mobile-card"
                      data-testid={`queue-card-${item.id}`}
                      onClick={() => navigate(detailPath)}
                    >
                      <div className="rq-mobile-card-top">
                        <Link
                          to={detailPath}
                          className="rq-ref-link"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {refCode}
                        </Link>
                        {getStatusText(item.reviewStatus)}
                      </div>
                      <div className="rq-mobile-card-meta">
                        <span>{item.senderEmail || t('queue.guest')}</span>
                        <span>{fmt.dateTime(item.createdAt)}</span>
                      </div>
                      <div className="rq-desc-clamp" style={{ fontSize: '0.88rem' }}>
                        {item.description || '—'}
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
