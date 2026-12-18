import React from 'react';
import { vi, beforeEach, describe, expect, it } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import { fakeSession, json, mockFetch, renderRoutes } from '../../../test/render';
import { clearRoleCache } from '../../../shared/auth/useRole';
import { reviewManagementRoutes } from '../routes';

vi.mock('../../../shared/auth/RouteAccessGuard', () => import('../../../test/passThroughGuard'));

const PROFILE = 'GET /api/v1/accounts/me/profile';
const LIST = 'GET /api/v1/reviews';
const SOURCES = 'GET /api/v1/reviews/eligible-sources';
const empty = json(200, { aggregate: { count: 0, averageRating: 0 }, items: [] });
const open = (path, options) => renderRoutes(reviewManagementRoutes, { path, ...options });

describe('who is offered which way into reviewing', () => {
  beforeEach(() => clearRoleCache());

  it('shows public reviews on /reviews for a signed-in Member with a link to /member/reviews', async () => {
    mockFetch({ [PROFILE]: json(200, { role: 'MEMBER' }), [LIST]: empty });
    open('/reviews');

    expect(await screen.findByText('Đánh giá từ khách hàng')).toBeInTheDocument();
    expect(screen.getByTestId('member-write-review-btn')).toHaveAttribute('href', '/member/reviews');
  });

  it('offers a signed-in Member their own sources on /member/reviews and no email/phone lookup', async () => {
    mockFetch({ [PROFILE]: json(200, { role: 'MEMBER' }), [SOURCES]: json(200, { items: [] }) });
    open('/member/reviews');

    expect(await screen.findByRole('heading', { name: 'Đánh giá của tôi' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Chưa đánh giá/ })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Đã đánh giá/ })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Tìm giao dịch đủ điều kiện' })).toBeNull();
  });

  it('offers a Guest a login link to write review and no lookup', async () => {
    mockFetch({ [LIST]: empty });
    open('/reviews', { session: fakeSession('signed-out') });

    expect(await screen.findByRole('link', { name: 'Viết đánh giá' })).toBeInTheDocument();
    expect(screen.getByTestId('guest-write-review-btn')).toHaveAttribute('href', '/login?returnTo=/member/reviews');
    expect(screen.queryByRole('link', { name: 'Tìm giao dịch đủ điều kiện' })).toBeNull();
  });

  it('offers neither to a Staff, who moderates instead', async () => {
    mockFetch({ [PROFILE]: json(200, { role: 'STAFF' }), [LIST]: empty });
    open('/reviews');

    await screen.findByText('Đánh giá từ khách hàng');
    await new Promise(resolve => setTimeout(resolve, 50));
    expect(screen.queryByRole('link', { name: 'Tìm giao dịch đủ điều kiện' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Viết đánh giá' })).toBeNull();
  });

  it('redirects /reviews/eligible-sources to /member/reviews for a signed-in Member', async () => {
    mockFetch({ [PROFILE]: json(200, { role: 'MEMBER' }), [SOURCES]: json(200, { items: [] }) });
    const { router } = open('/reviews/eligible-sources');

    await waitFor(() => expect(router.state.location.pathname).toBe('/member/reviews'));
    expect(await screen.findByText('Bạn không còn sản phẩm hay trải nghiệm nào chờ đánh giá.')).toBeInTheDocument();
  });

  it('redirects Guest lookup to public reviews for Guest', async () => {
    mockFetch({ [LIST]: empty });
    const { router } = open('/reviews/guest/lookup', { session: fakeSession('signed-out') });

    await waitFor(() => expect(router.state.location.pathname).toBe('/reviews'));
    expect(await screen.findByText('Đánh giá từ khách hàng')).toBeInTheDocument();
    expect(screen.queryByText('Tìm giao dịch đủ điều kiện')).toBeNull();
  });
});
