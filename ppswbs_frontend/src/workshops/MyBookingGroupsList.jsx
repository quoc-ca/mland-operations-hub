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

export function shortGroupCode(groupCode) {
  const raw = String(groupCode || '').trim();
  const withoutPrefix = raw.startsWith('GRP-') ? raw.slice(4) : raw;
  return withoutPrefix.slice(0, 3) || raw;
}

export function bookingDayMonth(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: '2-digit',
    timeZone: 'Asia/Ho_Chi_Minh',
  }).formatToParts(date);
  const dd = parts.find(part => part.type === 'day')?.value;
  const mm = parts.find(part => part.type === 'month')?.value;
  return dd && mm ? `${dd}/${mm}` : '';
}

function isDepositGroup(group) {
  if (group?.paymentMode === 'DEPOSIT') return true;
  return (group?.tickets || []).some(ticket => ticket.collectionKind === 'DEPOSIT');
}

/** What the group's collection means for its status: still to pay, or paid. Nothing is claimed for a closed group. */
function moneyLabelKey(group) {
  if (group?.groupStatus === 'EXPIRED' || group?.groupStatus === 'CANCELLED') return null;
  if (group?.groupStatus === 'PENDING_PAYMENT') return 'mybookings.toPay';
  return isDepositGroup(group) ? 'mybookings.deposited' : 'mybookings.paidAtBooking';
}

/** The workshop sessions of the group in time order, each once; cancelled tickets count only when all are cancelled. */
function groupSessions(group) {
  const tickets = group?.tickets || [];
  const live = tickets.filter(ticket => ticket.ticketStatus !== 'CANCELLED');
  const byReference = new Map();
  (live.length > 0 ? live : tickets).forEach(ticket => (ticket.sessions || []).forEach(session => {
    byReference.set(session.sessionReference, session);
  }));
  return [...byReference.values()].sort((a, b) => new Date(a.scheduledStart) - new Date(b.scheduledStart));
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
              const shortCode = shortGroupCode(group.groupCode);
              const dateLabel = bookingDayMonth(group.createdAt);
              const ticketCount = (group.tickets || []).length;
              const heading = dateLabel
                ? t('mybookings.groupHeading', { shortCode, date: dateLabel, count: ticketCount })
                : t('mybookings.groupHeadingNoDate', { shortCode, count: ticketCount });
              const workshops = packageNames(group, t).join('; ');
              const moneyKey = moneyLabelKey(group);
              const sessions = groupSessions(group);
              return (
                <li key={group.groupCode} className={`wkl-group-item${selected ? ' is-selected' : ''}`}>
                  <div className="wkl-group-top">
                    <h3 className="wkl-group-code" title={group.groupCode}>{heading}</h3>
                    <span className={`wkl-status-pill${group.groupStatus === 'CONFIRMED' ? ' ok' : ''}`}>
                      {groupStatusLabel(group.groupStatus, language) || group.groupStatus}
                    </span>
                  </div>

                  {workshops && (
                    <h4 className="wkl-group-workshops">{workshops}</h4>
                  )}

                  {sessions.length > 0 && (
                    <ul className="wkl-group-sessions">
                      {sessions.map(session => (
                        <li key={session.sessionReference}>
                          {formatSessionWindow(session.scheduledStart, session.scheduledEnd, language)}
                          {session.locationName ? ` · ${session.locationName}` : ''}
                        </li>
                      ))}
                    </ul>
                  )}

                  {moneyKey && (
                    <p className="wkl-group-sub">
                      {t(moneyKey)} <strong>{vnd(group.groupCollectionVnd, language)}</strong>
                    </p>
                  )}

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
