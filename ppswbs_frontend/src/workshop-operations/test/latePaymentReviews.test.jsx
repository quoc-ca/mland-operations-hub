import { vi, beforeEach, describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { json, mockFetch, renderRoutes } from '../../test/render';
import { clearRoleCache } from '../../shared/auth/useRole';
import { operationsRoutes } from '../routes';

vi.mock('../../shared/auth/RouteAccessGuard', () => import('../../test/passThroughGuard'));

// 003.1 FR-040/FR-040a: the Manager queue of late payments. Each decision is confirmed in its own dialog with its own reason.
const PROFILE = { 'GET /api/v1/accounts/me/profile': json(200, { role: 'MANAGER' }) };
const LIST = 'GET /api/v1/late-payment-reviews';
const decideUrl = (group, review) => `POST /api/v1/workshop-booking-groups/${group}/late-payment-reviews/${review}/decisions`;

const review = (n, extra = {}) => ({
  reviewId: `R-${n}`, groupCode: `GRP-${n}`, outcome: 'PENDING_MANAGER', amount: '400000', arrivedAt: '2026-12-01T03:00:00Z',
  failedConditions: [], confirmAllowed: true, earliestSessionAt: '2026-12-02T09:00:00Z', resultDueAt: '2026-12-01T20:00:00Z',
  decidedAt: null, refundRequestReference: null, manualContactRequired: false, ...extra,
});

beforeEach(() => clearRoleCache());

const open = handlers => {
  const calls = mockFetch({ ...PROFILE, ...handlers });
  renderRoutes(operationsRoutes, { path: '/operations/late-payments' });
  return calls;
};

describe('Late payment reviews page', () => {
  it('shows no reason form and no reload button while the queue is empty', async () => {
    open({ [LIST]: json(200, []) });
    expect(await screen.findByText('Không có thanh toán trễ nào đang chờ Manager.')).toBeInTheDocument();
    expect(screen.queryByLabelText(/Lý do quyết định/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Tải lại hàng đợi' })).toBeNull();
  });

  it('shows the arrival and the session start of each review, and asks for the reason only inside the dialog', async () => {
    open({ [LIST]: json(200, [review(1)]) });
    expect(await screen.findByText('GRP-1')).toBeInTheDocument();
    expect(screen.getByText(/Tiền về lúc:/)).toBeInTheDocument();
    expect(screen.getByText(/Ca bắt đầu sớm nhất:/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Lý do quyết định/)).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('confirms a decision in a dialog with the reason, never sends before the confirmation, and cancel sends nothing', async () => {
    const user = userEvent.setup();
    let queue = [review(1), review(2)];
    const calls = open({
      [LIST]: () => json(200, queue),
      [decideUrl('GRP-1', 'R-1')]: () => { queue = [review(2)]; return json(200, {}); },
    });
    expect(await screen.findByText('GRP-1')).toBeInTheDocument();
    const decisions = () => calls.filter(call => call.method === 'POST');

    await user.click(screen.getAllByRole('button', { name: 'Xác nhận thanh toán trễ' })[0]);
    let dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/Nhóm GRP-1/)).toBeInTheDocument();
    expect(decisions()).toHaveLength(0);
    await user.click(within(dialog).getByRole('button', { name: 'Hủy' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(decisions()).toHaveLength(0);

    await user.click(screen.getAllByRole('button', { name: 'Xác nhận thanh toán trễ' })[0]);
    dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(/Ghi chú chi tiết/), 'FT123');
    await user.click(within(dialog).getByRole('button', { name: 'Xác nhận thanh toán trễ' }));
    await waitFor(() => expect(decisions()).toHaveLength(1));
    expect(decisions()[0].body).toMatchObject({ decision: 'CONFIRM', reason: 'PROVIDER_CONFIRMED_LATE_DEPOSIT: FT123' });
    expect(await screen.findByText('Đã xác nhận thanh toán trễ.')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText('GRP-1')).toBeNull());
    expect(screen.getByText('GRP-2')).toBeInTheDocument();

    // The next decision starts with a clean reason and note.
    await user.click(screen.getByRole('button', { name: 'Mở hoàn tiền 100%' }));
    dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByLabelText(/Ghi chú chi tiết/)).toHaveValue('');
    expect(within(dialog).getByLabelText(/Lý do quyết định/)).toHaveValue('PROVIDER_CONFIRMED_LATE_DEPOSIT');
  });

  it('refuses to decide with the other reason and no note', async () => {
    const user = userEvent.setup();
    const calls = open({ [LIST]: json(200, [review(1)]) });
    expect(await screen.findByText('GRP-1')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Mở hoàn tiền 100%' }));
    const dialog = await screen.findByRole('dialog');
    await user.selectOptions(within(dialog).getByLabelText(/Lý do quyết định/), 'OTHER_REQUIRES_NOTE');
    await user.click(within(dialog).getByRole('button', { name: 'Mở hoàn tiền 100%' }));
    expect(await within(dialog).findByText('Lý do khác cần ghi chú chi tiết.')).toBeInTheDocument();
    expect(calls.filter(call => call.method === 'POST')).toHaveLength(0);
  });

  it('keeps Confirm disabled when the review does not allow it', async () => {
    open({ [LIST]: json(200, [review(1, { confirmAllowed: false })]) });
    expect(await screen.findByText('GRP-1')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Xác nhận thanh toán trễ' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Mở hoàn tiền 100%' })).toBeEnabled();
  });

  it('offers a retry only when the queue could not be loaded', async () => {
    const user = userEvent.setup();
    let attempt = 0;
    open({ [LIST]: () => (++attempt === 1 ? json(500, { code: 'X' }) : json(200, [])) });
    const retry = await screen.findByRole('button', { name: 'Tải lại hàng đợi' });
    await user.click(retry);
    expect(await screen.findByText('Không có thanh toán trễ nào đang chờ Manager.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Tải lại hàng đợi' })).toBeNull();
  });
});
