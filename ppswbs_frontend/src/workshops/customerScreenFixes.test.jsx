import React, { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fakeSession, json, mockFetch, renderRoutes } from '../test/render';
import { I18nProvider } from '../shared/i18n/I18nProvider';
import { workshopRoutes } from './routes';
import { addCartLine, clearCart, readCart } from './cartStorage';
import { foundryGapTooShort, sameDaySlotsTooClose, workingDaysBetween } from './bookingSelection';
import { GroupDetailCard } from './GroupDetailCard';
import { TicketCountInput } from './TicketCountInput';

// Regression tests of the customer workshop screens review of 2026-12-20.
const SESSION = 'f81d4fae-7dec-11d0-a765-00a0c91e6bf6';
const SECOND = 'a81d4fae-7dec-11d0-a765-00a0c91e6bf6';
const CART = '/workshop-booking/cart';
const at = (days, hours = 0) => new Date(Date.now() + days * 24 * 3600 * 1000 + hours * 3600 * 1000).toISOString();
const line = patch => ({
  packageId: 5, packageName: 'Gói A', pricePerParticipantVnd: 500000, locationId: 2,
  sessionReferences: [SESSION], participantCount: 1, maxParticipants: 2, ...patch,
});
const live = remainingCapacity => ({
  sessionReference: SESSION, scheduledStart: at(3), scheduledEnd: at(3, 2), customerSelectable: remainingCapacity > 0, remainingCapacity,
});
const reads = list => ({
  'GET /api/v1/workshop-packages/5/locations': json(200, [{ id: 2, name: 'MLAND Quận 1' }]),
  'GET /api/v1/workshop-packages/5/sessions': json(200, list),
});
const openCart = () => renderRoutes(workshopRoutes, { path: CART, session: fakeSession('signed-out') });
const plus = () => screen.getByRole('button', { name: /tăng/i });

describe('cart ticket count', () => {
  beforeEach(() => { clearCart(); });

  it('follows the live seats, not the number stored when the line was added', async () => {
    const user = userEvent.setup();
    addCartLine(line({ participantCount: 2 }));
    mockFetch(reads([live(6)]));
    openCart();

    await waitFor(() => expect(plus()).toBeEnabled());
    await user.click(plus());
    expect(readCart()[0].participantCount).toBe(3);
  });

  it('offers no raise and prints no stray number when the session is full', async () => {
    addCartLine(line());
    mockFetch(reads([live(0)]));
    openCart();

    expect(await screen.findByText(/đã hết chỗ hoặc không còn mở đặt/)).toBeInTheDocument();
    expect(plus()).toBeDisabled();
    expect(screen.queryByText('0')).toBeNull();
  });

  it('reads "12" as twelve and can be emptied while typing', async () => {
    const user = userEvent.setup();
    const commits = [];
    function Box() {
      const [value, setValue] = useState(1);
      return <TicketCountInput aria-label="Số vé" value={value} min={1} max={20} onCommit={next => { commits.push(next); setValue(next); }} />;
    }
    render(<Box />);
    const box = screen.getByLabelText('Số vé');
    await user.clear(box);
    expect(box).toHaveValue(null);
    expect(commits).toEqual([]);
    await user.type(box, '12');
    expect(commits.at(-1)).toBe(12);
    await user.clear(box);
    await user.tab();
    expect(box).toHaveValue(12);
  });
});

describe('foundry working days between sessions (003.1 FR-003b)', () => {
  it('counts Monday to Friday strictly between, on the shop calendar', () => {
    // Monday 2026-12-21 to Thursday 2026-12-24: Tuesday and Wednesday.
    expect(workingDaysBetween('2026-12-21T02:00:00Z', '2026-12-24T02:00:00Z')).toBe(2);
    // Friday to Monday: only a weekend.
    expect(workingDaysBetween('2026-12-18T02:00:00Z', '2026-12-21T02:00:00Z')).toBe(0);
    // 18:00 UTC on Sunday is already Monday in Ho Chi Minh City.
    expect(workingDaysBetween('2026-12-20T18:00:00Z', '2026-12-22T02:00:00Z')).toBe(0);
  });

  it('is a rule only for packages that ask for it', () => {
    const pair = [{ scheduledStart: '2026-12-24T02:00:00Z' }, { scheduledStart: '2026-12-21T02:00:00Z' }];
    expect(foundryGapTooShort(pair, 3)).toBe(true);
    expect(foundryGapTooShort(pair, 2)).toBe(false);
    expect(foundryGapTooShort(pair, null)).toBe(false);
  });

  it('the package page says so and does not offer booking two sessions of one day', async () => {
    const user = userEvent.setup();
    const day = at(1).slice(0, 10);
    mockFetch({
      ...reads([
        { ...live(6), scheduledStart: `${day}T02:00:00Z`, scheduledEnd: `${day}T04:30:00Z` },
        { ...live(6), sessionReference: SECOND, scheduledStart: `${day}T07:00:00Z`, scheduledEnd: `${day}T09:30:00Z` },
      ]),
      'GET /api/v1/workshop-packages/5': json(200, {
        packageId: 5, name: 'Wax', publicPrice: '500000', requiredSessionCount: 2, requiredFoundryWorkingDaysBetweenSessions: 3,
      }),
    });
    renderRoutes(workshopRoutes, { path: '/workshops/5', session: fakeSession('signed-out') });

    expect(await screen.findByText(/cách nhau ít nhất 3 ngày làm việc/)).toBeInTheDocument();
    expect(await screen.findByText('2 buổi, mỗi buổi 2,5 giờ')).toBeInTheDocument();
    for (let picked = 0; picked < 2; picked += 1) await user.click(screen.getAllByRole('button', { pressed: false })[0]);
    expect(screen.getAllByRole('button', { pressed: true })).toHaveLength(2);
    expect(screen.getAllByRole('alert').map(node => node.textContent)).toContainEqual(expect.stringMatching(/cần ít nhất 3 ngày làm việc/));
    expect(screen.getByRole('button', { name: 'Đặt ngay' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Thêm vào giỏ' })).toBeDisabled();
  });
});

describe('slots between two sessions of one day (003.1 FR-003b)', () => {
  const slot = (day, start, end, patch) => ({ locationId: 2, scheduledStart: `${day}T${start}:00+07:00`, scheduledEnd: `${day}T${end}:00+07:00`, ...patch });
  const [morning, noon, evening] = [['09:30', '12:00'], ['13:00', '16:00'], ['16:00', '19:00']].map(([start, end]) => slot('2026-12-21', start, end));

  it('refuses neighbours, allows a slot in between, even when that slot is full and not listed', () => {
    expect(sameDaySlotsTooClose([noon, morning], 1, [morning, noon, evening])).toBe(true);
    expect(sameDaySlotsTooClose([morning, evening], 1, [morning, noon, evening])).toBe(false);
    expect(sameDaySlotsTooClose([morning, evening], 1, [morning, evening])).toBe(false);
    expect(sameDaySlotsTooClose([morning, evening], 2, [morning, noon, evening])).toBe(true);
  });

  it('applies only to one day and one branch, and only when the package asks', () => {
    expect(sameDaySlotsTooClose([morning, slot('2026-12-22', '13:00', '16:00')], 1)).toBe(false);
    expect(sameDaySlotsTooClose([morning, { ...noon, locationId: 3 }], 1)).toBe(false);
    expect(sameDaySlotsTooClose([morning, noon], 0)).toBe(false);
  });

  it('the package page explains it and does not offer booking', async () => {
    const user = userEvent.setup();
    const day = at(1).slice(0, 10);
    mockFetch({
      ...reads([
        { ...live(6), ...slot(day, '09:30', '12:00') },
        { ...live(6), ...slot(day, '13:00', '16:00'), sessionReference: SECOND },
      ]),
      'GET /api/v1/workshop-packages/5': json(200, { packageId: 5, name: 'Wax', publicPrice: '500000', requiredSessionCount: 2, minimumSameDaySlotGap: 1 }),
    });
    renderRoutes(workshopRoutes, { path: '/workshops/5', session: fakeSession('signed-out') });
    await screen.findByText(/giữa hai buổi có ít nhất 1 ca/);
    await screen.findAllByRole('button', { pressed: false });
    for (let picked = 0; picked < 2; picked += 1) await user.click(screen.getAllByRole('button', { pressed: false })[0]);
    expect(screen.getByText(/phải có ít nhất 1 ca ở giữa/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Đặt ngay' })).toBeDisabled();
  });
});

describe('payment-return page', () => {
  const originalUrl = window.location.href;
  afterEach(() => { window.history.replaceState(null, '', originalUrl); vi.unstubAllGlobals(); });

  it('reads the group again after a ticket is sent there', async () => {
    const user = userEvent.setup();
    const path = '/workshop-booking/WG-20261201-FIX/payment-return';
    window.history.replaceState(null, '', path);
    let sent = false;
    const calls = mockFetch({
      'GET /api/v1/accounts/me/profile': json(200, { accountId: 11, role: 'MEMBER', email: 'member@mland.vn' }),
      'GET /api/v1/workshop-booking-groups/WG-20261201-FIX': () => json(200, group({ tickets: [{ ...ticket, recipientEmailMasked: sent ? 'ba***@mland.vn' : null }] })),
      'POST /api/v1/workshop-tickets/WT-9/recipient/checks': json(200, { match: 'NONE' }),
      'PUT /api/v1/workshop-tickets/WT-9/recipient': () => { sent = true; return json(200, { ticketCode: 'WT-9', recipientEmailMasked: 'ba***@mland.vn', onlineRecipientChangesRemaining: 1 }); },
    });
    renderRoutes(workshopRoutes, { path, session: fakeSession('signed-in') });
    await user.click(await screen.findByRole('button', { name: 'Gửi vé' }));
    const groupReads = () => calls.filter(call => call.path === '/api/v1/workshop-booking-groups/WG-20261201-FIX').length;
    const before = groupReads();
    await user.type(screen.getByLabelText(/Email người nhận vé/), 'ban@mland.vn');
    const sendButtons = screen.getAllByRole('button', { name: 'Gửi vé' });
    await user.click(sendButtons[sendButtons.length - 1]);
    await waitFor(() => expect(sent).toBe(true));
    // The updated ticket is handed to the page's callback; it used to be taken for a click event and threw.
    await waitFor(() => expect(groupReads()).toBeGreaterThan(before));
  });
});

const ticket = {
  ticketCode: 'WT-9', lineIndex: 0, participantOrdinal: 1, packageId: 5, packageName: 'Wax', ticketStatus: 'CONFIRMED',
  financialStatus: 'PAID', finalPriceVnd: 500000, collectedAtBookingVnd: 500000, collectionKind: 'FULL', remainingVnd: 0,
  recipientEmailMasked: null, onlineRecipientChangesRemaining: 2, attendanceStatus: null, qrReference: null,
  sessions: [{ sessionReference: SESSION, ordinal: 1, scheduledStart: at(3), scheduledEnd: at(3, 2) }],
};
const group = patch => ({
  groupCode: 'WG-20261201-FIX', groupStatus: 'CONFIRMED', paymentMode: 'VNPAY', groupCollectionVnd: 500000,
  lines: [{ lineIndex: 0, packageId: 5, packageName: 'Wax', pricePerParticipantVnd: 500000, ticketCount: 1, sessionReferences: [SESSION] }],
  tickets: [ticket], ...patch,
});
const card = value => (
  <I18nProvider initialLanguage="vi"><GroupDetailCard group={value} authorization="Bearer member-token" onTicketUpdated={() => {}} /></I18nProvider>
);

describe('a background read of the booking group', () => {
  afterEach(() => { vi.unstubAllGlobals(); });
  const preview = { 'GET /api/v1/workshop-ticket-cancellation-previews': json(200, { tickets: [{ ticketCode: 'WT-9', cancellable: true, benefitOutcome: 'VALID_CANCELLATION', pointsUsed: 0, pointsReturned: 0, pointsForfeited: 0 }] }) };

  it('keeps the form the buyer is filling in', async () => {
    const user = userEvent.setup();
    mockFetch(preview);
    const { rerender } = render(card(group()));
    await user.click(screen.getByRole('button', { name: 'Hủy vé' }));
    await user.type(screen.getByLabelText('Lý do hủy'), 'Bận việc');
    rerender(card(group()));
    expect(screen.getByLabelText('Lý do hủy')).toHaveValue('Bận việc');
  });

  it('keeps the result of a cancellation made here', async () => {
    const user = userEvent.setup();
    mockFetch({ ...preview, 'POST /api/v1/workshop-tickets/WT-9/cancellations': json(201, { ticketCode: 'WT-9', benefitOutcome: 'VALID_CANCELLATION', pointsReturned: 0 }) });
    const { rerender } = render(card(group()));
    await user.click(screen.getByRole('button', { name: 'Hủy vé' }));
    await user.type(screen.getByLabelText('Lý do hủy'), 'Bận việc');
    await user.click(screen.getByRole('button', { name: 'Xác nhận hủy vé' }));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('WT-9'));
    rerender(card(group({ tickets: [{ ...ticket, ticketStatus: 'CANCELLED' }] })));
    expect(screen.getByRole('status')).toHaveTextContent('WT-9');
  });
});

describe('"Đặt ngay" and the cart', () => {
  beforeEach(() => { clearCart(); });

  it('a direct booking leaves the cart as it was', async () => {
    const user = userEvent.setup();
    addCartLine(line({ packageId: 9, sessionReferences: [SECOND] }));
    const calls = mockFetch({
      ...reads([live(6)]),
      'GET /api/v1/workshop-packages/5': json(200, { packageId: 5, name: 'Wax', publicPrice: '500000', requiredSessionCount: 1 }),
      'POST /api/v1/workshop-cart-quotes': json(201, {
        quoteRef: 'q-1', expiresAt: at(1), grossVnd: 500000, voucherDiscountVnd: 0, pointsUsed: 0, pointDiscountVnd: 0, finalTotalVnd: 500000,
        groupCollectionVnd: 500000, remainingAtCheckoutVnd: 0, paymentMode: 'VNPAY', maxPoints: 0, reasons: [],
        lines: [{ lineIndex: 0, packageId: 5, packageName: 'Wax', pricePerParticipantVnd: 500000, participantCount: 1, sessions: [], tickets: [] }],
      }),
      'POST /api/v1/workshop-booking-groups': json(201, group({ groupStatus: 'PENDING_PAYMENT', tickets: [{ ...ticket, ticketStatus: 'PENDING_PAYMENT' }], paymentDeadlineAt: at(1), holdExpiresAt: at(1) })),
    });
    renderRoutes(workshopRoutes, { path: `/workshops/5/book?locationId=2&session=${SESSION}&participants=1`, session: fakeSession('signed-out') });
    await user.type(await screen.findByLabelText(/Email nhận vé/i), 'guest@mland.vn');
    await user.type(screen.getByLabelText(/Số điện thoại liên hệ/i), '0901234567');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Xác nhận và giữ chỗ' })).toBeEnabled());
    await user.click(screen.getByRole('button', { name: 'Xác nhận và giữ chỗ' }));
    await waitFor(() => expect(calls.some(call => call.path === '/api/v1/workshop-booking-groups')).toBe(true));
    expect(await screen.findByText(/WG-20261201-FIX/)).toBeInTheDocument();
    expect(readCart()).toHaveLength(1);
  });
});

describe('"Vé của tôi" money wording', () => {
  it('never says an expired or unpaid group was paid', async () => {
    const list = [
      group({ groupCode: 'WG-20261201-EXP', groupStatus: 'EXPIRED', groupCollectionVnd: 111000 }),
      group({ groupCode: 'WG-20261201-PEN', groupStatus: 'PENDING_PAYMENT', groupCollectionVnd: 222000, paymentDeadlineAt: at(1), holdExpiresAt: at(1) }),
      group({ groupCode: 'WG-20261201-CON', groupCollectionVnd: 333000 }),
    ];
    mockFetch({
      'GET /api/v1/accounts/me/profile': json(200, { accountId: 11, role: 'MEMBER', email: 'member@mland.vn' }),
      'GET /api/v1/members/me/workshop-booking-groups': json(200, list),
      'GET /api/v1/workshop-booking-groups': json(200, list),
    });
    renderRoutes(workshopRoutes, { path: '/workshop-booking/lookup', session: fakeSession('signed-in') });

    expect(await screen.findByText(/Cần thanh toán/)).toHaveTextContent('222.000');
    expect(screen.getByText(/Thanh toán khi đặt/)).toHaveTextContent('333.000');
    expect(screen.queryByText(/111\.000/)).toBeNull();
  });
});
