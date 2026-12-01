import { screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearRoleCache } from '../../../shared/auth/useRole';
import { fakeSession, json, mockFetch, renderRoutes } from '../../../test/render';
import { productManagementRoutes } from '../../product-management/routes/productManagementRoutes';
import { categoryPage, publicProduct } from '../../product-management/tests/fixtures';

// 015 "for you" order of the public product list (thinh 2026-12-01): the page sends the Member's categories of interest
// as preferredCategoryIds with the default sort and loads the list once.

// The page shows no note about the order (removed by thinh 2026-12-01).
const OLD_NOTE = /Các loại nhẫn bạn quan tâm được xếp lên đầu/;
const page = { items: [publicProduct()], page: 0, pageSize: 20, totalElements: '1' };

function handlers(interests = { categoryIds: ['12', '14'], bestSellerProductIds: ['31', '22'] }) {
  return {
    'GET /api/v1/accounts/me/profile': json(200, { accountId: 10, role: 'MEMBER', status: 'ACTIVE' }),
    'GET /api/v1/members/me/category-interests': json(200, interests),
    'GET /api/v1/products': json(200, page),
    'GET /api/v1/product-categories': json(200, categoryPage),
  };
}

const productCalls = calls => calls.filter(call => call.method === 'GET' && call.path === '/api/v1/products');

beforeEach(() => { clearRoleCache(); });
afterEach(() => { vi.unstubAllGlobals(); clearRoleCache(); });

describe('public product list in the Member "for you" order', () => {
  it('sends the categories of interest with the default sort, loads once and shows no note', async () => {
    const calls = mockFetch(handlers());
    renderRoutes(productManagementRoutes, { path: '/products' });

    await screen.findByText('Nhẫn bạc');
    expect(screen.queryByText(OLD_NOTE)).toBeNull();
    const lists = productCalls(calls);
    expect(lists).toHaveLength(1);
    expect(lists[0].query.preferredCategoryIds).toBe('12,14');
    expect(lists[0].query.preferredProductIds).toBe('31,22');
  });

  it('keeps the normal order when the Member has no interests (personalization off)', async () => {
    const calls = mockFetch(handlers({ categoryIds: [], bestSellerProductIds: [] }));
    renderRoutes(productManagementRoutes, { path: '/products' });

    await waitFor(() => expect(productCalls(calls)).toHaveLength(1));
    await screen.findByText('Nhẫn bạc');
    expect(productCalls(calls)[0].query.preferredCategoryIds).toBeUndefined();
    expect(screen.queryByText(OLD_NOTE)).toBeNull();
  });

  it('an explicit sort, a category filter or a search turns the preference off', async () => {
    for (const path of ['/products?sort=price-asc', '/products?categoryId=7', '/products?q=b%E1%BA%A1c']) {
      const calls = mockFetch(handlers());
      const { unmount } = renderRoutes(productManagementRoutes, { path });
      await screen.findByText('Nhẫn bạc');
      expect(productCalls(calls).every(call => call.query.preferredCategoryIds === undefined && call.query.preferredProductIds === undefined)).toBe(true);
      expect(screen.queryByText(OLD_NOTE)).toBeNull();
      unmount();
    }
  });

  it('a Guest never asks for interests and gets the normal order', async () => {
    const calls = mockFetch(handlers());
    renderRoutes(productManagementRoutes, { path: '/products', session: fakeSession('signed-out') });

    await screen.findByText('Nhẫn bạc');
    expect(calls.some(call => call.path === '/api/v1/members/me/category-interests')).toBe(false);
    expect(productCalls(calls)[0].query.preferredCategoryIds).toBeUndefined();
  });

  it('a failed interests call keeps the normal order', async () => {
    const calls = mockFetch({ ...handlers(), 'GET /api/v1/members/me/category-interests': json(503, { code: 'SERVICE_UNAVAILABLE' }) });
    renderRoutes(productManagementRoutes, { path: '/products' });

    await screen.findByText('Nhẫn bạc');
    expect(productCalls(calls)).toHaveLength(1);
    expect(productCalls(calls)[0].query.preferredCategoryIds).toBeUndefined();
  });
});
