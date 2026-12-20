import { beforeEach, describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fakeSession, json, mockFetch, renderRoutes } from '../test/render';
import { workshopRoutes } from './routes';
import { addCartLine, clearCart } from './cartStorage';

const SESSION = '11111111-1111-4111-8111-111111111111';
const start = new Date(Date.now() + 2 * 24 * 3600 * 1000).toISOString();
const PROGRAM = {
  id: '9', kind: 'AUTO_DISCOUNT', scope: 'WORKSHOP', name: 'Mừng Giáng sinh', createdAt: '2026-12-01T00:00:00Z',
  discount: { kind: 'PERCENT', percentage: '4' }, minimumEligibleAmount: '0', targets: { packageIds: ['5'] },
};
const quote = extra => ({
  quoteRef: 'q-1', expiresAt: start, grossVnd: 750000, autoDiscountVnd: 30000, voucherDiscountVnd: 0, pointsUsed: 0, pointDiscountVnd: 0,
  finalTotalVnd: 720000, groupCollectionVnd: 100000, remainingAtCheckoutVnd: 620000, paymentMode: 'VNPAY', maxPoints: 0, minRedeemPoints: 0,
  pointValueVnd: 0, reasons: [],
  lines: [{ lineIndex: 0, packageId: 5, packageName: 'Brass', pricePerParticipantVnd: 750000, participantCount: 1, sessions: [],
    tickets: [{ participantOrdinal: 1, packagePriceVnd: 750000, autoDiscountVnd: 30000, voucherDiscountVnd: 0, pointsUsed: 0, pointDiscountVnd: 0,
      finalPriceVnd: 720000, collectedAtBookingVnd: 100000, collectionKind: 'DEPOSIT', remainingVnd: 620000 }] }],
  ...extra,
});

async function openCart(quoted) {
  mockFetch({
    'GET /api/v1/promotions': json(200, { items: [PROGRAM] }),
    'GET /api/v1/workshop-packages/5/locations': json(200, [{ id: 2, name: 'Hoàn Kiếm' }]),
    'GET /api/v1/workshop-packages/5/sessions': json(200, [{ sessionReference: SESSION, scheduledStart: start, scheduledEnd: start, customerSelectable: true, remainingCapacity: 8 }]),
    'POST /api/v1/workshop-cart-quotes': json(201, quoted),
  });
  addCartLine({ packageId: 5, packageName: 'Brass', pricePerParticipantVnd: 750000, sessionReferences: [SESSION], participantCount: 1, locationId: 2 });
  renderRoutes(workshopRoutes, { path: '/workshop-booking/cart', session: fakeSession('signed-out') });
}

async function proceed() {
  const user = userEvent.setup();
  await user.click(await screen.findByRole('checkbox', { name: 'Chọn dòng 1' }));
  await user.click(screen.getByRole('button', { name: 'Chốt thông tin thanh toán' }));
  return screen.findByRole('dialog');
}

describe('where the automatic discount comes from', () => {
  beforeEach(() => clearCart());

  it('names the programme under the cart price and in the quote', async () => {
    await openCart(quote({ autoProgramId: 9 }));
    expect(await screen.findByText('Giảm tự động: Mừng Giáng sinh (4%)')).toBeInTheDocument();
    const dialog = await proceed();
    expect(dialog).toHaveTextContent('Giảm tự động: Mừng Giáng sinh (4%)');
    expect(dialog).toHaveTextContent('không cần nhập mã');
  });

  it('never guesses a name the server did not give', async () => {
    await openCart(quote());
    const dialog = await proceed();
    expect(dialog).toHaveTextContent('Giảm tự động');
    expect(dialog).not.toHaveTextContent('Mừng Giáng sinh');
  });
});
