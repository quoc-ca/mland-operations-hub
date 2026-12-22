import React from 'react';
import { describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { json, mockFetch, renderRoutes } from '../../test/render';
import WorkshopPackageManagementPage from '../pages/WorkshopPackageManagementPage';

const routes = [{ path: '/operations/packages', element: <WorkshopPackageManagementPage /> }];
const created = calls => calls.find(call => call.path === '/api/v1/workshop-packages');

async function openForm(price) {
  const calls = mockFetch({
    'GET /api/v1/workshop-package-management/packages': json(200, []),
    'POST /api/v1/workshop-packages': call => json(201, { ...call.body, packageId: 7, state: 'DRAFT' }),
  });
  const user = userEvent.setup({ applyAccept: false });
  renderRoutes(routes, { language: 'en', path: '/operations/packages' });
  await user.click(await screen.findByRole('button', { name: 'Create the first package' }));
  await user.type(screen.getByLabelText('Name'), 'Free taster');
  await user.type(screen.getByLabelText('Public price (VND)'), price);
  await user.type(screen.getByLabelText('Customer-safe description'), 'A free taster');
  return { calls, user };
}

/** Owner decision 2026-12-22: a package price of 0 is allowed, after the Manager confirms it. */
describe('A package with price 0', () => {
  it('is saved only after the Manager confirms the free price', async () => {
    const { calls, user } = await openForm('0');
    await user.click(screen.getByRole('button', { name: 'Create draft' }));

    expect(await screen.findByText('Save a free package?')).toBeInTheDocument();
    expect(created(calls)).toBeUndefined();
    await user.click(screen.getByRole('button', { name: 'Save price 0' }));
    await waitFor(() => expect(created(calls)?.body.publicPrice).toBe(0));
  });

  it('is not saved when the Manager cancels the confirmation', async () => {
    const { calls, user } = await openForm('0');
    await user.click(screen.getByRole('button', { name: 'Create draft' }));
    await screen.findByText('Save a free package?');
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: /cancel/i }));

    await waitFor(() => expect(screen.queryByText('Save a free package?')).not.toBeInTheDocument());
    expect(created(calls)).toBeUndefined();
  });

  it('asks nothing for a normal price', async () => {
    const { calls, user } = await openForm('500000');
    await user.click(screen.getByRole('button', { name: 'Create draft' }));

    await waitFor(() => expect(created(calls)?.body.publicPrice).toBe(500000));
    expect(screen.queryByText('Save a free package?')).not.toBeInTheDocument();
  });
});
