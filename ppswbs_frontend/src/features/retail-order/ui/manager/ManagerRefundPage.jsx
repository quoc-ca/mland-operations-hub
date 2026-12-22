import React, { useState } from 'react';
import { Link } from 'react-router';
import { RequireSession } from '../../../../shared/auth/RequireSession';
import { useFormat, useT } from '../../../../shared/i18n/I18nProvider';
import { ErrorNotice, Loading, SuccessNotice, useCommand, useResource } from '../../../../shared/ui/components';
import { useRetailApi } from '../../application/useRetailApi';
import { useDisplayTime } from '../orderCode';
import { messages as retailMessages } from '../../messages';

export const REFUND_TABS = ['PENDING', 'REFUNDED'];
/** Same rule as the server: 1 to 64 visible characters, no space (FR-08-072). */
export const REFUND_CODE = /^[!-~]{1,64}$/;

/**
 * "Hoàn tiền bán lẻ" (FR-08-072, FR-08-078; Session 2026-12-10): the Manager refunds by hand in the VNPay merchant
 * portal, then records the VNPay refund transaction code here. The page never calls VNPay and never changes an amount;
 * the server decides who may record and which code is accepted.
 */
export default function ManagerRefundPage() {
  const t = useT(retailMessages);
  return <div className="wsp-workspace">
    <main className="wsp-main payment-reconciliation refund-page">
      <div className="wsp-topline"><span className="retail-staff-crumb"><Link to="/home">{t('common.home')}</Link> {t('refund.title')}</span><span>● {t('common.backendAuthorized')}</span></div>
      <div className="wsp-page-heading"><div><h1>{t('refund.title')}</h1><p>{t('refund.intro')}</p></div></div>
      <RequireSession requiredText={t('refund.signIn')}><RefundList /></RequireSession>
    </main>
  </div>;
}

export function RefundList({ initialTab = 'PENDING' }) {
  const api = useRetailApi();
  const t = useT(retailMessages);
  const [tab, setTab] = useState(initialTab);
  const [page, setPage] = useState(0);
  const [notice, setNotice] = useState('');
  const list = useResource(() => api.listRefunds({ state: tab, page, size: 20 }), [tab, page]);
  const branches = useResource(() => api.listBranches(), []);
  const branchNames = new Map((branches.data?.items || branches.data || []).map(branch => [String(branch.id), branch.name]));
  const data = list.data;
  const counts = { PENDING: data?.pendingCount ?? 0, REFUNDED: data?.refundedCount ?? 0 };

  const changeTab = key => { setTab(key); setPage(0); setNotice(''); };
  const recorded = async code => { setNotice(t('refund.recorded', { code })); await list.reload(); };

  return <section className="order-tabs-page refund-list" aria-label={t('refund.title')}>
    <div className="order-tabs" role="tablist" aria-label={t('refund.title')}>{REFUND_TABS.map(key => <button key={key} type="button" role="tab" aria-selected={tab === key} className={tab === key ? 'active' : ''} onClick={() => changeTab(key)}>{t(`refund.tab.${key}`)}{data ? <span className="order-tab-count">{counts[key]}</span> : null}</button>)}</div>
    {notice && <SuccessNotice>{notice}</SuccessNotice>}
    {list.loading && <Loading />}
    {list.error && <ErrorNotice error={list.error} messages={retailMessages} onRetry={list.reload} />}
    {data && !list.loading && (data.items.length === 0
      ? <p className="muted">{t(tab === 'PENDING' ? 'refund.emptyPending' : 'refund.emptyRefunded')}</p>
      : <ul className="refund-cards">{data.items.map(refund => <li key={refund.id}><RefundCard refund={refund} branch={branchNames.get(String(refund.locationId))} onRecorded={recorded} /></li>)}</ul>)}
    {data && data.totalPages > 1 && <div className="refund-pager">
      <button type="button" className="button small outline" disabled={page === 0 || list.loading} onClick={() => setPage(page - 1)}>{t('refund.previous')}</button>
      <span>{t('refund.pageOf', { page: page + 1, pages: data.totalPages })}</span>
      <button type="button" className="button small outline" disabled={page + 1 >= data.totalPages || list.loading} onClick={() => setPage(page + 1)}>{t('refund.next')}</button>
    </div>}
  </section>;
}

function RefundCard({ refund, branch, onRecorded }) {
  const api = useRetailApi();
  const t = useT(retailMessages);
  const format = useFormat();
  const time = useDisplayTime();
  const command = useCommand();
  const [code, setCode] = useState('');
  const amount = format.money(refund.amount);
  const trimmed = code.trim();
  const inputId = `refund-code-${refund.id}`;

  const confirm = async () => {
    if (!window.confirm(t('refund.ask', { amount, code: refund.orderCode, refundCode: trimmed }))) return;
    const result = await command.run(() => api.markRefunded(refund.id, { refundTransactionCode: trimmed }));
    if (result.ok) await onRecorded(refund.orderCode);
  };

  return <article className="workspace-card refund-card">
    <header><strong>{refund.orderCode}</strong>{branch && <span className="muted"> · {branch}</span>}</header>
    <dl>
      <div><dt>{t('refund.cause')}</dt><dd>{t(`refund.cause.${refund.cause}`)}</dd></div>
      <div><dt>{t('refund.amount')}</dt><dd><strong>{amount}</strong></dd></div>
      <div><dt>{t('refund.originalReference')}</dt><dd>{refund.originalTransactionReference || '—'}</dd></div>
      <div><dt>{t('refund.createdAt')}</dt><dd>{time(refund.createdAt)}</dd></div>
    </dl>
    {refund.state === 'REFUNDED'
      ? <p className="refund-done">{t('refund.done', { code: refund.refundTransactionCode, manager: refund.refundedByName, time: time(refund.refundedAt) })}</p>
      : <div className="refund-record">
        <label htmlFor={inputId}>{t('refund.code')}</label>
        <input id={inputId} type="text" value={code} maxLength={64} autoComplete="off" onChange={event => { command.reset(); setCode(event.target.value); }} />
        {command.error && <ErrorNotice error={command.error} messages={retailMessages} />}
        <button type="button" className="button primary" disabled={!REFUND_CODE.test(trimmed) || command.pending} onClick={confirm}>{command.pending ? t('refund.saving') : t('refund.confirm')}</button>
      </div>}
  </article>;
}
