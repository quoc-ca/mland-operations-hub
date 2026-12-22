import React from 'react';
import { vi, describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { json, mockFetch, renderRoutes } from '../../test/render';
import { asRole, PROFILE, useFreshRole } from '../../workshop-settlement/test/helpers';
import { WorkshopApiError } from '../../api/workshops';
import { explainLifecycle, lifecycleMessages } from '../refusals';
import { localDay } from '../sessionBoard';
import { operationsRoutes } from '../routes';

vi.mock('../../shared/auth/RouteAccessGuard', () => import('../../test/passThroughGuard'));

useFreshRole();

const SESSION = 'GET /api/v1/workshop-sessions/session-1';
const session = state => json(200, { id: 'session-1', state, workshopDate: '2026-12-01', locationId: 4, capacity: 10, assignedStaffAccountIds: [] });
const openSession = (state, extra = {}) => {
  mockFetch({ [PROFILE]: asRole('MANAGER'), [SESSION]: session(state), ...extra });
  renderRoutes(operationsRoutes, { language: 'en', path: '/operations/sessions/session-1' });
};

describe('Session page: buttons follow what the server accepts', () => {
  it('opens sales of a DRAFT session and keeps ticket resend locked', async () => {
    openSession('DRAFT');
    expect(await screen.findByRole('button', { name: 'Open sales' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Start session' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Resend ticket' })).toBeDisabled();
    expect(screen.getByText(/can be resent only while/)).toBeInTheDocument();
  });

  it('explains a refused check-in by ticket code in the desk language', async () => {
    openSession('PUBLISHED', { 'POST /api/v1/workshop-sessions/session-1/check-ins': json(404, { code: 'RESOURCE_NOT_FOUND', detail: 'Ticket not found for ticket code: X', correlationId: 'c-9' }) });
    const user = userEvent.setup();
    await user.type((await screen.findAllByPlaceholderText('GRP-…-L0-T1'))[0], 'X');
    await user.click(screen.getByRole('button', { name: 'Check in' }));
    expect(await screen.findByText('Ticket not found.')).toBeInTheDocument();
    expect(screen.queryByText(/Ticket not found for ticket code/)).not.toBeInTheDocument();
  });
});

describe('Administration page', () => {
  const LOCATIONS = json(200, [{ id: 1, code: 'A', name: 'Branch A', active: true }, { id: 2, code: 'B', name: 'Branch B', active: true }]);

  it('offers only the sales moves the session state allows', async () => {
    mockFetch({
      [PROFILE]: asRole('MANAGER'),
      'GET /api/v1/workshop-locations': LOCATIONS,
      'GET /api/v1/workshop-locations/1/slots': json(200, []),
      'GET /api/v1/workshop-sessions': json(200, [{ id: 's-draft', state: 'DRAFT' }, { id: 's-live', state: 'IN_PROGRESS' }]),
    });
    renderRoutes(operationsRoutes, { language: 'en', path: '/operations/admin?tab=sessions' });
    const draft = await screen.findByRole('combobox', { name: /s-draft/ });
    expect(within(draft).getAllByRole('option').map(option => option.value)).toEqual(['', 'PUBLISHED']);
    expect(screen.getByRole('combobox', { name: /s-live/ })).toBeDisabled();
  });

  it('lists sessions from today, links to each one and offers no edit once it is over', async () => {
    const calls = mockFetch({
      [PROFILE]: asRole('MANAGER'),
      'GET /api/v1/workshop-locations': LOCATIONS,
      'GET /api/v1/workshop-locations/1/slots': json(200, []),
      'GET /api/v1/workshop-sessions': json(200, [{ id: 's-live', state: 'IN_PROGRESS' }, { id: 's-done', state: 'ATTENDANCE_FINALIZED' }, { id: 's-gone', state: 'CANCELLED' }]),
    });
    renderRoutes(operationsRoutes, { language: 'en', path: '/operations/admin?tab=sessions' });
    await waitFor(() => expect(screen.getAllByRole('button', { name: 'Edit' })).toHaveLength(1));
    expect(screen.getAllByRole('link', { name: 'Open' }).map(link => link.getAttribute('href'))).toEqual(['/operations/sessions/s-live', '/operations/sessions/s-done', '/operations/sessions/s-gone']);
    expect(screen.queryByText('s-live')).not.toBeInTheDocument();
    expect(calls.find(call => call.path === '/api/v1/workshop-sessions').query.from).toBe(localDay());
  });

  it('keeps the location picked on the Slots tab after one was chosen in the session form', async () => {
    mockFetch({
      [PROFILE]: asRole('MANAGER'),
      'GET /api/v1/workshop-locations': LOCATIONS,
      'GET /api/v1/workshop-locations/1/slots': json(200, []),
      'GET /api/v1/workshop-locations/2/slots': json(200, []),
      'GET /api/v1/workshop-sessions': json(200, []),
    });
    const user = userEvent.setup();
    renderRoutes(operationsRoutes, { language: 'en', path: '/operations/admin?tab=sessions' });
    await screen.findAllByRole('option', { name: 'Branch A' });
    await user.selectOptions(screen.getAllByRole('combobox', { name: 'Location' })[0], '1');
    await user.click(screen.getByRole('button', { name: 'Slots' }));
    const picker = screen.getByRole('combobox', { name: 'Location' });
    await user.selectOptions(picker, '2');
    expect(picker).toHaveValue('2');
  });
});

describe('Refusal wording', () => {
  it('names the reason of a lifecycle refusal and leaves unknown ones alone', () => {
    const locked = explainLifecycle({ status: 409, code: 'INVALID_STATE', message: 'The folio of this ticket is already finalized; the check-in cannot be reversed' });
    expect(lifecycleMessages.en[`error.${locked.code}`]).toMatch(/bill of this ticket is finalized/);
    const unknown = { status: 409, code: 'INVALID_STATE', message: 'Something else' };
    expect(explainLifecycle(unknown)).toBe(unknown);
  });

  it('lets a lost or 503 answer of the public workshop client be retried', () => {
    expect(new WorkshopApiError('', { status: 0 }).retryable).toBe(true);
    expect(new WorkshopApiError('', { status: 503 }).retryable).toBe(true);
    expect(new WorkshopApiError('', { status: 409 }).retryable).toBe(false);
  });
});
