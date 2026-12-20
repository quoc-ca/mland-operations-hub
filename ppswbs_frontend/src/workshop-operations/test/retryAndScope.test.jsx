import React from 'react';
import { vi, beforeEach, describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { json, mockFetch, renderRoutes } from '../../test/render';
import { clearRoleCache } from '../../shared/auth/useRole';
import { reviewManagementMessages as reviewMessages } from '../../features/reviewmanagement/messages';
import { operationsRoutes } from '../routes';

vi.mock('../../shared/auth/RouteAccessGuard', () => import('../../test/passThroughGuard'));

const PROFILE = 'GET /api/v1/accounts/me/profile';
const PACKAGES = '/api/v1/workshop-package-management/packages';
const draft = {
  packageId: 1, name: 'Silver', description: 'Ring', publicPrice: 150000, minParticipants: 1, maxParticipants: 2,
  requiredSessionCount: 1, sameLocationRequired: true, minimumSameDaySlotGap: 0,
  requiredFoundryWorkingDaysBetweenSessions: 0, state: 'DRAFT',
};

describe('003.2 retry, publish, retire and add-on scope', () => {
  beforeEach(() => { clearRoleCache(); sessionStorage.clear(); });

  it('finishes the create when Try again succeeds, so the next save updates the same draft', async () => {
    const user = userEvent.setup();
    let attempts = 0;
    const calls = mockFetch({
      [PROFILE]: json(200, { role: 'MANAGER' }),
      [`GET ${PACKAGES}`]: json(200, []),
      'POST /api/v1/workshop-packages': () => (++attempts === 1
        ? json(503, { code: 'SERVICE_UNAVAILABLE', retryable: true }) : json(201, draft)),
      'PATCH /api/v1/workshop-packages/1': json(200, draft),
    });
    renderRoutes(operationsRoutes, { language: 'en', path: '/operations/packages' });
    await user.click(await screen.findByRole('button', { name: 'Create package' }));
    await user.type(screen.getByLabelText(/^name/i), 'Silver');
    await user.type(screen.getByLabelText(/price/i), '150000');
    await user.type(screen.getByLabelText(/description/i), 'Ring');
    await user.click(screen.getByRole('button', { name: /create draft/i }));
    await user.click(await screen.findByRole('button', { name: 'Try again' }));

    await user.click(await screen.findByRole('button', { name: /save/i }));
    await vi.waitFor(() => expect(calls.some(call => call.method === 'PATCH')).toBe(true));
    expect(calls.filter(call => call.method === 'POST')).toHaveLength(2);
  });

  it('does not publish over unsaved changes', async () => {
    const user = userEvent.setup();
    mockFetch({ [PROFILE]: json(200, { role: 'MANAGER' }), [`GET ${PACKAGES}`]: json(200, [draft]) });
    renderRoutes(operationsRoutes, { language: 'en', path: '/operations/packages' });
    await user.click(await screen.findByRole('button', { name: /^edit/i }));
    expect(screen.getByRole('button', { name: 'Publish draft' })).toBeEnabled();
    await user.type(screen.getByLabelText(/^name/i), ' 925');

    expect(screen.getByRole('button', { name: 'Publish draft' })).toBeDisabled();
    expect(screen.getByText('Save your changes before publishing.')).toBeInTheDocument();
  });

  it('closes the form of a package that was just retired', async () => {
    const user = userEvent.setup();
    const published = { ...draft, state: 'PUBLISHED' };
    mockFetch({
      [PROFILE]: json(200, { role: 'MANAGER' }),
      [`GET ${PACKAGES}`]: json(200, [published]),
      'POST /api/v1/workshop-packages/1/lifecycle-transitions': json(200, { ...draft, state: 'RETIRED' }),
    });
    renderRoutes(operationsRoutes, { language: 'en', path: '/operations/packages' });
    await user.click(await screen.findByRole('button', { name: /^edit/i }));
    await user.click(screen.getByRole('button', { name: /^retire/i }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: /retire/i }));

    await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.queryByLabelText(/^name/i)).not.toBeInTheDocument();
  });

  it('drops the add-on being edited when the branch changes', async () => {
    const user = userEvent.setup();
    mockFetch({
      [PROFILE]: json(200, { role: 'MANAGER' }),
      [`GET ${PACKAGES}`]: json(200, [{ packageId: 1, name: 'Silver', state: 'PUBLISHED' }]),
      'GET /api/v1/workshop-locations': json(200, [{ id: 4, name: 'Q1' }, { id: 5, name: 'Q3' }]),
      [`GET ${PACKAGES}/1/locations/4/add-ons`]: json(200, [{ addOnReference: 'ADD-1', description: 'Gift box', priceVnd: 5000, state: 'DRAFT' }]),
      [`GET ${PACKAGES}/1/locations/5/add-ons`]: json(200, []),
    });
    renderRoutes(operationsRoutes, { language: 'en', path: '/operations/package-add-ons' });
    await user.click(await screen.findByRole('button', { name: /^edit/i }));
    expect(screen.getByDisplayValue('Gift box')).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText(/location|branch/i), '5');

    expect(screen.queryByDisplayValue('Gift box')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create draft' })).toBeInTheDocument();
  });

  it('asks before an add-on stops selling, because it cannot be put back on sale', async () => {
    const user = userEvent.setup();
    const path = `${PACKAGES}/1/locations/4/add-ons`;
    const calls = [];
    mockFetch({
      [PROFILE]: json(200, { role: 'MANAGER' }),
      [`GET ${PACKAGES}`]: json(200, [{ packageId: 1, name: 'Silver', state: 'PUBLISHED' }]),
      'GET /api/v1/workshop-locations': json(200, [{ id: 4, name: 'Q1' }]),
      [`GET ${path}`]: json(200, [{ addOnReference: 'ADD-1', description: 'Gift box', priceVnd: 5000, state: 'ACTIVE' }]),
      ['POST /api/v1/workshop-packages/1/locations/4/add-ons/ADD-1/lifecycle-transitions']: call => { calls.push(call.body); return json(200, {}); },
    });
    renderRoutes(operationsRoutes, { language: 'en', path: '/operations/package-add-ons' });
    await user.click(await screen.findByRole('button', { name: 'Stop selling' }));
    const dialog = screen.getByRole('dialog', { name: 'Stop selling this add-on?' });
    expect(dialog).toHaveTextContent(/Gift box.*cannot be put back on sale/);
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(calls).toHaveLength(0);
    await user.click(screen.getByRole('button', { name: 'Stop selling' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Stop selling' }));
    await waitFor(() => expect(calls).toEqual([expect.objectContaining({ targetState: 'RETIRED' })]));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('shows the customer ticket code in the booking lookup', async () => {
    const user = userEvent.setup();
    mockFetch({
      'GET /api/v1/workshop-sessions/session-1': json(200, { id: 'session-1', state: 'IN_PROGRESS', locationId: 4, capacity: 10 }),
      'GET /api/v1/workshop-sessions/session-1/attendance-roster': json(200, [
        { ticketCode: 'TK-1', bookingReference: 'GRP-ABC-L1', ticketSequence: 2, attendanceState: 'NOT_CHECKED_IN' }]),
      'GET /api/v1/workshop-sessions/session-1/booking-lookups/GRP-ABC': json(200, [{ ticketCode: 'TK-1', attendanceState: 'NOT_CHECKED_IN' }]),
    });
    renderRoutes(operationsRoutes, { language: 'en', path: '/operations/sessions/session-1' });
    await screen.findByRole('button', { name: 'GRP-ABC-L1-T2' });
    await user.type(screen.getAllByPlaceholderText('GRP-…')[0], 'GRP-ABC');
    await user.click(screen.getByRole('button', { name: 'Look up' }));
    await user.click(await screen.findByRole('button', { name: 'Select this ticket' }));

    expect(screen.getByDisplayValue('GRP-ABC-L1-T2')).toBeInTheDocument();
  });

  it('keys every review error text the way the shared error box reads it', () => {
    for (const language of ['vi', 'en']) {
      expect(reviewMessages[language]['error.REVIEW_NOT_FOUND']).toBeTruthy();
      expect(Object.keys(reviewMessages[language]).filter(key => key.startsWith('error_'))).toEqual([]);
    }
  });
});
