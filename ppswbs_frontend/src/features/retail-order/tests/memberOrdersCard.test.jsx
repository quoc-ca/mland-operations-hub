import { vi, describe, expect, it } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { canSwitchToPickup } from '../ui/orders/MemberOrdersPage';
import { json, mockFetch, renderRoutes } from '../../../test/render';
import { readyRingSalesRoutes } from '../routes/routes';

vi.mock('../../../shared/auth/RouteAccessGuard', () => import('../../../test/passThroughGuard'));

// Thinh, 2026-11-23: on a completed order the product opens its product page; only "Bấm để xem chi tiết" opens the
// order details.
const order = (id, fulfilmentState, overrides = {}) => ({
  id, locationId: 1, fulfilmentMethod: 'GHTK', paymentState: 'PAID', fulfilmentState,
  subtotal: '560000', shippingCharge: '0', payableAmount: '558714', discountAmount: '1286',
  orderedAt: '2026-11-20T03:00:00Z', paidAt: '2026-11-20T03:01:00Z', completedAt: fulfilmentState === 'DELIVERED' ? '2026-11-20T17:24:00Z' : null,
  checkoutId: `c-${id}`, paymentMethod: 'VNPAY', counterPaymentDeadline: null, orderCode: `ML${id}`, checkoutOrderCount: 1,
  paymentDeadline: null,
  items: [{ variantId: 11, productName: 'Nhẫn bạc cành lá citrine', sku: 'CL-7', size: 7, quantity: 1, unitPrice: '560000', lineTotal: '560000', productId: 42 }],
  ...overrides,
});

const render = orders => {
  mockFetch({
    'GET /api/v1/accounts/me/profile': json(200, { role: 'MEMBER', fullName: 'Khách' }),
    'GET /api/v1/members/me/ready-ring-orders': json(200, orders),
    'GET /api/v1/product-selling-locations': json(200, [{ id: 1, name: 'Mland Hà Nội – Tây Hồ' }]),
  });
  renderRoutes(readyRingSalesRoutes, { path: '/member/orders' });
};

describe('Member order card', () => {
  it('links the product of a delivered order to its product page and opens details only from the button', async () => {
    render([order('A1', 'DELIVERED')]);

    const link = await screen.findByRole('link', { name: /Nhẫn bạc cành lá citrine/ });
    expect(link).toHaveAttribute('href', '/products/42');

    const card = link.closest('article');
    fireEvent.click(within(card).getByText('Size 7 · x1').closest('li'));
    expect(within(card).queryByText('Mã đơn')).not.toBeInTheDocument();

    fireEvent.click(within(card).getByRole('button', { name: /Bấm để xem chi tiết/ }));
    expect(within(card).getByText('Mã đơn')).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: /Thu gọn/ })).toHaveAttribute('aria-expanded', 'true');
  });

  it('links the product in every tab, also while shipping and after a cancellation', async () => {
    render([
      order('B2', 'HANDED_TO_CARRIER'),
      order('C3', 'CANCELLED', { paymentState: 'CANCELLED', paidAt: null, items: [{ ...order('x', 'x').items[0], productId: 43 }] }),
    ]);

    const links = await screen.findAllByRole('link', { name: /Nhẫn bạc cành lá citrine/ });
    expect(links.map(link => link.getAttribute('href'))).toEqual(['/products/42', '/products/43']);
  });
});

// Session 2026-11-23: a delivered order offers "Mua lại" and "Đánh giá"; "Đánh giá" opens one review screen for the
// whole order and turns into "Xem đánh giá" once every product of the order is reviewed (FE-11 eligible sources).
describe('Member order card review action', () => {
  const renderWithSources = (orders, sources) => {
    mockFetch({
      'GET /api/v1/accounts/me/profile': json(200, { role: 'MEMBER', fullName: 'Khách' }),
      'GET /api/v1/members/me/ready-ring-orders': json(200, orders),
      'GET /api/v1/product-selling-locations': json(200, [{ id: 1, name: 'Mland Hà Nội – Tây Hồ' }]),
      'GET /api/v1/reviews/eligible-sources': json(200, { items: sources }),
    });
    renderRoutes(readyRingSalesRoutes, { path: '/member/orders' });
  };
  const line = (orderId, extra = {}) => ({ sourceType: 'RETAIL_ORDER_LINE', sourceReference: `L-${orderId}`, targetType: 'RETAIL_PRODUCT', targetReference: '42', orderId, eligible: true, ...extra });

  it('shows "Mua lại" and "Đánh giá" on a delivered order, and "Đánh giá" opens the review of that order', async () => {
    renderWithSources([order('A1', 'DELIVERED')], [line('A1')]);

    const card = (await screen.findByText('Nhẫn bạc cành lá citrine')).closest('article');
    expect(within(card).getByRole('button', { name: 'Mua lại' })).toBeInTheDocument();
    expect(await within(card).findByRole('link', { name: 'Đánh giá' })).toHaveAttribute('href', '/reviews/orders/A1');
  });

  it('turns into "Xem đánh giá" once every product of the order is reviewed', async () => {
    renderWithSources([order('A1', 'DELIVERED')], [line('A1', { alreadyReviewed: true, reviewId: 'r1' })]);

    const card = (await screen.findByText('Nhẫn bạc cành lá citrine')).closest('article');
    expect(await within(card).findByRole('link', { name: 'Xem đánh giá' })).toHaveAttribute('href', '/member/reviews?tab=reviewed');
    expect(within(card).queryByRole('link', { name: 'Đánh giá' })).toBeNull();
  });

  it('offers no review on an order still being delivered or cancelled', async () => {
    renderWithSources([
      order('B2', 'HANDED_TO_CARRIER'),
      order('C3', 'CANCELLED', { paymentState: 'CANCELLED', paidAt: null }),
    ], []);

    await screen.findAllByText('Nhẫn bạc cành lá citrine');
    expect(screen.queryByRole('link', { name: 'Đánh giá' })).toBeNull();
  });
});

// FR-08-075 (Session 2026-12-10): a shop delivery card shows the method and fee, the window, the Staff in charge by name
// and phone, the appointment, the attempt with the reschedules used and each counted failure with reason and time.
describe('Member shop delivery card', () => {
  const delivery = {
    method: 'SHOP_DELIVERY', fee: '30000', deliveryWindow: 'OFFICE_HOURS', shipperName: 'Nhân viên A', shipperPhone: '0911000001',
    appointmentDate: '2026-12-12', appointmentSlot: 'MORNING', attempt: 2, customerReschedules: 1,
    failures: [{ attempt: 1, reason: 'CUSTOMER_ABSENT', at: '2026-12-10T07:30:00Z' }],
  };

  it('shows the delivery lines while the order is on its way', async () => {
    render([order('D4', 'SCHEDULED', { fulfilmentMethod: 'SHOP_DELIVERY', shippingCharge: '30000', delivery })]);

    const card = (await screen.findByText('Nhẫn bạc cành lá citrine')).closest('article');
    expect(within(card).getByText(/ · Shop giao · 30\.000\s₫$/)).toBeInTheDocument();
    expect(within(card).getByText('Đã hẹn giao')).toBeInTheDocument();
    expect(within(card).getByText('Khung giờ nhận: Giờ hành chính')).toBeInTheDocument();
    expect(within(card).getByText('Người giao: Nhân viên A · 0911000001')).toBeInTheDocument();
    expect(within(card).getByText('Lịch hẹn: Sáng 12/12 (8:00–12:00)')).toBeInTheDocument();
    expect(within(card).getByText('Đang giao lần 2/3 · Đã dời lịch 1/2')).toBeInTheDocument();
    expect(within(card).getByText(/^Lần 1 không thành công: Khách vắng khi shop đến · .*14:30/)).toBeInTheDocument();
  });

  it('shows only the window before a shipper takes the order, and no delivery lines once delivered', async () => {
    const waiting = { ...delivery, shipperName: null, shipperPhone: null, appointmentDate: null, appointmentSlot: null, attempt: 1, customerReschedules: 0, failures: [] };
    render([
      order('E5', 'AWAITING_SHIPPER', { fulfilmentMethod: 'SHOP_DELIVERY', delivery: waiting }),
      order('F6', 'DELIVERED', { fulfilmentMethod: 'SHOP_DELIVERY', delivery }),
    ]);

    const [preparing, delivered] = (await screen.findAllByText('Nhẫn bạc cành lá citrine')).map(name => name.closest('article'));
    expect(within(preparing).getByText('Đang chuẩn bị hàng')).toBeInTheDocument();
    expect(within(preparing).getByText('Khung giờ nhận: Giờ hành chính')).toBeInTheDocument();
    expect(within(preparing).queryByText(/^Người giao:/)).toBeNull();
    expect(within(preparing).queryByText(/^Đang giao lần/)).toBeNull();
    expect(within(preparing).queryByText(/GHTK/)).toBeNull();
    expect(within(delivered).queryByText(/^Khung giờ nhận/)).toBeNull();
    expect(within(delivered).queryByText(/^Người giao:/)).toBeNull();
    // The details of the delivered order still say who delivered it (Session 2026-12-12).
    fireEvent.click(within(delivered).getByRole('button', { name: /Bấm để xem chi tiết/ }));
    expect(within(delivered).getByText('Người giao')).toBeInTheDocument();
    expect(within(delivered).getByText('Nhân viên A · 0911000001')).toBeInTheDocument();
    fireEvent.click(within(preparing).getByRole('button', { name: /Bấm để xem chi tiết/ }));
    expect(within(preparing).queryByText('Người giao')).toBeNull();
  });
});

// FR-08-069/071/075 with the wording of Session 2026-12-10.
describe('Member card after payment', () => {
  it('moves a paid order cancelled after payment to Đã hủy with its cause and refund', async () => {
    render([
      order('G7', 'RETURNING', { fulfilmentMethod: 'SHOP_DELIVERY', afterSale: {
        cancellationCause: 'DELIVERY_FAILED', cancelledAt: '2026-12-11T03:00:00Z', switchedToPickupAt: null, pickupDeadline: null,
        refunds: [{ cause: 'DELIVERY_FAILED', amount: '530000', state: 'PENDING', refundTransactionCode: null, refundedAt: null }],
      } }),
      order('H8', 'RETURNED', { afterSale: {
        cancellationCause: 'INSPECTION_FAILED', cancelledAt: '2026-12-11T03:00:00Z', switchedToPickupAt: null, pickupDeadline: null,
        refunds: [{ cause: 'INSPECTION_FAILED', amount: '558714', state: 'REFUNDED', refundTransactionCode: 'DEMO-0001', refundedAt: '2026-12-11T05:00:00Z' }],
      } }),
    ]);

    const [failed, inspected] = (await screen.findAllByText('Nhẫn bạc cành lá citrine')).map(name => name.closest('article'));
    expect(within(failed).getByText('Lý do hủy: Giao không thành công 3 lần')).toBeInTheDocument();
    expect(within(failed).getByText(/^Hoàn tiền: 530\.000\s₫ · Chờ hoàn tiền$/)).toBeInTheDocument();
    expect(within(inspected).getByText('Lý do hủy: Đồng kiểm không đạt')).toBeInTheDocument();
    expect(within(inspected).getByText(/^Hoàn tiền: 558\.714\s₫ · Đã hoàn tiền · Mã GD DEMO-0001$/)).toBeInTheDocument();
    expect(within(failed).queryByText(/^Người giao:/)).toBeNull();
  });

  it('shows "Nhận hàng trước" on a ready pickup order', async () => {
    render([order('J9', 'READY_FOR_PICKUP', { fulfilmentMethod: 'PICKUP', afterSale: {
      cancellationCause: null, cancelledAt: null, switchedToPickupAt: null, pickupDeadline: '2026-12-14T03:00:00Z', refunds: [],
    } })]);

    const card = (await screen.findByText('Nhẫn bạc cành lá citrine')).closest('article');
    expect(within(card).getByText(/^Nhận hàng trước .*10:00/)).toBeInTheDocument();
  });
});

// T106 (FR-08-068, Session 2026-12-10): "Chuyển sang nhận tại cửa hàng".
describe('Member switch to store pickup', () => {
  const shop = (id, fulfilmentState, overrides = {}) => order(id, fulfilmentState, {
    fulfilmentMethod: 'SHOP_DELIVERY', shippingCharge: '30000',
    delivery: { method: 'SHOP_DELIVERY', fee: '30000', deliveryWindow: 'ANY_TIME', failures: [], customerReschedules: 0 }, ...overrides,
  });
  const renderWithSwitch = (orders, response) => {
    const calls = mockFetch({
      'GET /api/v1/accounts/me/profile': json(200, { role: 'MEMBER', fullName: 'Khách', emailVerified: true }),
      'GET /api/v1/members/me/ready-ring-orders': json(200, orders),
      'GET /api/v1/product-selling-locations': json(200, [{ id: 1, name: 'Mland Hà Nội – Tây Hồ' }]),
      'POST /api/v1/ready-ring-orders/S1/pickup-switches': response || json(200, {}),
    });
    renderRoutes(readyRingSalesRoutes, { path: '/member/orders' });
    return calls;
  };

  it('offers the switch until the shop leaves and says whether the fee is refunded', async () => {
    expect(canSwitchToPickup(shop('a', 'SCHEDULED'))).toBe(true);
    expect(canSwitchToPickup(shop('b', 'OUT_FOR_DELIVERY'))).toBe(false);
    expect(canSwitchToPickup(order('c', 'READY_FOR_CARRIER'))).toBe(true);
    expect(canSwitchToPickup(order('d', 'HANDED_TO_CARRIER'))).toBe(false);
    expect(canSwitchToPickup(order('e', 'READY_FOR_CARRIER', { paymentState: 'ACCEPTED_UNPAID' }))).toBe(false);
    expect(canSwitchToPickup(shop('f', 'SCHEDULED', { afterSale: { switchedToPickupAt: '2026-12-11T03:00:00Z', refunds: [] } }))).toBe(false);

    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    renderWithSwitch([shop('S1', 'SCHEDULED')]);
    fireEvent.click(await screen.findByRole('button', { name: 'Chuyển sang nhận tại cửa hàng' }));
    expect(confirm).toHaveBeenLastCalledWith(expect.stringMatching(/^Chuyển đơn MLS1 sang nhận tại Mland Hà Nội – Tây Hồ\? Phí giao 30\.000\s₫ sẽ được hoàn\. Hàng giữ 72 giờ kể từ khi sẵn sàng\.$/));
    confirm.mockRestore();
  });

  it('says the fee is kept once an attempt was made, and sends the switch', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const failed = shop('S1', 'SCHEDULING', { delivery: { method: 'SHOP_DELIVERY', fee: '30000', failures: [{ attempt: 1, reason: 'CUSTOMER_ABSENT', at: '2026-12-10T07:30:00Z' }], customerReschedules: 0 } });
    const calls = renderWithSwitch([failed]);
    fireEvent.click(await screen.findByRole('button', { name: 'Chuyển sang nhận tại cửa hàng' }));
    expect(confirm.mock.calls[0][0]).toContain('Phí giao không được hoàn vì shop đã đi giao.');
    await waitFor(() => expect(calls.some(call => call.method === 'POST' && call.path === '/api/v1/ready-ring-orders/S1/pickup-switches')).toBe(true));
    confirm.mockRestore();
  });

  it('shows a switched order as a store pickup with its deadline and fee refund', async () => {
    renderWithSwitch([shop('S2', 'READY_FOR_PICKUP', { afterSale: {
      cancellationCause: null, cancelledAt: null, switchedToPickupAt: '2026-12-11T03:00:00Z', pickupDeadline: '2026-12-14T03:00:00Z',
      refunds: [{ cause: 'SWITCHED_TO_PICKUP', amount: '30000', state: 'PENDING', refundTransactionCode: null, refundedAt: null }],
    } })]);
    const card = (await screen.findByText('Nhẫn bạc cành lá citrine')).closest('article');
    expect(within(card).getByText('Sẵn sàng nhận hàng')).toBeInTheDocument();
    expect(within(card).getByText(/^Nhận hàng trước /)).toBeInTheDocument();
    expect(within(card).getByText(/^Hoàn tiền: 30\.000\s₫ · Chờ hoàn tiền$/)).toBeInTheDocument();
    expect(within(card).queryByRole('button', { name: 'Chuyển sang nhận tại cửa hàng' })).toBeNull();
    expect(within(card).queryByText(/Shop giao/)).toBeNull();
  });
});

// T049: page states of "Đơn mua" — empty, empty tab, error with retry, and tabs with counts.
describe('Member orders page states (T049)', () => {
  const page = handlers => {
    mockFetch({
      'GET /api/v1/accounts/me/profile': json(200, { role: 'MEMBER', fullName: 'Khách' }),
      'GET /api/v1/product-selling-locations': json(200, [{ id: 1, name: 'Mland Hà Nội – Tây Hồ' }]),
      ...handlers,
    });
    renderRoutes(readyRingSalesRoutes, { path: '/member/orders' });
  };

  it('invites a Member without orders to shop', async () => {
    page({ 'GET /api/v1/members/me/ready-ring-orders': json(200, []) });

    expect(await screen.findByText('Bạn chưa có đơn mua nào.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Mua sắm ngay' })).toHaveAttribute('href', '/products');
  });

  it('counts orders per tab and says when a tab is empty', async () => {
    page({ 'GET /api/v1/members/me/ready-ring-orders': json(200, [order('D4', 'DELIVERED')]) });

    const done = await screen.findByRole('tab', { name: /Đã giao/ });
    expect(within(done).getByText('1')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Đã hủy' }));
    expect(screen.getByRole('tab', { name: 'Đã hủy' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Chưa có đơn hàng nào ở mục này.')).toBeInTheDocument();
  });

  it('shows the error with a retry, and the orders after retrying', async () => {
    let down = true;
    page({ 'GET /api/v1/members/me/ready-ring-orders': () => (down ? json(503, { code: 'SERVICE_UNAVAILABLE', message: 'Tạm thời không phục vụ được.' }) : json(200, [order('E5', 'DELIVERED')])) });

    const retry = await screen.findByRole('button', { name: 'Thử lại' });
    down = false;
    fireEvent.click(retry);

    expect(await screen.findByRole('link', { name: /Nhẫn bạc cành lá citrine/ })).toBeInTheDocument();
  });
});

// QS-20: the browser coming back from VNPay with "00" never marks the order paid; only the server's state does.
describe('Return from VNPay (QS-20)', () => {
  const back = (paymentState, calls = { n: 0 }) => {
    mockFetch({
      'GET /api/v1/accounts/me/profile': json(200, { role: 'MEMBER', fullName: 'Khách' }),
      'GET /api/v1/product-selling-locations': json(200, [{ id: 1, name: 'Mland Hà Nội – Tây Hồ' }]),
      'GET /api/v1/members/me/ready-ring-orders': () => { calls.n += 1; return json(200, [order('F6', null, { checkoutId: 'chk-6', paymentState,
        paidAt: paymentState === 'PAID' ? '2026-11-20T03:01:00Z' : null, paymentDeadline: '2099-01-01T00:00:00Z' })]); },
    });
    renderRoutes(readyRingSalesRoutes, { path: '/member/orders?vnp_TxnRef=chk-6&vnp_ResponseCode=00' });
    return calls;
  };

  it('keeps an order the server has not confirmed as unpaid and checks again', async () => {
    const calls = back('PAYMENT_INITIATED');

    expect(await screen.findByText('Đang xác nhận thanh toán với VNPay…')).toBeInTheDocument();
    expect(screen.queryByText('Thanh toán thành công. Mland đang chuẩn bị hàng cho bạn.')).toBeNull();
    await waitFor(() => expect(calls.n).toBeGreaterThan(1), { timeout: 4000 });
  });

  it('says the payment succeeded once the server has it as paid', async () => {
    back('PAID');

    expect(await screen.findByText('Thanh toán thành công. Mland đang chuẩn bị hàng cho bạn.')).toBeInTheDocument();
  });
});
