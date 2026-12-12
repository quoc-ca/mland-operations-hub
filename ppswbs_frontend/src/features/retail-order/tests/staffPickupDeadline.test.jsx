import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import { json, mockFetch, renderRoutes } from '../../../test/render';
import { StaffOrders } from '../ui/manager/StaffRetailOrdersPage';
import { pickupTab } from '../ui/manager/staffTabs';

// T105 (FR-08-069, Session 2026-12-10): the 72-hour deadline of a paid pickup on the Staff counter, and the order
// cancelled at that deadline.
vi.mock('../../../shared/auth/useRole', () => ({ useRole: () => 'STAFF' }));

const afterSale = overrides => ({ cancellationCause: null, cancelledAt: null, switchedToPickupAt: null, pickupDeadline: null, refunds: [], ...overrides });
const order = (id, overrides = {}) => ({
  id, orderCode: `ML-${id}`, locationId: 1, paymentMethod: 'VNPAY', paymentState: 'PAID', payableAmount: '500000',
  orderedAt: '2026-12-10T02:00:00Z', items: [], ...overrides,
});
const ready = { order: order('r', { afterSale: afterSale({ pickupDeadline: '2026-12-14T03:00:00Z' }) }), fulfilmentState: 'READY_FOR_PICKUP', pickupReadyConfirmed: true };
const lapsed = {
  order: order('x', { afterSale: afterSale({ cancellationCause: 'PICKUP_NOT_COLLECTED', cancelledAt: '2026-12-14T03:01:00Z', pickupDeadline: '2026-12-14T03:00:00Z' }) }),
  fulfilmentState: 'READY_FOR_PICKUP', pickupReadyConfirmed: true,
};

function render(initialTab) {
  mockFetch({
    'GET /api/v1/staff/retail-pickups': json(200, [ready, lapsed]),
    'GET /api/v1/staff/retail-shipments': json(200, { items: [] }),
    'GET /api/v1/product-selling-locations': json(200, []),
  });
  renderRoutes([{ path: '/staff/retail-orders', element: <StaffOrders initialTab={initialTab} /> }], { path: '/staff/retail-orders' });
}

describe('Pickup deadline on the Staff counter', () => {
  it('moves an order cancelled at its deadline out of Chờ khách nhận', () => {
    expect(pickupTab(ready)).toBe('TO_HAND_OVER');
    expect(pickupTab(lapsed)).toBe('HISTORY');
  });

  it('shows "Nhận hàng trước" on an order waiting for the customer', async () => {
    render('TO_HAND_OVER');
    const card = (await screen.findByText('ML-r')).closest('article');
    expect(within(card).getByText(/^Nhận hàng trước .*10:00/)).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'Giao cho khách' })).toBeInTheDocument();
    expect(screen.queryByText('ML-x')).toBeNull();
  });

  it('shows the lapsed order as cancelled with its reason and no handover', async () => {
    render('HISTORY');
    const card = (await screen.findByText('ML-x')).closest('article');
    expect(within(card).getByText('Đã hủy')).toBeInTheDocument();
    expect(within(card).getByText('Lý do hủy: Quá 72 giờ không đến nhận')).toBeInTheDocument();
    expect(within(card).queryByRole('button', { name: 'Giao cho khách' })).toBeNull();
  });
});
