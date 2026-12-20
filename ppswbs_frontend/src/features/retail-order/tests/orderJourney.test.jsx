import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { json, mockFetch, renderRoutes } from '../../../test/render';
import { readyRingSalesRoutes } from '../routes/routes';
import { displayTime } from '../ui/orderCode';

// FE-08 FR-08-095 (Session 2026-12-20): the Member's order journey in the order details, newest first.
vi.mock('../../../shared/auth/useRole', () => ({ useRole: () => 'MEMBER' }));
vi.mock('../../../shared/auth/RouteAccessGuard', () => import('../../../test/passThroughGuard'));

const NOW = new Date('2026-12-21T02:00:00Z');
const base = (id, method, extra = {}) => ({
  id, locationId: 1, fulfilmentMethod: method, paymentState: 'PAID', fulfilmentState: 'DELIVERED',
  subtotal: '560000', shippingCharge: '30000', payableAmount: '590000', discountAmount: '0',
  orderedAt: '2026-12-09T03:00:00Z', paidAt: '2026-12-09T03:01:00Z', completedAt: '2026-12-10T07:05:00Z',
  checkoutId: `c-${id}`, paymentMethod: 'VNPAY', counterPaymentDeadline: null, orderCode: `ML-${id}`, checkoutOrderCount: 1,
  paymentDeadline: null,
  items: [{ variantId: 11, productName: `Nhẫn ${id}`, sku: 'CL-7', size: 7, quantity: 1, unitPrice: '560000', lineTotal: '560000', productId: 42 }],
  ...extra,
});
const step = (kind, at, extra = {}) => ({ kind, at, reason: null, attempt: null, appointmentDate: null, appointmentSlot: null, amount: null, ...extra });

function renderOrders(orders, extra = {}) {
  mockFetch({
    'GET /api/v1/accounts/me/profile': json(200, { role: 'MEMBER', fullName: 'Khách' }),
    'GET /api/v1/members/me/ready-ring-orders': json(200, orders),
    'GET /api/v1/product-selling-locations': json(200, [{ id: 1, name: 'Mland Hà Nội – Tây Hồ' }]),
    ...extra,
  });
  renderRoutes(readyRingSalesRoutes, { path: '/member/orders' });
}

/** Opens the details of the card of {@code product} and returns its journey steps as text. */
async function openJourney(product) {
  const card = (await screen.findByRole('link', { name: new RegExp(product) })).closest('article');
  expect(within(card).queryByRole('list', { name: 'Hành trình đơn hàng' })).toBeNull();
  fireEvent.click(within(card).getByRole('button', { name: /Bấm để xem chi tiết/ }));
  const journey = within(card).getByRole('list', { name: 'Hành trình đơn hàng' });
  return { card, journey, steps: within(journey).getAllByRole('listitem') };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  URL.createObjectURL = vi.fn(() => 'blob:preview');
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('Order journey of the Member', () => {
  it('lists every step of a shop delivery newest first, the newest one highlighted, with the delivery photos', async () => {
    const order = base('SD', 'SHOP_DELIVERY', {
      delivery: { method: 'SHOP_DELIVERY', fee: '30000', deliveryWindow: 'ANY_TIME', failures: [], customerReschedules: 0, proofPhotoCount: 1 },
      journey: [
        step('DELIVERED', '2026-12-10T07:05:00Z'),
        step('OUT_FOR_DELIVERY', '2026-12-10T06:00:00Z', { attempt: 2 }),
        step('RESCHEDULED', '2026-12-10T01:00:00Z', { appointmentDate: '2026-12-10', appointmentSlot: 'AFTERNOON' }),
        step('DELIVERY_FAILED', '2026-12-09T09:00:00Z', { attempt: 1, reason: 'CUSTOMER_ABSENT' }),
        step('SCHEDULING', '2026-12-09T04:00:00Z'),
        step('PAID', '2026-12-09T03:01:00Z'),
        step('ORDERED', '2026-12-09T03:00:00Z'),
        step('SOMETHING_NEW', '2026-12-09T03:00:00Z'),
      ],
    });
    renderOrders([order], {
      'GET /api/v1/members/me/ready-ring-orders/SD/proof-photos': json(200, { photos: [] }),
    });

    const { steps } = await openJourney('Nhẫn SD');

    expect(steps.map(item => item.querySelector('.journey-text').textContent)).toEqual([
      'Giao hàng thành công Xem ảnh giao hàng',
      'Nhân viên đang trên đường giao (lần 2/3)',
      'Đã đổi lịch giao sang Chiều 10/12 (12:00–17:00)',
      'Giao không thành công lần 1/3: Khách vắng khi shop đến',
      'Nhân viên shop đã nhận giao, sẽ gọi cho bạn để hẹn giờ giao',
      'Đã thanh toán',
      'Đặt hàng thành công',
    ]);
    expect(steps[0].querySelector('time')).toHaveTextContent(displayTime('2026-12-10T07:05:00Z'));
    expect(steps[0].querySelector('time')).toHaveAttribute('datetime', '2026-12-10T07:05:00Z');
    expect(steps[0]).toHaveClass('current');
    expect(steps[3]).toHaveClass('warn');
    expect(steps[1]).not.toHaveClass('current');
    expect(within(steps[0]).getByRole('button', { name: 'Xem ảnh giao hàng' })).toBeInTheDocument();
  });

  it('shows a GHTK order the steps GHTK moved it through', async () => {
    renderOrders([base('GH', 'GHTK', {
      delivery: { method: 'GHTK', fee: '30000', failures: [], customerReschedules: 0 },
      journey: [
        step('HANDED_TO_CARRIER', '2026-12-09T08:00:00Z'),
        step('READY_FOR_CARRIER', '2026-12-09T05:00:00Z'),
        step('PREPARING', '2026-12-09T03:01:00Z'),
        step('PAID', '2026-12-09T03:01:00Z'),
        step('ORDERED', '2026-12-09T03:00:00Z'),
      ],
      fulfilmentState: 'HANDED_TO_CARRIER', completedAt: null,
    })]);

    const { steps } = await openJourney('Nhẫn GH');

    expect(steps.map(item => item.querySelector('.journey-text').textContent)).toEqual([
      'GHTK đã lấy hàng, đơn đang được giao',
      'Đã đóng gói, chờ GHTK đến lấy hàng',
      'Shop đang chuẩn bị hàng',
      'Đã thanh toán',
      'Đặt hàng thành công',
    ]);
  });

  it('shows a pickup order cancelled at the deadline with its refund', async () => {
    renderOrders([base('PU', 'PICKUP', {
      fulfilmentState: 'READY_FOR_PICKUP', completedAt: null, delivery: null,
      afterSale: { cancellationCause: 'PICKUP_NOT_COLLECTED', cancelledAt: '2026-12-13T03:00:00Z', switchedToPickupAt: null,
        pickupDeadline: '2026-12-13T03:00:00Z', refunds: [] },
      journey: [
        step('REFUNDED', '2026-12-14T03:00:00Z', { reason: 'PICKUP_NOT_COLLECTED', amount: '590000' }),
        step('REFUND_REQUESTED', '2026-12-13T03:00:00Z', { reason: 'PICKUP_NOT_COLLECTED', amount: '590000' }),
        step('CANCELLED', '2026-12-13T03:00:00Z', { reason: 'PICKUP_NOT_COLLECTED' }),
        step('READY_FOR_PICKUP', '2026-12-10T03:00:00Z'),
        step('PAID', '2026-12-09T03:01:00Z'),
        step('ORDERED', '2026-12-09T03:00:00Z'),
      ],
    })]);

    const { steps } = await openJourney('Nhẫn PU');

    expect(steps.map(item => item.querySelector('.journey-text').textContent.replace(/\s/g, ' '))).toEqual([
      'Đã hoàn 590.000 ₫ · Quá 72 giờ không đến nhận',
      'Chờ hoàn 590.000 ₫ · Quá 72 giờ không đến nhận',
      'Đơn đã huỷ: Quá 72 giờ không đến nhận',
      'Hàng đã sẵn sàng tại cửa hàng, mời bạn đến nhận',
      'Đã thanh toán',
      'Đặt hàng thành công',
    ]);
    expect(steps[2]).toHaveClass('warn');
    expect(screen.queryByRole('button', { name: 'Xem ảnh giao hàng' })).toBeNull();
  });

  it('shows no journey when the server sends none', async () => {
    renderOrders([base('OLD', 'PICKUP', { fulfilmentState: 'PICKED_UP' })]);
    const card = (await screen.findByRole('link', { name: /Nhẫn OLD/ })).closest('article');
    fireEvent.click(within(card).getByRole('button', { name: /Bấm để xem chi tiết/ }));
    expect(within(card).queryByText('Hành trình đơn hàng')).toBeNull();
  });
});
