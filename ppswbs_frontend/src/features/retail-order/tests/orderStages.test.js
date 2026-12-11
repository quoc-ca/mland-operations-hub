import { describe, expect, it } from 'vitest';
import { orderTab, statusLabel, tabAfterPlacing } from '../ui/orders/MemberOrdersPage';
import { translate } from '../../../shared/i18n/I18nProvider';
import { messages } from '../messages';

const t = (key, params) => translate(messages, 'vi', key, params);
const tEn = (key, params) => translate(messages, 'en', key, params);

const order = overrides => ({ paymentState: 'PAID', paymentMethod: 'VNPAY', fulfilmentMethod: 'GHTK', fulfilmentState: 'SHIPMENT_PENDING', ...overrides });

describe('FE-08 Member order stages (Session 2026-11-18)', () => {
  it('moves a GHTK order from Chờ lấy hàng to Chờ giao hàng to Đã giao', () => {
    expect(orderTab(order())).toBe('AWAITING_COLLECTION');
    expect(statusLabel(order(), t)).toBe('Đang chuẩn bị hàng');
    expect(statusLabel(order({ fulfilmentState: 'READY_FOR_CARRIER' }), t)).toBe('Chờ GHTK lấy hàng');
    expect(orderTab(order({ fulfilmentState: 'HANDED_TO_CARRIER' }))).toBe('AWAITING_DELIVERY');
    expect(orderTab(order({ fulfilmentState: 'IN_TRANSIT' }))).toBe('AWAITING_DELIVERY');
    expect(orderTab(order({ fulfilmentState: 'DELIVERED' }))).toBe('COMPLETED');
    expect(statusLabel(order({ fulfilmentState: 'DELIVERED' }), t)).toBe('Giao thành công');
  });

  it('keeps a pickup order in Chờ nhận tại cửa hàng until it is collected', () => {
    const pickup = order({ fulfilmentMethod: 'PICKUP', fulfilmentState: null });
    expect(orderTab(pickup)).toBe('AWAITING_PICKUP');
    expect(statusLabel(pickup, t)).toBe('Đang chuẩn bị hàng');
    expect(statusLabel({ ...pickup, fulfilmentState: 'READY_FOR_PICKUP' }, t)).toBe('Sẵn sàng nhận hàng');
    expect(statusLabel({ ...pickup, paymentMethod: 'CASH_AT_COUNTER', paymentState: 'ACCEPTED_UNPAID' }, t)).toBe('Trả tiền khi nhận');
    expect(orderTab({ ...pickup, fulfilmentState: 'PICKED_UP' })).toBe('COMPLETED');
    expect(statusLabel({ ...pickup, fulfilmentState: 'PICKED_UP' }, t)).toBe('Đã nhận tại cửa hàng');
  });

  it('puts an unpaid VNPay order, even one opened at VNPay, in Chờ thanh toán', () => {
    expect(orderTab(order({ paymentState: 'ACCEPTED_UNPAID' }))).toBe('AWAITING_PAYMENT');
    expect(orderTab(order({ paymentState: 'PAYMENT_INITIATED' }))).toBe('AWAITING_PAYMENT');
    expect(orderTab(order({ paymentState: 'EXPIRED' }))).toBe('CANCELLED');
  });

  it('words the same stages in English when the language is en', () => {
    expect(statusLabel(order(), tEn)).toBe('Preparing');
    expect(statusLabel(order({ fulfilmentState: 'READY_FOR_CARRIER' }), tEn)).toBe('Waiting for GHTK pickup');
    expect(statusLabel(order({ fulfilmentState: 'DELIVERED' }), tEn)).toBe('Delivered');
    expect(statusLabel(order({ paymentState: 'EXPIRED' }), tEn)).toBe('Cancelled · expired');
  });

  it('opens the tab of what was just bought, or Tất cả when delivery kinds are mixed', () => {
    expect(tabAfterPlacing([order()])).toBe('AWAITING_COLLECTION');
    expect(tabAfterPlacing([order({ fulfilmentMethod: 'PICKUP' })])).toBe('AWAITING_PICKUP');
    expect(tabAfterPlacing([order(), order({ fulfilmentMethod: 'PICKUP' })])).toBe('ALL');
    expect(tabAfterPlacing([order({ fulfilmentMethod: 'SHOP_DELIVERY', fulfilmentState: 'PREPARING' }), order()])).toBe('AWAITING_COLLECTION');
  });

  // FR-08-050 (Session 2026-12-09): a shop delivery is in Chờ gửi hàng until a shipper takes it, then in Chờ giao hàng.
  it('moves a shop delivery to Chờ giao hàng once a shipper takes it', () => {
    const shop = fulfilmentState => order({ fulfilmentMethod: 'SHOP_DELIVERY', fulfilmentState });
    expect(orderTab(shop('PREPARING'))).toBe('AWAITING_COLLECTION');
    expect(orderTab(shop('AWAITING_SHIPPER'))).toBe('AWAITING_COLLECTION');
    expect(statusLabel(shop('AWAITING_SHIPPER'), t)).toBe('Đang chuẩn bị hàng');
    ['SCHEDULING', 'SCHEDULED', 'OUT_FOR_DELIVERY', 'RETURNING'].forEach(state => expect(orderTab(shop(state)), state).toBe('AWAITING_DELIVERY'));
    expect(statusLabel(shop('SCHEDULING'), t)).toBe('Chờ hẹn giao');
    expect(statusLabel(shop('SCHEDULED'), t)).toBe('Đã hẹn giao');
    expect(statusLabel(shop('OUT_FOR_DELIVERY'), t)).toBe('Đang giao hàng');
    expect(statusLabel(shop('RETURNING'), t)).toBe('Giao không thành công');
    expect(statusLabel(shop('SCHEDULED'), tEn)).toBe('Appointment set');
    expect(orderTab(shop('DELIVERED'))).toBe('COMPLETED');
    expect(statusLabel(shop('DELIVERED'), t)).toBe('Giao thành công');
  });

  // FR-08-071 (Session 2026-12-09): a paid order cancelled after payment keeps PAID and goes to Đã hủy.
  it("puts a paid order cancelled after payment in Đã hủy", () => {
    const cancelled = order({ fulfilmentMethod: "SHOP_DELIVERY", fulfilmentState: "RETURNING", afterSale: { cancelledAt: "2026-12-11T03:00:00Z", cancellationCause: "DELIVERY_FAILED", refunds: [] } });
    expect(orderTab(cancelled)).toBe("CANCELLED");
    expect(statusLabel(cancelled, t)).toBe(t("orders.tab.CANCELLED"));
    expect(orderTab(order({ afterSale: { cancelledAt: null, pickupDeadline: null, refunds: [] } }))).toBe("AWAITING_COLLECTION");
  });
});
