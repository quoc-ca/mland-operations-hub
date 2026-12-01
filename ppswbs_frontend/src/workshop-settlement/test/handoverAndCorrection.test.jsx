import React from 'react';
import { vi, describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fakeSession, json, mockFetch, renderRoutes } from '../../test/render';
import { settlementRoutes } from '../routes';
import FolioCorrectionLookup from '../FolioCorrectionLookup';
import { I18nProvider } from '../../shared/i18n/I18nProvider';
import { PROFILE, asRole, useFreshRole } from './helpers';

vi.mock('../../shared/auth/RouteAccessGuard', () => import('../../test/passThroughGuard'));

useFreshRole();

const FOLIO = '/api/v1/workshop-tickets/TK-1/folio';
const folio = (balanceDue = '100000', status = 'OPEN') => json(200, {
  ticketCode: 'TK-1', status, totalAmount: '200000', paidAmount: '100000', pendingAmount: '0', balanceDue,
  collections: [], charges: [],
});
const CORRECTION = {
  correctionReference: 'CORR-1', ticketCode: 'TK-1', overchargeAmount: '50000',
  refundId: 'R-1', status: 'PENDING_PROVIDER', refundStatus: 'PENDING_ACCOUNT',
};

async function openFolio(user) {
  await user.type(await screen.findByPlaceholderText('GRP-…-L0-T1'), 'TK-1');
  await user.click(screen.getByRole('button', { name: 'Open bill' }));
}

describe('T126: no product handover before the money is proven (owner decision 2026-12-01)', () => {
  // The Manager handover exception (FR-035) and its endpoint were removed; neither a Manager nor Staff gets the action.
  it.each(['MANAGER', 'STAFF'])('never offers "Allow handover" to a %s on an unsettled folio', async role => {
    const calls = mockFetch({ [PROFILE]: asRole(role), [`GET ${FOLIO}`]: folio(), [`GET ${FOLIO}/add-ons`]: json(200, []) });
    const user = userEvent.setup();
    renderRoutes(settlementRoutes, { language: 'en', path: '/settlement' });
    await openFolio(user);
    await screen.findByText('Balance due');
    expect(screen.queryByRole('button', { name: /allow.*hand/i })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Record debt' })).toBeNull();
    expect(calls.some(call => call.path.includes('handover'))).toBe(false);
  });
});

describe('T127: read-only view of a posted folio correction (FR-050, FR-048)', () => {
  // Owner decision 2026-12-01: no free-text lookup by correction reference on any page; the view only opens for the
  // correction the Manager just posted (folioCorrectionPanel.test.jsx).
  it('offers no correction-reference lookup on the operator folio page', async () => {
    mockFetch({ [PROFILE]: asRole('MANAGER'), [`GET ${FOLIO}`]: folio('0', 'FINALIZED') });
    const user = userEvent.setup();
    renderRoutes(settlementRoutes, { language: 'en', path: '/settlement' });
    await openFolio(user);
    await screen.findByText('TK-1');
    expect(screen.queryByLabelText('Correction reference')).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Bill correction' })).toBeNull();
  });

  it('offers no correction-reference lookup on the Member folio page', async () => {
    const calls = mockFetch({ [`GET ${FOLIO}`]: folio('0', 'FINALIZED') });
    renderRoutes(settlementRoutes, { language: 'en', path: '/workshop-tickets/TK-1/folio' });
    await screen.findAllByText(/TK-1/);
    expect(screen.queryByLabelText('Correction reference')).toBeNull();
    expect(calls.some(call => call.path.includes('/corrections/'))).toBe(false);
  });

  it('answers a hidden or unknown correction with the same "not found"', async () => {
    const api = { getFolioCorrection: () => Promise.reject(Object.assign(new Error('NOT_FOUND'), { status: 404 })) };
    render(<I18nProvider initialLanguage="en"><FolioCorrectionLookup api={api} ticketCode="TK-1" initialReference="CORR-9" /></I18nProvider>);
    expect(await screen.findByText('No correction with this reference is visible for this ticket.')).toBeInTheDocument();
  });

  it('never offers the correction view to a Guest', async () => {
    mockFetch({});
    renderRoutes(settlementRoutes, { language: 'en', path: '/workshop-tickets/TK-1/folio', session: fakeSession('signed-out') });
    await screen.findByRole('button', { name: 'Show my ticket' });
    expect(screen.queryByLabelText('Correction reference')).toBeNull();
  });
});
