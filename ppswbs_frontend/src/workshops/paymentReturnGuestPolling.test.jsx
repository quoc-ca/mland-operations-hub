import React from 'react';
import { describe, it, expect, afterEach, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fakeSession, json, mockFetch, renderRoutes } from '../test/render';
import { workshopRoutes } from './routes';

// 003.1 (2026-12-01): a Guest read counts against the lookup limit, so the payment-return page reads a Guest's group in
// the background only while it waits for a payment result, once a minute, and stops for 15 minutes after a 429.
const SESSION_ONE = 'f81d4fae-7dec-11d0-a765-00a0c91e6bf6';
const GROUP_CODE = 'WG-20261201-POLL';
const LOOKUP = 'POST /api/v1/workshop-booking-group-lookups';

const ticket = (n, status) => ({
  ticketCode: `WT-${n}`, lineIndex: 0, participantOrdinal: n, packageId: 5, packageName: 'Wax Casting cơ bản', ticketStatus: status,
  financialStatus: 'UNPAID', finalPriceVnd: 500000, collectedAtBookingVnd: 200000, collectionKind: 'DEPOSIT', remainingVnd: 300000,
});
const group = groupStatus => ({
  groupCode: GROUP_CODE, groupStatus, paymentMode: 'VNPAY', groupCollectionVnd: 400000,
  holdExpiresAt: groupStatus === 'PENDING_PAYMENT' ? new Date(Date.now() + 60 * 60 * 1000).toISOString() : null,
  paymentDeadlineAt: groupStatus === 'PENDING_PAYMENT' ? new Date(Date.now() + 50 * 60 * 1000).toISOString() : null,
  lines: [{ lineIndex: 0, packageId: 5, packageName: 'Wax Casting cơ bản', pricePerParticipantVnd: 500000, ticketCount: 1, sessionReferences: [SESSION_ONE] }],
  tickets: [ticket(1, groupStatus)],
});

describe('payment-return page background reads for a Guest', () => {
  const originalUrl = window.location.href;
  afterEach(() => { window.history.replaceState(null, '', originalUrl); vi.unstubAllGlobals(); vi.useRealTimers(); });

  async function open(lookup) {
    window.history.replaceState(null, '', `/workshop-booking/${GROUP_CODE}/payment-return`);
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const calls = mockFetch({ [LOOKUP]: lookup });
    renderRoutes(workshopRoutes, { path: `/workshop-booking/${GROUP_CODE}/payment-return`, session: fakeSession('signed-out') });
    await user.type(await screen.findByPlaceholderText('0901234567'), '0901234567');
    await user.click(screen.getByRole('button', { name: 'Xem trạng thái nhóm' }));
    const count = () => calls.filter(call => call.path === '/api/v1/workshop-booking-group-lookups').length;
    await waitFor(() => expect(count()).toBe(1));
    return count;
  }

  it('does not read a confirmed group in the background', async () => {
    const count = await open(() => json(200, group('CONFIRMED')));
    await vi.advanceTimersByTimeAsync(10 * 60 * 1000);
    expect(count()).toBe(1);
  }, 30000);

  it('reads a group that waits for payment once a minute, and stops for 15 minutes after a 429', async () => {
    let reads = 0;
    const count = await open(() => (++reads <= 2 ? json(200, group('PENDING_PAYMENT')) : json(429, { code: 'RATE_LIMIT_EXCEEDED', limit: 30, windowSeconds: 900, retryAfterSeconds: 600 })));
    await vi.advanceTimersByTimeAsync(30 * 1000); // not before a minute (the Member cadence is 20 s)
    expect(count()).toBe(1);
    await vi.advanceTimersByTimeAsync(40 * 1000);
    await waitFor(() => expect(count()).toBe(2));
    await vi.advanceTimersByTimeAsync(60 * 1000);
    await waitFor(() => expect(count()).toBe(3)); // this read is refused with 429
    await vi.advanceTimersByTimeAsync(14 * 60 * 1000);
    expect(count()).toBe(3);
    await vi.advanceTimersByTimeAsync(2 * 60 * 1000);
    await waitFor(() => expect(count()).toBe(4));
  }, 30000); // 17 minutes of fake time with a 1 s countdown tick is slow when the whole folder runs in parallel
});
