import React from 'react';
import { vi, beforeEach, describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { json, mockFetch, renderRoutes } from '../../test/render';
import { clearRoleCache } from '../../shared/auth/useRole';
import { operationsRoutes } from '../routes';

vi.mock('../../shared/auth/RouteAccessGuard', () => import('../../test/passThroughGuard'));

const HOUR = 3600000;
const fromNow = hours => new Date(Date.now() + hours * HOUR).toISOString();

function open(startHours) {
  mockFetch({
    'GET /api/v1/accounts/me/profile': json(200, { role: 'MANAGER' }),
    'GET /api/v1/workshop-sessions/session-1': json(200, {
      id: 'session-1', state: 'IN_PROGRESS', locationId: 4, capacity: 10, missingStaff: true,
      checkInOpensAt: fromNow(startHours - 1), scheduledStartAt: fromNow(startHours), scheduledEndAt: fromNow(startHours + 2),
    }),
  });
  renderRoutes(operationsRoutes, { language: 'en', path: '/operations/sessions/session-1' });
}

beforeEach(() => clearRoleCache());

describe('notices of a session past its scheduled end', () => {
  it('says the session ended, with and without Staff', async () => {
    open(-5);
    expect(await screen.findByText(/The session has ended and no Staff is assigned/)).toBeInTheDocument();
    expect(screen.getByText(/attendance is not finalized/)).toBeInTheDocument();
    expect(screen.queryByText(/open for check-in/i)).not.toBeInTheDocument();
  });

  it('shows neither while the session is still running', async () => {
    open(-1);
    expect(await screen.findByRole('alert')).not.toHaveTextContent('has ended');
    expect(screen.queryByText(/attendance is not finalized/)).not.toBeInTheDocument();
  });
});
