import { vi, describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { json, mockFetch, renderRoutes } from '../../../test/render';
import { readyRingSalesRoutes } from '../routes/routes';

vi.mock('../../../shared/auth/RouteAccessGuard', () => import('../../../test/passThroughGuard'));

// A product hidden from sale leaves the cart view; a product the branch has sold out of stays, greyed and not tickable.
const line = {
  id: 'line-1', variantId: 11, locationId: 1, quantity: 1, productName: 'Nhẫn bạc Moon', sku: 'MOON-12', size: 12,
  indicativePrice: '700000', currency: 'VND', availableQuantity: '5', saleEligible: true, productId: 7,
};
const hidden = { ...line, id: 'line-hidden', variantId: 12, productName: 'Nhẫn đã ẩn', sku: 'HID-1', saleEligible: false, availableQuantity: '0' };
const soldOut = { ...line, id: 'line-sold-out', variantId: 13, productName: 'Nhẫn hết hàng', sku: 'SOLD-1', availableQuantity: '0' };

function openCart(lines) {
  mockFetch({
    'GET /api/v1/accounts/me/profile': json(200, { role: 'MEMBER', fullName: 'Khách' }),
    'GET /api/v1/members/me/ready-ring-cart': json(200, { version: 1, lines }),
    'GET /api/v1/product-selling-locations': json(200, [{ id: 1, name: 'MLAND Hoan Kiem' }]),
    'GET /api/v1/members/me/loyalty-accounts/current': json(200, { availablePoints: 0 }),
    'GET /api/v1/members/me/saved-vouchers': json(200, { items: [] }),
    'GET /api/v1/promotions': json(200, { items: [] }),
  });
  renderRoutes(readyRingSalesRoutes, { path: '/member/cart' });
}

describe('Member cart lines no longer for sale', () => {
  it('does not show a line whose product is hidden from sale', async () => {
    openCart([line, hidden]);

    expect(await screen.findByText('Nhẫn bạc Moon')).toBeInTheDocument();
    expect(screen.queryByText('Nhẫn đã ẩn')).toBeNull();
  });

  it('shows the empty cart when every line is hidden from sale', async () => {
    openCart([hidden]);

    expect(await screen.findByText('Giỏ hàng chưa có sản phẩm.')).toBeInTheDocument();
  });

  it('greys a sold-out line and does not let the Member tick it', async () => {
    openCart([line, soldOut]);

    expect(await screen.findByText('Nhẫn hết hàng')).toBeInTheDocument();
    expect(screen.getByText('Hết hàng')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Chọn Nhẫn hết hàng' })).toBeDisabled();
    expect(screen.getByText('Nhẫn hết hàng').closest('article')).toHaveClass('unavailable');
    expect(screen.getByRole('checkbox', { name: 'Chọn Nhẫn bạc Moon' })).toBeEnabled();
  });
});
