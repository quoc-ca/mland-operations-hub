import { describe, it, expect, beforeEach } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fakeSession, json, mockFetch, renderRoutes } from '../test/render';
import { workshopRoutes } from './routes';
import { addCartLine, clearCart } from './cartStorage';

const OPEN = 'f81d4fae-7dec-11d0-a765-00a0c91e6bf6';
const CLOSED = 'a81d4fae-7dec-11d0-a765-00a0c91e6bf7';
const line = session => addCartLine({
  packageId: 5, packageName: 'Gói A', pricePerParticipantVnd: 500000, locationId: 2,
  sessionReferences: [session], participantCount: 1, maxParticipants: 8,
});
const QUOTE = {
  quoteRef: 'q-1', expiresAt: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
  grossVnd: 500000, autoDiscountVnd: 0, voucherDiscountVnd: 0, pointsUsed: 0, pointDiscountVnd: 0,
  finalTotalVnd: 500000, groupCollectionVnd: 100000, remainingAtCheckoutVnd: 400000, paymentMode: 'VNPAY', lines: [],
};

describe('003.1 FR-031 dropping a refused cart line', () => {
  beforeEach(() => { clearCart(); });

  it('unticks the refused line, keeps it in the cart and quotes the other lines again before any hold', async () => {
    const user = userEvent.setup();
    line(OPEN);
    line(CLOSED);
    const calls = mockFetch({
      'GET /api/v1/workshop-packages/5/locations': json(200, [{ id: 2, name: 'MLAND Quận 1' }]),
      'GET /api/v1/workshop-packages/5/sessions': json(200, [
        { sessionReference: OPEN, customerSelectable: true, remainingCapacity: 4 },
        { sessionReference: CLOSED, customerSelectable: true, remainingCapacity: 4 },
      ]),
      'POST /api/v1/workshop-cart-quotes': json(201, QUOTE),
      'POST /api/v1/workshop-booking-groups': json(409, {
        code: 'CART_LINE_UNAVAILABLE', detail: 'A session in the cart is not currently available',
        correlationId: 'corr-2', failingLines: [1],
      }),
    });
    renderRoutes(workshopRoutes, { path: '/workshop-booking/cart', session: fakeSession('signed-out') });

    await user.click(await screen.findByRole('checkbox', { name: 'Chọn tất cả các dòng' }));
    await user.click(screen.getByRole('button', { name: 'Chốt thông tin thanh toán' }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(/Email nhận vé/i), 'guest@mland.vn');
    await user.type(within(dialog).getByLabelText(/Số điện thoại liên hệ/i), '0901234567');
    await user.click(within(dialog).getByRole('button', { name: 'Xác nhận và giữ chỗ' }));

    expect(await within(dialog).findByText(/Dòng 2 – Gói A.*: ca không còn mở bán/)).toBeInTheDocument();
    expect(within(dialog).queryByText(/corr-2/)).toBeNull();
    await user.click(within(dialog).getByRole('button', { name: 'Bỏ dòng lỗi và báo giá lại' }));

    expect(await screen.findByRole('button', { name: 'Xác nhận và giữ chỗ' })).toBeInTheDocument();
    const quotes = calls.filter(call => call.method === 'POST' && call.path.includes('workshop-cart-quotes'));
    expect(quotes.at(-1).body.lines).toHaveLength(1);
    expect(quotes.at(-1).body.lines[0].sessionReferences).toEqual([OPEN]);
    expect(calls.filter(call => call.path.includes('workshop-booking-groups'))).toHaveLength(1);
  });
});
