import React, { useMemo, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router';
import { useAuth } from '../../shared/auth/AuthProvider';
import { useHttp } from '../../shared/api/useHttp';
import { ErrorNotice, Field, Loading, SuccessNotice, useCommand, useResource } from '../../shared/ui/components';
import { OperationsAuthWorkspace } from '../../shared/ui/OperationsAuthWorkspace';
import { createOperationsAdminApi } from '../api/operationsAdminApi';
import { useRole } from '../../shared/auth/useRole';
import { useEnumLabel, useT } from '../../shared/i18n/I18nProvider';
import { messages } from '../messages';
import { adminErrorMessages } from '../refusals';
import { BulkSessionForm, SessionEditForm, MAX_SESSION_CAPACITY } from '../components/SessionAdminForms';
import { createWorkshopPackageApi } from '../api/packageApi';
import { LocationEditForm } from '../components/LocationEditForm';
import { SlotEditForm } from '../components/SlotEditForm';
import { sessionTimeRange } from './OperationsDashboardPage';
import { localDay } from '../sessionBoard';
import { HeaderActions } from '../../shared/ui/OperationsShell';
import { statusTone } from '../../shared/ui/statusTone';
import '../workshop-operations.css';
import '../../shared/ui/workspace.css';

const unwrap = data => Array.isArray(data) ? data : data?.items || data?.content || [];
const emptyLocation = { code: '', name: '', address: '', active: true };
const emptySlot = { label: '', startsAtLocal: '09:00', endsAtLocal: '12:00', active: true };
// Planning looks ahead, so the list starts today; emptying "From" shows the past sessions too.
const defaultSessionFilters = () => ({ from: localDay(), to: '', state: '', locationId: '' });
// The server refuses to edit a session that is over.
const CLOSED_STATES = ['ATTENDANCE_FINALIZED', 'CANCELLED'];
const SESSION_FILTER_STATES = ['DRAFT', 'PUBLISHED', 'SALES_PAUSED', 'IN_PROGRESS', 'ATTENDANCE_FINALIZED', 'CANCELLATION_REQUESTED', 'CANCELLED'];
// The sales moves of WorkshopLifecycleService; the other states are reached from the session page.
const SALES_TRANSITIONS = { DRAFT: ['PUBLISHED'], PUBLISHED: ['SALES_PAUSED'], SALES_PAUSED: ['PUBLISHED'] };
const emptySession = { locationId: '', slotId: '', workshopDate: '', capacity: '10', checkInOpensAt: '' };

function ListState({ resource, items, empty, children }) {
  if (resource.loading) return <Loading />;
  if (resource.error) return <ErrorNotice error={resource.error} onRetry={resource.reload} onReload={resource.reload} />;
  if (items === undefined && Array.isArray(unwrap(resource.data)) && unwrap(resource.data).length === 0) return <div className="empty-state"><p>{empty}</p></div>;
  if (items && items.length === 0) return <div className="empty-state"><p>{empty}</p></div>;
  return children || <div className="empty-state"><p>{empty}</p></div>;
}

export default function OperationsAdministrationPage() {
  const t = useT(messages);
  const stateLabel = useEnumLabel(messages, 'sessionState');
  const statusLabel = useEnumLabel(messages, 'locationStatus');
  const { status } = useAuth();
  const [params, setParams] = useSearchParams();
  const pathname = useLocation().pathname;
  const tab = params.get('tab') || (pathname.endsWith('/slots') ? 'slots' : pathname.endsWith('/sessions') ? 'sessions' : 'locations');
  const http = useHttp();
  const api = createOperationsAdminApi(http);
  const locations = useResource(() => api.listLocations(), []);
  const locationItems = useMemo(() => unwrap(locations.data), [locations.data]);
  // Slots and sessions are planned only at active locations; the location list itself shows inactive ones too.
  const selectableLocations = useMemo(() => locationItems.filter(item => item.active !== false), [locationItems]);
  const [selectedLocation, setSelectedLocation] = useState('');
  const [sessionFilters, setSessionFilters] = useState(defaultSessionFilters);
  // The list endpoint filters server-side by from/to (workshop date), state and locationId; empty values are omitted.
  const sessions = useResource(() => api.listSessions(Object.fromEntries(Object.entries(sessionFilters).filter(([, value]) => value))), [sessionFilters.from, sessionFilters.to, sessionFilters.state, sessionFilters.locationId]);
  const command = useCommand();
  const [locationForm, setLocationForm] = useState(emptyLocation);
  const [slotForm, setSlotForm] = useState(emptySlot);
  const slotLabelRef = useRef(null);
  const [sessionForm, setSessionForm] = useState(emptySession);
  // The session form chooses its own location; the Slots tab keeps the one picked there.
  const locationId = (tab === 'sessions' && sessionForm.locationId) || selectedLocation || selectableLocations[0]?.id || selectableLocations[0]?.locationId || '';
  const slots = useResource(() => locationId ? api.listSlots(locationId) : Promise.resolve([]), [locationId]);
  const [notice, setNotice] = useState('');
  const [formError, setFormError] = useState('');
  const [sessionTargets, setSessionTargets] = useState({});
  // Bulk generation and session edits are Manager commands; the server still decides (the role is UX only).
  const role = useRole();
  const isManager = role === 'MANAGER';
  const [editingSessionId, setEditingSessionId] = useState(null);
  // 003.2 FR-005d: published packages with their sellable locations, only to warn about capacity above a package max.
  const publishedPackages = useResource(() => (isManager ? createWorkshopPackageApi(http).listPublished() : Promise.resolve([])), [isManager]);
  const [editingLocationId, setEditingLocationId] = useState(null);
  const [editingSlotId, setEditingSlotId] = useState(null);
  if (status === 'loading') return <Loading />;
  if (status !== 'signed-in') {
    return (
      <OperationsAuthWorkspace
        topline={t('topline.operations')}
        message={t('admin.signIn')}
      />
    );
  }

  const switchTab = next => { setParams({ tab: next }); setNotice(''); setFormError(''); };
  const run = (action, success, onDone) => { setFormError(''); return command.run(action, () => { setNotice(success); onDone?.(); locations.reload(); slots.reload(); sessions.reload(); }); };
  const submitLocation = e => { e.preventDefault(); if (!locationForm.code.trim() || !locationForm.name.trim()) return setFormError(t('admin.err.locationRequired')); run(key => api.createLocation({ ...locationForm, code: locationForm.code.trim(), name: locationForm.name.trim() }, key), t('admin.ok.locationCreated'), () => setLocationForm(emptyLocation)); };
  const submitSlot = e => { e.preventDefault(); if (!locationId) return setFormError(t('admin.err.chooseLocation')); if (!slotForm.label.trim()) return setFormError(t('slot.labelRequired')); run(key => api.createSlot(locationId, slotForm, key), t('admin.ok.slotCreated'), () => setSlotForm(emptySlot)); };
  const submitSession = e => { e.preventDefault(); const capacity = Number(sessionForm.capacity); if (!sessionForm.locationId || !sessionForm.slotId || !sessionForm.workshopDate || !Number.isInteger(capacity) || capacity < 1 || capacity > MAX_SESSION_CAPACITY) return setFormError(t('admin.err.sessionRequired')); run(key => api.createSession({ ...sessionForm, locationId: Number(sessionForm.locationId), capacity, checkInOpensAt: sessionForm.checkInOpensAt ? new Date(sessionForm.checkInOpensAt).toISOString() : null }, key), t('admin.ok.sessionCreated'), () => setSessionForm(previous => ({ ...emptySession, locationId: previous.locationId }))); };

  const renderLocations = () => <><section className="wsp-panel"><div className="wsp-panel-head"><div><h2>{t('admin.loc.title')}</h2><p className="muted small">{t('admin.loc.subtitle')}</p></div></div>{isManager && <form className="wsp-evidence-grid" onSubmit={submitLocation}><Field label={t('admin.loc.code')}><input value={locationForm.code} onChange={e => setLocationForm({ ...locationForm, code: e.target.value })} /></Field><Field label={t('admin.loc.name')}><input value={locationForm.name} onChange={e => setLocationForm({ ...locationForm, name: e.target.value })} /></Field><Field label={t('admin.loc.address')}><input value={locationForm.address} onChange={e => setLocationForm({ ...locationForm, address: e.target.value })} /></Field><label className="package-checkbox"><input type="checkbox" checked={locationForm.active} onChange={e => setLocationForm({ ...locationForm, active: e.target.checked })} /> {t('admin.active')}</label><div className="actions"><button className="button primary" disabled={command.pending}>{t('admin.loc.create')}</button></div></form>}</section><ListState resource={locations} empty={t('admin.loc.empty')}><section className="wsp-panel"><div className="wsp-panel-head"><h2>{t('admin.loc.queue')}</h2><span>{t('records', { count: locationItems.length })}</span></div><div className="ops-table-wrap"><table className="ops-table"><thead><tr><th>{t('admin.loc.code')}</th><th>{t('admin.loc.name')}</th><th>{t('admin.loc.address')}</th><th>{t('admin.status')}</th>{isManager && <th>{t('admin.col.edit')}</th>}</tr></thead><tbody>{locationItems.map(item => <React.Fragment key={item.id || item.locationId}><tr><td><strong>{item.code}</strong></td><td>{item.name}</td><td>{item.address || '—'}</td><td><span className={`ops-status ${statusTone(item.active === false ? 'INACTIVE' : 'ACTIVE')}`}>{statusLabel(item.active === false ? 'INACTIVE' : 'ACTIVE')}</span></td>{isManager && <td><button type="button" className="button outline small" aria-expanded={editingLocationId === item.id} onClick={() => setEditingLocationId(editingLocationId === item.id ? null : item.id)}>{t('admin.edit')}</button></td>}</tr>{isManager && editingLocationId === item.id && <tr><td colSpan={5}><LocationEditForm key={`${item.id}-${item.name}-${item.address}-${item.active}`} api={api} location={item} onSaved={() => { setEditingLocationId(null); setNotice(t('admin.ok.locationUpdated')); locations.reload(); }} onReload={locations.reload} onClose={() => setEditingLocationId(null)} /></td></tr>}</React.Fragment>)}</tbody></table></div></section></ListState></>;
  const renderSlots = () => <><section className="wsp-panel"><div className="wsp-panel-head"><div><h2>{t('admin.slot.title')}</h2><p className="muted small">{t('admin.slot.subtitle')}</p></div><select value={locationId} onChange={e => setSelectedLocation(e.target.value)} aria-label={t('admin.location')}><option value="">{t('admin.selectLocation')}</option>{selectableLocations.map(item => <option key={item.id || item.locationId} value={item.id || item.locationId}>{item.name || item.code}</option>)}</select></div>{isManager && <form className="wsp-evidence-grid" onSubmit={submitSlot}><Field label={t('admin.slot.label')}><input ref={slotLabelRef} value={slotForm.label} onChange={e => setSlotForm({ ...slotForm, label: e.target.value })} placeholder={t('admin.slot.labelPlaceholder')} /></Field><Field label={t('admin.slot.startsAt')}><input type="time" value={slotForm.startsAtLocal} onChange={e => setSlotForm({ ...slotForm, startsAtLocal: e.target.value })} /></Field><Field label={t('admin.slot.endsAt')}><input type="time" value={slotForm.endsAtLocal} onChange={e => setSlotForm({ ...slotForm, endsAtLocal: e.target.value })} /></Field><label className="package-checkbox"><input type="checkbox" checked={slotForm.active} onChange={e => setSlotForm({ ...slotForm, active: e.target.checked })} /> {t('admin.active')}</label><div className="actions"><button className="button primary" disabled={command.pending || !locationId}>{t('admin.slot.create')}</button></div></form>}</section><ListState resource={slots} empty={locationId ? t('admin.slot.emptyForLocation') : t('admin.slot.emptyNoLocation')}><section className="wsp-panel"><div className="wsp-panel-head"><h2>{t('admin.slot.list')}</h2><span>{t('records', { count: unwrap(slots.data).length })}</span></div><div className="ops-table-wrap"><table className="ops-table"><thead><tr><th>{t('admin.slot.col.label')}</th><th>{t('admin.slot.col.time')}</th><th>{t('admin.slot.col.status')}</th>{isManager && <th>{t('admin.slot.col.action')}</th>}</tr></thead><tbody>{unwrap(slots.data).map(item => <React.Fragment key={item.id}><tr><td><strong>{item.label}</strong></td><td>{item.startsAtLocal} – {item.endsAtLocal}</td><td><span className={`ops-status ${statusTone(item.active === false ? 'INACTIVE' : 'ACTIVE')}`}>{statusLabel(item.active === false ? 'INACTIVE' : 'ACTIVE')}</span></td>{isManager && <td><div className="actions"><button type="button" className="button outline small" aria-expanded={editingSlotId === item.id} onClick={() => setEditingSlotId(editingSlotId === item.id ? null : item.id)}>{t('admin.edit')}</button><button className="button outline small" disabled={command.pending} onClick={() => run(key => api.updateSlot(item.id, { label: item.label, startsAtLocal: item.startsAtLocal, endsAtLocal: item.endsAtLocal, active: item.active === false }, key), item.active === false ? t('admin.ok.slotActivated') : t('admin.ok.slotRetired'))}>{item.active === false ? t('admin.slot.activate') : t('admin.slot.deactivate')}</button></div></td>}</tr>{isManager && editingSlotId === item.id && <tr><td colSpan={4}><SlotEditForm key={`${item.id}-${item.label}-${item.startsAtLocal}-${item.endsAtLocal}`} api={api} slot={item} onSaved={() => { setEditingSlotId(null); setNotice(t('admin.ok.slotUpdated')); slots.reload(); }} onReload={slots.reload} onClose={() => setEditingSlotId(null)} /></td></tr>}</React.Fragment>)}</tbody></table></div></section></ListState></>;
  const sessionItems = unwrap(sessions.data);
  const canEdit = item => isManager && !CLOSED_STATES.includes(item.state);
  const nextStates = item => SALES_TRANSITIONS[item.state || 'DRAFT'] || [];
  // A target chosen before the row changed state is dropped.
  const targetOf = item => (nextStates(item).includes(sessionTargets[item.id]) ? sessionTargets[item.id] : '');
  const renderSessions = () => <><section className="wsp-panel"><div className="wsp-panel-head"><div><h2>{t('admin.sess.title')}</h2><p className="muted small">{t('admin.sess.subtitle')}</p></div></div>{isManager && <form className="wsp-evidence-grid" onSubmit={submitSession}><Field label={t('admin.location')}><select value={sessionForm.locationId} onChange={e => setSessionForm({ ...sessionForm, locationId: e.target.value, slotId: '' })}><option value="">{t('admin.selectLocation')}</option>{selectableLocations.map(item => <option key={item.id || item.locationId} value={item.id || item.locationId}>{item.name || item.code}</option>)}</select></Field><Field label={t('admin.sess.slot')}><select value={sessionForm.slotId} onChange={e => setSessionForm({ ...sessionForm, slotId: e.target.value })}><option value="">{t('admin.sess.selectSlot')}</option>{unwrap(sessionForm.locationId && String(sessionForm.locationId) === String(locationId) ? slots.data : []).filter(item => item.active !== false).map(item => <option key={item.id} value={item.id}>{item.label} ({item.startsAtLocal}–{item.endsAtLocal})</option>)}</select></Field><Field label={t('admin.sess.date')}><input type="date" value={sessionForm.workshopDate} onChange={e => setSessionForm({ ...sessionForm, workshopDate: e.target.value })} /></Field><Field label={t('admin.capacity')}><input type="number" min="1" max={MAX_SESSION_CAPACITY} value={sessionForm.capacity} onChange={e => setSessionForm({ ...sessionForm, capacity: e.target.value })} /></Field><Field label={t('sessionEdit.opensAt')} hint={t('admin.sess.opensAtHint')}><input type="datetime-local" value={sessionForm.checkInOpensAt} onChange={e => setSessionForm({ ...sessionForm, checkInOpensAt: e.target.value })} /></Field><div className="actions"><button className="button primary" disabled={command.pending}>{t('admin.sess.create')}</button></div></form>}</section>{isManager && <BulkSessionForm api={api} locations={selectableLocations} onDone={sessions.reload} packages={publishedPackages.data} />}<section className="wsp-panel"><form className="wsp-inline-form ops-filter-form" aria-label={t('admin.filterSessions')} onSubmit={e => { e.preventDefault(); sessions.reload(); }}><label>{t('admin.from')}<input type="date" value={sessionFilters.from} onChange={e => setSessionFilters({ ...sessionFilters, from: e.target.value })} /></label><label>{t('admin.to')}<input type="date" value={sessionFilters.to} onChange={e => setSessionFilters({ ...sessionFilters, to: e.target.value })} /></label><label>{t('admin.state')}<select value={sessionFilters.state} onChange={e => setSessionFilters({ ...sessionFilters, state: e.target.value })}><option value="">{t('admin.allStates')}</option>{SESSION_FILTER_STATES.map(v => <option key={v} value={v}>{stateLabel(v)}</option>)}</select></label><label>{t('admin.location')}<select value={sessionFilters.locationId} onChange={e => setSessionFilters({ ...sessionFilters, locationId: e.target.value })}><option value="">{t('admin.allLocations')}</option>{locationItems.map(item => <option key={item.id || item.locationId} value={item.id || item.locationId}>{item.name || item.code}</option>)}</select></label><button className="button outline" type="button" onClick={() => setSessionFilters(defaultSessionFilters())}>{t('admin.clearFilters')}</button></form></section><ListState resource={sessions} empty={t('admin.sess.empty')}><section className="wsp-panel"><div className="wsp-panel-head"><h2>{t('admin.sessionQueue')}</h2><span>{t('records', { count: sessionItems.length })}</span></div><div className="ops-table-wrap"><table className="ops-table"><thead><tr><th>{t('admin.col.date')}</th><th>{t('admin.col.time')}</th><th>{t('admin.col.location')}</th><th>{t('admin.col.capacity')}</th><th>{t('admin.col.status')}</th><th>{t('admin.col.transition')}</th><th>{t('admin.slot.col.action')}</th></tr></thead><tbody>{sessionItems.map(item => <React.Fragment key={item.id}><tr><td>{item.workshopDate || '—'}</td><td><strong>{sessionTimeRange(item) || '—'}</strong></td><td>{item.locationName || locationItems.find(loc => String(loc.id ?? loc.locationId) === String(item.locationId))?.name || '—'}</td><td>{item.capacity ?? '—'}</td><td><span className={`ops-status session-state session-state-${String(item.state || 'DRAFT').toLowerCase()}`}>{stateLabel(item.state || 'DRAFT')}</span></td><td><div className="actions"><select disabled={!isManager || !nextStates(item).length} value={targetOf(item)} onChange={e => setSessionTargets(prev => ({ ...prev, [item.id]: e.target.value }))} aria-label={t('admin.sess.targetAria', { id: item.id })}><option value="">{t('admin.sess.chooseState')}</option>{nextStates(item).map(state => <option key={state} value={state}>{stateLabel(state)}</option>)}</select><button className="button outline small" disabled={command.pending || !targetOf(item)} onClick={() => run(key => api.transitionSession(item.id, targetOf(item), key), t('admin.ok.sessionState'))}>{t('admin.sess.apply')}</button></div></td><td><div className="actions"><Link className="button outline small" to={`/operations/sessions/${item.id}`}>{t('board.open')}</Link>{canEdit(item) && <button type="button" className="button outline small" aria-expanded={editingSessionId === item.id} onClick={() => setEditingSessionId(editingSessionId === item.id ? null : item.id)}>{t('admin.edit')}</button>}</div></td></tr>{canEdit(item) && editingSessionId === item.id && <tr><td colSpan={7}><SessionEditForm key={`${item.id}-${item.capacity}-${item.checkInOpensAt}`} api={api} packages={publishedPackages.data} session={item} onSaved={() => { setEditingSessionId(null); setNotice(t('admin.ok.sessionUpdated')); sessions.reload(); }} onReload={sessions.reload} onClose={() => setEditingSessionId(null)} /></td></tr>}</React.Fragment>)}</tbody></table></div></section></ListState></>;

  return <div className="wsp-workspace"><main className="wsp-main"><div className="wsp-topline">{t('topline.operationsShort')}</div><header className="wsp-page-heading"><div><p>{t('admin.intro')}</p></div></header>{isManager && tab === 'slots' && <HeaderActions><button type="button" className="button primary" onClick={() => slotLabelRef.current?.focus()}>{t('admin.slot.add')}</button></HeaderActions>}<nav className="wsp-nav-tabs" aria-label={t('admin.navAria')}><button type="button" aria-current={tab === 'locations' ? 'page' : undefined} className={`wsp-nav-tab ${tab === 'locations' ? 'active' : ''}`} onClick={() => switchTab('locations')}>{t('admin.tab.locations')}</button><button type="button" aria-current={tab === 'slots' ? 'page' : undefined} className={`wsp-nav-tab ${tab === 'slots' ? 'active' : ''}`} onClick={() => switchTab('slots')}>{t('admin.tab.slots')}</button><button type="button" aria-current={tab === 'sessions' ? 'page' : undefined} className={`wsp-nav-tab ${tab === 'sessions' ? 'active' : ''}`} onClick={() => switchTab('sessions')}>{t('admin.tab.sessions')}</button></nav><SuccessNotice>{notice}</SuccessNotice><ErrorNotice error={formError ? new Error(formError) : null} /><ErrorNotice error={command.error} messages={adminErrorMessages} onRetry={command.retry} />{tab === 'locations' ? renderLocations() : tab === 'slots' ? renderSlots() : renderSessions()}</main></div>;
}
