import React from 'react';
import { vi, describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { json, mockFetch, renderRoutes } from '../../test/render';
import { translate } from '../../shared/i18n/I18nProvider';
import { messages } from '../messages';
import { settlementRoutes } from '../routes';
import { cashRoundNotice, cashRounding, orderedCollections, overBalanceNotice, remainderNotice, vnpayWarning } from '../pages/SettlementWorkspacePage';
import { PROFILE, asRole, useFreshRole } from './helpers';

vi.mock('../../shared/auth/RouteAccessGuard', () => import('../../test/passThroughGuard'));

useFreshRole();

const FOLIO = '/api/v1/workshop-tickets/TK-1/folio';
const folio = (over = {}) => json(200, {
  ticketCode: 'TK-1', status: 'OPEN', totalAmount: '450000', paidAmount: '100000', pendingAmount: '50000', balanceDue: '300000',
  collections: [
    { collectionId: 'c-cash', method: 'CASH', amount: '100000', status: 'CONFIRMED' },
    { collectionId: 'c-vnpay', method: 'VNPAY', amount: '10000', status: 'PENDING_VERIFICATION' },
  ],
  ...over,
});

const amountField = async () => within(await screen.findByRole('form', { name: 'Record collection' })).getByLabelText('Amount (VND)');

async function openFolio(user, code = 'TK-1') {
  await user.type(await screen.findByPlaceholderText('GRP-…-L0-T1'), code);
  await user.click(screen.getByRole('button', { name: 'Open bill' }));
}

describe('Ticket folio opened from a link', () => {
  it('offers to find another ticket once a bill is open, only for a different code', async () => {
    const other = '/api/v1/workshop-tickets/TK-2/folio';
    const calls = mockFetch({
      [PROFILE]: asRole('MANAGER'), [`GET ${FOLIO}`]: folio(), 'GET /api/v1/workshop-tickets/TK-1/folio/add-ons': json(200, []),
      [`GET ${other}`]: folio(), [`GET ${other}/add-ons`]: json(200, []),
    });
    const user = userEvent.setup();
    renderRoutes(settlementRoutes, { language: 'en', path: '/settlement?ticket=TK-1' });
    const find = await screen.findByRole('button', { name: 'Find another ticket' });
    expect(find).toBeDisabled();
    const box = screen.getByPlaceholderText('GRP-…-L0-T1');
    await user.clear(box);
    await user.type(box, 'TK-2');
    await user.click(find);
    await waitFor(() => expect(calls.some(call => call.path === other)).toBe(true));
    expect(find).toBeDisabled();
  });

  it('opens the folio of the ticket named in ?ticket= without typing it, and keeps the code in the box', async () => {
    const calls = mockFetch({ [PROFILE]: asRole('MANAGER'), [`GET ${FOLIO}`]: folio(), 'GET /api/v1/workshop-tickets/TK-1/folio/add-ons': json(200, []) });
    renderRoutes(settlementRoutes, { language: 'en', path: '/settlement?ticket=TK-1' });
    expect(await screen.findByRole('form', { name: 'Record collection' })).toBeInTheDocument();
    expect(screen.getByPlaceholderText('GRP-…-L0-T1')).toHaveValue('TK-1');
    expect(calls.some(call => call.path === FOLIO)).toBe(true);
  });
});

describe('Ticket folio (Staff/Manager)', () => {
  it('orders collections VNPay, cash, transfer and shows the server amounts', () => {
    const order = orderedCollections([{ method: 'CASH' }, { method: 'VNPAY' }, { method: 'BOOKING_TIME' }]).map(item => item.method);
    expect(order).toEqual(['BOOKING_TIME', 'VNPAY', 'CASH']);
  });

  it('warns before collecting when a VNPay part would be under 5,000 (FR-033) and never changes the amount', () => {
    const t = (key, params) => translate(messages, 'en', key, params);
    expect(vnpayWarning('VNPAY', '4999', '100000', t)).toMatch(/at least 5,000/);
    expect(vnpayWarning('CASH', '97000', '100000', t)).toMatch(/under 5,000/);
    expect(vnpayWarning('VNPAY', '5000', '5000', t)).toBe('');
    expect(vnpayWarning('CASH', '100000', '100000', t)).toBe('');
  });

  it('blocks an odd cash amount, suggests a round cash part with at least 5,000 left for VNPay, and never touches round or VNPay amounts', () => {
    const t = (key, params) => translate(messages, 'en', key, params);
    const money = value => `${value} VND`;
    // 1,746,666 cannot be cash; 1,741,000 in cash leaves 5,666 for VNPay.
    expect(cashRoundNotice('CASH', '1746666', t, money)).toMatch(/cannot be collected in cash.*collect 1741000 VND in cash.*5666 VND by VNPay/);
    // Under 6,000 there is no round cash part: the whole amount goes to VNPay (at least 5,000) or to a Manager.
    expect(cashRoundNotice('CASH', '5666', t, money)).toMatch(/Collect this amount by VNPay/);
    expect(cashRoundNotice('CASH', '4666', t, money)).toMatch(/only when it is the whole balance still owed/);
    // T243: the whole odd balance under 5,000 is taken as the next thousand, so it is not blocked.
    expect(cashRoundNotice('CASH', '3333', t, money, 3333)).toBe('');
    expect(cashRounding('CASH', '3333', 3333)).toEqual({ cash: 4000, rounding: 667 });
    expect(cashRounding('CASH', '3333', 8333)).toBeNull();
    expect(cashRounding('CASH', '4000', 4000)).toBeNull();
    expect(cashRounding('VNPAY', '3333', 3333)).toBeNull();
    expect(cashRoundNotice('CASH', '1746000', t, money)).toBe('');
    expect(cashRoundNotice('VNPAY', '1746666', t, money)).toBe('');
    expect(cashRoundNotice('CASH', '', t, money)).toBe('');
  });

  it('blocks a cash or VNPay collection that would leave a remainder nobody can collect', () => {
    const t = (key, params) => translate(messages, 'en', key, params);
    const money = value => `${value} VND`;
    // 300,666 - 299,000 = 1,666: under 5,000 and not a whole thousand.
    expect(remainderNotice('CASH', '299000', 300666, t, money)).toMatch(/1666 VND.*neither in cash nor by VNPay.*whole 300666 VND by VNPay/);
    expect(remainderNotice('VNPAY', '298000', 300666, t, money)).toMatch(/2666 VND/);
    // Collectable remainders: 5,666 (VNPay), 3,000 (cash, whole thousand), 0 (nothing left).
    expect(remainderNotice('CASH', '295000', 300666, t, money)).toBe('');
    expect(remainderNotice('CASH', '297000', 300000, t, money)).toBe('');
    expect(remainderNotice('CASH', '300666', 300666, t, money)).toBe('');
    // A balance under 5,000 offers no whole-collection suggestion.
    expect(remainderNotice('CASH', '1000', 4666, t, money)).not.toMatch(/Collect the whole/);
  });

  it('blocks an amount above what is still unassigned and says to give the extra back', () => {
    const t = (key, params) => translate(messages, 'en', key, params);
    const money = value => `${value} VND`;
    expect(overBalanceNotice('530001', 530000, t, money)).toMatch(/cannot exceed what is still due \(530000 VND\).*record only what you keep/);
    expect(overBalanceNotice('530000', 530000, t, money)).toBe('');
    expect(overBalanceNotice('100000', 530000, t, money)).toBe('');
    expect(overBalanceNotice('', 530000, t, money)).toBe('');
    expect(overBalanceNotice('10000', 0, t, money)).toBe('');
  });

  it('renders the folio, pending verification, and the warning while typing a small VNPay part', async () => {
    mockFetch({ [PROFILE]: asRole('MANAGER'), [`GET ${FOLIO}`]: folio(), 'GET /api/v1/workshop-tickets/TK-1/folio/add-ons': json(200, []) });
    const user = userEvent.setup();
    renderRoutes(settlementRoutes, { language: 'en', path: '/settlement' });
    await openFolio(user);
    expect(await screen.findByText('300,000 ₫')).toBeInTheDocument();
    const rows = screen.getAllByRole('row').slice(1).map(row => within(row).getAllByRole('cell')[0].textContent);
    expect(rows).toEqual(['VNPay', 'Cash']);
    expect(screen.getAllByText('Awaiting verification').length).toBeGreaterThan(0);
    await user.selectOptions(screen.getByLabelText('Method'), 'VNPAY');
    const amountInput = within(screen.getByRole('form', { name: 'Record collection' })).getByLabelText('Amount (VND)');
    await user.clear(amountInput);
    await user.type(amountInput, '4000');
    expect(await screen.findByRole('alert')).toHaveTextContent(/at least 5,000/);
  });

  it('records a cash collection with whole-VND text and an Idempotency-Key', async () => {
    const calls = mockFetch({
      [PROFILE]: asRole('STAFF'), [`GET ${FOLIO}`]: folio({ collections: [] }),
      'GET /api/v1/workshop-tickets/TK-1/folio/add-ons': json(200, []),
      [`POST ${FOLIO}/collections`]: json(201, { collectionId: 'c-new', method: 'CASH', amount: '300000', status: 'CONFIRMED' }),
    });
    const user = userEvent.setup();
    renderRoutes(settlementRoutes, { language: 'en', path: '/settlement' });
    await openFolio(user);
    const amountInput = await amountField();
    await user.selectOptions(within(screen.getByRole('form', { name: 'Record collection' })).getByLabelText('Method'), 'CASH');
    expect(amountInput).toHaveValue('250000');
    await user.clear(amountInput);
    await user.type(amountInput, '300000');
    await user.click(screen.getByRole('button', { name: 'Record collection' }));
    expect(await screen.findByText('Collection recorded.')).toBeInTheDocument();
    const post = calls.find(call => call.method === 'POST');
    expect(post.body).toEqual({ method: 'CASH', amount: '300000' });
    expect(screen.queryByLabelText('Cash received (VND)')).toBeNull();
    expect(post.headers['Idempotency-Key']).toBeTruthy();
  });

  it('shows the VNPay checkout link the server returned', async () => {
    mockFetch({
      [PROFILE]: asRole('STAFF'), [`GET ${FOLIO}`]: folio({ collections: [] }),
      'GET /api/v1/workshop-tickets/TK-1/folio/add-ons': json(200, []),
      [`POST ${FOLIO}/collections`]: json(201, { collectionId: 'c-v', method: 'VNPAY', amount: '300000', status: 'PENDING_VERIFICATION', paymentUrl: 'https://pay.example/checkout', paymentExpiresAt: '2026-11-14T10:00:00Z' }),
    });
    const user = userEvent.setup();
    renderRoutes(settlementRoutes, { language: 'en', path: '/settlement' });
    await openFolio(user);
    await user.selectOptions(await screen.findByLabelText('Method'), 'VNPAY');
    const vnpayAmount = within(screen.getByRole('form', { name: 'Record collection' })).getByLabelText('Amount (VND)');
    await user.clear(vnpayAmount);
    await user.type(vnpayAmount, '250000');
    await user.click(screen.getByRole('button', { name: 'Record collection' }));
    expect(await screen.findByRole('link', { name: 'Open VNPay checkout' })).toHaveAttribute('href', 'https://pay.example/checkout');
  });

  it('marks a pending part as failed only after a confirmation with a reason, sending an Idempotency-Key', async () => {
    const calls = mockFetch({
      [PROFILE]: asRole('MANAGER'), [`GET ${FOLIO}`]: folio(),
      'GET /api/v1/workshop-tickets/TK-1/folio/add-ons': json(200, []),
      [`POST ${FOLIO}/collections/c-vnpay/failures`]: json(200, { collectionId: 'c-vnpay', method: 'VNPAY', amount: '10000', status: 'FAILED' }),
    });
    const user = userEvent.setup();
    renderRoutes(settlementRoutes, { language: 'en', path: '/settlement' });
    await openFolio(user);
    const vnpayRow = (await screen.findByText('VNPay', { selector: 'td' })).closest('tr');
    await user.click(within(vnpayRow).getByRole('button', { name: 'Mark as failed' }));
    const dialog = screen.getByRole('dialog');
    expect(calls.some(call => call.method === 'POST')).toBe(false); // opening the dialog sends nothing
    await user.click(within(dialog).getByRole('button', { name: 'Confirm' }));
    expect(within(dialog).getByText('A reason is required.')).toBeInTheDocument();
    expect(calls.some(call => call.method === 'POST')).toBe(false);
    await user.type(within(dialog).getByLabelText('Reason (required)'), 'Customer left without paying');
    await user.click(within(dialog).getByRole('button', { name: 'Confirm' }));
    expect(await screen.findByText('Collection marked as not paid.')).toBeInTheDocument();
    const post = calls.find(call => call.method === 'POST');
    expect(post.body).toEqual({ reason: 'Customer left without paying' });
    expect(post.headers['Idempotency-Key']).toBeTruthy();
  });

  it('hides the failure button from Staff', async () => {
    mockFetch({ [PROFILE]: asRole('STAFF'), [`GET ${FOLIO}`]: folio(), 'GET /api/v1/workshop-tickets/TK-1/folio/add-ons': json(200, []) });
    const user = userEvent.setup();
    renderRoutes(settlementRoutes, { language: 'en', path: '/settlement' });
    await openFolio(user);
    await screen.findByText('VNPay', { selector: 'td' });
    expect(screen.queryByRole('button', { name: 'Mark as failed' })).not.toBeInTheDocument();
  });

  it('explains a 409 and a 422 from the server instead of a generic failure', async () => {
    mockFetch({
      [PROFILE]: asRole('STAFF'), [`GET ${FOLIO}`]: folio({ collections: [] }),
      'GET /api/v1/workshop-tickets/TK-1/folio/add-ons': json(200, []),
      [`POST ${FOLIO}/collections`]: json(422, { code: 'VNPAY_MINIMUM_NOT_MET', correlationId: 'corr-422' }),
    });
    const user = userEvent.setup();
    renderRoutes(settlementRoutes, { language: 'en', path: '/settlement' });
    await openFolio(user);
    const smallAmount = await amountField();
    await user.clear(smallAmount);
    await user.type(smallAmount, '1000');
    await user.click(screen.getByRole('button', { name: 'Record collection' }));
    expect(await screen.findByText('The server refused this request.')).toBeInTheDocument();
    expect(screen.getByText(/VNPAY_MINIMUM_NOT_MET/)).toBeInTheDocument();
    expect(screen.getByText(/corr-422/)).toBeInTheDocument();
  });

  const PAID = { paidAmount: '450000', pendingAmount: '0', balanceDue: '0', collections: [] };

  it('asks before finalizing, because a finalized bill cannot be reopened', async () => {
    const calls = mockFetch({
      [PROFILE]: asRole('STAFF'), [`GET ${FOLIO}`]: folio(PAID),
      'GET /api/v1/workshop-tickets/TK-1/folio/add-ons': json(200, []),
      [`POST ${FOLIO}/finalizations`]: folio({ ...PAID, status: 'FINALIZED' }),
    });
    const posts = () => calls.filter(call => call.method === 'POST');
    const user = userEvent.setup();
    renderRoutes(settlementRoutes, { language: 'en', path: '/settlement' });
    await openFolio(user);
    await user.click(await screen.findByRole('button', { name: 'Finalize bill' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Finalize this bill?' }));
    expect(dialog.getByText(/Ticket TK-1, total .*450,000/)).toBeInTheDocument();
    expect(dialog.getByText(/cannot be reopened/)).toBeInTheDocument();
    await user.click(dialog.getByRole('button', { name: 'Cancel' }));
    expect(posts()).toHaveLength(0);
    await user.click(screen.getByRole('button', { name: 'Finalize bill' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Finalize bill' }));
    expect(await screen.findByText('Bill finalized.')).toBeInTheDocument();
    expect(posts()).toHaveLength(1);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('locks finalizing while a collection is being verified and says why', async () => {
    mockFetch({
      [PROFILE]: asRole('STAFF'), [`GET ${FOLIO}`]: folio({ balanceDue: '50000' }),
      'GET /api/v1/workshop-tickets/TK-1/folio/add-ons': json(200, []),
    });
    const user = userEvent.setup();
    renderRoutes(settlementRoutes, { language: 'en', path: '/settlement' });
    await openFolio(user);
    expect(await screen.findByRole('button', { name: 'Finalize bill' })).toBeDisabled();
    expect(screen.getByText(/A collection is still being verified/)).toBeInTheDocument();
  });

  it('explains a finalize refused because money is still owed, and what to do', async () => {
    mockFetch({
      // The screen is out of date: it shows nothing due, the server knows better.
      [PROFILE]: asRole('STAFF'), [`GET ${FOLIO}`]: folio(PAID),
      'GET /api/v1/workshop-tickets/TK-1/folio/add-ons': json(200, []),
      [`POST ${FOLIO}/finalizations`]: json(409, { code: 'OUTSTANDING_BALANCE', correlationId: 'corr-3' }),
    });
    const user = userEvent.setup();
    renderRoutes(settlementRoutes, { language: 'en', path: '/settlement' });
    await openFolio(user);
    await user.click(await screen.findByRole('button', { name: 'Finalize bill' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Finalize bill' }));
    expect(await screen.findByText(/the customer still owes money/)).toBeInTheDocument();
    expect(screen.getByText(/Record a collection/, { selector: 'p' })).toBeInTheDocument();
    expect(screen.queryByText('Code: OUTSTANDING_BALANCE')).toBeNull(); // an explained refusal hides the raw code
  });

  it('explains an add-on refused because the session has not started, and what to do', async () => {
    mockFetch({
      [PROFILE]: asRole('STAFF'), [`GET ${FOLIO}`]: folio({ collections: [] }),
      'GET /api/v1/workshop-tickets/TK-1/folio/add-ons': json(200, [{ catalogueAddOnReference: 'ADD-2', name: 'Engraved name tag', price: '80000' }]),
      [`POST ${FOLIO}/charges`]: json(409, { code: 'SESSION_NOT_STARTED', correlationId: 'corr-1' }),
    });
    const user = userEvent.setup();
    renderRoutes(settlementRoutes, { language: 'en', path: '/settlement' });
    await openFolio(user);
    const form = await screen.findByRole('form', { name: 'Add-ons and charges' });
    await user.click(await screen.findByRole('checkbox', { name: /Engraved name tag/ }));
    await user.click(within(form).getByRole('checkbox', { name: /Customer agreed/ }));
    await user.click(screen.getByRole('button', { name: 'Add to bill' }));
    expect(await screen.findByText(/the session of this ticket has not started/)).toBeInTheDocument();
    expect(screen.getByText(/move it to "In progress"/)).toBeInTheDocument();
    expect(screen.queryByText('Code: SESSION_NOT_STARTED')).toBeNull();
    expect(screen.getByText('Reference (give it to support if needed): corr-1')).toBeInTheDocument();
  });

  it('keeps an unassigned Staff member on the folio with the reason, instead of sending them to the home page', async () => {
    mockFetch({
      [PROFILE]: asRole('STAFF'), [`GET ${FOLIO}`]: folio({ collections: [] }),
      'GET /api/v1/workshop-tickets/TK-1/folio/add-ons': json(200, [{ catalogueAddOnReference: 'ADD-2', name: 'Engraved name tag', price: '80000' }]),
      [`POST ${FOLIO}/charges`]: json(403, { code: 'SESSION_ASSIGNMENT_REQUIRED', correlationId: 'corr-2' }),
    });
    const user = userEvent.setup();
    const { router } = renderRoutes(settlementRoutes, { language: 'en', path: '/settlement' });
    await openFolio(user);
    const form = await screen.findByRole('form', { name: 'Add-ons and charges' });
    await user.click(await screen.findByRole('checkbox', { name: /Engraved name tag/ }));
    await user.click(within(form).getByRole('checkbox', { name: /Customer agreed/ }));
    await user.click(screen.getByRole('button', { name: 'Add to bill' }));
    expect(await screen.findByText(/You are not assigned to the session of this ticket/)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/settlement');
  });

  it('adds a catalogue add-on by reference only, after the customer-agreed tick', async () => {
    const calls = mockFetch({
      [PROFILE]: asRole('STAFF'), [`GET ${FOLIO}`]: folio({ collections: [] }),
      'GET /api/v1/workshop-tickets/TK-1/folio/add-ons': json(200, [{ catalogueAddOnReference: 'ADD-2', name: 'Engraved name tag', price: '80000' }]),
      [`POST ${FOLIO}/charges`]: folio({ collections: [] }),
    });
    const user = userEvent.setup();
    renderRoutes(settlementRoutes, { language: 'en', path: '/settlement' });
    await openFolio(user);
    const form = await screen.findByRole('form', { name: 'Add-ons and charges' });
    await user.click(await screen.findByRole('checkbox', { name: /Engraved name tag/ }));
    expect(screen.getByRole('button', { name: 'Add to bill' })).toBeDisabled();
    await user.click(within(form).getByRole('checkbox', { name: /Customer agreed/ }));
    await user.click(screen.getByRole('button', { name: 'Add to bill' }));
    expect(await screen.findByText('Add-on added.')).toBeInTheDocument();
    expect(calls.find(call => call.method === 'POST').body).toEqual({ catalogueAddOnReference: 'ADD-2', customerConsentConfirmed: true });
  });

  it('says under the other-charge amount that letters or separators are not an amount, and leaves it out of the total', async () => {
    const calls = mockFetch({
      [PROFILE]: asRole('STAFF'), [`GET ${FOLIO}`]: folio({ collections: [] }),
      'GET /api/v1/workshop-tickets/TK-1/folio/add-ons': json(200, [{ catalogueAddOnReference: 'ADD-2', name: 'Engraved name tag', price: '80000' }]),
    });
    const user = userEvent.setup();
    renderRoutes(settlementRoutes, { language: 'en', path: '/settlement' });
    await openFolio(user);
    const form = within(await screen.findByRole('form', { name: 'Add-ons and charges' }));
    await user.click(await form.findByRole('checkbox', { name: /Engraved name tag/ }));
    await user.click(form.getByRole('checkbox', { name: /Other charge/ }));
    await user.type(form.getByLabelText('Description'), 'Gift box');
    await user.type(form.getByLabelText('Reason'), 'Asked at the counter');
    await user.click(form.getByRole('checkbox', { name: /Customer agreed/ }));
    const amount = form.getByLabelText(/Amount \(VND\)/);
    expect(form.queryByText(/Use digits only/)).not.toBeInTheDocument();

    for (const typed of ['abc', '50.000', '0']) {
      await user.clear(amount);
      await user.type(amount, typed);
      expect(amount).toHaveAttribute('aria-invalid', 'true');
      expect(form.getByText(/Use digits only, greater than 0/)).toBeInTheDocument();
      expect(form.getByText('Total to add:', { exact: false })).toHaveTextContent('80,000 ₫');
      expect(form.getByRole('button', { name: 'Add to bill' })).toBeDisabled();
    }

    await user.clear(amount);
    await user.type(amount, '50000');
    expect(amount).not.toHaveAttribute('aria-invalid');
    expect(form.queryByText(/Use digits only/)).not.toBeInTheDocument();
    expect(form.getByRole('button', { name: 'Add to bill' })).toBeEnabled();
    expect(calls.some(call => call.method === 'POST')).toBe(false);
  });

  const ADD_ONS = [{ catalogueAddOnReference: 'ADD-1', name: 'Laser engraving', price: '150000' }, { catalogueAddOnReference: 'ADD-2', name: 'Engraved name tag', price: '80000' }];
  const pickBoth = async user => {
    const form = within(await screen.findByRole('form', { name: 'Add-ons and charges' }));
    await user.click(await form.findByRole('checkbox', { name: /Engraved name tag/ }));
    await user.click(form.getByRole('checkbox', { name: /Other charge/ }));
    expect(form.getByText(/Enter the description/)).toBeInTheDocument();
    await user.type(form.getByLabelText('Description'), 'Extra stone');
    await user.type(form.getByLabelText('Amount (VND)'), '50000');
    await user.type(form.getByLabelText('Reason'), 'Asked');
    expect(form.getByText(/Tick “Customer agreed”/)).toBeInTheDocument();
    expect(form.getByRole('button', { name: 'Add to bill' })).toBeDisabled();
    await user.click(form.getByRole('checkbox', { name: /Customer agreed/ }));
    await user.click(form.getByRole('button', { name: 'Add to bill' }));
    return form;
  };

  it('adds a catalogue add-on and another charge together, one request each, then clears the form', async () => {
    const calls = mockFetch({
      [PROFILE]: asRole('STAFF'), [`GET ${FOLIO}`]: folio({ collections: [] }),
      'GET /api/v1/workshop-tickets/TK-1/folio/add-ons': json(200, ADD_ONS),
      [`POST ${FOLIO}/charges`]: folio({ collections: [] }),
    });
    const user = userEvent.setup();
    renderRoutes(settlementRoutes, { language: 'en', path: '/settlement' });
    await openFolio(user);
    const form = await pickBoth(user);
    expect(await screen.findByText('2 items added to the bill.')).toBeInTheDocument();
    expect(calls.filter(call => call.method === 'POST').map(call => call.body)).toEqual([
      { catalogueAddOnReference: 'ADD-2', customerConsentConfirmed: true },
      { description: 'Extra stone', amount: 50000, reason: 'Asked', customerConsentConfirmed: true },
    ]);
    form.getAllByRole('checkbox').forEach(box => expect(box).not.toBeChecked());
  });

  it('offers the other charge when the catalogue is empty, and keeps it filled when refused', async () => {
    mockFetch({
      [PROFILE]: asRole('STAFF'), [`GET ${FOLIO}`]: folio({ collections: [] }),
      'GET /api/v1/workshop-tickets/TK-1/folio/add-ons': json(200, []),
      [`POST ${FOLIO}/charges`]: json(409, { code: 'SESSION_NOT_STARTED', correlationId: 'corr-1' }),
    });
    const user = userEvent.setup();
    renderRoutes(settlementRoutes, { language: 'en', path: '/settlement' });
    await openFolio(user);
    const form = within(await screen.findByRole('form', { name: 'Add-ons and charges' }));
    await user.click(form.getByRole('checkbox', { name: /Other charge/ }));
    await user.type(form.getByLabelText('Description'), 'Extra stone');
    await user.type(form.getByLabelText('Amount (VND)'), '50000');
    await user.type(form.getByLabelText('Reason'), 'Asked');
    await user.click(form.getByRole('checkbox', { name: /Customer agreed/ }));
    await user.click(form.getByRole('button', { name: 'Add to bill' }));
    expect(await screen.findByText(/the session of this ticket has not started/)).toBeInTheDocument();
    expect(form.getByLabelText('Description')).toHaveValue('Extra stone');
    expect(form.getByRole('checkbox', { name: /Other charge/ })).toBeChecked();
  });

  it('unticks an add-on added by Retry and sends it again with the same key', async () => {
    let refuse = true;
    const calls = mockFetch({
      [PROFILE]: asRole('STAFF'), [`GET ${FOLIO}`]: folio({ collections: [] }),
      'GET /api/v1/workshop-tickets/TK-1/folio/add-ons': json(200, ADD_ONS),
      [`POST ${FOLIO}/charges`]: () => (refuse ? json(503, { code: 'SERVICE_UNAVAILABLE' }) : folio({ collections: [] })),
    });
    const keys = () => calls.filter(call => call.method === 'POST').map(call => new Headers(call.headers).get('Idempotency-Key'));
    const user = userEvent.setup();
    renderRoutes(settlementRoutes, { language: 'en', path: '/settlement' });
    await openFolio(user);
    const form = within(await screen.findByRole('form', { name: 'Add-ons and charges' }));
    await user.click(await form.findByRole('checkbox', { name: /Engraved name tag/ }));
    await user.click(form.getByRole('checkbox', { name: /Customer agreed/ }));
    await user.click(form.getByRole('button', { name: 'Add to bill' }));
    await waitFor(() => expect(keys()).toHaveLength(1));
    refuse = false;
    await user.click(await screen.findByRole('button', { name: /retry|try again/i }));
    await waitFor(() => expect(screen.getByRole('checkbox', { name: /Engraved name tag/ })).not.toBeChecked());
    expect(keys()[0]).toBeTruthy();
    expect(keys()[1]).toBe(keys()[0]);
  });

  it('offers no add-on or collection once the folio is finalized', async () => {
    const calls = mockFetch({ [PROFILE]: asRole('STAFF'), [`GET ${FOLIO}`]: folio({ status: 'FINALIZED' }) });
    const user = userEvent.setup();
    renderRoutes(settlementRoutes, { language: 'en', path: '/settlement' });
    await openFolio(user);
    await screen.findByText('Finalized');
    expect(screen.queryByRole('form', { name: 'Add-ons and charges' })).not.toBeInTheDocument();
    expect(screen.queryByRole('form', { name: 'Record collection' })).not.toBeInTheDocument();
    expect(calls.some(call => call.path.endsWith('/folio/add-ons'))).toBe(false);
  });
});
