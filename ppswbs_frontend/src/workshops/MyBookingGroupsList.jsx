import React, { useEffect, useState } from 'react';
import { useLanguage, useT } from '../shared/i18n/I18nProvider';
import { messages } from './messages';
import { formatSessionWindow, groupStatusLabel, vnd } from './groupDisplay';

const PAGE_SIZE = 10;

function packageNames(group, t) {
  const names = new Set();
  (group?.lines || []).forEach(line => names.add(line.packageName || t('group.package', { id: line.packageId })));
  (group?.tickets || []).forEach(ticket => names.add(ticket.packageName || t('group.package', { id: ticket.packageId })));
  return [...names].filter(Boolean);
}

function sessionLabels(group, language) {
  const seen = new Map();
  (group?.tickets || []).forEach(ticket => (ticket.sessions || []).forEach(session => {
    if (!seen.has(session.sessionReference)) {
      seen.set(session.sessionReference, formatSessionWindow(session.scheduledStart, session.scheduledEnd, language));
    }
  }));
  return [...seen.values()];
}

/**
 * "Vé của tôi" of a signed-in Member (003.1 FR-046, FR-048), paginated 10 groups per page.
 */
export function MyBookingGroupsList({ groups, loading, error, onRetry, onOpen, selectedCode }) {
  const t = useT(messages);
  const { language } = useLanguage();
  const [page, setPage] = useState(0);

  const list = Array.isArray(groups) ? groups : [];
  const pageCount = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount - 1);
  const pagedGroups = list.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE);

  useEffect(() => {
    setPage(0);
  }, [list.length]);

  return (
    <section className="wkl-card my-bookings" aria-label={t('mybookings.title')}>
      <div className="wkl-groups-head">
        <h2 className="wkl-h2">{t('mybookings.title')}</h2>
        {list.length > 0 && <span className="muted" style={{ fontSize: '14px' }}>{t('mybookings.count', { count: list.length })}</span>}
      </div>

      {loading && (
        <div className="wkl-state-box" role="status">
          <p>{t('mybookings.loading')}</p>
        </div>
      )}

      {error && !loading && (
        <div className="wkl-state-box" role="alert">
          <p style={{ color: '#b91c1c', fontWeight: 600 }}>{error}</p>
          <button type="button" className="wkl-btn-outline" onClick={onRetry}>{t('mybookings.retry')}</button>
        </div>
      )}

      {!loading && !error && Array.isArray(groups) && list.length === 0 && (
        <div className="wkl-state-box">
          <p>{t('mybookings.empty')}</p>
        </div>
      )}

      {list.length > 0 && (
        <>
          <ul className="wkl-groups-list">
            {pagedGroups.map(group => {
              const selected = selectedCode === group.groupCode;
              const sessions = sessionLabels(group, language);
              return (
                <li key={group.groupCode} className={`wkl-group-item${selected ? ' is-selected' : ''}`}>
                  <div className="wkl-group-top">
                    <h3 className="wkl-group-code">{group.groupCode}</h3>
                    <span className={`wkl-status-pill${group.groupStatus === 'CONFIRMED' ? ' ok' : ''}`}>
                      {groupStatusLabel(group.groupStatus, language) || group.groupStatus}
                    </span>
                  </div>

                  <p className="wkl-group-meta">
                    <strong>{packageNames(group, t).join(' · ')}</strong> · {t('mybookings.tickets', { count: (group.tickets || []).length })}
                  </p>

                  {sessions.length > 0 && (
                    <p className="wkl-group-sub">
                      {sessions.length > 1 ? t('mybookings.sessions') : t('mybookings.session')}{sessions.join(' · ')}
                    </p>
                  )}

                  <p className="wkl-group-sub">
                    {t('mybookings.paidAtBooking')} <strong>{vnd(group.groupCollectionVnd, language)}</strong>
                  </p>

                  <div className="wkl-group-actions">
                    <button
                      type="button"
                      className="wkl-btn-dark"
                      onClick={() => onOpen(group)}
                      aria-label={t('mybookings.viewAria', { code: group.groupCode })}
                    >
                      {t('mybookings.view')}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>

          {pageCount > 1 && (
            <nav className="wkl-pager" aria-label={t('mybookings.title')}>
              <button
                type="button"
                className="wkl-btn-outline"
                disabled={currentPage === 0}
                onClick={() => setPage(p => Math.max(0, p - 1))}
              >
                {t('detail.prev')}
              </button>
              <span className="wkl-pager-text">
                {t('detail.page')} {currentPage + 1} / {pageCount}
              </span>
              <button
                type="button"
                className="wkl-btn-outline"
                disabled={currentPage >= pageCount - 1}
                onClick={() => setPage(p => Math.min(pageCount - 1, p + 1))}
              >
                {t('detail.next')}
              </button>
            </nav>
          )}
        </>
      )}
    </section>
  );
}
