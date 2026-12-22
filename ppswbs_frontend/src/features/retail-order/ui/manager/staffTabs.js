/** Which Staff tab a branch order belongs to. Pure functions, shared by the Staff order page, the Staff home and the sidebar badge. */
export const OPEN_TASK_TABS = ['AWAITING_CASH', 'PREPARING', 'TO_HAND_OVER'];

/**
 * Shop delivery states after "Nhận giao" (FR-08-059). The actor's own are the tab Đơn tôi giao; the branch's others are
 * its section "Đồng nghiệp đang giao" (COLLEAGUE_DELIVERIES), which is not a tab and is not counted (Session 2026-12-10).
 */
export const SHOP_DELIVERY_ACTIVE = ['SCHEDULING', 'SCHEDULED', 'OUT_FOR_DELIVERY'];

const SHIPMENT_TABS = {
  PREPARING: 'PREPARING',
  AWAITING_SHIPPER: 'AWAITING_SHIPPER',
  READY_FOR_CARRIER: 'AWAITING_CARRIER',
  HANDED_TO_CARRIER: 'HANDED_OVER',
  IN_TRANSIT: 'HANDED_OVER',
  DELIVERED: 'HISTORY',
  // FR-08-073 (Session 2026-12-10): goods on their way back, then back in the shop.
  RETURNING: 'AWAITING_RETURN',
  RETURNED: 'HISTORY',
};

export function pickupTab(row) {
  // FR-08-069: cancelled at the 72-hour deadline, nothing left to do at the counter.
  if (row.order.afterSale?.cancelledAt) return 'HISTORY';
  if (row.order.paymentState === 'ACCEPTED_UNPAID') return 'AWAITING_CASH';
  if (row.fulfilmentState === 'PICKED_UP') return 'HISTORY';
  return row.pickupReadyConfirmed ? 'TO_HAND_OVER' : 'PREPARING';
}

/** Null for a state the page does not show yet (SWITCHED_TO_PICKUP: T106). */
export function shipmentTab(row) {
  if (SHOP_DELIVERY_ACTIVE.includes(row.status)) return row.shopDelivery?.takenByMe ? 'MY_DELIVERIES' : 'COLLEAGUE_DELIVERIES';
  return SHIPMENT_TABS[row.status] || null;
}

/** Orders that wait for Staff: prepare, collect cash, hand over (Session 2026-11-22). */
export function staffRetailOpenCount(pickups, shipments) {
  const tabs = [...(Array.isArray(pickups) ? pickups : []).map(pickupTab), ...(Array.isArray(shipments) ? shipments : []).map(shipmentTab)];
  return tabs.filter(tab => OPEN_TASK_TABS.includes(tab)).length;
}
