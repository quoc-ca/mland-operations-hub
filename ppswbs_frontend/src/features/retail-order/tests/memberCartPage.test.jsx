import { vi, describe, expect, it } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { json, mockFetch, renderRoutes } from '../../../test/render';
import { readyRingSalesRoutes } from '../routes/routes';

vi.mock('../../../shared/auth/RouteAccessGuard', () => import('../../../test/passThroughGuard'));

// T016: Member cart states — loading, empty, quantity validation, conflict, retry and grouping by branch.
const moon = {
  id: 'line-1', variantId: 11, locationId: 1, quantity: 2, productName: 'Nhẫn bạc Moon', sku: 'MOON-12', size: 12,
  indicativePrice: '700000', currency: 'VND', availableQuantity: '5', saleEligible: true, productId: 7,
};
const star = { ...moon, id: 'line-2', variantId: 21, locationId: 2, quantity: 1, productName: 'Nhẫn vàng Star', sku: 'STAR-10', productId: 8 };

const common = {
  'GET /api/v1/accounts/me/profile': json(200, { role: 'MEMBER', fullName: 'Khách', emailVerified: true }),
  'GET /api/v1/product-selling-locations': json(200, [{ id: 1, name: 'MLAND Hoàn Kiếm' }, { id: 2, name: 'MLAND Hải Châu' }]),
  'GET /api/v1/members/me/loyalty-accounts/current': json(200, { availablePoints: 0 }),
  'GET /api/v1/members/me/saved-vouchers': json(200, { items: [] }),
  'GET /api/v1/promotions': json(200, { items: [] }),
  'POST /api/v1/ready-ring-benefit-previews': json(200, { eligible: true, discountAmount: '0', payableAmount: '1400000' }),
};

function openCart(handlers) {
  const calls = mockFetch({ ...common, ...handlers });
  renderRoutes(readyRingSalesRoutes, { path: '/member/cart' });
  return calls;
}

describe('Member cart page (T016)', () => {
  it('shows loading until the cart arrives', async () => {
    // The cart tabs read the cart too, so every pending read is held and released together.
    const pending = [];
    openCart({ 'GET /api/v1/members/me/ready-ring-cart': () => new Promise(resolve => pending.push(resolve)) });

    expect(await screen.findByText('Đang tải…')).toBeInTheDocument();
    await waitFor(() => expect(pending.length).toBeGreaterThan(0));
    pending.forEach(resolve => resolve(json(200, { version: 1, lines: [moon] })));
    expect(await screen.findByText('Nhẫn bạc Moon')).toBeInTheDocument();
    expect(screen.queryByText('Đang tải…')).toBeNull();
  });

  it('shows the empty cart with a way back to the products', async () => {
    openCart({ 'GET /api/v1/members/me/ready-ring-cart': json(200, { version: 1, lines: [] }) });

    expect(await screen.findByText('Giỏ hàng chưa có sản phẩm.')).toBeInTheDocument();
    expect(screen.getAllByRole('link').some(link => link.getAttribute('href') === '/products')).toBe(true);
  });

  it('groups lines by branch with one branch tick each', async () => {
    openCart({ 'GET /api/v1/members/me/ready-ring-cart': json(200, { version: 1, lines: [moon, star] }) });

    const moonBranch = (await screen.findByText('Nhẫn bạc Moon')).closest('.cart-sp-branch');
    const starBranch = screen.getByText('Nhẫn vàng Star').closest('.cart-sp-branch');
    expect(moonBranch).not.toBe(starBranch);
    expect(within(moonBranch).getByText('MLAND Hoàn Kiếm')).toBeInTheDocument();
    expect(within(starBranch).getByText('MLAND Hải Châu')).toBeInTheDocument();

    fireEvent.click(within(moonBranch).getAllByRole('checkbox')[0]);
    expect(screen.getByRole('checkbox', { name: 'Chọn Nhẫn bạc Moon' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Chọn Nhẫn vàng Star' })).not.toBeChecked();
  });

  it('refuses a quantity above branch stock without calling the server', async () => {
    const calls = openCart({ 'GET /api/v1/members/me/ready-ring-cart': json(200, { version: 1, lines: [moon] }) });

    await screen.findByText('Nhẫn bạc Moon');
    const box = screen.getByRole('spinbutton', { name: 'Số lượng' });
    fireEvent.change(box, { target: { value: '9' } });
    fireEvent.blur(box);

    expect(await screen.findByRole('alert')).toHaveTextContent('Chi nhánh chỉ còn 5 sản phẩm này.');
    expect(calls.some(call => call.method === 'PATCH')).toBe(false);
  });

  it('refuses an empty or zero quantity', async () => {
    openCart({ 'GET /api/v1/members/me/ready-ring-cart': json(200, { version: 1, lines: [moon] }) });

    await screen.findByText('Nhẫn bạc Moon');
    const box = screen.getByRole('spinbutton', { name: 'Số lượng' });
    fireEvent.change(box, { target: { value: '0' } });
    fireEvent.blur(box);

    expect(await screen.findByRole('alert')).toHaveTextContent('Số lượng phải từ 1 đến 99.');
  });

  it('saves a valid quantity and reloads the cart', async () => {
    let version = 1;
    const calls = openCart({
      'GET /api/v1/members/me/ready-ring-cart': () => json(200, { version, lines: [{ ...moon, quantity: version === 1 ? 2 : 3 }] }),
      'PATCH /api/v1/members/me/ready-ring-cart/lines/line-1': () => { version = 2; return json(200, { version: 2 }); },
    });

    await screen.findByText('Nhẫn bạc Moon');
    fireEvent.click(screen.getByRole('button', { name: 'Tăng số lượng' }));

    await waitFor(() => expect(screen.getByRole('spinbutton', { name: 'Số lượng' })).toHaveValue(3));
    expect(calls.find(call => call.method === 'PATCH').body).toEqual({ quantity: 3 });
  });

  it('offers the latest cart when the line changed elsewhere (409)', async () => {
    openCart({
      'GET /api/v1/members/me/ready-ring-cart': json(200, { version: 1, lines: [moon] }),
      'PATCH /api/v1/members/me/ready-ring-cart/lines/line-1': json(409, { code: 'CART_VERSION_CONFLICT', message: 'Giỏ hàng đã thay đổi.' }),
    });

    await screen.findByText('Nhẫn bạc Moon');
    fireEvent.click(screen.getByRole('button', { name: 'Tăng số lượng' }));

    expect(await screen.findByRole('button', { name: 'Tải bản mới nhất' })).toBeInTheDocument();
  });

  it('shows the error with a retry when the cart cannot load, and loads on retry', async () => {
    let down = true;
    openCart({
      'GET /api/v1/members/me/ready-ring-cart': () => (down
        ? json(503, { code: 'SERVICE_UNAVAILABLE', message: 'Tạm thời không phục vụ được.' })
        : json(200, { version: 1, lines: [moon] })),
    });

    const retry = await screen.findByRole('button', { name: 'Thử lại' });
    down = false;
    fireEvent.click(retry);

    expect(await screen.findByText('Nhẫn bạc Moon')).toBeInTheDocument();
  });

  it('asks to tick a product before checking out', async () => {
    openCart({ 'GET /api/v1/members/me/ready-ring-cart': json(200, { version: 1, lines: [moon] }) });

    await screen.findByText('Nhẫn bạc Moon');
    // The buy button is disabled with nothing ticked; ticking enables it.
    const buy = screen.getByRole('button', { name: 'Mua hàng' });
    expect(buy).toBeDisabled();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Chọn Nhẫn bạc Moon' }));
    expect(buy).toBeEnabled();
  });
});
