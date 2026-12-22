import React, { useMemo } from 'react';
import { useUrlFilters } from '../../shared/ui/useUrlFilters';
import { Link } from 'react-router';
import { useAuth } from '../../shared/auth/AuthProvider';
import { useRole } from '../../shared/auth/useRole';
import { useHttp } from '../../shared/api/useHttp';
import { useEnumLabel, useT } from '../../shared/i18n/I18nProvider';
import { messages } from '../messages';
import { ErrorNotice, Loading, useResource } from '../../shared/ui/components';
import { OperationsAuthWorkspace } from '../../shared/ui/OperationsAuthWorkspace';
import { Paginator, usePaged } from '../../shared/ui/Paginator';
import { createOperationsApi } from '../api/operationsApi';
import { createOperationsAdminApi } from '../api/operationsAdminApi';
import { BOARD_TABS, sessionsOfTab, tabFrom } from '../sessionBoard';
import '../../shared/ui/workspace.css';
import '../workshop-operations.css';

/** "09:30 – 12:00" of a session, in the viewer's time zone; empty when the times are unknown. */
export const sessionTimeRange = item => {
  const clock = value => {
    const date = value ? new Date(value) : null;
    return date && !Number.isNaN(date.getTime()) ? date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', hour12: false }) : '';
  };
  const start = clock(item?.scheduledStartAt);
  const end = clock(item?.scheduledEndAt);
  return start && end ? `${start} – ${end}` : start;
};

const STAFFED_STATES = ['PUBLISHED', 'SALES_PAUSED', 'IN_PROGRESS'];

/** Booked seats next to the capacity; only the capacity when the server did not count the seats. */
function Seats({ session }) {
  const t = useT(messages);
  const { bookedSeats: booked, capacity } = session;
  if (booked === null || booked === undefined) return capacity ?? '—';
  return <>{booked} / {capacity ?? '—'}{capacity > 0 && booked >= capacity && <small>{t('board.full')}</small>}</>;
}

/** For a Manager: red once check-in is open without any Staff (the server's flag), a plain note before that. */
function StaffingNote({ session }) {
  const t = useT(messages);
  if (session.missingStaff) return <span className="ops-status is-danger ops-staffing" title={t('board.missingStaffHint')}>{t('board.missingStaff')}</span>;
  const unassigned = Array.isArray(session.assignedStaffAccountIds) && session.assignedStaffAccountIds.length === 0;
  return unassigned && STAFFED_STATES.includes(session.state) ? <small>{t('board.noStaffYet')}</small> : null;
}

export default function OperationsDashboardPage() {
  const t = useT(messages);
  const stateLabel = useEnumLabel(messages, 'sessionState');
  const { status } = useAuth();
  // A Staff member sees only the sessions a Manager assigned to them (the backend filters the list).
  const isStaff = useRole() === 'STAFF';
  const api = createOperationsApi(useHttp());
  // From "auto" is the default window: today onwards, and the last days for the ended tab. Each tab filters its own
  // range on the client, so the list is read once from the earliest of them.
  const [filters, setFilters] = useUrlFilters({ tab: 'all', locationId: '', from: 'auto', to: '' });
  const tab = BOARD_TABS.includes(filters.tab) ? filters.tab : 'all';
  const query = { locationId: filters.locationId, from: tabFrom('done', filters.from), to: filters.to };
  const resource = useResource(() => api.listSessions(query), [query.locationId, query.from, query.to]);
  const fromShown = tabFrom(tab, filters.from);
  // Locations the signed-in Staff or Manager may see: the board shows their names instead of bare ids.
  const http = useHttp();
  const locationsResource = useResource(() => createOperationsAdminApi(http).listLocations(), []);
  const locations = Array.isArray(locationsResource.data) ? locationsResource.data : [];
  const locationName = id => locations.find(item => String(item.id) === String(id))?.name || (id ? t('board.branchFallback', { id }) : '—');
  const loaded = useMemo(() => (Array.isArray(resource.data) ? resource.data : resource.data?.content || resource.data?.items || []), [resource.data]);
  const byTab = useMemo(() => Object.fromEntries(BOARD_TABS.map(id => [id, sessionsOfTab(loaded, id, filters.from, filters.to)])), [loaded, filters.from, filters.to]);
  const sessions = byTab[tab];
  const paged = usePaged(sessions, 15, sessions);
  // BUG-E2E-0035: a row is named by its time slot. A slot list that cannot be read leaves the short code.
  const slotLocations = [...new Set(loaded.map(item => item.locationId).filter(Boolean))].sort().join(',');
  const slotsResource = useResource(async () => {
    const lists = await Promise.all(slotLocations.split(',').filter(Boolean).map(id =>
      http(`/api/v1/workshop-locations/${encodeURIComponent(id)}/slots`, { suppressAccessDenied: true }).catch(() => [])));
    return lists.flatMap(list => (Array.isArray(list) ? list : []));
  }, [slotLocations]);
  const slotName = id => (Array.isArray(slotsResource.data) ? slotsResource.data : [])
    .find(slot => String(slot.id) === String(id))?.label;
  if (status === 'loading') return <Loading />;
  if (status !== 'signed-in') {
    return (
      <OperationsAuthWorkspace
        topline={t('topline.operations')}
        message={t('board.signIn')}
      />
    );
  }
  return <div className="wsp-workspace">
    
    <main className="wsp-main"><div className="wsp-topline">{t('topline.operations')}</div><header className="wsp-page-heading"><div><p>{isStaff ? t('board.staffIntro') : t('board.managerIntro')}</p>{isStaff && (
        <p className="muted" style={{ marginTop: '6px' }}>
          {t('board.yourBranches')} <strong>{locationsResource.loading ? t('board.loadingLower') : (locations.length ? locations.map(item => item.name).join(', ') : t('board.noBranch'))}</strong>
        </p>
      )}</div></header>
      <div className="roster-tabs" role="tablist" aria-label={t('board.tabs')}>{BOARD_TABS.filter(id => id !== 'draft' || tab === 'draft' || byTab.draft.length > 0).map(id => <button key={id} type="button" role="tab" aria-selected={tab === id} className={`roster-tab${tab === id ? ' active' : ''}`} onClick={() => setFilters({ ...filters, tab: id })}>{t(`board.tab.${id}`)} ({byTab[id].length})</button>)}</div>
      <section className="wsp-panel"><form className="wsp-inline-form ops-filter-form" onSubmit={e => { e.preventDefault(); resource.reload(); }}><label>{t('admin.from')}<input type="date" value={fromShown} onChange={e => setFilters({ ...filters, from: e.target.value })} /></label><label>{t('admin.to')}<input type="date" value={filters.to} onChange={e => setFilters({ ...filters, to: e.target.value })} /></label><label>{t('admin.location')}<select value={filters.locationId} onChange={e => setFilters({ ...filters, locationId: e.target.value })}><option value="">{t('admin.allLocations')}</option>{locations.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><button className="button outline" type="button" onClick={() => setFilters({ tab: 'all', locationId: '', from: 'auto', to: '' })}>{t('admin.clearFilters')}</button></form></section>
      <ErrorNotice error={resource.error} onRetry={resource.reload} onReload={resource.reload} />{resource.loading ? <Loading /> : sessions.length === 0 ? <div className="empty-state"><p>{isStaff ? t('board.emptyStaff') : t('board.emptyManager')}</p></div> : <section className="wsp-panel"><div className="wsp-panel-head"><h2>{t('admin.sessionQueue')}</h2><span>{t('records', { count: sessions.length })}</span></div><div className="ops-table-wrap"><table className="ops-table"><thead><tr><th>{t('admin.col.date')}</th><th>{t('admin.col.time')}</th><th>{t('admin.col.session')}</th><th>{t('admin.col.location')}</th><th>{t('board.col.seats')}</th><th>{t('admin.state')}</th><th /></tr></thead><tbody>{paged.pageItems.map((item, index) => {
        const prev = index > 0 ? paged.pageItems[index - 1] : null;
        const isNewDate = Boolean(prev && (prev.workshopDate || '') !== (item.workshopDate || ''));
        return (
          <React.Fragment key={item.id}>
            {isNewDate && (
              <tr className="ops-date-gap-row" aria-hidden="true">
                <td colSpan={7} />
              </tr>
            )}
            <tr>
              <td>{item.workshopDate || '—'}</td>
              <td><strong>{sessionTimeRange(item) || '—'}</strong></td>
              <td title={item.id}>{slotName(item.slotId) ? <strong>{slotName(item.slotId)}</strong> : <code>{String(item.id).slice(0, 8)}</code>}</td>
              <td>{item.locationName || locationName(item.locationId)}</td>
              <td><Seats session={item} /></td>
              <td><span className={`ops-status session-state session-state-${String(item.state).toLowerCase()}`}>{stateLabel(item.state)}</span>{!isStaff && <StaffingNote session={item} />}</td>
              <td><Link className="button outline small" to={`/operations/sessions/${item.id}`}>{t('board.open')}</Link></td>
            </tr>
          </React.Fragment>
        );
      })}</tbody></table></div><Paginator page={paged.page} pageCount={paged.pageCount} onChange={paged.setPage} label={t('board.pagination')} /></section>}
    </main></div>;
}
