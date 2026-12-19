import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import { RequireSession } from '../../../../shared/auth/RequireSession';
import { useRole } from '../../../../shared/auth/useRole';
import { useEnumLabel, useFormat, useT } from '../../../../shared/i18n/I18nProvider';
import { ErrorNotice, Loading, useResource } from '../../../../shared/ui/components';
import { FlashToast } from '../FlashToast';
import { OPEN_TASK_TABS, pickupTab, shipmentTab } from './staffTabs';
import { ShopDeliveryCard } from './ShopDeliveryCard';
import { newCommandId } from '../../../../shared/api/http';
import { useRetailApi } from '../../application/useRetailApi';
import { cardToggleProps, orderCode, OrderMoneyRows, useDisplayTime } from '../orderCode';
import { ProductThumb } from '../ProductThumb';
import { useAutoRefresh } from '../useAutoRefresh';
import { messages as retailMessages } from '../../messages';
import { sharedMessages } from '../../../../shared/ui/messages';

/**
 * FE-08 FR-08-051: one Staff page for the branch's retail work. Tabs follow the order stages of Session 2026-11-18:
 * Đang chuẩn bị hàng → (GHTK) Chờ ĐVVC lấy hàng → Đã bàn giao cho ĐVVC → Hoàn thành, or (pickup) Chờ khách nhận →
 * Hoàn thành. Each card offers only the action of its stage. Staff only packs a GHTK order; GHTK webhook updates
 * the courier pickup and the delivery automatically (`FR-08-079..086`).
 * Shop delivery (T100, FR-08-077, Session 2026-12-10): the tabs Chờ nhận giao and Đơn tôi giao, the latter with the
 * section "Đồng nghiệp đang giao"; each shop delivery card offers the steps of its state (ShopDeliveryCard).
 */
// The stage names (staff.shipment.*), tab names (staff.tab.*), card pills (staff.pill.*), next actions (staff.nextAction.*)
// and waiting notes (staff.courierWaiting.*) live in the dictionary (VI/EN switch, Session 2026-11-23).
export const nextShipmentStatus = { PREPARING: 'READY_FOR_CARRIER' };
/** Stages in which Staff is only waiting for the courier. */
const COURIER_WAITING = ['READY_FOR_CARRIER', 'HANDED_TO_CARRIER', 'IN_TRANSIT'];
const SHIPMENT_STATUSES = ['PREPARING', 'AWAITING_SHIPPER', 'SCHEDULING', 'SCHEDULED', 'OUT_FOR_DELIVERY',
  'READY_FOR_CARRIER', 'HANDED_TO_CARRIER', 'IN_TRANSIT', 'DELIVERED', 'RETURNING', 'RETURNED'];
/** Finished stages only feed the history tab, so the newest page is enough there. */
const HISTORY_STATUSES = ['DELIVERED', 'RETURNED'];
const SHIPMENT_PAGE_SIZE = 50;
const MAX_SHIPMENT_PAGES = 20;
// Open work is read page by page so an old order is never hidden behind fifty newer ones (Session 2026-12-14, T130).
async function shipmentsIn(api, status) {
  const first = await api.listStaffShipments({ page: 0, size: SHIPMENT_PAGE_SIZE, status });
  const items = [...(first?.items || [])];
  if (HISTORY_STATUSES.includes(status)) return items;
  const pages = Math.min(Number(first?.totalPages) || 1, MAX_SHIPMENT_PAGES);
  for (let page = 1; page < pages; page += 1) {
    const next = await api.listStaffShipments({ page, size: SHIPMENT_PAGE_SIZE, status });
    items.push(...(next?.items || []));
  }
  return items;
}
// Delivery work first (shop delivery, then GHTK), then the counter (cash, pickup), then history (Thinh, 2026-11-20).
// "Chờ nhận lại hàng" follows "Đã giao GHTK" (Session 2026-12-10, FR-08-073).
const TABS = ['PREPARING', 'AWAITING_SHIPPER', 'MY_DELIVERIES', 'AWAITING_CARRIER', 'HANDED_OVER', 'AWAITING_RETURN', 'AWAITING_CASH', 'TO_HAND_OVER', 'HISTORY'];
// Addresses and bookmarks of the former tabs keep working.
const LEGACY_TABS = { TO_SHIP: 'PREPARING', SHIPPING: 'HANDED_OVER' };

const DAY_MS = 24 * 60 * 60 * 1000;
const timeLeft = (deadline, t) => {
  const ms = new Date(deadline).getTime() - Date.now();
  if (ms <= 0) return t('staff.overdue');
  const hours = Math.floor(ms / 3_600_000);
  const minutes = Math.floor((ms % 3_600_000) / 60_000);
  return hours >= 24
    ? t('staff.daysHoursLeft', { days: Math.floor(hours / 24), hours: hours % 24 })
    : t('staff.hoursMinutesLeft', { hours: Math.max(hours, 0), minutes });
};



export default function StaffRetailOrdersPage({ initialTab }) {
  const t = useT(retailMessages);
  return <div className="wsp-workspace">
    
    <main className="wsp-main retail-staff-main">
      <div className="wsp-topline"><span className="retail-staff-crumb"><Link to="/home">{t('common.home')}</Link> {t('staff.mlandRetailOrders')}</span><span>● {t('common.backendAuthorized')}</span></div>
      <div className="wsp-page-heading"><div><p>{t('staff.packGhtkParcelsCollectCounter')}</p></div></div>
      <RequireSession requiredText={t('staff.signInAsAStaff')}><StaffOrders initialTab={initialTab} /></RequireSession>
    </main>
  </div>;
}

/** The Staff order list without the page frame, also shown on the Staff home (Session 2026-11-22). */
export function StaffOrders({ initialTab }) {
  const api = useRetailApi();
  const format = useFormat();
  const t = useT(retailMessages);
  const statusLabel = useEnumLabel(retailMessages, 'staff.shipment');
  // Counter cash and the handover are Staff only; a Manager of the branch packs pickup orders and GHTK parcels like
  // Staff (FR-08-045, T089, C2/T090). Unknown role: no counter button until it loads.
  const role = useRole();
  const counter = role === 'STAFF';
  const packer = role === 'STAFF' || role === 'MANAGER';
  const wanted = LEGACY_TABS[initialTab] || initialTab;
  const [tab, setTab] = useState(TABS.includes(wanted) ? wanted : 'PREPARING');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState('');
  const [openKey, setOpenKey] = useState(null);
  const [details, setDetails] = useState({});
  const desk = useResource(() => api.listStaffPickups(), []);
  const shipments = useResource(async () => {
    const lists = await Promise.all(SHIPMENT_STATUSES.map(status => shipmentsIn(api, status)));
    return lists.flat();
  }, []);
  const branches = useResource(() => api.listBranches(), []);
  const branchNames = useMemo(() => new Map((branches.data?.items || branches.data || []).map(item => [String(item.id), item.name])), [branches.data]);
  const branchName = locationId => branchNames.get(String(locationId)) || t('common.branchNumber', { locationId });

  const rows = useMemo(() => [
    ...(Array.isArray(desk.data) ? desk.data : []).map(row => ({ kind: 'PICKUP', key: `p-${row.order.id}`, tab: pickupTab(row), code: orderCode(row.order), sortAt: row.order.orderedAt, row })),
    ...(shipments.data || []).map(row => ({ kind: 'SHIPMENT', key: `s-${row.id}`, tab: shipmentTab(row), code: orderCode({ orderCode: row.orderCode, id: row.branchOrderId }), sortAt: row.updatedAt || row.createdAt, row }))
      .filter(item => item.tab),
  ], [desk.data, shipments.data]);
  const counts = useMemo(() => rows.reduce((acc, item) => { acc[item.tab] = (acc[item.tab] || 0) + 1; return acc; }, {}), [rows]);
  // Opening the page without a chosen tab shows the first tab, left to right, that has orders (Thinh, 2026-11-21).
  const autoPick = useRef(!initialTab);
  useEffect(() => {
    if (!autoPick.current || !desk.data || !shipments.data) return;
    autoPick.current = false;
    const first = TABS.find(key => key !== 'HISTORY' && counts[key]);
    if (first) setTab(first);
  }, [desk.data, shipments.data, counts]);
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
  const cashToday = rows.filter(item => item.kind === 'PICKUP' && item.row.cashCollection
    && new Date(item.row.cashCollection.confirmedAt).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }) === today)
    .reduce((sum, item) => sum + BigInt(item.row.cashCollection.appliedAmount || '0'), 0n);
  const expiringSoon = rows.filter(item => item.tab === 'AWAITING_CASH' && item.row.order.counterPaymentDeadline
    && new Date(item.row.order.counterPaymentDeadline).getTime() - Date.now() < DAY_MS).length;
  const openTasks = OPEN_TASK_TABS.reduce((sum, key) => sum + (counts[key] || 0), 0);

  const term = search.trim().toLowerCase();
  const matches = item => !term || item.code.toLowerCase().includes(term)
    || (item.kind === 'SHIPMENT' && [item.row.ghtk?.label, item.row.mockTrackingNumber, item.row.recipientName].some(value => String(value || '').toLowerCase().includes(term)));
  const inTab = key => rows.filter(item => item.tab === key && matches(item)).sort((a, b) => {
    if (key === 'AWAITING_CASH') return String(a.row.order.counterPaymentDeadline || '').localeCompare(String(b.row.order.counterPaymentDeadline || ''));
    return String(b.sortAt || '').localeCompare(String(a.sortAt || ''));
  });
  const visible = inTab(tab);
  // Session 2026-12-10: under the actor's own deliveries, the branch's other active shop deliveries with the same steps.
  const colleagues = tab === 'MY_DELIVERIES' ? inTab('COLLEAGUE_DELIVERIES') : [];

  const reloadAll = () => Promise.all([desk.reload(), shipments.reload()]);
  // Session 2026-12-19: what GHTK reports shows up without pressing "Làm mới"; paused while an action is saved.
  useAutoRefresh(reloadAll, !busyId);
  const run = async (key, action) => {
    setBusyId(key); setError(null); setNotice('');
    try { await action(); await reloadAll(); } catch (e) { setError(e); } finally { setBusyId(null); }
  };
  const confirmCash = item => run(item.key, async () => {
    const order = item.row.order;
    // Cash at the counter (Thinh, 2026-11-20): the customer pays the exact amount and one server call records the
    // payment and the handover together, so the order goes straight to "Hoàn thành". If it fails nothing is
    // recorded; Staff presses again when the connection is back.
    await api.collectCashAndHandOver(order.id, newCommandId());
    setNotice(t('staff.orderCollectedOrderCompleted', { code: item.code, payableAmount: format.money(order.payableAmount) }));
  });
  // Pickup: the order is packed and waits at the counter (Đang chuẩn bị hàng → Chờ khách nhận).
  const prepare = item => run(item.key, async () => {
    await api.prepareOrder(item.row.order.id);
    setNotice(t('staff.orderIsPackedAndWaits', { code: item.code }));
  });
  const handOver = item => run(item.key, async () => {
    if (!item.row.pickupReadyConfirmed) await api.prepareOrder(item.row.order.id);
    await api.handOverOrder(item.row.order.id);
    setNotice(t('staff.orderHandedToTheCustomer', { code: item.code }));
  });
  const forget = id => setDetails(current => { const copy = { ...current }; delete copy[id]; return copy; });
  // After a step the details are stale: an open card reads them again at once, a closed one on its next opening.
  const refreshDetail = async item => {
    forget(item.row.id);
    if (openKey !== item.key) return;
    try { const view = await api.getStaffShipment(item.row.id); setDetails(current => ({ ...current, [item.row.id]: view })); } catch (e) { setError(e); }
  };
  const advance = item => {
    const next = nextShipmentStatus[item.row.status];
    const label = statusLabel(next);
    if (!next || !window.confirm(t('staff.moveShipmentTo', { mockTrackingNumber: trackingOf(item.row) || item.code, label }))) return;
    run(item.key, async () => {
      const result = await api.transitionStaffShipment(item.row.id, { nextStatus: next, expectedVersion: item.row.version });
      await refreshDetail(item);
      // Live GHTK (FR-08-080): a refusal or an unclear answer keeps the order to prepare; the card says why.
      setNotice(result?.status === item.row.status ? t('staff.ghtk.notCreated', { code: item.code })
        : t('staff.shipment', { mockTrackingNumber: trackingOf(item.row) || item.code, label }));
    });
  };
  // Shop delivery (Session 2026-12-09/10): one action per step and the server answers with the new state. Resolves
  // true once the step is recorded, so the card can close its form.
  const act = async (item, body, next, ask) => {
    if (ask && !window.confirm(t('staff.moveOrderTo', { code: item.code, label: statusLabel(next) }))) return false;
    let recorded = false;
    await run(item.key, async () => {
      const result = await api.transitionStaffShipment(item.row.id, { ...body, expectedVersion: item.row.version });
      await refreshDetail(item);
      setNotice(t('staff.orderMoved', { code: item.code, label: statusLabel(result?.status || next) }));
      recorded = true;
    });
    return recorded;
  };
  const toggle = async item => {
    const closing = openKey === item.key;
    setOpenKey(closing ? null : item.key);
    if (closing || item.kind !== 'SHIPMENT' || details[item.row.id]) return;
    try { const view = await api.getStaffShipment(item.row.id); setDetails(current => ({ ...current, [item.row.id]: view })); } catch (e) { setError(e); }
  };

  const card = item => {
    const props = { item, open: openKey === item.key, onToggle: () => toggle(item), busy: busyId === item.key, format, branchName };
    if (item.kind === 'PICKUP') return <PickupCard key={item.key} {...props} counter={counter} packer={packer} onConfirmCash={confirmCash} onPrepare={prepare} onHandOver={handOver} />;
    if (item.row.fulfilmentMethod === 'SHOP_DELIVERY') return <ShopDeliveryCard key={item.key} {...props} detail={details[item.row.id]} staff={counter} packer={packer} onAct={act} />;
    return <ShipmentCard key={item.key} {...props} detail={details[item.row.id]} staff={counter} onAdvance={advance} onAct={act} />;
  };

  if ((desk.loading && !desk.data) || (shipments.loading && !shipments.data)) return <Loading />;
  return <section className="order-tabs-page staff-orders">
    <div className="staff-summary">
      <div><span>{t('staff.cashCollectedToday')}</span><strong>{format.money(cashToday.toString())}</strong></div>
      <div className={expiringSoon ? 'warn' : ''}><span>{t('staff.holdsEndingWithin24Hours')}</span><strong>{expiringSoon}</strong></div>
      <div><span>{t('staff.openTasks')}</span><strong>{openTasks}</strong></div>
    </div>
    <div className="staff-toolbar">
      <input className="order-search" value={search} onChange={event => setSearch(event.target.value)} placeholder={t('staff.orderCodeMlTrackingNumber')} aria-label={t('staff.searchOrders')} />
      <button type="button" className="button outline" onClick={reloadAll} disabled={desk.loading || shipments.loading}>{t('common.refresh')}</button>
    </div>
    <div className="order-tabs" role="tablist" aria-label={t('staff.branchWork')}>{TABS.map(key => <button key={key} type="button" role="tab" aria-selected={tab === key} className={tab === key ? 'active' : ''} onClick={() => setTab(key)}>{t(`staff.tab.${key}`)}{key !== 'HISTORY' && counts[key] ? <span className="order-tab-count">{counts[key]}</span> : null}</button>)}</div>
    {desk.error && <ErrorNotice error={desk.error} onRetry={desk.reload} />}
    {shipments.error && <ErrorNotice error={shipments.error} onRetry={shipments.reload} />}
    {counter && tab === 'AWAITING_CASH' && <p className="muted small">{t('staff.whenTheCustomerPaysAt')}</p>}
    <FlashToast message={notice} onDone={() => setNotice('')} />
    {error && <ErrorNotice error={error} messages={retailMessages} />}
    {visible.length === 0 && <div className="order-empty"><p>{term ? t('staff.noMatchingOrder') : t('staff.nothingLeftInThisTab')}</p></div>}
    {visible.map(card)}
    {colleagues.length > 0 && <>
      <h2 className="staff-section-title">{t('staff.colleagueDeliveries')}</h2>
      {colleagues.map(card)}
    </>}
  </section>;
}

function PickupCard({ item, open, onToggle, busy, format, branchName, counter, packer, onConfirmCash, onPrepare, onHandOver }) {
  const t = useT(retailMessages);
  const time = useDisplayTime();
  const { row } = item;
  const order = row.order;
  const cash = order.paymentMethod === 'CASH_AT_COUNTER';
  const urgent = item.tab === 'AWAITING_CASH' && order.counterPaymentDeadline && new Date(order.counterPaymentDeadline).getTime() - Date.now() < DAY_MS;
  const cancelled = order.afterSale?.cancelledAt ? order.afterSale : null;
  const pill = cancelled ? t('orders.tab.CANCELLED') : t(`staff.pill.${item.tab}`);
  return <article className={`order-card${urgent ? ' urgent' : ''}${open ? ' open' : ''}`} {...cardToggleProps(open, onToggle)}>
    <div className="order-card-top">
      <span className="order-code">{item.code}</span>
      <span className="order-branch">{branchName(order.locationId)} · {t('common.storePickup')}</span>
      <span className={`order-pill pill-${item.tab.toLowerCase()}`}>{pill}</span>
    </div>
    <ul className="order-items">{(order.items || []).map(line => <li key={`${order.id}-${line.variantId}`}>
      <ProductThumb className="order-thumb" productId={line.productId} />
      <span className="order-item-name"><strong>{line.productName || t('common.productNumber', { variantId: line.variantId })}</strong><small>{t('common.size', { size: line.size ?? '—' })} · x{line.quantity}</small></span>
      <b>{line.lineTotal ? format.money(line.lineTotal) : ''}</b>
    </li>)}</ul>
    {item.tab === 'AWAITING_CASH' && <p className={`order-hint${urgent ? ' warn' : ''}`}>{t('staff.heldUntil')} {time(order.counterPaymentDeadline)} ({timeLeft(order.counterPaymentDeadline, t)}).</p>}
    {/* FR-08-069: the 72-hour deadline of a paid pickup, and why it was cancelled. */}
    {item.tab === 'TO_HAND_OVER' && order.afterSale?.pickupDeadline && <p className="order-hint warn">{t('orders.pickupBefore', { time: time(order.afterSale.pickupDeadline) })}</p>}
    {cancelled?.cancellationCause && <p className="order-hint">{t('orders.cancellationCause', { cause: t(`refund.cause.${cancelled.cancellationCause}`) })}</p>}
    {open && <dl className="order-detail">
      <div><dt>{t('common.orderCode')}</dt><dd>{item.code}</dd></div>
      <div><dt>{t('common.orderedAt')}</dt><dd>{time(order.orderedAt)}</dd></div>
      <div><dt>{t('common.payment')}</dt><dd>{cash ? t('common.cashAtCounter') : 'VNPay'}</dd></div>
      {order.completedAt && <div><dt>{t('staff.handedOverAt')}</dt><dd>{time(order.completedAt)}</dd></div>}
      <OrderMoneyRows order={order} format={format} />
      {row.cashCollection && <div><dt>{t('staff.cash')}</dt><dd>{t('staff.receivedChangeAt', { amountReceived: format.money(row.cashCollection.amountReceived), changeReturned: format.money(row.cashCollection.changeReturned), confirmedAt: time(row.cashCollection.confirmedAt) })}</dd></div>}
    </dl>}
    <div className="order-card-bottom">
      <span className="order-more">{open ? t('common.showLess') : t('common.clickForDetails')}</span>
      <span className="order-sum">{item.tab === 'AWAITING_CASH' ? t('staff.toCollect') : t('common.total')} <strong>{format.money(order.payableAmount)}</strong></span>
    </div>
    {counter && item.tab === 'AWAITING_CASH' && <div className="order-actions">
      <button type="button" className="button primary" disabled={busy} onClick={() => onConfirmCash(item)}>{busy ? t('staff.saving') : t('staff.confirmCollected', { payableAmount: format.money(order.payableAmount) })}</button>
    </div>}
    {item.tab === 'PREPARING' && <div className="order-actions"><span className="muted">{cash ? t('staff.cashCollected') : t('staff.paidByVnpay')}</span>{packer && <button type="button" className="button primary" disabled={busy} onClick={() => onPrepare(item)}>{busy ? t('staff.saving') : t('staff.packedAndReady')}</button>}</div>}
    {counter && item.tab === 'TO_HAND_OVER' && <div className="order-actions"><button type="button" className="button primary" disabled={busy} onClick={() => onHandOver(item)}>{busy ? t('staff.saving') : t('staff.handToCustomer')}</button></div>}
  </article>;
}

/**
 * The number shown as "Mã vận đơn": the GHTK label once GHTK has the order, else the simulated number. With live GHTK
 * on, the server leaves the simulated number out until GHTK creates the order (Session 2026-12-11).
 */
export function trackingOf(row) {
  return row?.ghtk?.label || row?.mockTrackingNumber || '';
}

/** GHTK's own words for its status code (api.ghtk.vn); an unknown code shows as the number. */
export const ghtkStatus = (code, t) => {
  const key = `ghtk.status.${code}`;
  const text = t(key);
  return text === key ? `GHTK ${code}` : text;
};

function ShipmentCard({ item, open, onToggle, busy, format, branchName, detail, staff, onAdvance, onAct }) {
  const t = useT(retailMessages);
  const ts = useT(sharedMessages);
  const time = useDisplayTime();
  const statusLabel = useEnumLabel(retailMessages, 'staff.shipment');
  const { row } = item;
  const next = nextShipmentStatus[row.status];
  // Live GHTK (Session 2026-12-11, FR-08-085): the GHTK label replaces the internal number once GHTK has the order.
  const ghtk = row.ghtk;
  const tracking = trackingOf(row);
  return <article className={`order-card${open ? ' open' : ''}`} {...cardToggleProps(open, onToggle)}>
    <div className="order-card-top">
      <span className="order-code">{item.code}</span>
      <span className="order-branch">{branchName(row.locationId)} · GHTK{tracking ? ` ${tracking}` : ''}</span>
      <span className={`order-pill pill-${item.tab.toLowerCase()}`}>{statusLabel(row.status)}</span>
    </div>
    <div className="order-recipient">
      <span className="order-thumb" aria-hidden="true">⛟</span>
      <span className="order-item-name"><strong>{row.recipientName || t('staff.noRecipientName')}</strong><small>{[row.wardName, row.districtName, row.provinceName].filter(Boolean).join(', ')}</small></span>
      {row.itemQuantity ? <b>{row.itemQuantity} {t('staff.items')}</b> : null}
    </div>
    {open && <dl className="order-detail">
      <div><dt>{t('common.orderCode')}</dt><dd>{item.code}</dd></div>
      {tracking && <div><dt>{t('staff.trackingNumber')}</dt><dd>{tracking}</dd></div>}
      {ghtk?.label && ghtk.statusCode != null && <div><dt>{t('staff.ghtk.status')}</dt><dd>{ghtkStatus(ghtk.statusCode, t)}{ghtk.statusAt ? ` · ${time(ghtk.statusAt)}` : ''}</dd></div>}
      {ghtk?.label && ghtk.readAt && <div><dt>{t('staff.ghtk.readAt')}</dt><dd>{time(ghtk.readAt)}</dd></div>}
      {ghtk?.label && ghtk.estimatedDelivery && <div><dt>{t('staff.ghtk.estimate')}</dt><dd>{ghtk.estimatedDelivery}</dd></div>}
      {detail ? <>
        <div><dt>{t('staff.phone')}</dt><dd>{detail.recipientPhone || '—'}</dd></div>
        <div className="wide"><dt>{t('staff.address')}</dt><dd>{[detail.recipientAddress, detail.wardName, detail.districtName, detail.provinceName].filter(Boolean).join(', ')}</dd></div>
        <div className="wide"><dt>{t('staff.history')}</dt><dd><ol className="order-timeline">{(detail.history || []).map((entry, index) => <li key={index}><strong>{statusLabel(entry.status)}</strong> · {time(entry.createdAt)} · {entry.actorLabel}</li>)}</ol></dd></div>
      </> : <div className="wide"><dt>{t('staff.details')}</dt><dd>{ts('loading')}</dd></div>}
    </dl>}
    <div className="order-card-bottom">
      <span className="order-more">{open ? t('common.showLess') : t('common.clickForDetails')}</span>
      {row.payableAmount && <span className="order-sum">{t('common.total')} <strong>{format.money(row.payableAmount)}</strong></span>}
    </div>
    {row.status === 'PREPARING' && ghtk?.creationState === 'FAILED' && <p className="order-hint warn" role="alert">{t('staff.ghtk.failed', { message: ghtk.creationError || '' })}</p>}
    {row.status === 'PREPARING' && ghtk?.creationState === 'UNKNOWN' && <p className="order-hint warn">{t('staff.ghtk.unknown')}</p>}
    {/* FR-08-081: GHTK cancelled the order before pickup without the shop asking; Staff create it again. */}
    {row.status === 'PREPARING' && ghtk?.live && ghtk.statusCode === -1 && !ghtk.label && !ghtk.creationState && <p className="order-hint warn" role="alert">{t('staff.ghtk.cancelled')}</p>}
    {next && <div className="order-actions"><button type="button" className="button primary" disabled={busy} onClick={() => onAdvance(item)}>{busy ? t('common.saving') : t(`staff.nextAction.${row.status}`)}</button></div>}
    {/* FR-08-073: GHTK returned the parcel; Staff confirm it is back, asked again. */}
    {staff && row.status === 'RETURNING' && <div className="order-actions"><button type="button" className="button primary" disabled={busy} onClick={() => onAct(item, { action: 'RECEIVED_BACK' }, 'RETURNED', true)}>{busy ? t('common.saving') : t('delivery.action.RECEIVED_BACK')}</button></div>}
    {COURIER_WAITING.includes(row.status) && <CourierNote row={row} />}
  </article>;
}

const GHTK_TROUBLE = [7, 8, 9, 10];

/**
 * The line under a parcel GHTK has (Session 2026-12-19): what GHTK reports now, so "Không giao được hàng" no longer reads
 * as "GHTK đang giao hàng"; a pickup or delivery problem is a warning with what happens next. Without a GHTK status
 * (simulated carrier, or not read yet) the stage's own line stays.
 */
function CourierNote({ row }) {
  const t = useT(retailMessages);
  const time = useDisplayTime();
  const ghtk = row.ghtk;
  if (!ghtk?.label || ghtk.statusCode == null) return <p className="order-hint">{t(`staff.courierWaiting.${row.status}`)}</p>;
  const trouble = GHTK_TROUBLE.includes(ghtk.statusCode);
  return <p className={`order-hint${trouble ? ' warn' : ''}`}>
    {t('staff.ghtk.now', { status: ghtkStatus(ghtk.statusCode, t), at: ghtk.statusAt ? ` · ${time(ghtk.statusAt)}` : '' })}
    {trouble ? ` ${t(`staff.ghtk.hint.${ghtk.statusCode}`)}` : ''}
  </p>;
}
