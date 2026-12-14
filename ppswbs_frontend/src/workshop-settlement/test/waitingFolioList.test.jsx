import React from 'react';
import { vi, describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { json, mockFetch, renderRoutes } from '../../test/render';
import { settlementRoutes } from '../routes';
import { PROFILE, asRole, useFreshRole } from './helpers';

vi.mock('../../shared/auth/RouteAccessGuard', () => import('../../test/passThroughGuard'));

useFreshRole();

const LIST = 'GET /api/v1/workshop-ticket-folios/waiting';
const row = (code, work, amount, start = '2026-12-01T02:00:00Z') =>
  ({ ticketCode: code, firstSessionStart: start, locationId: 7, locationName: 'Hoàn Kiếm', work, amountToCollectVnd: amount });
const page = (items, over = {}) => json(200, { items, page: 0, size: 20, total: items.length, locations: [], ...over });

describe('FR-066a: waiting folios on the ticket bill page', () => {
  it('lists the waiting folios under the lookup with five columns, and a row opens that folio; back returns to the list', async () => {
    const user = userEvent.setup();
    const calls = mockFetch({
      [PROFILE]: asRole('STAFF'),
      [LIST]: page([row('TK-1', 'COLLECT', 150000), row('TK-2', 'FINALIZE', 0)]),
      'GET /api/v1/workshop-tickets/TK-1/folio': json(200, { ticketCode: 'TK-1', status: 'OPEN', totalAmount: '150000', paidAmount: '0', pendingAmount: '0', balanceDue: '150000', collections: [] }),
      'GET /api/v1/workshop-tickets/TK-1/folio/add-ons': json(200, []),
    });
    renderRoutes(settlementRoutes, { language: 'en', path: '/settlement' });

    const list = await screen.findByRole('region', { name: 'Waiting ticket bills' });
    const headers = within(list).getAllByRole('columnheader').map(cell => cell.textContent);
    expect(headers).toEqual(['Ticket code', 'Session', 'Location', 'Work', 'To collect']);
    expect(await within(list).findByRole('cell', { name: 'To finalize' })).toBeInTheDocument();
    expect(within(list).getAllByText('Hoàn Kiếm')).toHaveLength(2);
    // Staff gets no location list from the server, so no location filter.
    expect(within(list).queryByLabelText('Location')).not.toBeInTheDocument();

    await user.click(within(list).getByRole('button', { name: 'Open bill TK-1' }));
    expect(await screen.findByRole('form', { name: 'Record collection' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Waiting ticket bills' })).not.toBeInTheDocument();
    expect(calls.some(call => call.path === '/api/v1/workshop-tickets/TK-1/folio')).toBe(true);

    await user.click(screen.getByRole('button', { name: 'Back to the waiting list' }));
    expect(await screen.findByRole('region', { name: 'Waiting ticket bills' })).toBeInTheDocument();
  });

  it('sends the work filter, the Manager location filter and the page, starting again from page 0 on a filter change', async () => {
    const user = userEvent.setup();
    const items = Array.from({ length: 20 }, (_, i) => row(`TK-${i}`, 'COLLECT', 1000));
    const calls = mockFetch({
      [PROFILE]: asRole('MANAGER'),
      [LIST]: page(items, { total: 25, locations: [{ id: 7, name: 'Hoàn Kiếm' }, { id: 8, name: 'Tây Hồ' }] }),
    });
    renderRoutes(settlementRoutes, { language: 'en', path: '/settlement' });
    const list = await screen.findByRole('region', { name: 'Waiting ticket bills' });
    expect(await within(list).findByText('Page 1/2 · 25 bills')).toBeInTheDocument();

    await user.click(within(list).getByRole('button', { name: 'Next page' }));
    await user.selectOptions(within(list).getByLabelText('Work'), 'FINALIZE');
    await user.selectOptions(await within(list).findByLabelText('Location'), '8');

    const queries = calls.filter(call => call.path === '/api/v1/workshop-ticket-folios/waiting').map(call => call.query);
    expect(queries[0]).toEqual({ work: 'ALL', page: '0' });
    expect(queries).toContainEqual({ work: 'ALL', page: '1' });
    expect(queries.at(-1)).toEqual({ work: 'FINALIZE', page: '0', locationId: '8' });
  });

  it('says when nothing waits, and keeps the lookup usable when the list cannot be read', async () => {
    mockFetch({ [PROFILE]: asRole('STAFF'), [LIST]: page([]) });
    const view = renderRoutes(settlementRoutes, { language: 'en', path: '/settlement' });
    expect(await screen.findByText('No bill is waiting.')).toBeInTheDocument();
    view.unmount();

    mockFetch({ [PROFILE]: asRole('STAFF'), [LIST]: json(503, { code: 'UNAVAILABLE' }) });
    renderRoutes(settlementRoutes, { language: 'en', path: '/settlement' });
    expect(await screen.findByText(/waiting bills could not be loaded/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
    expect(screen.getByPlaceholderText('GRP-…-L0-T1')).toBeEnabled();
  });
});
