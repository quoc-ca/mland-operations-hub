import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { json, mockFetch, renderRoutes } from '../../../test/render';
import { I18nProvider } from '../../../shared/i18n/I18nProvider';
import { StaffOrders, ghtkStatus } from '../ui/manager/StaffRetailOrdersPage';
import { CarrierOrdersPage, canReturnToShop } from '../ui/carrier/CarrierPages';
import { MemberDeliveryLines } from '../ui/shopDelivery';
import { messages } from '../messages';

// FE-08 Session 2026-12-11 (T121, FR-08-080, FR-08-085): live GHTK shipments on the Staff page, the partner portal
// and the Member card.
vi.mock('../../../shared/auth/useRole', () => ({ useRole: () => 'STAFF' }));

const ghtkRow = (status, ghtk) => ({
  id: 'g1', branchOrderId: 'o-g1', orderCode: 'ML-g1', locationId: 1, mockTrackingNumber: 'S0000000001', status, version: 2,
  recipientName: 'Khách G', wardName: 'Phường Cửa Nam', provinceName: 'Hà Nội', createdAt: '2026-12-11T01:00:00Z',
  payableAmount: '530000', itemQuantity: 1, fulfilmentMethod: 'GHTK', shopDelivery: null, ghtk,
});

function renderStaff(rows, transition) {
  const calls = mockFetch({
    'GET /api/v1/staff/retail-pickups': json(200, []),
    'GET /api/v1/staff/retail-shipments': call => json(200, { items: rows.filter(row => row.status === call.query.status) }),
    'GET /api/v1/product-selling-locations': json(200, []),
    'POST /api/v1/staff/retail-shipments/g1/transitions': transition || json(200, { id: 'g1', status: 'READY_FOR_CARRIER', version: 3 }),
  });
  renderRoutes([{ path: '/staff/retail-orders', element: <StaffOrders /> }], { path: '/staff/retail-orders' });
  return calls;
}

describe('Live GHTK shipments (Session 2026-12-11)', () => {
  afterEach(() => vi.restoreAllMocks());

  it('names GHTK statuses in GHTK\'s own words and shows an unknown code as its number', () => {
    const t = key => messages.vi[key] ?? key;
    expect(ghtkStatus(3, t)).toBe('Đã lấy hàng/Đã nhập kho');
    expect(ghtkStatus(-1, t)).toBe('Hủy đơn hàng');
    expect(ghtkStatus(45, t)).toBe('GHTK 45');
  });

  it('shows GHTK\'s refusal on the card and says the order was not created when GHTK refuses again', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    renderStaff([ghtkRow('PREPARING', { live: false, label: null, creationState: 'FAILED',
      creationError: 'Đơn hàng thiếu thông tin địa chỉ (Đường hoặc Phường).' })],
    json(200, { id: 'g1', status: 'PREPARING', version: 3 }));

    const card = (await screen.findByText('ML-g1')).closest('article');
    expect(within(card).getByRole('alert')).toHaveTextContent('GHTK chưa nhận đơn: Đơn hàng thiếu thông tin địa chỉ');
    fireEvent.click(within(card).getByRole('button', { name: 'Đã chuẩn bị xong' }));

    expect(await screen.findByText('GHTK chưa nhận đơn ML-g1. Xem lý do trên thẻ.')).toBeInTheDocument();
  });

  it('shows no tracking number before GHTK has the order when the server leaves the simulated one out', async () => {
    renderStaff([{ ...ghtkRow('PREPARING', null), mockTrackingNumber: null }]);

    const card = (await screen.findByText('ML-g1')).closest('article');
    expect(within(card).getByText(/· GHTK$/)).toBeInTheDocument();
    fireEvent.click(within(card).getByText('Khách G'));
    expect(within(card).queryByText('Mã vận đơn')).not.toBeInTheDocument();
  });

  it('shows the GHTK label instead of the internal number once GHTK has the order', async () => {
    renderStaff([ghtkRow('READY_FOR_CARRIER', { live: true, label: 'S23174273.HN4-A8.1000069586', statusCode: 12,
      statusAt: '2026-12-11T02:00:00Z', readAt: '2026-12-11T02:05:00Z', creationState: 'CREATED', estimatedDelivery: 'Chiều 2026-12-11' })]);

    const card = (await screen.findByText('ML-g1')).closest('article');
    expect(within(card).getByText(/GHTK S23174273\.HN4-A8\.1000069586/)).toBeInTheDocument();
    expect(within(card).queryByText(/S0000000001/)).toBeNull();
  });

  it('keeps a real GHTK order read-only in the partner portal', async () => {
    const item = { id: 'g1', trackingNumber: 'S23174273.HN4-A8.1', status: 'HANDED_TO_CARRIER', version: 3, orderCode: 'ML-g1',
      pickupLocationId: 1, recipientName: 'Khách G', itemQuantity: 1, shippingCharge: '30000', createdAt: '2026-12-11T01:00:00Z', live: true };
    expect(canReturnToShop(item)).toBe(false);
    mockFetch({
      'GET /api/v1/product-selling-locations': json(200, []),
      'GET /api/v1/carrier/shipments': json(200, { items: [item], page: 0, size: 200, totalElements: 1, totalPages: 1 }),
    });
    renderRoutes([{ path: '/carrier/orders', element: <CarrierOrdersPage /> }], { path: '/carrier/orders' });

    const card = (await screen.findByText('S23174273.HN4-A8.1')).closest('article');
    expect(within(card).getByText('Đơn GHTK thật: GHTK cập nhật trạng thái, cổng này chỉ để xem.')).toBeInTheDocument();
    expect(within(card).queryAllByRole('button')).toHaveLength(0);
  });

  it('gives the Member the GHTK tracking number and GHTK\'s estimated delivery', async () => {
    render(<I18nProvider initialLanguage="vi"><MemberDeliveryLines delivery={{ method: 'GHTK', fee: '30000',
      trackingNumber: 'S23174273.HN4-A8.1', estimatedDelivery: 'Chiều 2026-12-11', failures: [] }} /></I18nProvider>);
    await waitFor(() => expect(screen.getByText('Mã vận đơn GHTK: S23174273.HN4-A8.1')).toBeInTheDocument());
    expect(screen.getByText('GHTK dự kiến giao: Chiều 2026-12-11')).toBeInTheDocument();
  });
});
