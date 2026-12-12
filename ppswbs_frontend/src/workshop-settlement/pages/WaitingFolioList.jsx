import React, { useState } from 'react';
import { Loading, useResource } from '../../shared/ui/components';
import { useFormat, useT } from '../../shared/i18n/I18nProvider';
import { messages } from '../messages';

const WORKS = ['ALL', 'COLLECT', 'FINALIZE'];

/**
 * 003.3 FR-066a: the ticket folios the rail badge counts, under the ticket-code lookup while no ticket is open.
 * Oldest session first, 20 per page; work filter for everyone, location filter for a Manager (the server sends the
 * active locations only to a Manager). Choosing a row opens that folio.
 */
export default function WaitingFolioList({ api, onOpen }) {
  const t = useT(messages);
  const fmt = useFormat();
  const [work, setWork] = useState('ALL');
  const [locationId, setLocationId] = useState('');
  const [page, setPage] = useState(0);
  const list = useResource(
    () => api.listWaitingFolios({ work, page, ...(locationId ? { locationId } : {}) }),
    [work, locationId, page],
  );
  const data = list.data;
  const items = Array.isArray(data?.items) ? data.items : [];
  const locations = Array.isArray(data?.locations) ? data.locations : [];
  const size = data?.size || 20;
  const total = Number(data?.total) || 0;
  const pages = Math.max(1, Math.ceil(total / size));

  return (
    <section className="wsp-panel waiting-folios" aria-label={t('ws.waiting.aria')}>
      <div className="wsp-panel-head"><h2>{t('ws.waiting.title')}</h2></div>
      <div className="wsp-inline-form">
        <label>{t('ws.waiting.work')}
          <select value={work} onChange={event => { setWork(event.target.value); setPage(0); }}>
            {WORKS.map(value => <option key={value} value={value}>{t(value === 'ALL' ? 'ws.waiting.workAll' : `ws.waiting.work${value}`)}</option>)}
          </select>
        </label>
        {locations.length > 0 ? (
          <label>{t('ws.waiting.location')}
            <select value={locationId} onChange={event => { setLocationId(event.target.value); setPage(0); }}>
              <option value="">{t('ws.waiting.locationAll')}</option>
              {locations.map(location => <option key={location.id} value={String(location.id)}>{location.name}</option>)}
            </select>
          </label>
        ) : null}
      </div>
      {list.loading ? <Loading /> : null}
      {list.error && !list.loading ? (
        <div className="notice error">
          <p>{t('ws.waiting.error')}</p>
          <button className="button" type="button" onClick={list.reload}>{t('ws.waiting.retry')}</button>
        </div>
      ) : null}
      {!list.loading && !list.error && items.length === 0 ? <p className="empty-state">{t('ws.waiting.empty')}</p> : null}
      {!list.loading && !list.error && items.length > 0 ? (
        <>
          <table className="ops-table">
            <thead>
              <tr>
                <th scope="col">{t('ws.waiting.colTicket')}</th>
                <th scope="col">{t('ws.waiting.colSession')}</th>
                <th scope="col">{t('ws.waiting.colLocation')}</th>
                <th scope="col">{t('ws.waiting.colWork')}</th>
                <th scope="col">{t('ws.waiting.colAmount')}</th>
              </tr>
            </thead>
            <tbody>
              {items.map(item => (
                <tr key={item.ticketCode}>
                  <td>
                    <button className="text-button" type="button" onClick={() => onOpen(item.ticketCode)}
                      aria-label={t('ws.waiting.open', { code: item.ticketCode })}>{item.ticketCode}</button>
                  </td>
                  <td>{item.firstSessionStart ? fmt.dateTime(item.firstSessionStart) : '—'}</td>
                  <td>{item.locationName || '—'}</td>
                  <td>{t(`ws.waiting.work${item.work}`)}</td>
                  <td>{fmt.money(item.amountToCollectVnd)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="wsp-inline-form">
            <button className="button" type="button" disabled={page === 0} onClick={() => setPage(page - 1)}>{t('ws.waiting.prev')}</button>
            <span>{t('ws.waiting.pageOf', { page: page + 1, pages, total })}</span>
            <button className="button" type="button" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>{t('ws.waiting.next')}</button>
          </div>
        </>
      ) : null}
    </section>
  );
}
