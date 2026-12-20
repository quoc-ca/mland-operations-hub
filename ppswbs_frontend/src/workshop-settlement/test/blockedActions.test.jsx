import React from 'react';
import { vi, describe, expect, it } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { json, mockFetch, renderRoutes } from '../../test/render';
import { I18nProvider } from '../../shared/i18n/I18nProvider';
import { visibleGroups } from '../../shared/nav/navModel';
import { BuyerProof, ProblemNotice } from '../ui';
import { settlementRoutes } from '../routes';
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
  it('still marks a legacy reversed cash entry, and locks add-ons before the start', async () => {
    openFolio(folio({
      sessionStarted: false,
      collections: [{ collectionId: 'C-1', method: 'CASH', amount: '1000', status: 'CONFIRMED', cashReversed: true }],
    }));
    expect(await screen.findByText('(reversed)')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /reverse cash/i })).not.toBeInTheDocument();
    expect(screen.getByText(/only once the session of the ticket has started/)).toBeInTheDocument();
  });

  it('locks collecting, adding services and finalizing until the ticket is checked in', async () => {
    const user = userEvent.setup();
    openFolio(folio({ checkedIn: false, balanceDue: '0' }));
    expect(await screen.findByText(/The customer is not checked in/)).toBeInTheDocument();
    // Everything else the buttons need is filled in, so only the missing check-in keeps them disabled.
    await user.type(within(screen.getByRole('form', { name: 'Record collection' })).getByLabelText('Amount (VND)'), '{selectall}10000');
    const charge = within(screen.getByRole('form', { name: 'Add-ons and charges' }));
    await user.click(charge.getByRole('checkbox', { name: /Other charge/ }));
    const [description, amount, reason] = charge.getAllByRole('textbox');
    await user.type(description, 'Extra stone');
    await user.type(amount, '50000');
    await user.type(reason, 'Asked');
    await user.click(charge.getByRole('checkbox', { name: /Customer agreed/ }));
    for (const name of ['Finalize bill', 'Record collection', 'Add to bill']) {
      expect(screen.getByRole('button', { name })).toBeDisabled();
    }
    expect(screen.getByRole('button', { name: 'Checked in, reload' })).toBeEnabled();
  });

  it('allows collecting once the ticket is checked in', async () => {
    openFolio(folio({ checkedIn: true, pendingAmount: '0' }));
    const collect = await screen.findByRole('button', { name: 'Record collection' });
    await waitFor(() => expect(collect).toBeEnabled());
    // Money is still owed, so finalizing waits and says why.
    expect(screen.getByRole('button', { name: 'Finalize bill' })).toBeDisabled();
    expect(screen.getByText(/Collect it in full before finalizing/)).toBeInTheDocument();
    expect(screen.queryByText(/The customer is not checked in/)).not.toBeInTheDocument();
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
  it.each(['SESSION_ALREADY_STARTED', 'TICKET_ALREADY_CANCELLED',
    'RESCHEDULE_QUOTA_EXHAUSTED', 'CHANGE_REQUEST_PENDING', 'REFUND_NOT_UNREACHABLE_YET',
    'TRANSACTION_REFERENCE_REQUIRED', 'AMOUNT_BELOW_MINIMUM'])('explains %s instead of the generic refusal', code => {
    const status = /REASON|REFERENCE|MINIMUM/.test(code) ? 422 : 409;
    render(<I18nProvider initialLanguage="en"><ProblemNotice error={{ status, code }} /></I18nProvider>);
    expect(screen.getByRole('alert').textContent).not.toMatch(/server refused|Reload the latest data/);
  });
});
