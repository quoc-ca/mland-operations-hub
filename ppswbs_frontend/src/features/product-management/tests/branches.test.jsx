import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearRoleCache } from '../../../shared/auth/useRole';
import { json, mockFetch, renderRoutes } from '../../../test/render';
import { productManagementRoutes } from '../routes/productManagementRoutes';
import { actionResult, categoryPage, managementProduct, publicProduct } from './fixtures';
import { beforeEach as beforeEachSignIn } from 'vitest';
import { signInAs } from './fixtures';

// 015's product-view recording (POST /members/me/product-views) is tested in personalization.test.jsx; here it
// would be one more POST in the fetch log these cart tests inspect.
vi.mock('../../personalization', async importOriginal => ({
  ...(await importOriginal()),
  useRecordProductView: () => {},
}));

// RouteAccessGuard (T219) reads the 001 Account bootstrap: an active Staff unless a test says otherwise.
beforeEachSignIn(() => { signInAs('STAFF'); });

const M = '/api/v1/catalogue-management';
const PROFILE = 'GET /api/v1/accounts/me/profile';
const LOCATIONS = 'GET /api/v1/workshop-locations';
const HK = { id: 1, code: 'HN-HOANKIEM', name: 'Hoàn Kiếm', address: 'Hà Nội', active: true };
const TH = { id: 2, code: 'HN-TAYHO', name: 'Tây Hồ', address: 'Hà Nội', active: true };

const atTwoBranches = managementProduct({
  branches: [
    { locationId: '1', name: 'Hoàn Kiếm', active: true, saleEnabled: true },
    { locationId: '2', name: 'Tây Hồ', active: true, saleEnabled: true },
  ],
  variants: [{
    ...managementProduct().variants[0], remainingUnsold: '5',
    branchStocks: [{ locationId: '1', remainingUnsold: '3', saleEnabled: true, version: 0 }, { locationId: '2', remainingUnsold: '2', saleEnabled: true, version: 7 }],
  }],
});

describe('US10 branches on the create form', () => {
  beforeEach(() => clearRoleCache());

  it('lists the account branches, one quantity column per chosen branch, and sends them', { timeout: 20000 }, async () => {
    const user = userEvent.setup();
    const calls = mockFetch({
      [PROFILE]: json(200, { role: 'STAFF' }), [`GET ${M}/categories`]: json(200, categoryPage), [LOCATIONS]: json(200, [HK, TH]),
      [`POST ${M}/products`]: json(400, { code: 'VALIDATION_ERROR', message: 'x' }),
    });
    renderRoutes(productManagementRoutes, { path: '/catalogue-management/products/new' });

    const group = await screen.findByRole('group', { name: 'Chi nhánh bán' });
    await user.click(within(group).getByRole('checkbox', { name: /Hoàn Kiếm/ }));
    await user.click(within(group).getByRole('checkbox', { name: /Tây Hồ/ }));
    await user.click(screen.getByRole('button', { name: '12' }));
    expect(screen.getByRole('columnheader', { name: 'Số lượng tại Hoàn Kiếm' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Tăng Số lượng size 12 tại Tây Hồ' }));

    await user.type(screen.getByLabelText('Tên sản phẩm'), 'Nhẫn');
    await user.type(screen.getByLabelText('Mô tả'), 'Bạc');
    await screen.findByRole('option', { name: 'Nhẫn cưới' });
    await user.selectOptions(screen.getByLabelText('Danh mục'), '7');
    await user.type(screen.getByLabelText('Giá đề xuất size 12'), '100000');
    await user.click(screen.getByRole('button', { name: 'Tạo sản phẩm' }));

    await waitFor(() => expect(calls.some(call => call.method === 'POST')).toBe(true));
    const post = calls.find(call => call.method === 'POST');
    expect(post.body.branches).toEqual([
      { locationId: '1', quantities: [{ size: 12, quantity: '0' }] },
      { locationId: '2', quantities: [{ size: 12, quantity: '1' }] },
    ]);
  });

  it('without a branch nothing is sent; a Staff member with no branch is told to ask an Admin', async () => {
    const user = userEvent.setup();
    const calls = mockFetch({ [PROFILE]: json(200, { role: 'STAFF' }), [`GET ${M}/categories`]: json(200, categoryPage), [LOCATIONS]: json(200, []) });
    renderRoutes(productManagementRoutes, { path: '/catalogue-management/products/new' });
    expect(await screen.findByText(/chưa được gán chi nhánh nào/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Tạo sản phẩm' }));
    expect(screen.getByText('Chọn ít nhất một chi nhánh.')).toBeInTheDocument();
    expect(calls.some(call => call.method === 'POST')).toBe(false);
  });
});

describe('US10 FR-046/FR-052 branches on the public product page', () => {
  beforeEach(() => clearRoleCache());

  it('a size is chosen by its stock at the chosen branch; moving to a branch without it clears the size', async () => {
    const user = userEvent.setup();
    const product = publicProduct({
      variants: [
        { id: '101', size: 12, sku: 'SP000042-S12', appliedPrice: '1250000', currency: 'VND', saleEnabled: true, canBuy: true,
          assignedToBranches: true, availableQuantity: '4',
          branches: [{ locationId: '1', canBuy: false, availableQuantity: '0' }, { locationId: '2', canBuy: true, availableQuantity: '4' }] },
        { id: '102', size: 14, sku: 'SP000042-S14', appliedPrice: '1300000', currency: 'VND', saleEnabled: true, canBuy: true,
          assignedToBranches: true, availableQuantity: '2', branches: [{ locationId: '1', canBuy: true, availableQuantity: '2' }] },
      ],
    });
    const calls = mockFetch({
      'GET /api/v1/products/42': json(200, product),
      'GET /api/v1/product-selling-locations': json(200, { items: [
        { id: '1', name: 'Hoàn Kiếm', address: '' }, { id: '2', name: 'Tây Hồ', address: '' }, { id: '3', name: 'Đà Nẵng', address: '' }] }),
      [PROFILE]: json(200, { role: 'MEMBER' }),
      'POST /api/v1/members/me/ready-ring-cart/lines': json(201, { id: 'cart' }),
    });
    renderRoutes([...productManagementRoutes, { path: '/member/cart', element: <p>FE-08 cart</p> }], { path: '/products/42' });

    // Only the branches selling this product are offered (Đà Nẵng sells neither size).
    const branch = await screen.findByLabelText('Chi nhánh');
    await screen.findByRole('option', { name: /Tây Hồ/ });
    expect(within(branch).getAllByRole('option').map(option => option.textContent)).toEqual(['Hoàn Kiếm', 'Tây Hồ']);

    // Before a branch: a size with stock anywhere can be chosen; the line counts the chosen size.
    await user.click(screen.getByRole('button', { name: 'Size 12' }));
    expect(screen.getByText('4 sản phẩm có sẵn')).toBeInTheDocument();
    // Hoàn Kiếm has no size 12: the size is cleared and its box is sold out there; size 14 can be bought there.
    await user.selectOptions(branch, '1');
    expect(screen.getByRole('button', { name: 'Size 12 (Hết hàng)' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Size 14' })).toHaveAttribute('aria-pressed', 'false');
    // With the size cleared the line asks for a size again instead of showing another size's figure.
    expect(screen.getByText('Chọn size để xem số lượng còn')).toBeInTheDocument();
    // At Tây Hồ size 14 is sold out and size 12 has 4.
    await user.selectOptions(branch, '2');
    expect(screen.getByRole('button', { name: 'Size 14 (Hết hàng)' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Size 12' }));
    expect(screen.getByText('4 sản phẩm có sẵn')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Thêm Vào Giỏ Hàng' }));
    expect(await screen.findByText('FE-08 cart')).toBeInTheDocument();
    expect(calls.find(call => call.method === 'POST').body).toEqual({ variantId: 101, locationId: 2, quantity: 1 });
  });

  it('a size not yet assigned to a branch keeps every selling location, sold from its total', async () => {
    const user = userEvent.setup();
    const product = publicProduct({
      variants: [
        { id: '101', size: 12, sku: 'SP000042-S12', appliedPrice: '1250000', currency: 'VND', saleEnabled: true, canBuy: true,
          assignedToBranches: true, availableQuantity: '1', branches: [{ locationId: '1', canBuy: false, availableQuantity: '0' }, { locationId: '2', canBuy: true, availableQuantity: '1' }] },
        { id: '102', size: 14, sku: 'SP000042-S14', appliedPrice: '1300000', currency: 'VND', saleEnabled: true, canBuy: true,
          assignedToBranches: false, availableQuantity: '6', branches: [] },
      ],
    });
    const calls = mockFetch({
      'GET /api/v1/products/42': json(200, product),
      'GET /api/v1/product-selling-locations': json(200, { items: [
        { id: '1', name: 'Hoàn Kiếm', address: '' }, { id: '2', name: 'Tây Hồ', address: '' }, { id: '3', name: 'Đà Nẵng', address: '' }] }),
      [PROFILE]: json(200, { role: 'MEMBER' }),
      'POST /api/v1/members/me/ready-ring-cart/lines': json(201, { id: 'cart' }),
    });
    renderRoutes([...productManagementRoutes, { path: '/member/cart', element: <p>FE-08 cart</p> }], { path: '/products/42' });

    const branch = await screen.findByLabelText('Chi nhánh');
    await screen.findByRole('option', { name: /Đà Nẵng/ });
    expect(within(branch).getAllByRole('option').map(option => option.textContent)).toEqual(['Hoàn Kiếm', 'Tây Hồ', 'Đà Nẵng']);

    await user.selectOptions(branch, '3');
    expect(screen.getByRole('button', { name: 'Size 12 (Hết hàng)' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Size 14' }));
    expect(screen.getByText('6 sản phẩm có sẵn')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Thêm Vào Giỏ Hàng' }));
    expect(await screen.findByText('FE-08 cart')).toBeInTheDocument();
    expect(calls.find(call => call.method === 'POST').body).toEqual({ variantId: 102, locationId: 3, quantity: 1 });
  });

  it('a branch where no size can be bought is shown as sold out and cannot be chosen', async () => {
    const product = publicProduct({
      variants: [
        { id: '101', size: 12, sku: 'SP000042-S12', appliedPrice: '1250000', currency: 'VND', saleEnabled: true, canBuy: true,
          assignedToBranches: true, availableQuantity: '1', branches: [{ locationId: '1', canBuy: false, availableQuantity: '0' }, { locationId: '2', canBuy: true, availableQuantity: '1' }] },
      ],
    });
    mockFetch({
      'GET /api/v1/products/42': json(200, product),
      'GET /api/v1/product-selling-locations': json(200, { items: [{ id: '1', name: 'Hoàn Kiếm', address: '' }, { id: '2', name: 'Tây Hồ', address: '' }] }),
    });
    renderRoutes(productManagementRoutes, { path: '/products/42' });
    const branch = await screen.findByLabelText('Chi nhánh');
    await screen.findByRole('option', { name: /Tây Hồ/ });
    expect(within(branch).getAllByRole('option').map(option => option.textContent)).toEqual(['Hoàn Kiếm (hết hàng)', 'Tây Hồ']);
    expect(within(branch).getByRole('option', { name: /Hoàn Kiếm/ })).toBeDisabled();
  });
});

describe('US10 FR-051 branch filter on the product list', () => {
  beforeEach(() => clearRoleCache());

  it('offers every active branch and sends the chosen one as locationId', async () => {
    const user = userEvent.setup();
    const calls = mockFetch({
      [PROFILE]: json(200, { role: 'STAFF' }), [`GET ${M}/categories`]: json(200, categoryPage),
      [`GET ${M}/products`]: json(200, { items: [], page: 0, pageSize: 20, totalElements: '0' }),
      'GET /api/v1/product-selling-locations': json(200, { items: [{ id: '1', name: 'Hoàn Kiếm', address: '' }, { id: '2', name: 'Tây Hồ', address: '' }] }),
    });
    renderRoutes(productManagementRoutes, { path: '/catalogue-management/products' });
    await screen.findByRole('option', { name: 'Tây Hồ' });
    // FR-064 (Session 2026-11-22): choosing a branch filters at once, there is no "Apply" button.
    await user.selectOptions(screen.getByLabelText('Chi nhánh'), '2');
    expect(screen.queryByRole('button', { name: 'Áp dụng' })).not.toBeInTheDocument();
    await waitFor(() => expect(calls.filter(call => call.path === `${M}/products`).at(-1).query).toEqual({ locationId: '2' }));
  });
});

describe('US10 Q-B2 branches on the Excel import', () => {
  beforeEach(() => clearRoleCache());

  it('the chosen branches, in order, go to the template and to the upload', { timeout: 20000 }, async () => {
    const user = userEvent.setup();
    globalThis.URL.createObjectURL = globalThis.URL.createObjectURL || (() => 'blob:x');
    globalThis.URL.revokeObjectURL = globalThis.URL.revokeObjectURL || (() => {});
    const calls = mockFetch({
      [PROFILE]: json(200, { role: 'MANAGER' }), [LOCATIONS]: json(200, [HK, TH]),
      [`GET ${M}/product-imports/template`]: () => new Response(new Blob(['x']), { status: 200 }),
      [`POST ${M}/product-imports`]: json(201, {
        batchId: 'b9', fileName: 'a.xlsx', state: 'REJECTED', version: 0, rowCount: 1, productCount: 0, variantCount: 0, errorCount: 1,
        errors: [{ row: 2, column: 'Số lượng Tây Hồ', value: '-1', code: 'OUT_OF_RANGE', message: 'x' }], expiresAt: '2026-11-01T10:00:00Z',
      }),
    });
    const { container } = renderRoutes(productManagementRoutes, { path: '/catalogue-management/imports' });

    const group = await screen.findByRole('group', { name: 'Chi nhánh bán' });
    expect(screen.getByRole('button', { name: 'Tải file mẫu' })).toBeDisabled();
    await user.click(within(group).getByRole('checkbox', { name: /Tây Hồ/ }));
    await user.click(within(group).getByRole('checkbox', { name: /Hoàn Kiếm/ }));
    expect(screen.getByText(/"Số lượng Tây Hồ", "Số lượng Hoàn Kiếm"/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Tải file mẫu' }));
    await waitFor(() => expect(calls.some(call => call.path.endsWith('/template'))).toBe(true));
    expect(calls.find(call => call.path.endsWith('/template')).query).toEqual({ locationIds: '2,1' });

    await user.upload(container.querySelector('input[type=file]'), new File(['x'], 'a.xlsx'));
    await user.click(screen.getByRole('button', { name: 'Kiểm tra file' }));
    await waitFor(() => expect(calls.some(call => call.method === 'POST')).toBe(true));
    expect(calls.find(call => call.method === 'POST').body.getAll('locationIds')).toEqual(['2', '1']);
  });
});

describe('US10 branches on the detail page', () => {
  beforeEach(() => clearRoleCache());

  it('shows a tab per branch and changes the quantity at the chosen branch with its own command', async () => {
    const user = userEvent.setup();
    const calls = mockFetch({
      [PROFILE]: json(200, { role: 'MANAGER' }), [`GET ${M}/categories`]: json(200, categoryPage), [LOCATIONS]: json(200, [HK, TH]),
      [`GET ${M}/products/42`]: json(200, atTwoBranches),
      [`PUT ${M}/variants/101/branches/2/quantity`]: json(200, actionResult('101', 'variant.branch.quantity')),
    });
    renderRoutes(productManagementRoutes, { path: '/catalogue-management/products/42' });

    await user.click(await screen.findByRole('tab', { name: /Tây Hồ/ }));
    const table = screen.getByRole('table', { name: 'Size và số lượng' });
    expect(within(table).getByRole('columnheader', { name: 'Số lượng tại Tây Hồ' })).toBeInTheDocument();
    await user.click(within(table).getAllByRole('button', { name: 'Sửa' })[0]);
    await user.click(screen.getByRole('button', { name: 'Tăng Số lượng mới của size 12' }));
    await user.click(screen.getByRole('button', { name: 'Lưu' }));

    const put = await screen.findAllByText(/Đã sửa số lượng size 12/).then(() => calls.find(call => call.method === 'PUT'));
    expect(put.body).toEqual({ expectedVersion: 7, quantity: '3' });
  });

  it('shows the holds of the chosen branch once FE-08 keeps them per branch (FR-051)', async () => {
    const user = userEvent.setup();
    const heldAtHoanKiem = managementProduct({
      branches: atTwoBranches.branches,
      variants: [{
        ...atTwoBranches.variants[0], validHeldQuantity: '2', availableQuantity: '3',
        branchStocks: [
          { locationId: '1', remainingUnsold: '3', saleEnabled: true, version: 0, validHeldQuantity: '2', availableQuantity: '1' },
          { locationId: '2', remainingUnsold: '2', saleEnabled: true, version: 7, validHeldQuantity: '0', availableQuantity: '2' },
        ],
      }],
    });
    mockFetch({
      [PROFILE]: json(200, { role: 'MANAGER' }), [`GET ${M}/categories`]: json(200, categoryPage), [LOCATIONS]: json(200, [HK, TH]),
      [`GET ${M}/products/42`]: json(200, heldAtHoanKiem),
    });
    renderRoutes(productManagementRoutes, { path: '/catalogue-management/products/42' });

    const heldCell = () => within(screen.getByRole('table', { name: 'Size và số lượng' })).getAllByRole('row')[1]
      .querySelectorAll('[role=cell]')[4].textContent;
    await user.click(await screen.findByRole('tab', { name: /Hoàn Kiếm/ }));
    expect(heldCell()).toBe('2');
    await user.click(screen.getByRole('tab', { name: /Tây Hồ/ }));
    expect(heldCell()).toBe('0');
  });

  it('a Staff member sees no size-wide stop for a product also sold outside their branches (T134)', async () => {
    const user = userEvent.setup();
    mockFetch({
      [PROFILE]: json(200, { role: 'STAFF' }), [`GET ${M}/categories`]: json(200, categoryPage), [LOCATIONS]: json(200, [HK]),
      [`GET ${M}/products/42`]: json(200, atTwoBranches),
    });
    renderRoutes(productManagementRoutes, { path: '/catalogue-management/products/42' });

    expect(await screen.findByRole('button', { name: 'Ngừng bán tại chi nhánh này' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ngừng bán size' })).toBeNull();
    await user.click(screen.getByRole('tab', { name: /Tây Hồ/ }));
    expect(screen.queryByRole('button', { name: 'Ngừng bán tại chi nhánh này' })).toBeNull();
  });

  it('a Staff member sees no edit, price, review, hide or delete button for a product sold at none of their branches (T182)', async () => {
    const onlyAtHoanKiem = managementProduct({ branches: [atTwoBranches.branches[0]], variants: atTwoBranches.variants });
    mockFetch({
      [PROFILE]: json(200, { role: 'STAFF' }), [`GET ${M}/categories`]: json(200, categoryPage), [LOCATIONS]: json(200, [TH]),
      [`GET ${M}/products/42`]: json(200, onlyAtHoanKiem),
    });
    const view = renderRoutes(productManagementRoutes, { path: '/catalogue-management/products/42' });

    expect(await screen.findByRole('table', { name: 'Size và số lượng' })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryAllByRole('button', { name: 'Sửa' })).toHaveLength(0));
    expect(screen.queryByRole('button', { name: 'Đề xuất giá mới' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Sửa giá đề xuất nhiều size' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Xóa sản phẩm/ })).toBeNull();
    // The section heading 'Công khai' is a fold toggle (Session 2026-11-22); the action buttons are what must be absent.
    expect(screen.queryByRole('button', { name: /^(Ẩn sản phẩm|Công khai sản phẩm|Công khai ngay)$/ })).toBeNull();
    view.unmount();

    // The same product for a Staff member of that branch keeps every button.
    clearRoleCache();
    mockFetch({
      [PROFILE]: json(200, { role: 'STAFF' }), [`GET ${M}/categories`]: json(200, categoryPage), [LOCATIONS]: json(200, [HK]),
      [`GET ${M}/products/42`]: json(200, onlyAtHoanKiem),
    });
    renderRoutes(productManagementRoutes, { path: '/catalogue-management/products/42' });
    expect((await screen.findAllByRole('button', { name: 'Sửa' })).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: /Xóa sản phẩm/ })).toBeInTheDocument();
  });

  it('at a branch no longer active only a Manager changes quantities (T180), its sale stays read-only (T169), and it does not block a Staff size stop (T173)', async () => {
    const user = userEvent.setup();
    const withClosedBranch = managementProduct({
      branches: [atTwoBranches.branches[0], { locationId: '2', name: null, active: false, saleEnabled: true }],
      variants: atTwoBranches.variants,
    });
    mockFetch({
      [PROFILE]: json(200, { role: 'MANAGER' }), [`GET ${M}/categories`]: json(200, categoryPage),
      [LOCATIONS]: json(200, [HK, { ...TH, active: false }]),
      [`GET ${M}/products/42`]: json(200, withClosedBranch),
    });
    const view = renderRoutes(productManagementRoutes, { path: '/catalogue-management/products/42' });

    await user.click(await screen.findByRole('tab', { name: /Chi nhánh #2/ }));
    const table = screen.getByRole('table', { name: 'Size và số lượng' });
    expect(within(table).getAllByRole('button', { name: 'Sửa' }).length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: 'Ngừng bán tại chi nhánh này' })).toBeNull();
    view.unmount();

    // A Staff member still assigned to the closed branch gets no edit button there (FR-050).
    clearRoleCache();
    mockFetch({
      [PROFILE]: json(200, { role: 'STAFF' }), [`GET ${M}/categories`]: json(200, categoryPage),
      [LOCATIONS]: json(200, [HK, { ...TH, active: false }]),
      [`GET ${M}/products/42`]: json(200, withClosedBranch),
    });
    const staffView = renderRoutes(productManagementRoutes, { path: '/catalogue-management/products/42' });
    await user.click(await screen.findByRole('tab', { name: /Chi nhánh #2/ }));
    expect(within(screen.getByRole('table', { name: 'Size và số lượng' })).queryByRole('button', { name: 'Sửa' })).toBeNull();
    staffView.unmount();

    clearRoleCache();
    mockFetch({
      [PROFILE]: json(200, { role: 'STAFF' }), [`GET ${M}/categories`]: json(200, categoryPage), [LOCATIONS]: json(200, [HK]),
      [`GET ${M}/products/42`]: json(200, withClosedBranch),
    });
    renderRoutes(productManagementRoutes, { path: '/catalogue-management/products/42' });
    expect(await screen.findByRole('button', { name: 'Ngừng bán size' })).toBeInTheDocument();
  });

  it('stopping sale at a branch sends the state shown, so a stale screen gets a conflict (T142)', async () => {
    const user = userEvent.setup();
    const calls = mockFetch({
      [PROFILE]: json(200, { role: 'MANAGER' }), [`GET ${M}/categories`]: json(200, categoryPage), [LOCATIONS]: json(200, [HK, TH]),
      [`GET ${M}/products/42`]: json(200, atTwoBranches),
      [`PUT ${M}/products/42/branches/2/sale-status`]: json(200, actionResult('42', 'product.branch.sale')),
    });
    renderRoutes(productManagementRoutes, { path: '/catalogue-management/products/42' });

    await user.click(await screen.findByRole('tab', { name: /Tây Hồ/ }));
    await user.click(screen.getByRole('button', { name: 'Ngừng bán tại chi nhánh này' }));

    await waitFor(() => expect(calls.some(call => call.method === 'PUT')).toBe(true));
    expect(calls.find(call => call.method === 'PUT').body).toEqual({ saleEnabled: false, expectedSaleEnabled: true });
  });

  it('a product without a branch offers to assign one with its current quantities', async () => {
    const user = userEvent.setup();
    const calls = mockFetch({
      [PROFILE]: json(200, { role: 'MANAGER' }), [`GET ${M}/categories`]: json(200, categoryPage), [LOCATIONS]: json(200, [HK]),
      [`GET ${M}/products/42`]: json(200, managementProduct({ branches: [] })),
      [`POST ${M}/products/42/branches`]: json(200, actionResult('42', 'product.branch.add')),
    });
    renderRoutes(productManagementRoutes, { path: '/catalogue-management/products/42' });

    expect(await screen.findByText(/chưa được gán chi nhánh/)).toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: 'Gán chi nhánh' }));
    await user.click(screen.getByRole('button', { name: 'Lưu chi nhánh' }));
    await screen.findAllByText(/Đã thêm chi nhánh Hoàn Kiếm/);
    expect(calls.find(call => call.method === 'POST').body).toEqual({ expectedVersion: 3, locationId: '1', quantities: [{ size: 12, quantity: '5' }] });
  });
});
