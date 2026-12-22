import { newCommandId } from '../../../shared/api/http';

const id = value => encodeURIComponent(value);
const CART = '/api/v1/members/me/ready-ring-cart';

/** Tells the cart tabs and the topbar badge to recount after the product cart changes. */
export const RETAIL_CART_CHANGED = 'mland:retail-cart-changed';
const announce = result => {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(RETAIL_CART_CHANGED));
  return result;
};

/**
 * Member-facing FE-08 API. Prices, stock and fulfilment remain server-authoritative;
 * the client only submits the member's selected variant, location and quantity.
 */
export function retailApi(request) {
  return {
    getCart: () => request(CART),
    addLine: body => request(`${CART}/lines`, { method: 'POST', body }).then(announce),
    updateLine: (lineId, quantity) => request(`${CART}/lines/${id(lineId)}`, { method: 'PATCH', body: { quantity } }).then(announce),
    removeLine: lineId => request(`${CART}/lines/${id(lineId)}`, { method: 'DELETE' }).then(announce),

    listOrders: () => request('/api/v1/members/me/ready-ring-orders'),
    getOrder: orderId => request(`/api/v1/members/me/ready-ring-orders/${id(orderId)}`),
    listPaymentReconciliations: page => request('/api/v1/manager/retail-payment-reconciliations', { query: { page } }),

    listStaffShipments: (query = {}) => request('/api/v1/staff/retail-shipments', { query }),
    getStaffShipment: shipmentId => request(`/api/v1/staff/retail-shipments/${id(shipmentId)}`),
    transitionStaffShipment: (shipmentId, body) => request(`/api/v1/staff/retail-shipments/${id(shipmentId)}/transitions`, { method: 'POST', body }),
    // Proof photos of a shop delivery step (FR-08-089, FR-08-092): uploaded on choice, attached by the step.
    uploadProofPhoto: (shipmentId, blob, fileName, key) => {
      const form = new FormData();
      form.append('file', blob, fileName);
      return request(`/api/v1/staff/retail-shipments/${id(shipmentId)}/proof-photos`, { method: 'POST', form, idempotencyKey: key });
    },
    listStaffProofPhotos: shipmentId => request(`/api/v1/staff/retail-shipments/${id(shipmentId)}/proof-photos`),
    staffProofPhoto: (shipmentId, photoId) => request(`/api/v1/staff/retail-shipments/${id(shipmentId)}/proof-photos/${id(photoId)}/content`, { responseType: 'blob' }),
    listMemberProofPhotos: orderId => request(`/api/v1/members/me/ready-ring-orders/${id(orderId)}/proof-photos`),
    memberProofPhoto: (orderId, photoId) => request(`/api/v1/members/me/ready-ring-orders/${id(orderId)}/proof-photos/${id(photoId)}/content`, { responseType: 'blob' }),

    listBranches: () => request('/api/v1/product-selling-locations', { auth: false }),
    // Counter cash (FR-08-045..047): Staff pickup desk, cash confirmation, pickup milestones, Manager daily cash.
    listStaffPickups: locationId => request('/api/v1/staff/retail-pickups', { query: locationId ? { locationId } : {} }),
    confirmCashCollection: (orderId, amountReceived, key = newCommandId()) => request(`/api/v1/ready-ring-orders/${id(orderId)}/cash-collections`, { method: 'POST', body: { amountReceived }, idempotencyKey: key }),
    // Cash at the counter: payment and handover in one server transaction (Session 2026-11-20).
    collectCashAndHandOver: (orderId, key = newCommandId()) => request(`/api/v1/ready-ring-orders/${id(orderId)}/counter-cash-handovers`, { method: 'POST', idempotencyKey: key }),
    prepareOrder: orderId => request(`/api/v1/ready-ring-orders/${id(orderId)}/preparation`, { method: 'POST' }),
    handOverOrder: orderId => request(`/api/v1/ready-ring-orders/${id(orderId)}/pickup-confirmations`, { method: 'POST' }),
    dailyCash: (locationId, businessDate) => request('/api/v1/manager/retail-cash-collections', { query: { locationId, businessDate } }),
    // Manager "Vùng giao nội thành" of an assigned branch (FR-08-054).
    getDeliveryZone: locationId => request(`/api/v1/manager/retail-delivery-zones/${id(locationId)}`),
    saveDeliveryZone: (locationId, body) => request(`/api/v1/manager/retail-delivery-zones/${id(locationId)}`, { method: 'PUT', body }),
    // Manager "Hoàn tiền bán lẻ" of the assigned branches (FR-08-072, FR-08-078).
    listRefunds: (query = {}) => request('/api/v1/manager/retail-refunds', { query }),
    markRefunded: (refundId, body) => request(`/api/v1/manager/retail-refunds/${id(refundId)}/refunded`, { method: 'POST', body }),
    listSavedVouchers: () => request('/api/v1/members/me/saved-vouchers', { query: { limit: 100 } }),
    listPublicProductPromotions: () => request('/api/v1/promotions', { query: { scope: 'PRODUCT', limit: 100 }, auth: false }),
    getLoyaltyAccount: () => request('/api/v1/members/me/loyalty-accounts/current'),
    previewBenefits: body => request('/api/v1/ready-ring-benefit-previews', { method: 'POST', body }),
    quoteShipping: body => request('/api/v1/ready-ring-shipping-quotes', { method: 'POST', body }),
    createCheckout: (body, key = newCommandId()) => request('/api/v1/ready-ring-orders', { method: 'POST', body, idempotencyKey: key }),
    initiatePayment: (checkoutId, key = newCommandId()) => request(`/api/v1/ready-ring-checkouts/${id(checkoutId)}/payment`, { method: 'POST', idempotencyKey: key }),
    // One cash branch order before Staff confirmed it (FR-08-046); the other branch orders stay.
    // Member "Chuyển sang nhận tại cửa hàng" of a paid delivery order (FR-08-068).
    switchToPickup: orderId => request(`/api/v1/ready-ring-orders/${id(orderId)}/pickup-switches`, { method: 'POST' }),
    cancelOrder: (orderId, key = newCommandId()) => request(`/api/v1/ready-ring-orders/${id(orderId)}/cancellations`, { method: 'POST', idempotencyKey: key }),
    cancelCheckout: (checkoutId, key = newCommandId()) => request(`/api/v1/ready-ring-checkouts/${id(checkoutId)}/cancellations`, { method: 'POST', idempotencyKey: key }),
  };
}
