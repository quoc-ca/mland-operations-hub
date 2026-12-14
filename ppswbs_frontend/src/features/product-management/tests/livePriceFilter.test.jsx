import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { json, mockFetch, renderRoutes } from '../../../test/render';
import { productManagementRoutes } from '../routes/productManagementRoutes';
import { categoryPage, publicProduct } from './fixtures';

// thinh 2026-12-01: the price boxes of the public list are checked while typing, not only on "Áp dụng".
const LIST = { items: [publicProduct()], page: 0, pageSize: 20, totalElements: '1' };
const open = () => {
  mockFetch({ 'GET /api/v1/products': json(200, LIST), 'GET /api/v1/product-categories': json(200, categoryPage) });
  return renderRoutes(productManagementRoutes, { path: '/products' });
};

afterEach(() => { vi.unstubAllGlobals(); });

describe('live price filter check on the public list', () => {
  it('marks a box as soon as it holds text, and clears it when fixed', async () => {
    const user = userEvent.setup();
    open();
    await screen.findByText('1 sản phẩm');
    const maximum = screen.getByLabelText('Giá đến (₫)');

    await user.type(maximum, 'abc');
    expect(screen.getByRole('alert')).toHaveTextContent('Giá là số nguyên từ 0 trở lên');
    expect(maximum).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Giá từ (₫)')).not.toHaveAttribute('aria-invalid');

    await user.clear(maximum);
    await user.type(maximum, '500000');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(maximum).not.toHaveAttribute('aria-invalid');
  });

  it('marks both boxes while the minimum is above the maximum, before "Áp dụng"', async () => {
    const user = userEvent.setup();
    const { router } = open();
    await screen.findByText('1 sản phẩm');

    await user.type(screen.getByLabelText('Giá từ (₫)'), '900000');
    expect(screen.queryByRole('alert')).toBeNull();
    await user.type(screen.getByLabelText('Giá đến (₫)'), '100000');

    expect(screen.getByRole('alert')).toHaveTextContent('Giá từ không được lớn hơn Giá đến');
    expect(screen.getByLabelText('Giá từ (₫)')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Giá đến (₫)')).toHaveAttribute('aria-invalid', 'true');
    expect(router.state.location.search).toBe('');
  });
});

describe('price filter limit', () => {
  it('accepts up to 999.999.999 and marks 1 billion or more', async () => {
    const { invalidPriceFields } = await import('../ui/public/PublicProductListPage');
    expect(invalidPriceFields('0', '999999999')).toEqual([]);
    expect(invalidPriceFields('1000000000', '')).toEqual(['minimumPrice']);
    expect(invalidPriceFields('', '99999999999999999999')).toEqual(['maximumPrice']);
  });

  it('shows the limit in the message while typing', async () => {
    const user = userEvent.setup();
    open();
    await screen.findByText('1 sản phẩm');
    await user.type(screen.getByLabelText('Giá đến (₫)'), '1000000000');
    expect(screen.getByRole('alert')).toHaveTextContent('dưới 1000000000');
    expect(screen.getByLabelText('Giá đến (₫)')).toHaveAttribute('aria-invalid', 'true');
  });
});
