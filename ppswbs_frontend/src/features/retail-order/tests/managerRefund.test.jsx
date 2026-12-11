import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { json, mockFetch, renderRoutes } from '../../../test/render';
import { REFUND_CODE, RefundList } from '../ui/manager/ManagerRefundPage';

// FE-08 T102 (FR-08-072, FR-08-078) with the wording of Session 2026-12-10: the Manager refunds in the VNPay portal
// (a demo code on the sandbox) and records the refund transaction code.
const refund = overrides => ({
  id: 'r1', branchOrderId: 'o1', orderCode: 'ML261210ABCD', locationId: 1, cause: 'DELIVERY_FAILED', amount: '900000',
  currency: 'VND', originalTransactionReference: '14567890', state: 'PENDING', refundTransactionCode: null,
  refundedByName: null, refundedAt: null, createdAt: '2026-12-10T03:00:00Z', version: 0, ...overrides,
});
const page = (items, counts = {}) => ({ items, page: 0, size: 20, totalElements: items.length, totalPages: items.length ? 1 : 0, pendingCount: 0, refundedCount: 0, ...counts });

function renderList(handlers, initialTab) {
  const calls = mockFetch({
    'GET /api/v1/product-selling-locations': json(200, [{ id: 1, name: 'Hoàn Kiếm' }]),
    ...handlers,
  });
  renderRoutes([{ path: '/manager/retail-refunds', element: <RefundList initialTab={initialTab} /> }], { path: '/manager/retail-refunds' });
  return calls;
}

describe('Manager "Hoàn tiền bán lẻ"', () => {
  afterEach(() => vi.restoreAllMocks());

  it('shows the pending card with its cause, amount, original VNPay number and both tab counts', async () => {
    const calls = renderList({ 'GET /api/v1/manager/retail-refunds': json(200, page([refund()], { pendingCount: 1, refundedCount: 4 })) });

    const card = (await screen.findByText('ML261210ABCD')).closest('article');
    expect(within(card).getByText('Giao không thành công 3 lần')).toBeInTheDocument();
    expect(within(card).getByText(/900\.000/)).toBeInTheDocument();
    expect(within(card).getByText('14567890')).toBeInTheDocument();
    expect(await within(card).findByText(/Hoàn Kiếm/)).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Chờ hoàn tiền/ })).toHaveTextContent('1');
    expect(screen.getByRole('tab', { name: /Đã hoàn tiền/ })).toHaveTextContent('4');
    expect(calls.find(call => call.path === '/api/v1/manager/retail-refunds').query).toMatchObject({ state: 'PENDING', page: '0', size: '20' });
  });

  it('accepts only 1 to 64 visible characters as the refund code', () => {
    expect(REFUND_CODE.test('DEMO-0001')).toBe(true);
    expect(REFUND_CODE.test('x'.repeat(64))).toBe(true);
    ['', 'FT 123', 'x'.repeat(65), 'mã'].forEach(code => expect(REFUND_CODE.test(code), code).toBe(false));
  });

  it('asks again with the amount, order and code, then records the code and reloads', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    let recorded = false;
    const calls = renderList({
      'GET /api/v1/manager/retail-refunds': () => json(200, recorded
        ? page([], { refundedCount: 1 })
        : page([refund()], { pendingCount: 1 })),
      'POST /api/v1/manager/retail-refunds/r1/refunded': () => { recorded = true; return json(200, refund({ state: 'REFUNDED' })); },
    });
    const button = await screen.findByRole('button', { name: 'Xác nhận đã hoàn tiền' });
    expect(button).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Mã giao dịch hoàn tiền'), { target: { value: 'FT 1' } });
    expect(button).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Mã giao dịch hoàn tiền'), { target: { value: ' DEMO-0001 ' } });
    fireEvent.click(button);

    expect(await screen.findByText('Đã ghi nhận hoàn tiền cho đơn ML261210ABCD.')).toBeInTheDocument();
    expect(confirm.mock.calls[0][0]).toMatch(/^Xác nhận đã hoàn 900\.000.* cho đơn ML261210ABCD\? Mã giao dịch: DEMO-0001$/);
    expect(calls.find(call => call.method === 'POST').body).toEqual({ refundTransactionCode: 'DEMO-0001' });
    expect(await screen.findByText('Không có khoản nào chờ hoàn tiền.')).toBeInTheDocument();
  });

  it('sends nothing when the Manager says no, and shows the server refusal of a code', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValue(true);
    const calls = renderList({
      'GET /api/v1/manager/retail-refunds': json(200, page([refund()], { pendingCount: 1 })),
      'POST /api/v1/manager/retail-refunds/r1/refunded': json(409, { code: 'RETAIL_REFUND_CODE_INVALID', message: 'invalid' }),
    });
    fireEvent.change(await screen.findByLabelText('Mã giao dịch hoàn tiền'), { target: { value: 'DEMO-0001' } });
    fireEvent.click(screen.getByRole('button', { name: 'Xác nhận đã hoàn tiền' }));
    expect(calls.some(call => call.method === 'POST')).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: 'Xác nhận đã hoàn tiền' }));
    expect(await screen.findByText('Nhập mã giao dịch hoàn tiền (1–64 ký tự, không có khoảng trắng).')).toBeInTheDocument();
    expect(confirm).toHaveBeenCalledTimes(2);
  });

  it('shows a refunded card with its code, Manager and time, and no field to edit', async () => {
    const calls = renderList({
      'GET /api/v1/manager/retail-refunds': json(200, page([refund({ cause: 'SWITCHED_TO_PICKUP', amount: '30000', state: 'REFUNDED',
        refundTransactionCode: 'DEMO-0001', refundedByName: 'Trần Quản Lý', refundedAt: '2026-12-11T03:00:00Z' })], { refundedCount: 1 })),
    }, 'REFUNDED');

    expect(await screen.findByText(/^Đã hoàn tiền · Mã GD DEMO-0001 · Trần Quản Lý · .+/)).toBeInTheDocument();
    expect(screen.getByText('Chuyển sang nhận tại cửa hàng (hoàn phí giao)')).toBeInTheDocument();
    expect(screen.queryByLabelText('Mã giao dịch hoàn tiền')).toBeNull();
    expect(calls.find(call => call.path === '/api/v1/manager/retail-refunds').query).toMatchObject({ state: 'REFUNDED' });
  });

  it('switches tabs from the first page and says when a tab is empty', async () => {
    const calls = renderList({ 'GET /api/v1/manager/retail-refunds': call => json(200, page([], { pendingCount: 0, refundedCount: 0 })) });
    expect(await screen.findByText('Không có khoản nào chờ hoàn tiền.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: /Đã hoàn tiền/ }));
    expect(await screen.findByText('Chưa có khoản nào đã hoàn tiền.')).toBeInTheDocument();
    await waitFor(() => expect(calls.filter(call => call.path === '/api/v1/manager/retail-refunds').map(call => call.query.state)).toEqual(['PENDING', 'REFUNDED']));
  });
});
