import React from 'react';
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { json, mockFetch } from '../test/render';
import { I18nProvider } from '../shared/i18n/I18nProvider';
import { GroupDetailCard } from './GroupDetailCard';
import { addCartLine, cartLineMax, clearCart, updateCartLineParticipants } from './cartStorage';

const SESSION = 'f81d4fae-7dec-11d0-a765-00a0c91e6bf6';
const ticketStartingIn = hours => ({
  ticketCode: 'WT-7', lineIndex: 0, participantOrdinal: 1, packageId: 5, packageName: 'Wax', ticketStatus: 'CONFIRMED',
  financialStatus: 'PAID', finalPriceVnd: 500000, collectedAtBookingVnd: 500000, collectionKind: 'FULL', remainingVnd: 0,
  recipientEmailMasked: null, onlineRecipientChangesRemaining: 2, attendanceStatus: null, qrReference: null,
  sessions: [{ sessionReference: SESSION, ordinal: 1, scheduledStart: new Date(Date.now() + hours * 3600 * 1000).toISOString(), scheduledEnd: new Date(Date.now() + (hours + 2) * 3600 * 1000).toISOString() }],
});
const group = ticket => ({
  groupCode: 'WG-20261130-LATE', groupStatus: 'CONFIRMED', paymentMode: 'VNPAY', groupCollectionVnd: 500000,
  lines: [{ lineIndex: 0, packageId: 5, packageName: 'Wax', pricePerParticipantVnd: 500000, ticketCount: 1, sessionReferences: [SESSION] }],
  tickets: [ticket],
});
const CANCEL = 'POST /api/v1/workshop-tickets/WT-7/cancellations';
const PREVIEW = 'GET /api/v1/workshop-ticket-cancellation-previews';

async function startCancel(user, hours) {
  render(<I18nProvider initialLanguage="vi"><GroupDetailCard group={group(ticketStartingIn(hours))} authorization="Bearer member-token" onTicketUpdated={() => {}} /></I18nProvider>);
  await user.click(screen.getByRole('button', { name: 'Hủy vé' }));
  await user.type(screen.getByLabelText('Lý do hủy'), 'Bận việc');
  await user.click(screen.getByRole('button', { name: 'Xác nhận hủy vé' }));
}

describe('003.3 FR-042b late cancellation asks once more', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('within 24h shows the points from the preview and cancels only on confirm', async () => {
    const user = userEvent.setup();
    const calls = mockFetch({
      [PREVIEW]: json(200, { tickets: [{ ticketCode: 'WT-7', cancellable: true, benefitOutcome: 'LATE_CANCELLATION', pointsUsed: 300, pointsReturned: 0, pointsForfeited: 300 }] }),
      [CANCEL]: json(201, { ticketCode: 'WT-7', benefitOutcome: 'LATE_CANCELLATION', pointsReturned: 0 }),
    });
    await startCancel(user, 5);

    const dialog = await screen.findByRole('dialog', { name: 'Hủy muộn trong vòng 24 giờ' });
    expect(dialog).toHaveTextContent('300 điểm đã dùng sẽ không được hoàn lại');
    expect(calls.some(c => c.method === 'POST')).toBe(false);

    await user.click(screen.getByRole('button', { name: 'Hủy' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(calls.some(c => c.method === 'POST')).toBe(false);

    await user.click(screen.getByRole('button', { name: 'Xác nhận hủy vé' }));
    await user.click(await screen.findByRole('button', { name: 'Vẫn hủy vé' }));
    await waitFor(() => expect(calls.some(c => c.method === 'POST' && c.path.endsWith('/cancellations'))).toBe(true));
  });

  it('more than 24h ahead cancels without the extra step', async () => {
    const user = userEvent.setup();
    const calls = mockFetch({
      [PREVIEW]: json(200, { tickets: [{ ticketCode: 'WT-7', cancellable: true, benefitOutcome: 'VALID_CANCELLATION', pointsUsed: 0, pointsReturned: 0, pointsForfeited: 0 }] }),
      [CANCEL]: json(201, { ticketCode: 'WT-7', benefitOutcome: 'VALID_CANCELLATION', pointsReturned: 0 }),
    });
    await startCancel(user, 72);
    await waitFor(() => expect(calls.some(c => c.method === 'POST')).toBe(true));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('003.1 2026-12-01 cart quantity is held at the seats left, not a package maximum', () => {
  beforeEach(() => { clearCart(); });

  it('typing above the seats left keeps the seats left; a stale package maximum is ignored', () => {
    const [line] = addCartLine({
      packageId: 5, packageName: 'Wax', pricePerParticipantVnd: 1, locationId: 1, sessionReferences: [SESSION],
      participantCount: 2, minParticipants: 1, maxParticipants: 12, packageMaxParticipants: 8,
    });
    expect(cartLineMax(line)).toBe(12);
    const [updated] = updateCartLineParticipants(line.lineId, 50);
    expect(updated.participantCount).toBe(12);
  });

  it('adding the same package and sessions again adds to the existing line instead of a new one', () => {
    const base = { packageId: 5, packageName: 'Wax', pricePerParticipantVnd: 1, locationId: 1, sessionReferences: [SESSION], minParticipants: 1 };
    addCartLine({ ...base, participantCount: 2, maxParticipants: 10 });
    const cart = addCartLine({ ...base, participantCount: 3, maxParticipants: 10 });
    expect(cart).toHaveLength(1);
    expect(cart[0].participantCount).toBe(5);
    const capped = addCartLine({ ...base, participantCount: 9, maxParticipants: 8 });
    expect(capped).toHaveLength(1);
    expect(capped[0].participantCount).toBe(8);
  });
});
