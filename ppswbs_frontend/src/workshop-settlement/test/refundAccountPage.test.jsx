import React from 'react';
import { vi, describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { json, mockFetch, renderRoutes } from '../../test/render';
import { settlementRoutes } from '../routes';

vi.mock('../../shared/auth/RouteAccessGuard', () => import('../../test/passThroughGuard'));

const LINK = '/api/v1/refund-account-links/tok-1';
const OPEN = { [`GET ${LINK}`]: () => json(200, { state: 'OPEN' }) };

async function fillAndSend(user) {
  await user.selectOptions(await screen.findByLabelText('Bank'), 'BIDV');
  await user.type(screen.getByLabelText('Account number'), '12345678901');
  await user.type(screen.getByLabelText('Account holder name'), 'NGUYEN VAN A');
  await user.click(screen.getByRole('button', { name: 'Review details' }));
  await user.click(screen.getByRole('checkbox', { name: 'These details are correct' }));
  await user.click(screen.getByRole('button', { name: 'Send account' }));
}

// T165 (FR-040/FR-022d) and T169 (FR-022a): the account link page.
describe('RefundAccountPage', () => {
  it('sends one Idempotency-Key per attempt and reuses it when the same attempt is retried', async () => {
    let attempt = 0;
    const calls = mockFetch({
      ...OPEN,
      [`POST ${LINK}`]: () => (++attempt === 1 ? json(503, { code: 'SERVICE_UNAVAILABLE' }) : new Response(null, { status: 204 })),
    });
    const user = userEvent.setup();
    renderRoutes(settlementRoutes, { path: '/refund-account#tok-1', language: 'en' });
    await fillAndSend(user);
    await user.click(await screen.findByRole('button', { name: /retry|try again/i }));
    expect(await screen.findByText(/Your bank account was received/)).toBeInTheDocument();
    const posts = calls.filter(call => call.path === LINK && call.method === 'POST');
    expect(posts).toHaveLength(2);
    expect(posts[0].headers['Idempotency-Key']).toBeTruthy();
    expect(posts[1].headers['Idempotency-Key']).toBe(posts[0].headers['Idempotency-Key']);
  });

  it('says the link is not valid for an unknown token (404) and asks for a new link when it is spent (410)', async () => {
    mockFetch({ ...OPEN, [`POST ${LINK}`]: json(404, { code: 'RESOURCE_NOT_FOUND' }) });
    const first = userEvent.setup();
    const view = renderRoutes(settlementRoutes, { path: '/refund-account#tok-1', language: 'en' });
    await fillAndSend(first);
    expect(await screen.findByText(/This link is not valid/)).toBeInTheDocument();
    view.unmount();

    mockFetch({ ...OPEN, [`POST ${LINK}`]: json(410, { code: 'REFUND_ACCOUNT_LINK_NOT_USABLE' }) });
    const second = userEvent.setup();
    renderRoutes(settlementRoutes, { path: '/refund-account#tok-1', language: 'en' });
    await fillAndSend(second);
    expect(await screen.findByText(/Ask the shop to send you a new link/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Send account' })).not.toBeInTheDocument();
    // Neither answer echoes the account number back.
    expect(screen.getAllByRole('alert').every(alert => !alert.textContent.includes('12345678901'))).toBe(true);
  });

  it.each([
    ['ACCOUNT_RECEIVED', /We already have your bank account/],
    ['REFUNDED', /This refund has been paid/],
    ['NOT_USABLE', /Ask the shop to send you a new link/],
  ])('shows the outcome instead of the form when the link is opened in state %s', async (state, text) => {
    const calls = mockFetch({ [`GET ${LINK}`]: json(200, { state }) });
    renderRoutes(settlementRoutes, { path: '/refund-account#tok-1', language: 'en' });
    expect(await screen.findByText(text)).toBeInTheDocument();
    expect(screen.queryByLabelText('Account number')).not.toBeInTheDocument();
    expect(calls.every(call => call.headers.Authorization === undefined)).toBe(true);
  });

  it('says an unknown link is not valid as soon as it is opened', async () => {
    mockFetch({ [`GET ${LINK}`]: json(404, { code: 'RESOURCE_NOT_FOUND' }) });
    renderRoutes(settlementRoutes, { path: '/refund-account#tok-1', language: 'en' });
    expect(await screen.findByText(/This link is not valid/)).toBeInTheDocument();
    expect(screen.queryByLabelText('Account number')).not.toBeInTheDocument();
  });
});
