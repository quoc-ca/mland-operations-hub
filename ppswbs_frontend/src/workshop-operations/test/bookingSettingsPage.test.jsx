import { beforeEach, describe, expect, it } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { json, mockFetch, renderRoutes } from '../../test/render';
import { clearRoleCache } from '../../shared/auth/useRole';
import BookingSettingsPage from '../pages/BookingSettingsPage';

const PATH = '/operations/booking-settings';
const routes = [{ path: PATH, element: <BookingSettingsPage /> }];
const GET = 'GET /api/v1/workshop-booking-settings';
const PUT = 'PUT /api/v1/workshop-booking-settings';
const SETTINGS = { lateBookingLimitMinutes: 20, furthestBookingDays: 90, depositPerTicketVnd: 200000, version: 0 };
const PROFILE = { 'GET /api/v1/accounts/me/profile': json(200, { role: 'MANAGER' }) };

beforeEach(() => clearRoleCache());

const open = handlers => {
  const calls = mockFetch({ ...PROFILE, ...handlers });
  renderRoutes(routes, { path: PATH });
  return calls;
};
const late = () => screen.findByLabelText('Nhận đặt trễ tối đa sau giờ bắt đầu');
const save = () => userEvent.click(screen.getByRole('button', { name: 'Lưu cấu hình' }));
const type = async (input, value) => { await userEvent.clear(input); await userEvent.type(input, value); };

describe('Booking settings page', () => {
  it('shows the values in force and saves all three with the version read', async () => {
    let sent;
    open({
      [GET]: json(200, SETTINGS),
      [PUT]: request => { sent = request; return json(200, { ...SETTINGS, lateBookingLimitMinutes: 30, version: 1 }); },
    });
    const input = await late();
    expect(input).toHaveValue(20);
    expect(input).toHaveAccessibleDescription('phút');
    await type(input, '30');
    await save();
    expect(await screen.findByText('Đã lưu cấu hình đặt vé.')).toBeInTheDocument();
    expect(sent.body).toEqual({ ...SETTINGS, lateBookingLimitMinutes: 30 });
    expect(sent.headers['Idempotency-Key']).toBeTruthy();
  });

  it('refuses a value outside its range without calling the server', async () => {
    let puts = 0;
    open({ [GET]: json(200, SETTINGS), [PUT]: () => { puts += 1; return json(200, SETTINGS); } });
    await type(await late(), '121');
    await save();
    expect(await screen.findByText('Nhập số nguyên từ 0 đến 120.')).toBeInTheDocument();
    expect(puts).toBe(0);
  });

  it('on a version conflict reads the settings again and keeps what was typed', async () => {
    let current = SETTINGS;
    open({
      [GET]: () => json(200, current),
      [PUT]: () => {
        current = { ...SETTINGS, lateBookingLimitMinutes: 45, version: 1 };
        return json(409, { code: 'BOOKING_SETTINGS_VERSION_CONFLICT' });
      },
    });
    await type(await late(), '30');
    await save();
    expect(await screen.findByText(/Cấu hình vừa được người khác thay đổi/)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText('Đang áp dụng: 45. Cho phép 0 đến 120.')).toBeInTheDocument());
    expect(await late()).toHaveValue(30);
  });
});
