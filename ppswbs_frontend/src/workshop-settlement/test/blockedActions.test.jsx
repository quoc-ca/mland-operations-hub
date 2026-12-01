import React from 'react';
import { vi, describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { json, mockFetch, renderRoutes } from '../../test/render';
import { I18nProvider } from '../../shared/i18n/I18nProvider';
import { visibleGroups } from '../../shared/nav/navModel';
import { BuyerProof, ProblemNotice } from '../ui';
import { settlementRoutes } from '../routes';
import { SHOW_RECORD_DEBT } from '../pages/SettlementWorkspacePage';
import { asRole, PROFILE, useFreshRole } from './helpers';

vi.mock('../../shared/auth/RouteAccessGuard', () => import('../../test/passThroughGuard'));

useFreshRole();

const folio = (extra = {}) => ({
  ticketCode: 'TK-1', status: 'OPEN', totalAmount: '100000', paidAmount: '0', pendingAmount: '0', balanceDue: '100000',
  collections: [], charges: [], sessionStarted: true, ...extra,
});
const openFolio = body => {
  mockFetch({
    [PROFILE]: asRole('MANAGER'),
    'GET /api/v1/workshop-tickets/TK-1/folio': json(200, body),
    'GET /api/v1/workshop-tickets/TK-1/folio/add-ons': json(200, []),
    'GET /api/v1/workshop-tickets/TK-1/folio/previous-location-add-ons': json(200, []),
  });
  renderRoutes(settlementRoutes, { language: 'en', path: '/settlement?ticket=TK-1' });
};

describe('Bill buttons follow the bill state', () => {
  it('offers to record a debt while money is owed (unless hidden for the demo) and to close it only once one is recorded', async () => {
    openFolio(folio());
    await screen.findByRole('button', { name: /finalize/i });
    if (SHOW_RECORD_DEBT) expect(screen.getByRole('button', { name: /record debt/i })).toBeInTheDocument();
    else expect(screen.queryByRole('button', { name: /record debt/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /close debt/i })).not.toBeInTheDocument();
  });

  it('shows the open debt and offers only to close it; a legacy handover approval is no longer shown', async () => {
    openFolio(folio({ debt: { amount: '100000', recordedAt: '2026-11-29T02:00:00Z', closedAt: null }, handoverApprovedAt: '2026-11-29T03:00:00Z' }));
    expect(await screen.findByText(/A debt of .* is recorded since/)).toBeInTheDocument();
    expect(screen.queryByText(/allowed handover before verification/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /close debt/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /allow.*hand/i })).not.toBeInTheDocument();
  });

  it('does not offer to reverse a cash entry that was already reversed, and locks add-ons before the start', async () => {
    openFolio(folio({
      sessionStarted: false,
      collections: [{ collectionId: 'C-1', method: 'CASH', amount: '1000', status: 'CONFIRMED', cashDayClosed: true, cashReversed: true }],
    }));
    expect(await screen.findByText('(reversed)')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /reverse cash/i })).not.toBeInTheDocument();
    expect(screen.getByText(/only once the session of the ticket has started/)).toBeInTheDocument();
  });
});

describe('Refund queue', () => {
  const refund = extra => ({ refundId: 'R-1', ticketCode: null, groupCode: 'GRP-1', source: 'LATE_PAYMENT_NOT_RECONFIRMED', amount: 1000, status: 'PENDING_ACCOUNT', ...extra });

  it('has no counter form for a group refund and waits 30 days before closing it', async () => {
    mockFetch({
      [PROFILE]: asRole('MANAGER'),
      'GET /api/v1/workshop-refund-requests': json(200, [refund({ unreachableClosableAt: '2999-01-01T00:00:00Z' })]),
    });
    const user = userEvent.setup();
    renderRoutes(settlementRoutes, { language: 'en', path: '/settlement/refunds' });
    await user.click(await screen.findByText('R-1'));
    const panel = screen.getByRole('region', { name: /refund/i });
    expect(within(panel).getByText(/never at the counter/)).toBeInTheDocument();
    expect(within(panel).queryByRole('textbox')).not.toBeInTheDocument();
    expect(within(panel).getByRole('button', { name: 'Close as unreachable' })).toBeDisabled();
  });

  it('gives Staff a menu entry whose list they may read', () => {
    const tab = visibleGroups('STAFF').flatMap(entry => entry.tabs).find(item => item.id === 'refunds');
    expect(tab.to).toBe('/settlement/refunds');
    expect(visibleGroups('MANAGER').flatMap(entry => entry.tabs).find(item => item.id === 'refunds').to).toContain('WAITING');
  });
});

describe('Buyer proof', () => {
  it('can be asked for again after it was verified', async () => {
    mockFetch({
      'POST /api/v1/workshop-booking-groups/GRP-1/buyer-verifications/V-1/confirmations': json(200, { buyerVerificationReference: 'REF-1' }),
    });
    const onReference = vi.fn();
    const user = userEvent.setup();
    render(<I18nProvider initialLanguage="en"><BuyerProof groupCode="GRP-1" onReference={onReference} staffRequest={async () => ({ verificationId: 'V-1' })} /></I18nProvider>);
    await user.click(screen.getByRole('button', { name: /send code/i }));
    await user.type(screen.getByLabelText(/Code \(6 digits\)/), '123456');
    await user.click(screen.getByRole('button', { name: 'Verify' }));
    await user.click(await screen.findByRole('button', { name: 'Verify again' }));
    expect(onReference).toHaveBeenLastCalledWith(null);
    expect(screen.getByRole('button', { name: /send code/i })).toBeEnabled();
  });
});

describe('Refusal wording', () => {
  it.each(['SESSION_ALREADY_STARTED', 'TICKET_ALREADY_CANCELLED', 'CASH_DAY_ALREADY_CLOSED', 'NO_DEBT_RECORDED',
    'RESCHEDULE_QUOTA_EXHAUSTED', 'CHANGE_REQUEST_PENDING', 'REFUND_NOT_UNREACHABLE_YET', 'CASH_DIFFERENCE_REASON_REQUIRED',
    'TRANSACTION_REFERENCE_REQUIRED', 'AMOUNT_BELOW_MINIMUM'])('explains %s instead of the generic refusal', code => {
    const status = /REASON|REFERENCE|MINIMUM/.test(code) ? 422 : 409;
    render(<I18nProvider initialLanguage="en"><ProblemNotice error={{ status, code }} /></I18nProvider>);
    expect(screen.getByRole('alert').textContent).not.toMatch(/server refused|Reload the latest data/);
  });
});
