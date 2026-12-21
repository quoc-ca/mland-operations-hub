import { describe, it, expect, beforeEach } from 'vitest';
import { screen, waitFor, within, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fakeSession, json, mockFetch, renderRoutes } from '../test/render';
import { workshopRoutes } from './routes';
import { addCartLine, clearCart } from './cartStorage';

const SESSION_ONE = 'f81d4fae-7dec-11d0-a765-00a0c91e6bf6';
const PACKAGE = {
  packageId: 5,
  name: 'Wax Casting cơ bản',
  publicPrice: '500000',
  requiredSessionCount: 1,
  minParticipants: 1,
  maxParticipants: 4,
};
const BOOK = `/workshops/5/book?locationId=2&session=${SESSION_ONE}&participants=1`;
const start = new Date(Date.now() + 2 * 24 * 3600 * 1000).toISOString();
const end = new Date(Date.now() + 2 * 24 * 3600 * 1000 + 7200 * 1000).toISOString();

const quote = (overrides = {}) => ({
  quoteRef: 'quote-ref-1',
  expiresAt: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
  grossVnd: 500000,
  voucherDiscountVnd: 0,
  pointsUsed: 0,
  pointDiscountVnd: 0,
  finalTotalVnd: 500000,
  groupCollectionVnd: 200000,
  remainingAtCheckoutVnd: 300000,
  paymentMode: 'VNPAY',
  maxPoints: 5000,
  minRedeemPoints: 100,
  pointValueVnd: 10,
  reasons: [],
  lines: [{
    lineIndex: 0,
    packageId: 5,
    packageName: 'Wax Casting cơ bản',
    pricePerParticipantVnd: 500000,
    participantCount: 1,
    sessions: [{ sessionReference: SESSION_ONE, locationReference: 2, ordinal: 1, scheduledStart: start, scheduledEnd: end }],
    tickets: [{ participantOrdinal: 1, packagePriceVnd: 500000, voucherDiscountVnd: 0, pointsUsed: 0, pointDiscountVnd: 0, finalPriceVnd: 500000, collectedAtBookingVnd: 200000, collectionKind: 'DEPOSIT', remainingVnd: 300000 }],
  }],
  ...overrides,
});

const memberHandlers = (quoteHandler) => ({
  'GET /api/v1/accounts/me/profile': json(200, { accountId: 11, role: 'MEMBER', email: 'member@mland.vn', phone: '0901234567' }),
  'GET /api/v1/workshop-packages/5': json(200, PACKAGE),
  'GET /api/v1/workshop-packages/5/locations': json(200, [{ id: 2, name: 'MLAND Quận 1' }]),
  'GET /api/v1/workshop-packages/5/sessions': json(200, [{
    sessionReference: SESSION_ONE,
    scheduledStart: start,
    scheduledEnd: end,
    customerSelectable: true,
    remainingCapacity: 4,
  }]),
  'GET /api/v1/members/me/saved-vouchers': json(200, { items: [] }),
  'GET /api/v1/promotions': json(200, { items: [] }),
  'GET /api/v1/members/me/loyalty-accounts/current': json(200, {
    availablePoints: '12000',
    heldPoints: '0',
    policy: { redeemPointValue: '10', minRedeemPoints: '100' },
  }),
  'POST /api/v1/workshop-cart-quotes': quoteHandler,
});

/**
 * 003.1 FR-034: the point limit is a quote fact. The switch offers exactly the `maxPoints` of the current quote and
 * the screen never computes a cap of its own; `reasons` is Feature 006's own text for a benefit it did not apply.
 */
describe('003.1 FR-033/FR-034 cart benefits of a Member', () => {
  beforeEach(() => { clearCart(); });

  it('offers no point amount before a quote, then exactly the maxPoints of the quote', async () => {
    const user = userEvent.setup();
    const calls = mockFetch(memberHandlers(call => {
      const asked = Number(call.body?.benefitSelection?.requestedPoints || 0);
      return asked > 0
        ? json(201, quote({ pointsUsed: asked, pointDiscountVnd: asked * 10, finalTotalVnd: 450000, groupCollectionVnd: 200000, remainingAtCheckoutVnd: 250000 }))
        : json(201, quote());
    }));
    renderRoutes(workshopRoutes, { path: BOOK, session: fakeSession('signed-in') });

    // The checkout quotes the chosen line on arrival; the point cap only exists once that quote is there.
    await screen.findByText('Xác nhận vé');
    expect(calls.filter(item => item.path === '/api/v1/workshop-cart-quotes')).toHaveLength(1);

    expect(await screen.findByText(/Dùng 5.000 điểm cho giỏ này/)).toBeInTheDocument();
    const enabledSwitch = screen.getByRole('switch', { name: /Dùng điểm thành viên/i });
    expect(enabledSwitch).toBeEnabled();

    // Turning it on asks for exactly maxPoints and the quote is replaced at once.
    await user.click(enabledSwitch);
    await waitFor(() => {
      const quoteCalls = calls.filter(item => item.path === '/api/v1/workshop-cart-quotes');
      expect(quoteCalls).toHaveLength(2);
      expect(quoteCalls[1].body.benefitSelection).toEqual({ choice: 'NONE', voucherCode: null, requestedPoints: '5000' });
    });
    // The booking page shows the points row once, in the shared breakdown under "Xác nhận vé".
    expect(await screen.findByText('Điểm thưởng (5.000 điểm)')).toBeInTheDocument();
  });

  it('keeps the switch off when the quote allows fewer points than the minimum', async () => {
    const user = userEvent.setup();
    mockFetch(memberHandlers(json(201, quote({ maxPoints: 40, minRedeemPoints: 100 }))));
    renderRoutes(workshopRoutes, { path: BOOK, session: fakeSession('signed-in') });

    await screen.findByText('Xác nhận vé');

    expect(await screen.findByText(/Cần tối thiểu 100 điểm để sử dụng/)).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: /Dùng điểm thành viên/i })).toBeDisabled();
  });

  it("shows Feature 006's own reason when a benefit was not applied", async () => {
    const user = userEvent.setup();
    mockFetch(memberHandlers(json(201, quote({
      maxPoints: 0,
      reasons: ['Voucher không áp dụng cho gói workshop này.'],
    }))));
    renderRoutes(workshopRoutes, { path: BOOK, session: fakeSession('signed-in') });

    expect(await screen.findByText('Voucher không áp dụng cho gói workshop này.')).toBeInTheDocument();
    expect(screen.getByText(/Bạn chưa có điểm dùng được cho giỏ này/)).toBeInTheDocument();
  });

  it('suggests only saved vouchers that can apply to this workshop package (BUG-E2E-0009)', async () => {
    const saved = (code, scope, packageIds, availability = 'ACTIVE') => ({
      availability,
      promotion: { code, name: `Voucher ${code}`, scope, targets: { packageIds } },
    });
    const user = userEvent.setup();
    mockFetch({
      ...memberHandlers(json(201, quote())),
      'GET /api/v1/members/me/saved-vouchers': json(200, {
        items: [
          saved('PRODUCT50K', 'PRODUCT', []),
          saved('OTHERPKG', 'WORKSHOP', [1]),
          saved('THISPKG', 'WORKSHOP', [5]),
          saved('ANYPKG', 'WORKSHOP', []),
          saved('EXPIRED', 'WORKSHOP', [], 'EXPIRED'),
        ],
      }),
    });
    renderRoutes(workshopRoutes, { path: BOOK, session: fakeSession('signed-in') });

    await user.click(await screen.findByRole('button', { name: /Voucher MLAND/i }));
    const dialog = await screen.findByRole('dialog', { name: 'Chọn voucher' });

    await within(dialog).findByText('Voucher ANYPKG');
    const options = within(dialog).getAllByRole('button', { pressed: false }).map(item => item.textContent);
    expect(options.some(text => text.includes('THISPKG'))).toBe(true);
    for (const hidden of ['PRODUCT50K', 'OTHERPKG', 'EXPIRED']) {
      expect(dialog.textContent).not.toContain(hidden);
    }
  });

  it('hides a running voucher with no use left or already used up by this Member', async () => {
    const user = userEvent.setup();
    const offer = (code, availability = 'ACTIVE') => ({ kind: 'VOUCHER', code, name: `Voucher ${code}`, availability });
    const calls = mockFetch({
      ...memberHandlers(json(201, quote())),
      'GET /api/v1/members/me/saved-vouchers': json(200, { items: [
        { availability: 'MEMBER_LIMIT_REACHED', promotion: { code: 'USEDUP', name: 'Voucher USEDUP', scope: 'WORKSHOP' } },
      ] }),
      'GET /api/v1/promotions': json(200, { items: [offer('SOLDOUT', 'NO_USES_LEFT'), offer('USEDUP'), offer('STILLOK')] }),
    });
    renderRoutes(workshopRoutes, { path: BOOK, session: fakeSession('signed-in') });

    await screen.findByText('Xác nhận vé');
    await user.click(screen.getByRole('button', { name: /Voucher MLAND/i }));
    const dialog = await screen.findByRole('dialog', { name: 'Chọn voucher' });

    await within(dialog).findByText('Voucher STILLOK');
    expect(dialog.textContent).not.toContain('SOLDOUT');
    expect(dialog.textContent).not.toContain('USEDUP');
    const asked = calls.filter(item => item.path === '/api/v1/workshop-cart-quotes')
      .map(item => item.body.benefitSelection?.voucherCode).filter(Boolean);
    expect(asked).toEqual(['STILLOK']);
  });

  it('offers the same voucher and point picker on the cart page (FR-033)', async () => {
    const user = userEvent.setup();
    const calls = mockFetch(memberHandlers(json(201, quote())));
    const { router } = renderRoutes(workshopRoutes, { path: '/workshops/5', session: fakeSession('signed-in') });

    await user.click(await screen.findByText(/\d{2}\/\d{2}\/\d{4}/));
    await user.click(screen.getByRole('button', { name: 'Thêm vào giỏ' }));
    await act(async () => { await router.navigate('/workshop-booking/cart'); }); // the header cart icon is outside these routes
    await user.click(await screen.findByRole('checkbox', { name: 'Chọn tất cả các dòng' })); // nothing is ticked when the cart opens

    expect(await screen.findByRole('button', { name: /Voucher MLAND/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Chốt thông tin thanh toán' }));

    await waitFor(() => {
      const quoteCall = calls.filter(item => item.path === '/api/v1/workshop-cart-quotes').at(-1);
      // The cart now picks the best voucher and the most points on its own (approved 2026-11-16): no voucher fits
      // here, so the voucher stays off and the quote's own maxPoints (5000) is requested.
      expect(quoteCall.body.benefitSelection).toEqual({ choice: 'NONE', voucherCode: null, requestedPoints: '5000' });
    });
    expect(await screen.findByText(/Dùng 5.000 điểm cho giỏ này/)).toBeInTheDocument();
  });
});

describe('003.1 cart line selection (Shopee-style)', () => {
  it('quotes and books only the ticked lines and keeps the others in the cart', async () => {
    const user = userEvent.setup();
    const calls = mockFetch(memberHandlers(json(201, quote())));
    addCartLine({ packageId: 5, packageName: 'Gói A', pricePerParticipantVnd: 500000, sessionReferences: ['11111111-1111-4111-8111-111111111111'], participantCount: 1 });
    addCartLine({ packageId: 6, packageName: 'Gói B', pricePerParticipantVnd: 300000, sessionReferences: ['22222222-2222-4222-8222-222222222222'], participantCount: 1 });
    renderRoutes(workshopRoutes, { path: '/workshop-booking/cart', session: fakeSession('signed-in') });

    await user.click(await screen.findByRole('checkbox', { name: 'Chọn dòng 1' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Chốt thông tin thanh toán' })).toBeEnabled());
    await user.click(screen.getByRole('button', { name: 'Chốt thông tin thanh toán' }));

    await waitFor(() => {
      const quoteCall = calls.filter(item => item.path === '/api/v1/workshop-cart-quotes').at(-1);
      expect(quoteCall.body.lines).toHaveLength(1);
      expect(quoteCall.body.lines[0].packageId).toBe(5);
    });
  });
});

describe('003.1 cart "Chốt thông tin thanh toán" reuses the auto-picked quote', () => {
  it('opens the confirmation without quoting again while the preview is still valid', async () => {
    const user = userEvent.setup();
    const calls = mockFetch(memberHandlers(json(201, quote())));
    addCartLine({ packageId: 5, packageName: 'Gói A', pricePerParticipantVnd: 500000, sessionReferences: ['11111111-1111-4111-8111-111111111111'], participantCount: 1 });
    renderRoutes(workshopRoutes, { path: '/workshop-booking/cart', session: fakeSession('signed-in') });

    await user.click(await screen.findByRole('checkbox', { name: 'Chọn tất cả các dòng' })); // nothing is ticked when the cart opens
    await screen.findByText(/Tổng sau ưu đãi \(/); // the cart footer total: the preview has arrived
    const quoteCount = () => calls.filter(item => item.path === '/api/v1/workshop-cart-quotes').length;
    const before = quoteCount();
    await user.click(screen.getByRole('button', { name: 'Chốt thông tin thanh toán' }));

    expect((await screen.findAllByText(/liên hệ/i)).length).toBeGreaterThan(0);
    expect(quoteCount()).toBe(before);
  });
});

describe('003.1 a typed voucher the quote does not apply', () => {
  it('is not shown as applied in the voucher row', async () => {
    const user = userEvent.setup();
    clearCart();
    const calls = mockFetch(memberHandlers(call => json(201, call.body?.benefitSelection?.voucherCode
      ? quote({ reasons: ['This voucher has no uses left.'] }) : quote())));
    renderRoutes(workshopRoutes, { path: BOOK, session: fakeSession('signed-in') });

    await screen.findByText('Xác nhận vé');
    await user.click(screen.getByRole('button', { name: /Voucher MLAND/i }));
    await user.type(screen.getByPlaceholderText(/mã/i), 'USEDUP');
    await user.click(screen.getByRole('button', { name: 'Tìm mã' }));
    expect(await screen.findByText(/Mã USEDUP không có trong danh sách đề xuất/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Áp dụng' }));

    // The server is asked about a code outside the list; only its answer says the voucher does not apply.
    await waitFor(() => expect(calls.some(call => call.body?.benefitSelection?.voucherCode === 'USEDUP')).toBe(true));
    const row = await screen.findByRole('button', { name: /Voucher MLAND/i });
    expect(row.querySelector('.benefit-applied')).toBeNull();
  });
});

describe('003.1 FR-031 a voucher that ends between the quote and the confirmation', () => {
  it.each(['cart', 'direct booking'])('drops it, shows the new amount and lets the customer confirm again (%s)', async screenName => {
    const user = userEvent.setup();
    clearCart();
    let ended = false;
    const calls = mockFetch({
      ...memberHandlers(call => {
        const applied = !ended && call.body?.benefitSelection?.voucherCode === 'ENDING';
        return json(201, quote({
          quoteRef: `${ended ? 'new' : 'old'}-${applied ? 'voucher' : 'plain'}-${call.body.benefitSelection.choice}`,
          maxPoints: 0,
          voucherDiscountVnd: applied ? 50000 : 0,
          finalTotalVnd: applied ? 450000 : 500000,
        }));
      }),
      'GET /api/v1/members/me/saved-vouchers': json(200, { items: [{ availability: 'ACTIVE', promotion: { code: 'ENDING', name: 'Sắp hết hạn', scope: 'WORKSHOP' } }] }),
      'POST /api/v1/workshop-booking-groups': () => {
        ended = true;
        return json(409, { code: 'QUOTE_CHANGED', detail: 'The benefit of this cart changed since the quote' });
      },
    });
    if (screenName === 'cart') {
      addCartLine({ packageId: 5, packageName: 'Gói A', pricePerParticipantVnd: 500000, sessionReferences: [SESSION_ONE], participantCount: 1 });
      renderRoutes(workshopRoutes, { path: '/workshop-booking/cart', session: fakeSession('signed-in') });
      await user.click(await screen.findByRole('checkbox', { name: 'Chọn tất cả các dòng' }));
      await screen.findByText(/Tổng sau ưu đãi \(/); // the cart footer total: the preview has arrived
      await user.click(screen.getByRole('button', { name: 'Chốt thông tin thanh toán' }));
    } else {
      renderRoutes(workshopRoutes, { path: BOOK, session: fakeSession('signed-in') });
    }
    const bookings = () => calls.filter(item => item.path === '/api/v1/workshop-booking-groups');
    const confirmButton = () => screen.findByRole('button', { name: 'Xác nhận và giữ chỗ' });

    await waitFor(async () => expect(await confirmButton()).toBeEnabled());
    await user.click(await confirmButton());

    expect(await screen.findByText(/Giá hoặc ưu đãi đã thay đổi/)).toBeInTheDocument();
    expect(bookings()).toHaveLength(1); // the new amount is never confirmed on the customer's behalf
    expect(bookings()[0].body.quoteRef).toBe('old-voucher-VOUCHER');

    await waitFor(async () => expect(await confirmButton()).toBeEnabled());
    await user.click(await confirmButton());
    await waitFor(() => expect(bookings()).toHaveLength(2));
    expect(bookings()[1].body.quoteRef).toBe('new-plain-NONE');
  });
});
