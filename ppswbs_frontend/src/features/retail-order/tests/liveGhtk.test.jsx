import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { json, mockFetch, renderRoutes } from '../../../test/render';
import { I18nProvider } from '../../../shared/i18n/I18nProvider';
import { StaffOrders, ghtkStatus } from '../ui/manager/StaffRetailOrdersPage';
import { MemberDeliveryLines } from '../ui/shopDelivery';
import { messages } from '../messages';

// FE-08 Session 2026-12-11 (T121, FR-08-080, FR-08-085): live GHTK shipments on the Staff page
// and the Member card (the partner portal left them on Session 2026-12-12).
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

  it('tells Staff that GHTK cancelled the order before pickup so they pack it again (FR-08-081)', async () => {
    renderStaff([ghtkRow('PREPARING', { live: true, label: null, statusCode: -1, creationState: null })]);

    const card = (await screen.findByText('ML-g1')).closest('article');
    expect(within(card).getByRole('alert')).toHaveTextContent('GHTK đã huỷ đơn. Bấm “Đã chuẩn bị xong” để gửi lại cho GHTK.');
    expect(within(card).getByRole('button', { name: 'Đã chuẩn bị xong' })).toBeInTheDocument();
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

  it('gives the Member the GHTK tracking number and GHTK\'s estimated delivery', async () => {
    render(<I18nProvider initialLanguage="vi"><MemberDeliveryLines delivery={{ method: 'GHTK', fee: '30000',
      trackingNumber: 'S23174273.HN4-A8.1', estimatedDelivery: 'Chiều 2026-12-11', failures: [] }} /></I18nProvider>);
    await waitFor(() => expect(screen.getByText('Mã vận đơn GHTK: S23174273.HN4-A8.1')).toBeInTheDocument());
    expect(screen.getByText('GHTK dự kiến giao: Chiều 2026-12-11')).toBeInTheDocument();
  });

  // Session 2026-12-19: what GHTK reports is shown on both sides, and the Staff page reads it again on its own.

  it('tells Staff that GHTK could not deliver instead of saying GHTK is delivering', async () => {
    renderStaff([ghtkRow('HANDED_TO_CARRIER', { live: true, label: 'S1.A1.9', statusCode: 9, statusAt: '2026-12-19T08:00:00Z',
      creationState: 'CREATED' })]);

    const card = (await screen.findByText('ML-g1')).closest('article');
    const note = within(card).getByText(/GHTK báo: Không giao được hàng/);
    expect(note).toHaveClass('warn');
    expect(note).toHaveTextContent('GHTK sẽ giao lại hoặc hoàn hàng về shop');
    expect(within(card).queryByText('GHTK đang giao hàng.')).toBeNull();
  });

  it('keeps the stage line when there is no GHTK status (simulated carrier)', async () => {
    renderStaff([ghtkRow('HANDED_TO_CARRIER', null)]);

    const card = (await screen.findByText('ML-g1')).closest('article');
    expect(within(card).getByText('GHTK đang giao hàng.')).toBeInTheDocument();
  });

  it('reads the parcels again when Staff come back to the tab and shows GHTK\'s new status', async () => {
    const rows = [ghtkRow('HANDED_TO_CARRIER', { live: true, label: 'S1.A1.9', statusCode: 4, creationState: 'CREATED' })];
    const calls = renderStaff(rows);
    const card = (await screen.findByText('ML-g1')).closest('article');
    expect(within(card).getByText(/GHTK báo: Đang giao hàng/)).toBeInTheDocument();
    const reads = () => calls.filter(call => call.path === '/api/v1/staff/retail-pickups').length;
    const before = reads();

    rows[0] = ghtkRow('HANDED_TO_CARRIER', { live: true, label: 'S1.A1.9', statusCode: 9, creationState: 'CREATED' });
    fireEvent.focus(window);

    expect(await screen.findByText(/GHTK báo: Không giao được hàng/)).toBeInTheDocument();
    expect(reads()).toBe(before + 1);
  });

  it('gives the Member GHTK\'s status in plain words and leaves out a code it does not know', async () => {
    const { rerender } = render(<I18nProvider initialLanguage="vi"><MemberDeliveryLines delivery={{ method: 'GHTK', fee: '30000',
      trackingNumber: 'S1.A1.9', ghtkStatusCode: 9, ghtkStatusAt: '2026-12-19T08:00:00Z', failures: [] }} /></I18nProvider>);
    await waitFor(() => expect(screen.getByText(/Trạng thái GHTK: Chưa giao được hàng, GHTK sẽ giao lại hoặc hoàn về cửa hàng/)).toBeInTheDocument());

    rerender(<I18nProvider initialLanguage="vi"><MemberDeliveryLines delivery={{ method: 'GHTK', fee: '30000',
      trackingNumber: 'S1.A1.9', ghtkStatusCode: 45, failures: [] }} /></I18nProvider>);
    await waitFor(() => expect(screen.queryByText(/Trạng thái GHTK/)).toBeNull());
    expect(screen.getByText('Mã vận đơn GHTK: S1.A1.9')).toBeInTheDocument();
  });
});
