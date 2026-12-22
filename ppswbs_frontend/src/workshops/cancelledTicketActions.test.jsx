import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { json, mockFetch } from '../test/render';
import { I18nProvider } from '../shared/i18n/I18nProvider';
import { GroupDetailCard } from './GroupDetailCard';

// 003.1 FR-041f / spec line "holder of a confirmed ticket": recipient and change actions belong to a confirmed ticket only.
// A cancellation must take them away at once, even when the group read that follows fails or hits the Guest lookup limit.
const SESSION = 'f81d4fae-7dec-11d0-a765-00a0c91e6bf6';
const ticket = {
  ticketCode: 'WT-9', lineIndex: 0, participantOrdinal: 1, packageId: 5, packageName: 'Wax', ticketStatus: 'CONFIRMED',
  financialStatus: 'PAID', finalPriceVnd: 500000, collectedAtBookingVnd: 500000, collectionKind: 'FULL', remainingVnd: 0,
  recipientEmailMasked: null, onlineRecipientChangesRemaining: 2, attendanceStatus: null, qrReference: null,
  sessions: [{ sessionReference: SESSION, ordinal: 1, scheduledStart: new Date(Date.now() + 72 * 3600 * 1000).toISOString(), scheduledEnd: new Date(Date.now() + 74 * 3600 * 1000).toISOString() }],
};
const group = {
  groupCode: 'WG-20261201-CNL', groupStatus: 'CONFIRMED', paymentMode: 'VNPAY', groupCollectionVnd: 500000,
  lines: [{ lineIndex: 0, packageId: 5, packageName: 'Wax', pricePerParticipantVnd: 500000, ticketCount: 1, sessionReferences: [SESSION] }],
  tickets: [ticket],
};

describe('a cancelled ticket loses its recipient actions without waiting for the group read', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('hides send/revoke after a successful cancel when the reload does not arrive', async () => {
    const user = userEvent.setup();
    mockFetch({
      'GET /api/v1/workshop-ticket-cancellation-previews': json(200, { tickets: [{ ticketCode: 'WT-9', cancellable: true, benefitOutcome: 'VALID_CANCELLATION', pointsUsed: 0, pointsReturned: 0, pointsForfeited: 0 }] }),
      'POST /api/v1/workshop-tickets/WT-9/cancellations': json(201, { ticketCode: 'WT-9', benefitOutcome: 'VALID_CANCELLATION', pointsReturned: 0 }),
    });
    // The parent keeps the old group, as WorkshopLookupPage does when its reload fails or is rate-limited.
    render(<I18nProvider initialLanguage="vi"><GroupDetailCard group={group} authorization="Bearer member-token" onTicketUpdated={() => {}} /></I18nProvider>);
    expect(screen.getByRole('button', { name: 'Gửi vé' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Hủy vé' }));
    await user.type(screen.getByLabelText('Lý do hủy'), 'Bận việc');
    await user.click(screen.getByRole('button', { name: 'Xác nhận hủy vé' }));

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('WT-9'));
    expect(screen.queryByRole('button', { name: 'Gửi vé' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Thu hồi vé' })).toBeNull();
    expect(screen.queryByText(/hãy xác minh bạn là người đặt/)).toBeNull();
  });
});
