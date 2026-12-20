import { vi, beforeEach, describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { json, mockFetch, renderRoutes } from '../../test/render';
import { clearRoleCache } from '../../shared/auth/useRole';
import { operationsRoutes } from '../routes';
import { bookingCodeOf } from '../pages/BookingLookupPage';

vi.mock('../../shared/auth/RouteAccessGuard', () => import('../../test/passThroughGuard'));

const LOOKUP = '/api/v1/workshop-booking-lookups/';
const open = handlers => {
  const calls = mockFetch({ 'GET /api/v1/accounts/me/profile': json(200, { role: 'MANAGER' }), ...handlers });
  renderRoutes(operationsRoutes, { language: 'en', path: '/operations/booking-lookup' });
  return calls;
};
const search = async code => {
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText('Booking code'), code);
  await user.click(screen.getByRole('button', { name: 'Look up' }));
};

describe('Manager booking lookup across sessions (FR-003b)', () => {
  beforeEach(() => clearRoleCache());

  it('takes a booking code, a line code or a full group ticket code', () => {
    expect(bookingCodeOf(' GRP-AB12 ')).toBe('GRP-AB12');
    expect(bookingCodeOf('GRP-AB12-L2')).toBe('GRP-AB12-L2');
    expect(bookingCodeOf('GRP-AB12-L2-T1')).toBe('GRP-AB12-L2');
  });

  it('lists the tickets of every session, and reads nothing before the form is sent', async () => {
    const calls = open({
      [`GET ${LOOKUP}GRP-AB12`]: json(200, { bookingCode: 'GRP-AB12', tickets: [
        { ticketCode: 'TK-1', sessionId: 's-1', locationId: 1, validityState: 'ACTIVE', attendanceState: 'CHECKED_IN', checkedInAt: '2026-12-01T02:00:00Z' },
        { ticketCode: 'TK-1', sessionId: 's-2', locationId: 2, validityState: 'ACTIVE', attendanceState: 'NOT_CHECKED_IN', checkedInAt: null },
      ] }),
      'GET /api/v1/workshop-sessions/s-1': json(200, { id: 's-1', workshopDate: '2026-12-01', locationName: 'MLAND Tây Hồ' }),
      'GET /api/v1/workshop-sessions/s-2': json(500, { code: 'X' }),
    });
    await screen.findByLabelText('Booking code');
    expect(calls.some(call => call.path.startsWith(LOOKUP))).toBe(false);
    await search('GRP-AB12');

    const [first, second] = (await screen.findAllByRole('row')).slice(1);
    expect(first).toHaveTextContent('Dec 1, 2026');
    expect(first).toHaveTextContent('MLAND Tây Hồ');
    expect(within(first).getByText('Checked in')).toBeInTheDocument();
    // A session that cannot be read still leaves the ticket on the page.
    expect(second).toHaveTextContent('Branch #2');
    expect(within(second).getByRole('link', { name: 'Open session' })).toHaveAttribute('href', '/operations/sessions/s-2');
    expect(calls.filter(call => call.path.startsWith(LOOKUP))).toHaveLength(1);
  });

  it('says so when the booking does not exist', async () => {
    open({ [`GET ${LOOKUP}GRP-NONE`]: json(404, { code: 'RESOURCE_NOT_FOUND' }) });
    await search('GRP-NONE');
    expect(await screen.findByText('Booking GRP-NONE was not found.')).toBeInTheDocument();
  });
});
