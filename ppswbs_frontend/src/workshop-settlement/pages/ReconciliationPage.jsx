import React, { useState } from 'react';
import { useUrlFilters } from '../../shared/ui/useUrlFilters';
import { useHttp } from '../../shared/api/useHttp';
import { useRole } from '../../shared/auth/useRole';
import { Loading, useCommand, useResource } from '../../shared/ui/components';
import { createSettlementApi } from '../api/settlementApi';
import { createOperationsAdminApi } from '../../workshop-operations/api/operationsAdminApi';
import { OpsPage } from '../OpsPage';
import { useEnumLabel, useFormat, useT } from '../../shared/i18n/I18nProvider';
import { messages } from '../messages';
import { ProblemNotice, asList } from '../ui';
import { todayInVietnam } from '../../features/manager-dashboard/operations/application/vietnamTime';

// Bank transfer is no longer offered for new collections (2026-12-01); its old rows still show under "All".
const METHODS = ['VNPAY', 'BOOKING_TIME'];
const STATES = ['CONFIRMED', 'PENDING_VERIFICATION', 'VOIDED', 'EXCESS'];

const stateOrder = state => (STATES.includes(state) ? STATES.indexOf(state) : STATES.length);

const isLatePayment = row => row.method === 'BOOKING_TIME' && row.state === 'PENDING_VERIFICATION' && /late payment/i.test(row.note || '');

/**
 * Manager's read-only reconciliation list (FR-056, T134). It records no reconciled mark and changes nothing: the Manager
 * compares the rows with the bank statement and VNPay Merchant Admin outside the system. Rows and amounts are the server's;
 * only CONFIRMED rows count into the shown total (unverified, late, voided and excess rows do not).
 */
export default function ReconciliationPage() {
  const t = useT(messages);
  const fmt = useFormat();
  // Both methods are VNPay; the page names them by when and for what they were paid (at booking for the group, at settlement per ticket).
  const methodLabel = useEnumLabel(messages, 'recon.method');
  const stateLabel = useEnumLabel(messages, 'collectionStatus');
  const http = useHttp();
  const api = createSettlementApi(http);
  const role = useRole();
  const isManager = role === 'MANAGER';
  // The branch is picked by name from the branches the signed-in Manager may see (as on the cash close page).
  const locationsResource = useResource(() => (isManager ? createOperationsAdminApi(http).listLocations() : Promise.resolve([])), [role]);
  const locations = Array.isArray(locationsResource.data) ? locationsResource.data : [];
  const [filters, setFilters] = useUrlFilters({ locationId: '', workingDate: todayInVietnam(), method: '', state: '' }); // the working day starts as today (Vietnam)
  const [rows, setRows] = useState(null);
  const command = useCommand();
  const ready = /^[0-9]+$/.test(filters.locationId.trim()) && filters.workingDate;

  const load = async event => {
    event.preventDefault();
    setRows(null);
    const out = await command.run(() => api.listReconciliation({
      locationId: filters.locationId.trim(), workingDate: filters.workingDate,
      ...(filters.method ? { method: filters.method } : {}), ...(filters.state ? { state: filters.state } : {}),
    }));
    if (out.ok) setRows(asList(out.result));
  };

  // A retry (503 or a lost response) reuses the same request and must show its result too.
  const retry = async () => { const out = await command.retry(); if (out?.ok) setRows(asList(out.result)); };

  const confirmedTotal = (rows || []).filter(row => row.state === 'CONFIRMED').reduce((sum, row) => sum + Number(row.amount || 0), 0);
  const stateCounts = (rows || []).reduce((counts, row) => ({ ...counts, [row.state]: (counts[row.state] || 0) + 1 }), {});
  const hasMultiBranch = (rows || []).some(row => row.method === 'BOOKING_TIME' && (row.locationIds || []).length > 1);
  const set = field => event => setFilters(v => ({ ...v, [field]: event.target.value }));

  if (!isManager) {
    return (
      <OpsPage title={t('recon.title')} intro={t('recon.introShort')}>
        <div className="notice error" role="alert"><p>{t('recon.managerOnly')}</p></div>
      </OpsPage>
    );
  }

  return (
    <OpsPage title={t('recon.title')} intro={t('recon.intro')}>
      <ProblemNotice error={command.error?.status === 503 ? null : command.error} onRetry={retry} />
      {command.error?.status === 503 && (
        <div className="notice error" role="alert">
          <p>{t('recon.unavailable')}</p>
          {command.error.code && <p className="muted small">{t('problem.code', { code: command.error.code })}</p>}
          <div className="notice-actions"><button type="button" className="button outline" onClick={retry}>{t('problem.retry')}</button></div>
        </div>
      )}
      <section className="wsp-panel">
        <form className="wsp-inline-form" aria-label={t('recon.filtersAria')} onSubmit={load}>
          <label>{t('recon.branchId')}
            <select value={filters.locationId} disabled={locations.length === 0} onChange={set('locationId')}>
              <option value="">{locationsResource.loading ? t('cash.branchLoading') : t('recon.chooseBranch')}</option>
              {locations.map(item => <option key={item.id} value={String(item.id)}>{item.name}</option>)}
            </select>
          </label>
          <label>{t('recon.workingDay')}<input type="date" value={filters.workingDate} onChange={set('workingDate')} /></label>
          <label>{t('recon.method')}
            <select value={filters.method} onChange={set('method')}>
              <option value="">{t('recon.all')}</option>
              {METHODS.map(value => <option key={value} value={value}>{methodLabel(value)}</option>)}
            </select>
          </label>
          <label>{t('recon.state')}
            <select value={filters.state} onChange={set('state')}>
              <option value="">{t('recon.all')}</option>
              {STATES.map(value => <option key={value} value={value}>{stateLabel(value)}</option>)}
            </select>
          </label>
          <button className="button primary" type="submit" disabled={command.pending || !ready}>{t('recon.show')}</button>
        </form>
        <p className="muted small">
          {t('recon.methodHelp')} {t('recon.cashHint')}
        </p>
      </section>

      {command.pending ? <Loading /> : null}
      {rows && rows.length === 0 && <div className="empty-state"><p>{t('recon.empty')}</p></div>}
      {rows && rows.length > 0 && (
        <section className="wsp-panel">
          <div className="wsp-panel-head"><h2>{t('recon.collections')}</h2><span className="muted">{t('recon.confirmedTotal')}: <strong>{fmt.money(String(confirmedTotal))}</strong></span></div>
          <p className="muted small">{t('recon.totalNote')}</p>
          {hasMultiBranch && (
            <p className="notice warning" role="alert">{t('recon.multiBranch')}</p>
          )}
          <p className="recon-counts">
            {Object.keys(stateCounts).sort((a, b) => stateOrder(a) - stateOrder(b)).map(state => (
              <span key={state} className={`ops-status recon-state-${state}`}>{stateCounts[state]} {stateLabel(state)}</span>
            ))}
          </p>
          <div className="ops-table-wrap">
          <table className="ops-table recon-table">
            <thead><tr><th>{t('recon.col.time')}</th><th>{t('recon.col.groupTickets')}</th><th>{t('recon.col.method')}</th><th className="recon-amount">{t('recon.col.amount')}</th><th>{t('recon.col.state')}</th><th>{t('recon.col.details')}</th></tr></thead>
            <tbody>
              {rows.map((row, index) => {
                const tickets = row.ticketCodes && row.ticketCodes.length > 0 ? row.ticketCodes : (row.ticketCode ? [row.ticketCode] : []);
                const confirmedBy = row.confirmedBy || (row.method === 'BOOKING_TIME' ? t('recon.systemIpn') : null);
                return (
                  <tr key={`${row.collectionId || 'excess'}-${index}`} className={row.state === 'CONFIRMED' ? '' : 'recon-not-counted'}>
                    <td>{fmt.dateTime(row.confirmedAt || row.createdAt)}</td>
                    <td className="recon-wrap">
                      <strong className="recon-group">{row.groupCode}</strong>
                      {tickets.length === 0 && <small>{t('recon.noTicket')}</small>}
                      {tickets.length === 1 && <small className="recon-code">{tickets[0]}</small>}
                      {tickets.length > 1 && (
                        <details className="recon-tickets">
                          <summary>{t('recon.ticketCount', { count: tickets.length })}</summary>
                          <small className="recon-code">{tickets.join(', ')}</small>
                        </details>
                      )}
                    </td>
                    <td>
                      {methodLabel(row.method)}
                      {row.method === 'BOOKING_TIME' && (row.locationIds || []).length > 1 && <small className="muted">{t('recon.branches', { ids: row.locationIds.join(', ') })}</small>}
                    </td>
                    <td className="recon-amount">
                      <strong>{fmt.money(row.amount)}</strong>
                      {row.excessAmount ? <small className="muted">{t('recon.excess', { amount: fmt.money(row.excessAmount) })}{row.refundRequestReference ? t('recon.excessRefund', { ref: row.refundRequestReference }) : ''}</small> : null}
                    </td>
                    <td>
                      <span className={`ops-status recon-state-${row.state}`}>{stateLabel(row.state)}</span>
                      {row.method === 'BOOKING_TIME' && row.state === 'PENDING_VERIFICATION' && !isLatePayment(row) && <small className="muted">{t('recon.unverified')}</small>}
                      {isLatePayment(row) && <small className="muted">{t('recon.late')}</small>}
                    </td>
                    <td className="recon-wrap recon-details">
                      {row.transactionReference && <small>{t('recon.col.reference')}: <span className="recon-code">{row.transactionReference}</span></small>}
                      {confirmedBy && <small>{t('recon.col.confirmedBy')}: <span>{confirmedBy}</span></small>}
                      {row.note && <small>{t('recon.col.note')}: <span>{row.note}</span></small>}
                      {!row.transactionReference && !confirmedBy && !row.note && <small>—</small>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>
        </section>
      )}
    </OpsPage>
  );
}
