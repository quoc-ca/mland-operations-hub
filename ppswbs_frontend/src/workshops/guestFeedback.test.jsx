import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fakeSession, json, mockFetch, renderRoutes } from '../test/render';
import { workshopRoutes } from './routes';
import { addCartLine, cartTicketsBySession, clearCart, readCart } from './cartStorage';
import { formatDuration, limitText } from './limitMessage';
import { readGuestContact, saveGuestContact } from './guestContactSession';
import { messages } from './messages';
import { translate } from '../shared/i18n/I18nProvider';

// 003.1 Clarifications 2026-12-01 (Guest feedback): T212–T214.
const GROUP_CODE = 'WG-20261201-ABCD';
const SESSION = 'f81d4fae-7dec-11d0-a765-00a0c91e6bf6';
const tVi = (key, params) => translate(messages, 'vi', key, params);

const group = () => ({
  groupCode: GROUP_CODE,
  groupStatus: 'CONFIRMED',
  paymentMode: 'VNPAY',
  groupCollectionVnd: 500000,
  holdExpiresAt: null,
  paymentDeadlineAt: null,
  createdAt: new Date().toISOString(),
  lines: [],
  tickets: [],
});

describe('limit text from the server numbers', () => {
  it('words seconds, minutes and hours', () => {
    expect(formatDuration(tVi, 42)).toBe('42 giây');
    expect(formatDuration(tVi, 61)).toBe('2 phút');
    expect(formatDuration(tVi, 900)).toBe('15 phút');
    expect(formatDuration(tVi, 3600)).toBe('1 giờ');
    expect(formatDuration(tVi, 4000)).toBe('1 giờ 7 phút');
  });

  it('uses the numbered text only when the refusal carries numbers', () => {
    const numbered = { data: { limit: 30, windowSeconds: 900, retryAfterSeconds: 125 } };
    expect(limitText(tVi, numbered, 'lookup.rateLimited'))
      .toBe('Mỗi nhóm chỉ được tra cứu tối đa 30 lần trong 15 phút. Vui lòng thử lại sau 3 phút.');
    expect(limitText(tVi, { data: { code: 'RATE_LIMIT_EXCEEDED' } }, 'lookup.rateLimited'))
      .toBe('Bạn đã tra cứu nhóm này quá nhiều lần. Vui lòng thử lại sau ít phút.');
  });
});

describe('Guest lookup page', () => {
  it('a 429 states the limit and the wait from the server', async () => {
    const user = userEvent.setup();
    mockFetch({
      'POST /api/v1/workshop-booking-group-lookups': json(429, {
        code: 'RATE_LIMIT_EXCEEDED', detail: 'Too many attempts', limit: 30, windowSeconds: 900, retryAfterSeconds: 40,
      }),
    });
    renderRoutes(workshopRoutes, { path: '/workshop-booking/lookup', session: fakeSession('signed-out') });
    await user.type(await screen.findByLabelText(/Mã đặt chỗ/i), GROUP_CODE);
    await user.type(screen.getByLabelText(/Email khi đặt/i), 'guest@mland.vn');
    await user.click(screen.getByRole('button', { name: 'Tra cứu nhóm đặt chỗ' }));
    expect(await screen.findByText('Mỗi nhóm chỉ được tra cứu tối đa 30 lần trong 15 phút. Vui lòng thử lại sau 40 giây.'))
      .toBeInTheDocument();
    expect(screen.queryByText(/Too many attempts/)).not.toBeInTheDocument();
  });

  it('checks the email when the field loses focus, before "Tra cứu"', async () => {
    const user = userEvent.setup();
    const calls = mockFetch({});
    renderRoutes(workshopRoutes, { path: '/workshop-booking/lookup', session: fakeSession('signed-out') });
    const email = await screen.findByLabelText(/Email khi đặt/i);
    await user.type(email, 'guest@');
    expect(screen.queryByText(/Email không hợp lệ|email hợp lệ/i)).toBeNull();
    await user.tab();
    expect(email).toHaveAttribute('aria-invalid', 'true');
    expect(email.closest('label').querySelector('small')).not.toBeNull();
    await user.type(email, 'mland.vn');
    expect(email.closest('label').querySelector('small')).toBeNull();
    expect(calls.some(call => call.path === '/api/v1/workshop-booking-group-lookups')).toBe(false);
  });
});

describe('payment return page', () => {
  const originalUrl = window.location.href;
  beforeEach(() => { window.sessionStorage.clear(); });
  afterEach(() => { window.history.replaceState(null, '', originalUrl); window.sessionStorage.clear(); });

  const open = () => {
    window.history.replaceState(null, '', `/workshop-booking/${GROUP_CODE}/payment-return?vnp_ResponseCode=00`);
    renderRoutes(workshopRoutes, { path: `/workshop-booking/${GROUP_CODE}/payment-return`, session: fakeSession('signed-out') });
  };

  it('reads the group with the contact kept in this tab, without asking again', async () => {
    saveGuestContact(GROUP_CODE, { contactEmail: 'guest@mland.vn' });
    const calls = mockFetch({ 'POST /api/v1/workshop-booking-group-lookups': json(200, group()) });
    open();
    await waitFor(() => expect(calls.some(call => call.path === '/api/v1/workshop-booking-group-lookups')).toBe(true));
    const lookup = calls.find(call => call.path === '/api/v1/workshop-booking-group-lookups');
    expect(lookup.body).toEqual({ groupCode: GROUP_CODE, contactEmail: 'guest@mland.vn' });
    expect(window.location.search).not.toMatch(/mland/);
  });

  it('asks as before when nothing was kept for this group', async () => {
    saveGuestContact('WG-OTHER', { contactPhone: '+84901234567' });
    const calls = mockFetch({ 'POST /api/v1/workshop-booking-group-lookups': json(200, group()) });
    open();
    expect(await screen.findByPlaceholderText('0901234567')).toHaveValue('');
    expect(calls.some(call => call.path === '/api/v1/workshop-booking-group-lookups')).toBe(false);
  });

  it('a 429 on the return page is worded in the page language with the wait', async () => {
    saveGuestContact(GROUP_CODE, { contactPhone: '+84901234567' });
    mockFetch({
      'POST /api/v1/workshop-booking-group-lookups': json(429, {
        code: 'RATE_LIMIT_EXCEEDED', detail: 'Too many attempts', limit: 30, windowSeconds: 900, retryAfterSeconds: 600,
      }),
    });
    open();
    expect(await screen.findByText('Mỗi nhóm chỉ được tra cứu tối đa 30 lần trong 15 phút. Vui lòng thử lại sau 10 phút.'))
      .toBeInTheDocument();
    expect(screen.getByPlaceholderText('0901234567')).toHaveValue('901234567');
  });

  it('keeps one proof per group and survives a blocked storage', () => {
    saveGuestContact(GROUP_CODE, { contactEmail: 'a@b.vn', contactPhone: '+84901234567' });
    expect(readGuestContact(GROUP_CODE)).toEqual({ contactEmail: 'a@b.vn' });
    expect(readGuestContact('WG-NONE')).toBeNull();
  });
});

describe('cart', () => {
  beforeEach(() => { clearCart(); });

  // A second line of the same package and session merges (2026-12-01), so other lines use another package.
  const line = (participantCount, packageId = 5) => addCartLine({
    packageId, packageName: 'Gói A', pricePerParticipantVnd: 500000, locationId: 2,
    sessionReferences: [SESSION], sessionLabels: ['Thứ Hai 10:00'], participantCount, maxParticipants: 8,
  });
  const sessions = remainingCapacity => ({
    'GET /api/v1/workshop-packages/5/locations': json(200, [{ id: 2, name: 'MLAND Quận 1' }]),
    'GET /api/v1/workshop-packages/5/sessions': json(200, [{ sessionReference: SESSION, customerSelectable: true, remainingCapacity }]),
    'GET /api/v1/workshop-packages/6/locations': json(200, [{ id: 2, name: 'MLAND Quận 1' }]),
    'GET /api/v1/workshop-packages/6/sessions': json(200, [{ sessionReference: SESSION, customerSelectable: true, remainingCapacity }]),
  });
  const open = () => renderRoutes(workshopRoutes, { path: '/workshop-booking/cart', session: fakeSession('signed-out') });

  it('counts tickets of one session across lines', () => {
    line(6);
    line(2, 6);
    expect(cartTicketsBySession(readCart())).toEqual({ [SESSION]: 8 });
  });

  it('"Xóa toàn bộ" empties the cart only after the confirmation', async () => {
    const user = userEvent.setup();
    line(1);
    line(2, 6);
    mockFetch(sessions(8));
    open();
    await user.click(await screen.findByRole('button', { name: 'Xóa toàn bộ' }));
    expect(screen.getByRole('dialog', { name: 'Xóa toàn bộ giỏ hàng?' })).toHaveTextContent('Toàn bộ 2 dòng');
    await user.click(screen.getByRole('button', { name: 'Hủy' }));
    expect(readCart()).toHaveLength(2);

    await user.click(screen.getByRole('button', { name: 'Xóa toàn bộ' }));
    await user.click(screen.getAllByRole('button', { name: 'Xóa toàn bộ' }).at(-1));
    expect(readCart()).toHaveLength(0);
    expect(await screen.findByText('Giỏ workshop của bạn đang trống.')).toBeInTheDocument();
  });

  it('warns when the ticked lines of one session add up beyond its free seats', async () => {
    const user = userEvent.setup();
    line(6);
    line(6, 6);
    mockFetch(sessions(8));
    open();
    await user.click(await screen.findByRole('checkbox', { name: 'Chọn dòng 1' }));
    expect(screen.queryByText(/cộng lại/)).toBeNull();
    await user.click(screen.getByRole('checkbox', { name: 'Chọn dòng 2' }));
    expect(await screen.findByText(
      'Ca Thứ Hai 10:00: các dòng đã chọn cộng lại có 12 vé nhưng ca chỉ còn 8 chỗ. Hãy giảm số vé hoặc bỏ chọn một dòng.',
    )).toBeInTheDocument();
  });
});
