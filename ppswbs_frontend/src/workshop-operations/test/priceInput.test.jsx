import React from 'react';
import { vi, beforeEach, describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { json, mockFetch, renderRoutes } from '../../test/render';
import { clearRoleCache } from '../../shared/auth/useRole';
import { operationsRoutes } from '../routes';

vi.mock('../../shared/auth/RouteAccessGuard', () => import('../../test/passThroughGuard'));

const PROFILE = 'GET /api/v1/accounts/me/profile';

describe('003.2 VND price input takes digits only', () => {
  beforeEach(() => { clearRoleCache(); sessionStorage.clear(); });

  it('refuses a Package price typed with a thousands dot instead of saving it as 150', async () => {
    const user = userEvent.setup();
    const calls = mockFetch({ [PROFILE]: json(200, { role: 'MANAGER' }), 'GET /api/v1/workshop-package-management/packages': json(200, []) });
    renderRoutes(operationsRoutes, { language: 'en', path: '/operations/packages' });
    await user.click(await screen.findByRole('button', { name: /create/i }));
    await user.type(screen.getByLabelText(/price/i), '150.000');
    await user.click(screen.getByRole('button', { name: /create draft/i }));

    expect((await screen.findAllByText(/digits only/)).length).toBeGreaterThan(0);
    expect(calls.some(call => call.method === 'POST')).toBe(false);
  });

  it('refuses an add-on price typed with a thousands dot', async () => {
    const user = userEvent.setup();
    const calls = mockFetch({
      [PROFILE]: json(200, { role: 'MANAGER' }),
      'GET /api/v1/workshop-package-management/packages': json(200, [{ packageId: 1, name: 'Silver', state: 'PUBLISHED' }]),
      'GET /api/v1/workshop-locations': json(200, [{ id: 4, code: 'Q1', name: 'MLAND Q1', active: true }]),
      'GET /api/v1/workshop-package-management/packages/1/locations/4/add-ons': json(200, []),
    });
    renderRoutes(operationsRoutes, { language: 'en', path: '/operations/package-add-ons' });
    await screen.findByRole('option', { name: /Silver/ });
    await user.type(screen.getByLabelText(/Add-on description/), 'Gift box');
    await user.type(screen.getByLabelText(/^Price/), '150.000');
    await user.click(screen.getByRole('button', { name: 'Create draft' }));

    expect(await screen.findByText(/digits only/)).toBeInTheDocument();
    expect(calls.some(call => call.method === 'POST')).toBe(false);
  });
});
