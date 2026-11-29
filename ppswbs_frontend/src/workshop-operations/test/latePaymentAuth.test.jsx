import React from 'react';
import { vi, beforeEach, describe, expect, it } from 'vitest';
import { waitFor } from '@testing-library/react';
import { json, mockFetch, renderRoutes } from '../../test/render';
import { clearRoleCache } from '../../shared/auth/useRole';
import { operationsRoutes } from '../routes';

vi.mock('../../shared/auth/RouteAccessGuard', () => import('../../test/passThroughGuard'));

beforeEach(() => clearRoleCache());

describe('late payment queue', () => {
  it('reads the queue with the session bearer token', async () => {
    const calls = mockFetch({
      'GET /api/v1/accounts/me/profile': json(200, { id: 1, role: 'MANAGER' }),
      'GET /api/v1/late-payment-reviews': json(200, []),
    });
    renderRoutes(operationsRoutes, { path: '/operations/late-payments' });

    await waitFor(() => expect(calls.some(c => c.path === '/api/v1/late-payment-reviews')).toBe(true));
    expect(calls.find(c => c.path === '/api/v1/late-payment-reviews').headers.Authorization).toBe('Bearer test-token');
  });
});
