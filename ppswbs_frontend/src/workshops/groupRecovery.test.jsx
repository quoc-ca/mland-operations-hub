import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fakeSession, json, mockFetch, renderRoutes } from '../test/render';
import { I18nProvider } from '../shared/i18n/I18nProvider';
import { workshopRoutes } from './routes';
import { GroupDetailCard } from './GroupDetailCard';

const SESSION_ONE = 'f81d4fae-7dec-11d0-a765-00a0c91e6bf6';
const start = new Date(Date.now() - 2 * 3600 * 1000).toISOString();
const end = new Date(Date.now() - 1 * 3600 * 1000).toISOString();

const confirmedGroup = (overrides = {}) => ({
  groupCode: 'WG-20261113-ABCD',
  groupStatus: 'CONFIRMED',
  paymentMode: 'VNPAY',
  groupCollectionVnd: 400000,
  holdExpiresAt: null,
  paymentDeadlineAt: null,
  createdAt: new Date(Date.now() - 86400000).toISOString(),
  lines: [{ lineIndex: 0, packageId: 5, packageName: 'Wax Casting cơ bản', pricePerParticipantVnd: 500000, ticketCount: 2, sessionReferences: [SESSION_ONE] }],
  tickets: [
    {
      ticketCode: 'WT-1',
      lineIndex: 0,
      participantOrdinal: 1,
      packageId: 5,
      packageName: 'Wax Casting cơ bản',
      ticketStatus: 'CONFIRMED',
      financialStatus: 'PARTIALLY_PAID',
      finalPriceVnd: 500000,
      collectedAtBookingVnd: 200000,
      collectionKind: 'DEPOSIT',
      remainingVnd: 300000,
      recipientEmailMasked: null,
      onlineRecipientChangesRemaining: 3,
      attendanceStatus: null,
      qrReference: 'QR-OPAQUE-1',
      sessions: [{ sessionReference: SESSION_ONE, locationId: 2, ordinal: 1, scheduledStart: start, scheduledEnd: end }],
    },
    {
      ticketCode: 'WT-2',
      lineIndex: 0,
      participantOrdinal: 2,
      packageId: 5,
      packageName: 'Wax Casting cơ bản',
      ticketStatus: 'CONFIRMED',
      financialStatus: 'PARTIALLY_PAID',
      finalPriceVnd: 500000,
      collectedAtBookingVnd: 200000,
      collectionKind: 'DEPOSIT',
      remainingVnd: 300000,
      recipientEmailMasked: 'f***@mland.vn',
      onlineRecipientChangesRemaining: 2,
      attendanceStatus: 'NO_SHOW',
      qrReference: null,
      sessions: [{ sessionReference: SESSION_ONE, locationId: 2, ordinal: 1, scheduledStart: start, scheduledEnd: end }],
    },
  ],
  ...overrides,
});

const MEMBER_PROFILE = { accountId: 11, role: 'MEMBER', email: 'member@mland.vn', phone: '0901234567', fullName: 'Member MLAND' };

describe('003.1 FR-042/FR-049 Guest lookup of a booking group', () => {
  it('proves the group in the request body and shows each ticket with its own facts', async () => {
    const user = userEvent.setup();
    const calls = mockFetch({
      'POST /api/v1/workshop-booking-group-lookups': json(200, confirmedGroup()),
    });
    renderRoutes(workshopRoutes, { path: '/workshop-booking/lookup', session: fakeSession('signed-out') });

    await user.type(await screen.findByLabelText(/Mã đặt chỗ/i), 'WG-20261113-ABCD');
    await user.type(screen.getByLabelText(/Số điện thoại khi đặt/i), '0901234567');
    await user.click(screen.getByRole('button', { name: 'Tra cứu nhóm đặt chỗ' }));

    const lookup = await waitFor(() => {
      const call = calls.find(item => item.path === '/api/v1/workshop-booking-group-lookups');
      expect(call).toBeTruthy();
      return call;
    });
    expect(lookup.body).toEqual({ groupCode: 'WG-20261113-ABCD', contactPhone: '+84901234567' });
    expect(lookup.query).toEqual({});

    expect(await screen.findByText('WT-1')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Mã QR check-in của vé WT-1' })).toBeInTheDocument();
    expect(screen.queryByText('QR-OPAQUE-1')).not.toBeInTheDocument();
    expect(screen.getAllByText('Đã cọc').length).toBe(2);
    // Per-ticket recipient and attendance (FR-042, FR-050).
    expect(screen.getByText(/Người nhận vé: f\*\*\*@mland\.vn/)).toBeInTheDocument();
    expect(screen.getByText('Vắng mặt')).toBeInTheDocument();
  });

  it('BUG-E2E-0053: a Guest page polls every 3 minutes and stops for 15 minutes after a 429', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      let lookups = 0;
      const calls = mockFetch({
        'POST /api/v1/workshop-booking-group-lookups': () => (++lookups <= 2 ? json(200, confirmedGroup()) : json(429, { code: 'BOOKING_RATE_LIMITED' })),
      });
      renderRoutes(workshopRoutes, { path: '/workshop-booking/lookup', session: fakeSession('signed-out') });
      await user.type(await screen.findByLabelText(/Mã đặt chỗ/i), 'WG-20261113-ABCD');
      await user.type(screen.getByLabelText(/Email khi đặt/i), 'guest@mland.vn');
      await user.click(screen.getByRole('button', { name: 'Tra cứu nhóm đặt chỗ' }));
      expect(await screen.findByText('WT-1')).toBeInTheDocument();
      const count = () => calls.filter(call => call.path === '/api/v1/workshop-booking-group-lookups').length;
      expect(count()).toBe(1);

      await vi.advanceTimersByTimeAsync(60000); // the Member cadence (20 s) does not apply to a Guest
      expect(count()).toBe(1);
      await vi.advanceTimersByTimeAsync(120000);
      await waitFor(() => expect(count()).toBe(2));
      await vi.advanceTimersByTimeAsync(180000);
      await waitFor(() => expect(count()).toBe(3)); // 429: the card keeps its data
      expect(screen.getByText('WT-1')).toBeInTheDocument();
      await vi.advanceTimersByTimeAsync(14 * 60000);
      expect(count()).toBe(3);
      await vi.advanceTimersByTimeAsync(4 * 60000);
      await waitFor(() => expect(count()).toBe(4));
    } finally {
      vi.useRealTimers();
    }
  });

  it('BUG-E2E-0055: a rate-limited lookup is refused in the page language', async () => {
    const user = userEvent.setup();
    mockFetch({
      'POST /api/v1/workshop-booking-group-lookups': json(429, {
        code: 'RATE_LIMIT_EXCEEDED', detail: 'Too many attempts for this booking group. Try again later.',
      }),
    });
    renderRoutes(workshopRoutes, { path: '/workshop-booking/lookup', session: fakeSession('signed-out') });
    await user.type(await screen.findByLabelText(/Mã đặt chỗ/i), 'WG-20261113-ABCD');
    await user.type(screen.getByLabelText(/Email khi đặt/i), 'guest@mland.vn');
    await user.click(screen.getByRole('button', { name: 'Tra cứu nhóm đặt chỗ' }));
    expect(await screen.findByText('Bạn đã tra cứu nhóm này quá nhiều lần. Vui lòng thử lại sau ít phút.')).toBeInTheDocument();
    expect(screen.queryByText(/Too many attempts/)).not.toBeInTheDocument();
  });

  it('asks a Guest for exactly one contact proof', async () => {
    const user = userEvent.setup();
    mockFetch({});
    renderRoutes(workshopRoutes, { path: '/workshop-booking/lookup', session: fakeSession('signed-out') });
    await user.type(await screen.findByLabelText(/Mã đặt chỗ/i), 'WG-1');
    await user.click(screen.getByRole('button', { name: 'Tra cứu nhóm đặt chỗ' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/đúng một trong hai/i);
  });

  it('releases the whole group hold with a reason, and reports a payment already in flight', async () => {
    const user = userEvent.setup();
    const pending = confirmedGroup({
      groupStatus: 'PENDING_PAYMENT',
      paymentDeadlineAt: new Date(Date.now() + 9 * 60 * 1000).toISOString(),
      holdExpiresAt: new Date(Date.now() + 11 * 60 * 1000).toISOString(),
      tickets: confirmedGroup().tickets.map(ticket => ({ ...ticket, ticketStatus: 'PENDING_PAYMENT', attendanceStatus: null, qrReference: null })),
    });
    const calls = mockFetch({
      'POST /api/v1/workshop-booking-group-lookups': json(200, pending),
      'POST /api/v1/workshop-booking-groups/WG-20261113-ABCD/pending-hold-release': json(409, {
        code: 'PAYMENT_ATTEMPT_EXISTS',
        detail: 'A payment attempt exists',
      }),
    });
    renderRoutes(workshopRoutes, { path: '/workshop-booking/lookup', session: fakeSession('signed-out') });
    await user.type(await screen.findByLabelText(/Mã đặt chỗ/i), 'WG-20261113-ABCD');
    await user.type(screen.getByLabelText(/Email khi đặt/i), 'guest@mland.vn');
    await user.click(screen.getByRole('button', { name: 'Tra cứu nhóm đặt chỗ' }));

    await user.click(await screen.findByRole('button', { name: 'Hủy giữ chỗ' }));
    await user.type(screen.getByLabelText(/Lý do hủy/i), 'Khách đổi lịch');
    await user.click(screen.getByRole('button', { name: 'Đồng ý hủy' }));

    const release = await waitFor(() => {
      const call = calls.find(item => item.path.endsWith('/pending-hold-release'));
      expect(call).toBeTruthy();
      return call;
    });
    expect(release.body).toEqual({ reason: 'Khách đổi lịch', contactEmail: 'guest@mland.vn' });
    expect(release.headers['Idempotency-Key']).toMatch(/.{16,128}/);
    expect(await screen.findByText(/Đã có thanh toán đang thực hiện/i)).toBeInTheDocument();
  });

  it('BUG-E2E-0056: a rate-limited payment or hold release is refused in the page language', async () => {
    const user = userEvent.setup();
    const pending = confirmedGroup({
      groupStatus: 'PENDING_PAYMENT',
      paymentDeadlineAt: new Date(Date.now() + 9 * 60 * 1000).toISOString(),
      holdExpiresAt: new Date(Date.now() + 11 * 60 * 1000).toISOString(),
      tickets: confirmedGroup().tickets.map(ticket => ({ ...ticket, ticketStatus: 'PENDING_PAYMENT', attendanceStatus: null, qrReference: null })),
    });
    const limited = json(429, { code: 'RATE_LIMIT_EXCEEDED', detail: 'Too many attempts for this booking group. Try again later.' });
    mockFetch({
      'POST /api/v1/workshop-booking-group-lookups': json(200, pending),
      'POST /api/v1/workshop-booking-groups/WG-20261113-ABCD/pending-hold-release': limited,
      'POST /api/v1/workshop-booking-groups/WG-20261113-ABCD/payment-attempts': limited.clone(),
    });
    renderRoutes(workshopRoutes, { path: '/workshop-booking/lookup', session: fakeSession('signed-out') });
    await user.type(await screen.findByLabelText(/Mã đặt chỗ/i), 'WG-20261113-ABCD');
    await user.type(screen.getByLabelText(/Email khi đặt/i), 'guest@mland.vn');
    await user.click(screen.getByRole('button', { name: 'Tra cứu nhóm đặt chỗ' }));

    await user.click(await screen.findByRole('button', { name: /^Thanh toán .* qua VNPay$/ }));
    await user.click(screen.getByRole('button', { name: 'Hủy giữ chỗ' }));
    await user.type(screen.getByLabelText(/Lý do hủy/i), 'Khách đổi lịch');
    await user.click(screen.getByRole('button', { name: 'Đồng ý hủy' }));
    await waitFor(() => expect(screen.getAllByText('Bạn đã thao tác với nhóm này quá nhiều lần. Vui lòng thử lại sau ít phút.')).toHaveLength(2));
    expect(screen.queryByText(/Too many attempts/)).not.toBeInTheDocument();
  });

  it('asks for a confirmation resend of every ticket to the stored contact', async () => {
    const user = userEvent.setup();
    const calls = mockFetch({
      'POST /api/v1/workshop-booking-group-lookups': json(200, confirmedGroup()),
      'POST /api/v1/workshop-booking-groups/WG-20261113-ABCD/confirmation-deliveries': json(202, {
        groupCode: 'WG-20261113-ABCD', action: 'RESEND_CONFIRMATION', outcome: 'QUEUED', correlationId: 'corr-1',
      }),
    });
    renderRoutes(workshopRoutes, { path: '/workshop-booking/lookup', session: fakeSession('signed-out') });
    await user.type(await screen.findByLabelText(/Mã đặt chỗ/i), 'WG-20261113-ABCD');
    await user.type(screen.getByLabelText(/Email khi đặt/i), 'guest@mland.vn');
    await user.click(screen.getByRole('button', { name: 'Tra cứu nhóm đặt chỗ' }));

    const resendButton = await screen.findByRole('button', { name: 'Gửi lại email xác nhận' });
    expect(screen.getByText(/tối đa 10 lần trong 1 giờ/)).toBeInTheDocument();
    await user.click(resendButton);
    const resend = await waitFor(() => {
      const call = calls.find(item => item.path.endsWith('/confirmation-deliveries'));
      expect(call).toBeTruthy();
      return call;
    });
    expect(resend.body).toEqual({ contactEmail: 'guest@mland.vn' });
    expect(await screen.findByText(/Yêu cầu gửi lại email xác nhận đã được tiếp nhận/i)).toBeInTheDocument();
  });
});

describe('003.1 FR-041 sending one ticket to a recipient', () => {
  it('verifies a Guest buyer by OTP and then changes only that ticket', async () => {
    const user = userEvent.setup();
    const calls = mockFetch({
      'POST /api/v1/workshop-booking-group-lookups': json(200, confirmedGroup()),
      'POST /api/v1/workshop-booking-groups/WG-20261113-ABCD/buyer-verifications': json(202, {
        verificationId: '8f14e45f-ceea-467a-9c5e-1c7c4c0a1b22',
        expiresAt: new Date(Date.now() + 600000).toISOString(),
      }),
      'POST /api/v1/workshop-booking-groups/WG-20261113-ABCD/buyer-verifications/8f14e45f-ceea-467a-9c5e-1c7c4c0a1b22/confirmations': json(200, {
        buyerVerificationReference: 'b2f1c0de-0000-4000-8000-000000000000',
        expiresAt: new Date(Date.now() + 900000).toISOString(),
      }),
      'POST /api/v1/workshop-tickets/WT-1/recipient/checks': json(200, { match: 'NONE' }),
      'PUT /api/v1/workshop-tickets/WT-1/recipient': json(200, {
        ticketCode: 'WT-1',
        status: 'CONFIRMED',
        collectionKind: 'DEPOSIT',
        recipientEmailMasked: 'f***@mland.vn',
        onlineRecipientChangesRemaining: 2,
      }),
    });
    renderRoutes(workshopRoutes, { path: '/workshop-booking/lookup', session: fakeSession('signed-out') });
    await user.type(await screen.findByLabelText(/Mã đặt chỗ/i), 'WG-20261113-ABCD');
    await user.type(screen.getByLabelText(/Email khi đặt/i), 'guest@mland.vn');
    await user.click(screen.getByRole('button', { name: 'Tra cứu nhóm đặt chỗ' }));

    // Only the confirmed ticket that has not been marked absent offers the form.
    const openButtons = await screen.findAllByRole('button', { name: 'Gửi vé' });
    expect(openButtons).toHaveLength(1);
    await user.click(openButtons[0]);
    // FR-041b (2026-11-30): the first send moves the ticket and counts; the old "free send" copy is gone.
    expect(screen.getByText(/Gửi vé sẽ chuyển vé cho người nhận; QR hiện tại của bạn sẽ hết hiệu lực và tính 1 lượt\. Còn 3 lần gửi online\./)).toBeInTheDocument();
    expect(screen.queryByText(/không tính lượt/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/không bị trừ/i)).not.toBeInTheDocument();

    await user.type(screen.getByLabelText(/Email người nhận vé/i), 'friend@mland.vn');
    expect(screen.getByText(/cách nhau ít nhất 60 giây, tối đa 15 mã trong 1 giờ/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Gửi mã xác minh' }));
    const challenge = await waitFor(() => {
      const call = calls.find(item => item.path.endsWith('/buyer-verifications'));
      expect(call).toBeTruthy();
      return call;
    });
    expect(challenge.body).toEqual({ contactEmail: 'guest@mland.vn' });
    // FR-041d: leaving the field checks the email with the contact proven on the lookup, no OTP.
    const checkCall = calls.find(item => item.path.endsWith('/recipient/checks'));
    expect(checkCall.body).toEqual({ recipientEmail: 'friend@mland.vn', contactEmail: 'guest@mland.vn' });
    expect(checkCall.headers['Idempotency-Key']).toBeUndefined();

    await user.type(await screen.findByLabelText(/Mã xác minh/i), '123456');
    await user.click(screen.getByRole('button', { name: 'Xác minh' }));
    await waitFor(() => expect(calls.some(call => call.path.endsWith('/confirmations'))).toBe(true));

    const panel = document.querySelector('.wkl-ticket-action-panel');
    await user.click(within(panel).getByRole('button', { name: 'Gửi vé' }));
    const change = await waitFor(() => {
      const call = calls.find(item => item.path === '/api/v1/workshop-tickets/WT-1/recipient');
      expect(call).toBeTruthy();
      return call;
    });
    expect(change.method).toBe('PUT');
    expect(change.body).toEqual({
      recipientEmail: 'friend@mland.vn',
      buyerVerificationReference: 'b2f1c0de-0000-4000-8000-000000000000',
    });
    expect(change.headers['Idempotency-Key']).toMatch(/.{16,128}/);
    expect(await screen.findByText(/Đã gửi vé tới email người nhận/i)).toBeInTheDocument();

    // The old success note must not look like the result of the next send.
    await user.click(screen.getByRole('button', { name: 'Gửi mã xác minh' }));
    expect(screen.queryByText(/Đã gửi vé tới email người nhận/i)).not.toBeInTheDocument();
  });
});

describe('003.1 FR-046/FR-048 the Member list and the group Magic Link', () => {
  it('lists the Member groups and opens one through the owned-group route', async () => {
    const user = userEvent.setup();
    const calls = mockFetch({
      'GET /api/v1/accounts/me/profile': json(200, MEMBER_PROFILE),
      'GET /api/v1/members/me/workshop-booking-groups': json(200, [confirmedGroup()]),
      'GET /api/v1/workshop-booking-groups/WG-20261113-ABCD': json(200, confirmedGroup()),
    });
    renderRoutes(workshopRoutes, { path: '/workshop-booking/lookup', session: fakeSession('signed-in') });

    expect(await screen.findByText(/Nhóm vé WG-/)).toBeInTheDocument();
    const listCall = calls.find(call => call.path === '/api/v1/members/me/workshop-booking-groups');
    expect(listCall.headers.Authorization).toBe('Bearer test-token');

    await user.click(await screen.findByRole('button', { name: /Xem chi tiết WG-20261113-ABCD/i }));
    expect(await screen.findByText('WT-1')).toBeInTheDocument();
  });

  it('exchanges the group Magic-Link token from the fragment and scrubs the address', async () => {
    const calls = mockFetch({
      'POST /api/v1/workshop-booking-group-magic-links/exchanges': json(200, confirmedGroup()),
    });
    window.history.replaceState(null, '', '/workshop-booking/access#opaque-token-1');
    renderRoutes(workshopRoutes, { path: '/workshop-booking/access', session: fakeSession('signed-out') });

    const exchange = await waitFor(() => {
      const call = calls.find(item => item.path === '/api/v1/workshop-booking-group-magic-links/exchanges');
      expect(call).toBeTruthy();
      return call;
    });
    expect(exchange.body).toEqual({ token: 'opaque-token-1' });
    expect(window.location.hash).toBe('');
    expect(await screen.findByText('WT-1')).toBeInTheDocument();
    // A read-only view offers no hold release.
    expect(screen.queryByRole('button', { name: 'Hủy giữ chỗ' })).toBeNull();
  });
});

// ---------------------------------------------------------------- T192/T193: ticket transfer (decision 2026-11-30)

const TRANSFER_GROUP = 'WG-20261130-XFER';
const transferTicket = overrides => ({
  ticketCode: 'WT-9', lineIndex: 0, participantOrdinal: 1, packageId: 5, packageName: 'Wax', ticketStatus: 'CONFIRMED',
  financialStatus: 'PAID', finalPriceVnd: 500000, collectedAtBookingVnd: 500000, collectionKind: 'FULL', remainingVnd: 0,
  recipientEmailMasked: 'f***@mland.vn', onlineRecipientChangesRemaining: 2, attendanceStatus: null, qrReference: null,
  sessions: [{ sessionReference: SESSION_ONE, ordinal: 1, scheduledStart: new Date(Date.now() + 72 * 3600 * 1000).toISOString(), scheduledEnd: new Date(Date.now() + 74 * 3600 * 1000).toISOString() }],
  ...overrides,
});
const transferGroup = ticket => ({
  groupCode: TRANSFER_GROUP, groupStatus: 'CONFIRMED', paymentMode: 'VNPAY', groupCollectionVnd: 500000,
  lines: [{ lineIndex: 0, packageId: 5, packageName: 'Wax', pricePerParticipantVnd: 500000, ticketCount: 1, sessionReferences: [SESSION_ONE] }],
  tickets: [ticket],
});
const RCP = '/api/v1/workshop-tickets/WT-9/recipient';
const ticketAnswer = overrides => json(200, { ticketCode: 'WT-9', status: 'CONFIRMED', collectionKind: 'FULL', recipientEmailMasked: 'f***@mland.vn', onlineRecipientChangesRemaining: 2, ...overrides });

async function openTransfer(user, ticket, { authorization = 'Bearer member-token', proof, onTicketUpdated = () => {} } = {}) {
  render(<I18nProvider initialLanguage="vi"><GroupDetailCard group={transferGroup(ticket)} authorization={authorization} proof={proof} onTicketUpdated={onTicketUpdated} /></I18nProvider>);
  await user.click(screen.getByRole('button', { name: ticket.recipientEmailMasked ? 'Quản lý vé đã gửi' : 'Gửi vé' }));
}

describe('003.1 FR-041b–FR-041f ticket transfer per ticket', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('a sent ticket shows no QR, resends and reports a too-early resend without blocking', async () => {
    const user = userEvent.setup();
    let resends = 0;
    const calls = mockFetch({
      [`POST ${RCP}/resends`]: () => (++resends === 1 ? json(202, {}) : json(409, { code: 'RECIPIENT_RESEND_TOO_SOON', detail: 'wait' })),
    });
    await openTransfer(user, transferTicket());

    expect(screen.queryByRole('img', { name: /Mã QR check-in/ })).not.toBeInTheDocument();
    expect(screen.getByText('Đã gửi vé cho f***@mland.vn. Còn 2 lần gửi online.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Gửi lại' }));
    expect(await screen.findByText('Đã gửi lại vé cho f***@mland.vn.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Gửi lại' }));
    expect(await screen.findByText('Vừa gửi xong, thử lại sau ít phút.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Gửi lại' })).toBeEnabled();

    const sent = calls.filter(call => call.path === `${RCP}/resends`);
    expect(sent).toHaveLength(2);
    expect(sent[0].method).toBe('POST');
    expect(sent[0].body).toEqual({});
    expect(sent[0].headers.Authorization).toBe('Bearer member-token');
    expect(sent[0].headers['Idempotency-Key']).toMatch(/.{16,128}/);
    // A new user action gets a new key; nothing is retried automatically.
    expect(sent[1].headers['Idempotency-Key']).not.toBe(sent[0].headers['Idempotency-Key']);
  });

  it('revokes only after the confirm dialog, then re-reads the group', async () => {
    const user = userEvent.setup();
    const onTicketUpdated = vi.fn();
    const calls = mockFetch({ [`POST ${RCP}/revocations`]: ticketAnswer({ recipientEmailMasked: null }) });
    await openTransfer(user, transferTicket(), { onTicketUpdated });

    await user.click(screen.getByRole('button', { name: 'Thu hồi vé' }));
    expect(screen.getByRole('alertdialog')).toHaveTextContent('QR của người nhận (f***@mland.vn) sẽ hết hiệu lực. Vé trở về bạn và không bị trừ lượt.');
    expect(calls.some(call => call.path.endsWith('/revocations'))).toBe(false);
    await user.click(screen.getByRole('button', { name: 'Không thu hồi' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Thu hồi vé' }));
    await user.click(screen.getByRole('button', { name: 'Xác nhận thu hồi' }));
    expect(await screen.findByText('Đã thu hồi vé. Vé đã về bạn với mã QR mới.')).toBeInTheDocument();
    const revoke = calls.find(call => call.path === `${RCP}/revocations`);
    expect(revoke.method).toBe('POST');
    expect(revoke.headers['Idempotency-Key']).toMatch(/.{16,128}/);
    expect(onTicketUpdated).toHaveBeenCalled();
    // BUG-E2E-0053: even when the group read brings nothing new, the card follows the answer: back with the buyer,
    // and since the answer has no QR the card says so instead of showing the old recipient.
    expect(screen.getByText('Người nhận vé: Người đặt (bạn)')).toBeInTheDocument();
    expect(screen.queryByText(/Người nhận vé: f\*\*\*@mland\.vn/)).not.toBeInTheDocument();
    expect(screen.getByText(/Mã QR mới sẽ hiện khi trang tải lại thông tin nhóm/)).toBeInTheDocument();
  });

  it('BUG-E2E-0053: a Guest change redraws the ticket from the answer without reading the group again', async () => {
    const user = userEvent.setup();
    const onTicketUpdated = vi.fn();
    const VERIFY = `/api/v1/workshop-booking-groups/${TRANSFER_GROUP}/buyer-verifications`;
    mockFetch({
      [`POST ${VERIFY}`]: json(202, { verificationId: 'V-1' }),
      [`POST ${VERIFY}/V-1/confirmations`]: json(200, { buyerVerificationReference: 'BVR-1' }),
      [`POST ${RCP}/checks`]: json(200, { match: 'NONE' }),
      [`PUT ${RCP}`]: ticketAnswer({ recipientEmailMasked: 'n***@mland.vn', onlineRecipientChangesRemaining: 1 }),
    });
    await openTransfer(user, transferTicket(), { authorization: null, proof: { contactEmail: 'guest@mland.vn' }, onTicketUpdated });
    await user.type(screen.getByLabelText(/Email người nhận mới/i), 'new@mland.vn');
    await user.click(screen.getByRole('button', { name: 'Gửi mã xác minh' }));
    await user.type(await screen.findByLabelText(/Mã xác minh/), '123456');
    await user.click(screen.getByRole('button', { name: 'Xác minh' }));
    await user.click(await screen.findByRole('button', { name: 'Đổi người nhận' }));

    expect(await screen.findByText('Đã gửi vé cho n***@mland.vn. Còn 1 lần gửi online.')).toBeInTheDocument();
    expect(screen.getByText('Người nhận vé: n***@mland.vn')).toBeInTheDocument();
    expect(screen.queryByText(/Mã QR mới sẽ hiện/)).not.toBeInTheDocument();
    expect(onTicketUpdated).not.toHaveBeenCalled();
  });

  it('Clarifications 2026-12-01: OTP refusals state the server numbers (cool-down, hourly cap)', async () => {
    const user = userEvent.setup();
    let asks = 0;
    mockFetch({
      [`POST /api/v1/workshop-booking-groups/${TRANSFER_GROUP}/buyer-verifications`]: () => (++asks === 1
        ? json(429, { code: 'BUYER_VERIFICATION_RATE_LIMITED', limit: 1, windowSeconds: 60, retryAfterSeconds: 35 })
        : json(429, { code: 'BUYER_VERIFICATION_RATE_LIMITED', limit: 15, windowSeconds: 3600, retryAfterSeconds: 1500 })),
    });
    await openTransfer(user, transferTicket(), { authorization: null, proof: { contactEmail: 'guest@mland.vn' } });
    await user.click(screen.getByRole('button', { name: 'Gửi mã xác minh' }));
    expect(await screen.findByText('Bạn vừa xin mã xác minh. Vui lòng đợi 35 giây rồi xin mã mới.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Gửi mã xác minh' }));
    expect(await screen.findByText('Mỗi nhóm chỉ được xin tối đa 15 mã xác minh trong 1 giờ. Vui lòng thử lại sau 25 phút.'))
      .toBeInTheDocument();
  });

  it('Clarifications 2026-12-01: a wrong OTP says how many tries are left', async () => {
    const user = userEvent.setup();
    const VERIFY = `/api/v1/workshop-booking-groups/${TRANSFER_GROUP}/buyer-verifications`;
    mockFetch({
      [`POST ${VERIFY}`]: json(202, { verificationId: 'V-1', expiresAt: new Date(Date.now() + 600000).toISOString() }),
      [`POST ${VERIFY}/V-1/confirmations`]: json(400, { code: 'BUYER_VERIFICATION_FAILED', remainingAttempts: 3 }),
    });
    await openTransfer(user, transferTicket(), { authorization: null, proof: { contactEmail: 'guest@mland.vn' } });
    await user.click(screen.getByRole('button', { name: 'Gửi mã xác minh' }));
    await user.type(await screen.findByLabelText(/Mã xác minh/), '123456');
    await user.click(screen.getByRole('button', { name: 'Xác minh' }));
    expect(await screen.findByText('Mã OTP không đúng. Bạn còn 3 lần thử.')).toBeInTheDocument();
  });

  it('Clarifications 2026-12-01: a too-early ticket resend says when to try again', async () => {
    const user = userEvent.setup();
    mockFetch({
      [`POST ${RCP}/resends`]: json(409, { code: 'RECIPIENT_RESEND_TOO_SOON', limit: 1, windowSeconds: 60, retryAfterSeconds: 20 }),
    });
    await openTransfer(user, transferTicket());
    await user.click(screen.getByRole('button', { name: 'Gửi lại' }));
    expect(await screen.findByText('Mỗi vé chỉ được gửi lại 1 lần trong 1 phút. Vui lòng thử lại sau 20 giây.')).toBeInTheDocument();
  });

  it('BUG-E2E-0054: an OTP asked again during the cool-down is refused in the page language', async () => {
    const user = userEvent.setup();
    mockFetch({
      [`POST /api/v1/workshop-booking-groups/${TRANSFER_GROUP}/buyer-verifications`]: json(429, {
        code: 'BUYER_VERIFICATION_RATE_LIMITED', detail: 'Please wait before requesting another verification code',
      }),
    });
    await openTransfer(user, transferTicket(), { authorization: null, proof: { contactEmail: 'guest@mland.vn' } });
    await user.click(screen.getByRole('button', { name: 'Gửi mã xác minh' }));
    expect(await screen.findByText('Bạn vừa xin mã xác minh. Vui lòng đợi một lúc rồi xin mã mới.')).toBeInTheDocument();
    expect(screen.queryByText(/Please wait/)).not.toBeInTheDocument();
  });

  it('the blur check disables the change for the holder and the buyer, and enables it for someone new', async () => {
    const user = userEvent.setup();
    const calls = mockFetch({
      [`POST ${RCP}/checks`]: call => json(200, {
        match: call.body.recipientEmail === 'friend@mland.vn' ? 'CURRENT_RECIPIENT'
          : call.body.recipientEmail === 'buyer@mland.vn' ? 'BUYER' : 'NONE',
      }),
    });
    await openTransfer(user, transferTicket());
    const field = screen.getByLabelText('Email người nhận mới');
    const change = () => screen.getByRole('button', { name: 'Đổi người nhận' });

    await user.type(field, 'Friend@mland.vn');
    await user.tab();
    expect(await screen.findByText('Vé đang được gửi cho email này.')).toBeInTheDocument();
    expect(change()).toBeDisabled();

    await user.clear(field);
    await user.type(field, 'buyer@mland.vn');
    await user.tab();
    expect(await screen.findByText('Đây là email của bạn. Muốn lấy lại vé, hãy bấm Thu hồi vé.')).toBeInTheDocument();
    expect(change()).toBeDisabled();

    await user.clear(field);
    await user.type(field, 'new@mland.vn');
    await user.tab();
    await waitFor(() => expect(change()).toBeEnabled());
    const checks = calls.filter(call => call.path === `${RCP}/checks`);
    expect(checks.map(call => call.body)).toEqual([
      { recipientEmail: 'friend@mland.vn' }, { recipientEmail: 'buyer@mland.vn' }, { recipientEmail: 'new@mland.vn' },
    ]);
    expect(checks[0].headers.Authorization).toBe('Bearer member-token');
  });

  it('with no recipient the buyer email is "already yours"; a failed check does not block and the server answer is shown', async () => {
    const user = userEvent.setup();
    let checksCalled = 0;
    mockFetch({
      [`POST ${RCP}/checks`]: () => (++checksCalled === 1 ? json(200, { match: 'BUYER' }) : json(429, { code: 'BOOKING_RATE_LIMITED' })),
      [`PUT ${RCP}`]: json(409, { code: 'RECIPIENT_UNCHANGED', detail: 'yours' }),
    });
    await openTransfer(user, transferTicket({ recipientEmailMasked: null, onlineRecipientChangesRemaining: 3, qrReference: 'QR-9' }));
    expect(screen.getByRole('img', { name: 'Mã QR check-in của vé WT-9' })).toBeInTheDocument();

    const field = screen.getByLabelText('Email người nhận vé');
    await user.type(field, 'buyer@mland.vn');
    await user.tab();
    expect(await screen.findByText('Vé đang là của bạn.')).toBeInTheDocument();
    const panel = document.querySelector('.wkl-ticket-action-panel');
    expect(within(panel).getByRole('button', { name: 'Gửi vé' })).toBeDisabled();

    await user.clear(field);
    await user.type(field, 'buyer2@mland.vn');
    await user.tab();
    const send = within(panel).getByRole('button', { name: 'Gửi vé' });
    await waitFor(() => expect(send).toBeEnabled());
    await user.click(send);
    expect(await screen.findByText('Vé đang là của bạn.')).toBeInTheDocument();
    expect(field).toHaveValue('buyer2@mland.vn');
  });

  it('at 0 sends left only the send-to-a-new-person part is disabled', async () => {
    const user = userEvent.setup();
    mockFetch({});
    await openTransfer(user, transferTicket({ onlineRecipientChangesRemaining: 0 }));
    expect(screen.getByText('Đã hết lượt gửi online; vui lòng ra cửa hàng.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Gửi lại' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Thu hồi vé' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Đổi người nhận' })).toBeDisabled();
    expect(screen.getByLabelText('Email người nhận mới')).toBeDisabled();
  });

  it('with no recipient and 0 left the send part is disabled with the shop message', async () => {
    const user = userEvent.setup();
    mockFetch({});
    await openTransfer(user, transferTicket({ recipientEmailMasked: null, onlineRecipientChangesRemaining: 0, qrReference: 'QR-9' }));
    expect(screen.getByText('Đã hết lượt gửi online; vui lòng ra cửa hàng.')).toBeInTheDocument();
    const panel = document.querySelector('.wkl-ticket-action-panel');
    expect(within(panel).getByRole('button', { name: 'Gửi vé' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Gửi lại' })).not.toBeInTheDocument();
  });

  it('maps the server refusals: no recipient re-reads the group, checked-in is final', async () => {
    const user = userEvent.setup();
    const onTicketUpdated = vi.fn();
    mockFetch({
      [`POST ${RCP}/revocations`]: json(409, { code: 'TICKET_RECIPIENT_NOT_SET', detail: 'none' }),
      [`POST ${RCP}/resends`]: json(409, { code: 'TICKET_ALREADY_CHECKED_IN', detail: 'in' }),
    });
    await openTransfer(user, transferTicket(), { onTicketUpdated });
    await user.click(screen.getByRole('button', { name: 'Thu hồi vé' }));
    await user.click(screen.getByRole('button', { name: 'Xác nhận thu hồi' }));
    expect(await screen.findByText('Vé hiện không gửi cho ai. Đã tải lại thông tin vé.')).toBeInTheDocument();
    expect(onTicketUpdated).toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Gửi lại' }));
    expect(await screen.findByText('Vé đã check-in, không thể thao tác.')).toBeInTheDocument();
  });

  it('a Guest proves each command with its own OTP; a lost response is retried with the same key and reference', async () => {
    const user = userEvent.setup();
    let attempts = 0;
    let verifications = 0;
    const VERIFY = `/api/v1/workshop-booking-groups/${TRANSFER_GROUP}/buyer-verifications`;
    const calls = mockFetch({
      [`POST ${VERIFY}`]: json(202, { verificationId: 'V-1' }),
      [`POST ${VERIFY}/V-1/confirmations`]: () => json(200, { buyerVerificationReference: `BVR-${++verifications}` }),
      [`POST ${RCP}/resends`]: () => {
        attempts += 1;
        if (attempts === 1) throw new TypeError('Failed to fetch');
        return json(202, {});
      },
    });
    await openTransfer(user, transferTicket(), { authorization: null, proof: { contactEmail: 'guest@mland.vn' } });
    expect(screen.getByRole('button', { name: 'Gửi lại' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Gửi mã xác minh' }));
    await user.type(await screen.findByLabelText(/Mã xác minh/), '123456');
    await user.click(screen.getByRole('button', { name: 'Xác minh' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Gửi lại' })).toBeEnabled());

    await user.click(screen.getByRole('button', { name: 'Gửi lại' }));
    await screen.findByRole('alert');
    await user.click(screen.getByRole('button', { name: 'Gửi lại' }));
    expect(await screen.findByText('Đã gửi lại vé cho f***@mland.vn.')).toBeInTheDocument();
    const resends = calls.filter(call => call.path === `${RCP}/resends`);
    expect(resends).toHaveLength(2);
    expect(resends[0].body).toEqual({ buyerVerificationReference: 'BVR-1' });
    expect(resends[1].body).toEqual({ buyerVerificationReference: 'BVR-1' });
    expect(resends[1].headers['Idempotency-Key']).toBe(resends[0].headers['Idempotency-Key']);

    // The reference was used: the next command needs a new code.
    expect(screen.getByRole('button', { name: 'Gửi lại' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Gửi mã xác minh' })).toBeInTheDocument();
  });
});
