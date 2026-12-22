import React, { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useHttp } from '../../shared/api/useHttp';
import { useEnumLabel, useFormat, useT } from '../../shared/i18n/I18nProvider';
import { ErrorNotice, Loading } from '../../shared/ui/components';
import { statusTone } from '../../shared/ui/statusTone';
import { messages } from '../messages';
import { createOperationsApi } from '../api/operationsApi';
import { sessionTimeRange } from './OperationsDashboardPage';
import '../../shared/ui/workspace.css';
import '../workshop-operations.css';

/** A full group ticket code (GRP-…-L2-T1) also finds its booking: the lookup takes the code without the person's number. */
export const bookingCodeOf = value => value.trim().replace(/^(.+-L\d+)-T\d+$/i, '$1');

const ATTENDANCE_TONE = { CHECKED_IN: 'is-ok', NO_SHOW: 'is-danger', NOT_CHECKED_IN: 'is-neutral' };

/**
 * Manager-only lookup of every ticket of a booking in every session and branch (003.2 FR-003b). The server audits each
 * successful lookup, so it is sent only when the Manager submits the form, never again on a render or a reload.
 */
export default function BookingLookupPage() {
  const t = useT(messages);
  const fmt = useFormat();
  const validityLabel = useEnumLabel(messages, 'ticketValidity');
  const attendanceLabel = useEnumLabel(messages, 'attendance');
  const http = useHttp();
  const api = useMemo(() => createOperationsApi(http), [http]);
  const [code, setCode] = useState('');
  const [state, setState] = useState({ loading: false, error: null, notFound: '', result: null, sessions: {} });
  const latest = useRef(0); // only the newest lookup may fill the page

  const lookUp = async () => {
    const bookingCode = bookingCodeOf(code);
    if (!bookingCode) return;
    const request = ++latest.current;
    setState({ loading: true, error: null, notFound: '', result: null, sessions: {} });
    try {
      const result = await api.lookupBookingEverywhere(bookingCode);
      const ids = [...new Set((result?.tickets || []).map(ticket => ticket.sessionId))];
      // The time and branch only decorate the rows; a session that cannot be read keeps its short code.
      const read = await Promise.all(ids.map(id => api.getSession(id, { suppressAccessDenied: true }).catch(() => null)));
      if (request !== latest.current) return;
      setState({ loading: false, error: null, notFound: '', result, sessions: Object.fromEntries(ids.map((id, index) => [id, read[index]])) });
    } catch (error) {
      if (request !== latest.current) return;
      const missing = error?.status === 404;
      setState({ loading: false, error: missing ? null : error, notFound: missing ? bookingCode : '', result: null, sessions: {} });
    }
  };

  const tickets = state.result?.tickets || [];
  return (
    <div className="wsp-workspace">
      <main className="wsp-main">
        <div className="wsp-topline">{t('topline.operations')}</div>
        <header className="wsp-page-heading"><div><p>{t('lookup.intro')}</p></div></header>
        <section className="wsp-panel">
          <form className="wsp-inline-form" onSubmit={event => { event.preventDefault(); lookUp(); }}>
            <label>{t('lookup.code')}
              <input value={code} maxLength={64} autoComplete="off" placeholder="GRP-…" onChange={event => setCode(event.target.value)} />
            </label>
            <button className="button primary" type="submit" disabled={state.loading || !code.trim()}>{state.loading ? t('ses.lookingUp') : t('ses.lookupBtn')}</button>
          </form>
        </section>
        <ErrorNotice error={state.error} onRetry={lookUp} />
        {state.loading && <Loading />}
        {state.notFound && <div className="empty-state" role="status"><p>{t('lookup.none', { code: state.notFound })}</p></div>}
        {state.result && (
          <section className="wsp-panel">
            <div className="wsp-panel-head"><h2>{state.result.bookingCode}</h2><span>{t('records', { count: tickets.length })}</span></div>
            <div className="ops-table-wrap"><table className="ops-table">
              <thead><tr><th>{t('lookup.col.ticket')}</th><th>{t('admin.col.date')}</th><th>{t('admin.col.time')}</th><th>{t('admin.col.location')}</th><th>{t('lookup.col.validity')}</th><th>{t('lookup.col.attendance')}</th><th /></tr></thead>
              <tbody>
                {tickets.map(ticket => {
                  const session = state.sessions[ticket.sessionId];
                  return (
                    <tr key={`${ticket.ticketCode}-${ticket.sessionId}`}>
                      <td><strong>{ticket.ticketCode}</strong></td>
                      <td>{session?.workshopDate ? fmt.date(session.workshopDate) : <code>{String(ticket.sessionId).slice(0, 8)}</code>}</td>
                      <td>{sessionTimeRange(session) || '—'}</td>
                      <td>{session?.locationName || t('board.branchFallback', { id: ticket.locationId })}</td>
                      <td><span className={`ops-status ${statusTone(ticket.validityState)}`}>{validityLabel(ticket.validityState)}</span></td>
                      <td><span className={`ops-status ${ATTENDANCE_TONE[ticket.attendanceState] || 'is-neutral'}`}>{attendanceLabel(ticket.attendanceState)}</span>{ticket.checkedInAt && <small>{fmt.dateTime(ticket.checkedInAt)}</small>}</td>
                      <td><Link className="button outline small" to={`/operations/sessions/${ticket.sessionId}`}>{t('lookup.openSession')}</Link></td>
                    </tr>
                  );
                })}
              </tbody>
            </table></div>
          </section>
        )}
      </main>
    </div>
  );
}
