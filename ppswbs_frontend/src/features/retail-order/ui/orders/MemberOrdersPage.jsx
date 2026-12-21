import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { RequireSession } from '../../../../shared/auth/RequireSession';
import { useFormat, useT } from '../../../../shared/i18n/I18nProvider';
import { ErrorNotice, Loading, useCommand, useResource } from '../../../../shared/ui/components';
import { FlashToast } from '../FlashToast';
import { useRetailApi } from '../../application/useRetailApi';
import {
  isEmailNotVerifiedError,
  useEmailVerificationGate,
} from '../../../accountmanagement';
import { useReviewManagementApi } from '../../../reviewmanagement/api/useReviewManagementApi';
import { orderCode, OrderMoneyRows, useDisplayTime } from '../orderCode';
import { ProductThumb } from '../ProductThumb';
import { useAutoRefresh } from '../useAutoRefresh';
import { MemberAfterSaleLines, MemberDeliveryLines } from '../shopDelivery';
import { MemberDeliveryPhotosLink, MemberProofPhotos } from '../ProofPhotos';
import { OrderJourney } from './OrderJourney';
import { messages as retailMessages } from '../../messages';

/**
 * FE-08 FR-08-050: "Đơn mua" in marketplace-style tabs, one card per branch order, newest first (Session 2026-11-18).
 * GHTK orders go Chờ lấy hàng → Chờ giao hàng → Đã giao; pickup orders wait in Chờ nhận tại cửa hàng. Shop delivery
 * orders (T101) take the same delivery tabs and show their delivery lines on the card.
 */
const TABS = ['ALL', 'AWAITING_PAYMENT', 'AWAITING_COLLECTION', 'AWAITING_DELIVERY', 'AWAITING_PICKUP', 'COMPLETED', 'CANCELLED'];
const DELIVERING = ['HANDED_TO_CARRIER', 'IN_TRANSIT'];
/** A shop delivery is in To ship until a shipper takes it and in Shipping afterwards (FR-08-050, Session 2026-12-09). */
const SHOP_DELIVERING = ['SCHEDULING', 'SCHEDULED', 'OUT_FOR_DELIVERY', 'RETURNING'];
const SHOP_DELIVERY_STATUS = {
  SCHEDULING: 'orders.status.awaitingAppointment',
  SCHEDULED: 'orders.status.appointmentSet',
  OUT_FOR_DELIVERY: 'orders.status.beingDelivered',
  RETURNING: 'orders.status.deliveryFailed',
};
// A delivery order switched to store pickup (FR-08-068) is a pickup order from then on; its method stays recorded.
const isDelivery = order => !order.afterSale?.switchedToPickupAt && (order.fulfilmentMethod === 'GHTK' || order.fulfilmentMethod === 'SHOP_DELIVERY');
/** States in which the Member may still switch to store pickup (FR-08-068): the shop has not left, the courier not collected. */
const SWITCHABLE = { SHOP_DELIVERY: ['SHIPMENT_PENDING', 'PREPARING', 'AWAITING_SHIPPER', 'SCHEDULING', 'SCHEDULED'], GHTK: ['SHIPMENT_PENDING', 'READY_FOR_CARRIER'] };
export const canSwitchToPickup = order => order.paymentState === 'PAID' && isDelivery(order) && !order.afterSale?.cancelledAt
  && (SWITCHABLE[order.fulfilmentMethod] || []).includes(order.fulfilmentState);
const positive = value => { try { return BigInt(value || '0') > 0n; } catch { return false; } };

export function orderTab(order) {
  // A paid order cancelled after payment keeps PAID and carries its cause (FR-08-071).
  if (order.paymentState === 'CANCELLED' || order.paymentState === 'EXPIRED' || order.afterSale?.cancelledAt) return 'CANCELLED';
  if (order.fulfilmentState === 'PICKED_UP' || order.fulfilmentState === 'DELIVERED') return 'COMPLETED';
  const cash = order.paymentMethod === 'CASH_AT_COUNTER';
  if (!cash && order.paymentState !== 'PAID') return 'AWAITING_PAYMENT';
  if (!isDelivery(order)) return 'AWAITING_PICKUP';
  if (order.fulfilmentMethod === 'GHTK') return DELIVERING.includes(order.fulfilmentState) ? 'AWAITING_DELIVERY' : 'AWAITING_COLLECTION';
  if (order.fulfilmentMethod === 'SHOP_DELIVERY') return SHOP_DELIVERING.includes(order.fulfilmentState) ? 'AWAITING_DELIVERY' : 'AWAITING_COLLECTION';
  return 'AWAITING_PICKUP';
}

/** " · Shop giao · 30.000 ₫", " · Giao qua GHTK" or " · Nhận tại cửa hàng"; the fee once the order carries it (FR-08-075). */
function methodLabel(order, t, format) {
  if (!isDelivery(order)) return t('orders.storePickup');
  const method = t(order.fulfilmentMethod === 'GHTK' ? 'orders.ghtkDelivery' : 'orders.shopDelivery');
  const fee = order.delivery?.fee;
  if (fee === undefined || fee === null) return method;
  return `${method} · ${positive(fee) ? format.money(fee) : t('checkout.free')}`;
}

/** The status wording of a branch order in the language of `t`. */
export function statusLabel(order, t, tab = orderTab(order)) {
  if (tab === 'CANCELLED') return order.paymentState === 'EXPIRED' ? t('orders.status.cancelledExpired') : t('orders.tab.CANCELLED');
  if (tab === 'COMPLETED') return order.fulfilmentState === 'DELIVERED' ? t('common.delivered') : t('orders.pickedUpInStore');
  if (tab === 'AWAITING_PAYMENT') return t('orders.status.toPay');
  if (tab === 'AWAITING_COLLECTION') return order.fulfilmentState === 'READY_FOR_CARRIER' ? t('orders.status.waitingGhtkPickup') : t('orders.status.preparing');
  if (tab === 'AWAITING_DELIVERY' && order.fulfilmentMethod === 'SHOP_DELIVERY') return t(SHOP_DELIVERY_STATUS[order.fulfilmentState] || 'orders.status.beingDelivered');
  if (tab === 'AWAITING_DELIVERY') return t('orders.status.beingDelivered');
  const ready = order.fulfilmentState === 'READY_FOR_PICKUP';
  if (order.paymentState !== 'PAID') return ready ? t('orders.status.readyPayOnPickup') : t('orders.status.payOnPickup');
  return ready ? t('orders.status.readyForPickup') : t('orders.status.preparing');
}

/** The tab to open after an order was placed or paid: its delivery kind when all its branch orders agree, else "Tất cả". */
export function tabAfterPlacing(placed) {
  if (!placed.length) return 'ALL';
  const kinds = new Set(placed.map(order => (isDelivery(order) ? 'AWAITING_COLLECTION' : 'AWAITING_PICKUP')));
  return kinds.size === 1 ? [...kinds][0] : 'ALL';
}

const countdown = (deadline, now) => {
  const ms = new Date(deadline).getTime() - now;
  if (!Number.isFinite(ms) || ms <= 0) return null;
  const minutes = Math.floor(ms / 60_000);
  const seconds = Math.floor((ms % 60_000) / 1000);
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
};

export default function MemberOrdersPage() {
  const t = useT(retailMessages);
  return <main className="container public-page retail-page retail-shopping"><div className="retail-page-heading"><div><p className="retail-kicker">{t('common.memberKicker')}</p><h1>{t('orders.myOrders')}</h1></div><Link to="/products" className="retail-back-link">{t('common.continueShopping')}</Link></div><RequireSession requiredText={t('orders.signInToSeeYour')}><OrdersContent /></RequireSession></main>;
}

function OrdersContent() {
  const api = useRetailApi();
  const format = useFormat();
  const t = useT(retailMessages);
  const time = useDisplayTime();
  const navigate = useNavigate();
  const { ensureVerifiedEmail, openVerificationRequiredNotice } = useEmailVerificationGate();
  const [params, setParams] = useSearchParams();
  const orders = useResource(() => api.listOrders(), []);
  const branches = useResource(() => api.listBranches(), []);
  // FE-11 review sources: which delivered order lines are reviewed already (Session 2026-11-23, "Đánh giá" button).
  const reviewApi = useReviewManagementApi();
  const reviewSources = useResource(() => reviewApi.listEligibleSources(), []);
  const reviewLines = useMemo(() => (reviewSources.data?.items || reviewSources.data?.sources || [])
    .filter(source => source.targetType === 'RETAIL_PRODUCT' && source.orderId)
    .reduce((acc, source) => {
      const entry = acc.get(String(source.orderId)) || { total: 0, pending: 0 };
      entry.total += 1;
      if (!source.alreadyReviewed && !source.reviewId) entry.pending += 1;
      return acc.set(String(source.orderId), entry);
    }, new Map()), [reviewSources.data]);
  const action = useCommand();
  const [tab, setTab] = useState('ALL');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [openId, setOpenId] = useState(null);
  const [notice, setNotice] = useState(null);
  const [placedCheckout, setPlacedCheckout] = useState(null);
  const [now, setNow] = useState(() => Date.now());
  const arrival = useRef(null);
  const branchNames = useMemo(() => new Map((branches.data?.items || branches.data || []).map(item => [String(item.id), item.name])), [branches.data]);
  const branchName = locationId => branchNames.get(String(locationId)) || t('common.branchNumber', { locationId });
  // Newest first (Session 2026-11-18).
  const values = useMemo(() => (Array.isArray(orders.data) ? orders.data : orders.data?.items || [])
    .slice().sort((a, b) => String(b.orderedAt || '').localeCompare(String(a.orderedAt || ''))), [orders.data]);
  const counts = useMemo(() => values.reduce((acc, order) => { const key = orderTab(order); acc[key] = (acc[key] || 0) + 1; return acc; }, { ALL: values.length }), [values]);
  const ordersPerCheckout = useMemo(() => values.reduce((acc, order) => { if (order.checkoutId) acc.set(order.checkoutId, (acc.get(order.checkoutId) || 0) + 1); return acc; }, new Map()), [values]);

  // Coming back from VNPay (vnp_TxnRef, vnp_ResponseCode) or from placing an order (?checkout=): open the tab of
  // that order instead of "Tất cả". A Member who left VNPay without paying lands in "Chờ thanh toán".
  useEffect(() => {
    if (arrival.current === null) {
      const txnRef = params.get('vnp_TxnRef');
      const checkout = params.get('checkout');
      arrival.current = txnRef || checkout ? { txnRef, checkout, code: params.get('vnp_ResponseCode'), tries: 0 } : false;
      if (arrival.current) setParams({}, { replace: true });
    }
    const info = arrival.current;
    if (!info || !orders.data) return undefined;
    const placed = values.filter(order => order.checkoutId && (order.checkoutId === info.checkout || (info.txnRef && info.txnRef.includes(order.checkoutId))));
    if (!placed.length) { arrival.current = false; return undefined; }
    setPlacedCheckout(placed[0].checkoutId);
    if (info.txnRef && info.code !== '00') {
      arrival.current = false;
      setTab('AWAITING_PAYMENT');
      const deadline = placed[0].paymentDeadline;
      setNotice({ kind: 'warn', text: deadline && placed[0].paymentState !== 'PAID'
        ? t('orders.paymentIsNotCompleteThe', { deadline: time(deadline) })
        : t('orders.paymentIsNotComplete') });
      return undefined;
    }
    // Back from VNPay without paying (browser Back) or an order not paid yet: show it in "Chờ thanh toán".
    if (!info.txnRef && placed.some(order => orderTab(order) === 'AWAITING_PAYMENT')) {
      arrival.current = false;
      setTab('AWAITING_PAYMENT');
      return undefined;
    }
    setTab(tabAfterPlacing(placed));
    // A cash order just placed: say where and until when to pay (the checkout page no longer does).
    const cashPlaced = placed.filter(order => order.paymentMethod === 'CASH_AT_COUNTER' && order.paymentState === 'ACCEPTED_UNPAID');
    if (!info.txnRef && cashPlaced.length) {
      arrival.current = false;
      const total = cashPlaced.reduce((sum, order) => sum + BigInt(order.payableAmount || '0'), 0n).toString();
      const where = cashPlaced.length > 1 ? t('common.branches', { count: cashPlaced.length }) : branchName(cashPlaced[0].locationId);
      setNotice({ kind: 'success', text: t('orders.orderPlacedGoToBefore', { where, counterPaymentDeadline: time(cashPlaced[0].counterPaymentDeadline), total: format.money(total) }) });
      return undefined;
    }
    // VNPay may confirm a moment after the browser returns: look again a few times before showing the result.
    if (info.txnRef && placed.some(order => order.paymentState !== 'PAID') && info.tries < 3) {
      info.tries += 1;
      setNotice({ kind: 'info', text: t('orders.confirmingThePaymentWithVnpay') });
      const timer = setTimeout(() => orders.reload(), 2000);
      return () => clearTimeout(timer);
    }
    arrival.current = false;
    if (info.txnRef) setNotice(placed.every(order => order.paymentState === 'PAID')
      ? { kind: 'success', text: t('orders.paymentSuccessfulMlandIsPreparing') }
      : { kind: 'warn', text: t('orders.noPaymentResultFromVnpay') });
    return undefined;
  }, [orders.data]); // eslint-disable-line react-hooks/exhaustive-deps

  // Session 2026-12-19: the order states (GHTK included) refresh on their own; paused while an action is saved.
  useAutoRefresh(orders.reload, !busyId);

  // The "Chờ thanh toán" countdown ticks only while such an order exists.
  const anyAwaitingPayment = values.some(order => orderTab(order) === 'AWAITING_PAYMENT' && order.paymentDeadline);
  useEffect(() => {
    if (!anyAwaitingPayment) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [anyAwaitingPayment]);

  const term = search.trim().toLowerCase();
  const visible = values.filter(order => (tab === 'ALL' || orderTab(order) === tab)
    && (!term || orderCode(order).toLowerCase().includes(term) || (order.items || []).some(item => String(item.productName || '').toLowerCase().includes(term))));

  const perform = async (order, send, after) => {
    if (!(await ensureVerifiedEmail({ role: 'MEMBER' }))) return;
    setBusyId(order.id);
    const result = await action.run(send);
    setBusyId(null);
    if (result.ok) await after(result.result);
    else if (isEmailNotVerifiedError(result.error)) openVerificationRequiredNotice();
  };
  // "Thanh toán" reopens the VNPay link of the order while it is held (Session 2026-11-18).
  const pay = order => perform(order, key => api.initiatePayment(order.checkoutId, key), result => {
    if (result?.paymentUrl) {
      window.history.replaceState(null, '', `/member/orders?checkout=${encodeURIComponent(order.checkoutId)}`);
      window.location.assign(result.paymentUrl);
    } else orders.reload();
  });
  // A cash branch order is cancelled on its own; the other branch orders of the same checkout stay (FR-08-046).
  const cancelCashOrder = order => {
    if (!window.confirm(t('orders.cancelOrderTheItemsGo', { order: orderCode(order) }))) return;
    perform(order, key => api.cancelOrder(order.id, key), () => orders.reload());
  };
  // FR-08-068 (Session 2026-12-10): asked again with the branch, the fee refund rule and the 72-hour hold.
  const switchToPickup = order => {
    const fee = order.delivery?.fee ?? order.shippingCharge;
    const started = order.fulfilmentMethod === 'SHOP_DELIVERY' && (order.delivery?.failures || []).length > 0;
    const params = { code: orderCode(order), branch: branchName(order.locationId), fee: format.money(fee) };
    const text = started ? t('orders.switchAskNoRefund', params) : positive(fee) ? t('orders.switchAsk', params) : t('orders.switchAskFree', params);
    if (!window.confirm(text)) return;
    perform(order, () => api.switchToPickup(order.id), () => { setTab('AWAITING_PICKUP'); orders.reload(); });
  };
  const cancel = order => {
    const together = ordersPerCheckout.get(order.checkoutId) || 1;
    const text = together > 1
      ? t('orders.thisOrderWasPlacedWith', { others: together - 1, together })
      : t('orders.cancelOrderTheItemsGo2', { order: orderCode(order) });
    if (!window.confirm(text)) return;
    perform(order, key => api.cancelCheckout(order.checkoutId, key), () => { setNotice(null); orders.reload(); });
  };
  // "Mua lại" puts the rings back in the cart and opens it with exactly those rings ticked (Session 2026-11-20). A ring
  // already in the cart is only ticked, not added twice; a ring that cannot be added (sold out, no longer sold) is
  // skipped and named in the cart instead of failing the whole action.
  const buyAgain = order => perform(order, async () => {
    let cart = await api.getCart();
    const lineOf = (current, item) => (current?.lines || []).find(line => String(line.locationId) === String(order.locationId)
      && String(line.variantId) === String(item.variantId));
    const skipped = [];
    for (const item of order.items || []) {
      if (lineOf(cart, item)) continue;
      try {
        cart = await api.addLine({ variantId: item.variantId, locationId: order.locationId, quantity: item.quantity }); // eslint-disable-line no-await-in-loop
      } catch {
        skipped.push(t('orders.skippedItem', { name: item.productName || t('common.productNumber', { variantId: item.variantId }), size: item.size ?? '—' }));
      }
    }
    const lineIds = (order.items || []).map(item => lineOf(cart, item)).filter(Boolean).map(line => String(line.id));
    return { lineIds, skipped };
  }, result => navigate('/member/cart', { state: { selectLineIds: result?.lineIds || [], skipped: result?.skipped || [] } }));

  if (orders.loading && !orders.data) return <Loading />;
  if (orders.error) return <ErrorNotice error={orders.error} onRetry={orders.reload} />;
  return <section className="order-tabs-page">
    <div className="order-tabs" role="tablist" aria-label={t('orders.orderStatus')}>{TABS.map(key => <button key={key} type="button" role="tab" aria-selected={tab === key} className={tab === key ? 'active' : ''} onClick={() => setTab(key)}>{t(`orders.tab.${key}`)}{key !== 'ALL' && counts[key] ? <span className="order-tab-count">{counts[key]}</span> : null}</button>)}</div>
    <input className="order-search" value={search} onChange={event => setSearch(event.target.value)} placeholder={t('orders.searchByOrderCodeMl')} aria-label={t('orders.searchOrders')} />
    <FlashToast message={notice} onDone={() => setNotice(null)} />
    {action.error && <ErrorNotice error={action.error} messages={retailMessages} onRetry={action.retry} onReload={orders.reload} />}
    {visible.length === 0 && <div className="order-empty"><p>{values.length ? t('orders.noOrdersInThisTab') : t('orders.youHaveNoOrdersYet')}</p>{!values.length && <Link className="button primary" to="/products">{t('orders.shopNow')}</Link>}</div>}
    {visible.map(order => {
      const current = orderTab(order);
      const cash = order.paymentMethod === 'CASH_AT_COUNTER';
      const busy = busyId === order.id;
      const open = openId === order.id;
      const together = ordersPerCheckout.get(order.checkoutId) || 1;
      const left = current === 'AWAITING_PAYMENT' && order.paymentDeadline ? countdown(order.paymentDeadline, now) : null;
      const unpaidVnpay = current === 'AWAITING_PAYMENT' && order.checkoutId && ['ACCEPTED_UNPAID', 'PAYMENT_INITIATED'].includes(order.paymentState);
      const switchable = canSwitchToPickup(order);
      const held = unpaidVnpay && (left !== null || !order.paymentDeadline);
      const ready = order.fulfilmentState === 'READY_FOR_PICKUP';
      // Thinh, 2026-11-23: only "Bấm để xem chi tiết" opens the order details; in every tab the product opens
      // its product page.
      const toggle = () => setOpenId(open ? null : order.id);
      const productPath = item => (item.productId ? `/products/${item.productId}` : null);
      return <article className={`order-card${open ? ' open' : ''}${order.checkoutId && order.checkoutId === placedCheckout ? ' just-placed' : ''}`} key={order.id}>
        <div className="order-card-top">
          <span className="order-code">{orderCode(order)}</span>
          <span className="order-branch">{branchName(order.locationId)}{methodLabel(order, t, format)}</span>
          <span className={`order-pill pill-${current.toLowerCase()}`}>{statusLabel(order, t, current)}</span>
        </div>
        <ul className="order-items">{(order.items || []).map(item => {
          const path = productPath(item);
          const name = <><strong>{item.productName || t('common.productNumber', { variantId: item.variantId })}</strong><small>{t('common.size', { size: item.size ?? '—' })} · x{item.quantity}</small></>;
          return <li key={`${order.id}-${item.variantId}`}>
            {path
              ? <Link to={path} className="order-item-link" tabIndex={-1} aria-hidden="true"><ProductThumb className="order-thumb" productId={item.productId} /></Link>
              : <ProductThumb className="order-thumb" productId={item.productId} />}
            {path
              ? <Link to={path} className="order-item-name order-item-link" title={t('orders.viewProduct')}>{name}</Link>
              : <span className="order-item-name">{name}</span>}
            <b>{item.lineTotal ? format.money(item.lineTotal) : ''}</b>
          </li>;
        })}</ul>
        {unpaidVnpay && (held
          ? <p className="order-hint pay-countdown">{t('orders.payWithin')} <strong className="countdown">{left || '10:00'}</strong> {t('orders.byVnpayToKeepThe')}{together > 1 ? t('orders.onePaymentForTheOrders', { together }) : ''}</p>
          : <p className="order-hint warn">{t('orders.theHoldHasEndedThe')}</p>)}
        {current === 'AWAITING_PICKUP' && !cash && <p className="order-hint">{ready ? <>{t('orders.yourOrderIsReadyGive')} <strong>{orderCode(order)}</strong> {t('orders.atTheCounterToCollect', { branch: branchName(order.locationId) })}</> : t('orders.paidMlandIsPreparingYour')}</p>}
        {current === 'AWAITING_PICKUP' && cash && <p className="order-hint warn">{t('orders.goToAndPay', { branch: branchName(order.locationId) })} <strong>{format.money(order.payableAmount)}</strong> {t('orders.inCashBefore')} <strong>{time(order.counterPaymentDeadline)}</strong>. {t('orders.afterThatTheOrderCancels')}</p>}
        {current === 'COMPLETED' && order.completedAt && <p className="order-hint">{isDelivery(order) ? t('common.delivered') : t('orders.pickedUpInStore')} {t('orders.at')} <strong>{time(order.completedAt)}</strong>.
          {/* Session 2026-12-20 (T132): the delivery photos straight from the card, as a delivery app shows them. */}
          {order.delivery?.proofPhotoCount > 0 && <> <MemberDeliveryPhotosLink orderId={order.id} count={order.delivery.proofPhotoCount} /></>}</p>}
        {current === 'AWAITING_COLLECTION' && order.fulfilmentMethod !== 'SHOP_DELIVERY' && <p className="order-hint">{order.fulfilmentState === 'READY_FOR_CARRIER' ? t('orders.packedAndWaitingForGhtk') : t('orders.mlandIsPreparingYourOrder')}</p>}
        {/* FR-08-075 (Session 2026-12-10): window, Staff in charge, appointment, attempt and each failure while it is on its way. */}
        {(current === 'AWAITING_COLLECTION' || current === 'AWAITING_DELIVERY') && <MemberDeliveryLines delivery={order.delivery} />}
        <MemberAfterSaleLines afterSale={order.afterSale} tab={current} />
        {open && <dl className="order-detail">
          <div><dt>{t('common.orderCode')}</dt><dd>{orderCode(order)}</dd></div>
          <div><dt>{t('common.orderedAt')}</dt><dd>{time(order.orderedAt)}</dd></div>
          <div><dt>{t('common.branch')}</dt><dd>{branchName(order.locationId)}</dd></div>
          <div><dt>{t('orders.delivery')}</dt><dd>{!isDelivery(order) ? t('common.storePickup') : order.fulfilmentMethod === 'GHTK' ? t('common.homeDeliveryByGhtk') : t('checkout.shopDelivery')}</dd></div>
          <div><dt>{t('common.payment')}</dt><dd>{cash ? t('common.cashAtCounter') : 'VNPay'}</dd></div>
          {order.paidAt && <div><dt>{t('orders.paidAt')}</dt><dd>{time(order.paidAt)}</dd></div>}
          {order.completedAt && <div><dt>{isDelivery(order) ? t('orders.deliveredAt') : t('orders.pickedUpAt')}</dt><dd>{time(order.completedAt)}</dd></div>}
          {/* Session 2026-12-12 (FR-08-075 addition): once the trip is over the card drops the delivery lines, the details keep who delivered. */}
          {(current === 'COMPLETED' || current === 'CANCELLED') && order.fulfilmentMethod === 'SHOP_DELIVERY' && order.delivery?.shipperName
            && <div><dt>{t('orders.shipper')}</dt><dd>{order.delivery.shipperName} · {order.delivery.shipperPhone || '—'}</dd></div>}
          {cash && order.counterPaymentDeadline && current !== 'COMPLETED' && current !== 'CANCELLED' && <div><dt>{t('orders.heldUntil')}</dt><dd>{time(order.counterPaymentDeadline)}</dd></div>}
          {unpaidVnpay && order.paymentDeadline && <div><dt>{t('orders.payBy')}</dt><dd>{time(order.paymentDeadline)}</dd></div>}
          {/* FR-08-095 (Session 2026-12-20): every step of the order, newest first. */}
          {order.journey?.length > 0 && <div className="wide"><dt>{t('journey.title')}</dt><dd><OrderJourney order={order} /></dd></div>}
          {/* T132 (FR-08-092): the proof photos of a shop delivery, with the overlay facts from the server. */}
          {order.delivery?.proofPhotoCount > 0 && <div className="wide"><dt>{t('proof.title')}</dt><dd><MemberProofPhotos orderId={order.id} count={order.delivery.proofPhotoCount} /></dd></div>}
          <OrderMoneyRows order={order} format={format} together={together} />
        </dl>}
        <div className="order-card-bottom">
          <button type="button" className="order-more" aria-expanded={open} onClick={toggle}>{open ? t('common.showLess') : t('common.clickForDetails')}</button>
          <span className="order-sum">{t('common.total')} <strong>{format.money(order.payableAmount)}</strong></span>
        </div>
        {(unpaidVnpay || switchable || current === 'COMPLETED' || current === 'CANCELLED' || (current === 'AWAITING_PICKUP' && cash && order.paymentState === 'ACCEPTED_UNPAID')) && <div className="order-actions">
          {switchable && <button type="button" className="button outline" disabled={busy} onClick={() => switchToPickup(order)}>{t('orders.switchToPickup')}</button>}
          {unpaidVnpay && <>
            <button type="button" className="button outline" disabled={busy} onClick={() => cancel(order)}>{t('orders.cancelOrder')}</button>
            {held && <button type="button" className="button primary" disabled={busy} onClick={() => pay(order)}>{busy ? t('orders.openingVnpay') : t('orders.pay')}</button>}
          </>}
          {current === 'AWAITING_PICKUP' && cash && order.paymentState === 'ACCEPTED_UNPAID' && <button type="button" className="button outline" disabled={busy} onClick={() => cancelCashOrder(order)}>{t('orders.cancelOrder')}</button>}
          {(current === 'COMPLETED' || current === 'CANCELLED') && <button type="button" className="button outline" disabled={busy} onClick={() => buyAgain(order)}>{busy ? t('orders.adding') : t('orders.buyAgain')}</button>}
          {/* Session 2026-11-23: "Đánh giá" opens one review screen for every product of the order; once all are
              reviewed it becomes "Xem đánh giá" (the Member's "Đã đánh giá" tab). */}
          {current === 'COMPLETED' && (reviewLines.get(String(order.id))?.total && !reviewLines.get(String(order.id)).pending
            ? <Link className="button outline" to="/member/reviews?tab=reviewed">{t('orders.viewReviews')}</Link>
            : <Link className="button primary" to={`/reviews/orders/${encodeURIComponent(order.id)}`}>{t('orders.review')}</Link>)}
        </div>}
      </article>;
    })}
  </section>;
}
