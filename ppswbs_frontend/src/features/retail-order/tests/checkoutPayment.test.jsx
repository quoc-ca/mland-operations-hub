import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, RouterProvider, createMemoryRouter } from 'react-router';
import { I18nProvider } from '../../../shared/i18n/I18nProvider';
import MemberCheckoutPage from '../ui/checkout/MemberCheckoutPage';
import { ApiError } from '../../../shared/api/http';

// T024 / T034: checkout totals, payment method, order errors and an expired quote.
const api = vi.hoisted(() => ({
  getCart: vi.fn(), listSavedVouchers: vi.fn(), listBranches: vi.fn(), previewBenefits: vi.fn(), quoteShipping: vi.fn(),
  createCheckout: vi.fn(), initiatePayment: vi.fn(), listPublicProductPromotions: vi.fn(),
}));
const getOwnAddresses = vi.hoisted(() => vi.fn());
const createOwnAddress = vi.hoisted(() => vi.fn());
const updateOwnAddress = vi.hoisted(() => vi.fn());
vi.mock('../application/useRetailApi', () => ({ useRetailApi: () => api }));
vi.mock('../../../shared/auth/RequireSession', () => ({ RequireSession: ({ children }) => children }));
vi.mock('../ui/ProductThumb', () => ({ ProductThumb: () => null }));
vi.mock('../../accountmanagement', () => ({
  // Stands in for the account-management form: "Lưu thử" saves and then closes, like the real modal.
  AddressModal: ({ isOpen, onSave, onClose }) => (isOpen
    ? <button type="button" onClick={async () => { await onSave({}); onClose(); }}>Lưu thử</button> : null),
  addressApiClient: { getOwnAddresses, createOwnAddress, updateOwnAddress },
  isEmailNotVerifiedError: () => false,
  useEmailVerificationGate: () => ({ ensureVerifiedEmail: async () => true, openVerificationRequiredNotice: vi.fn() }),
  useProfile: () => ({ profile: { id: 5, emailVerified: true, role: 'MEMBER' } }),
}));

const address = { id: 7, recipientName: 'Nguyễn Văn A', phoneNumber: '0901234567', provinceCode: 'HN', provinceName: 'Thành phố Hà Nội',
  communeCode: '00001', communeName: 'Phường Cửa Nam', detailAddress: '12 Lý Thường Kiệt', isDefault: true };
const later = () => new Date(Date.now() + 10 * 60 * 1000).toISOString();
const shop = { quoteId: null, locationId: 1, currency: 'VND', deliveryFee: '30000', totalCharge: '30000', expiresAt: later(), deliveryAvailable: true, method: 'SHOP_DELIVERY', reason: null };
const ghtk = { ...shop, quoteId: 'ghtk-1', deliveryFee: '42000', totalCharge: '42000', method: 'GHTK' };
const overLimit = { ...shop, deliveryFee: '0', totalCharge: '0', deliveryAvailable: false, method: 'PICKUP_ONLY', reason: 'GOODS_VALUE_OVER_GHTK_LIMIT' };

function renderPage() {
  return render(<I18nProvider initialLanguage="vi"><MemoryRouter initialEntries={['/member/checkout']}><MemberCheckoutPage /></MemoryRouter></I18nProvider>);
}
const preview = (overrides = {}) => ({ previewId: 'preview-1', currency: 'VND', merchandiseSubtotal: '2000000', shippingExcluded: true,
  discountAmount: '0', pointsDiscountAmount: '0', payableAmount: '2000000', expiresAt: later(), shippingTotal: '0', eligible: true, reasons: [],
  maxPoints: '0', minRedeemPoints: '0', ...overrides });
const placeButton = () => screen.getByRole('button', { name: 'Đặt hàng' });
const assign = vi.fn();

/** Checkout opened after the given page; `state` is what the page sends to checkout. */
function renderAfter(previous, state) {
  const router = createMemoryRouter([
    { path: '/products/5', element: <p>Trang sản phẩm</p> },
    { path: '/member/cart', element: <p>Trang giỏ hàng</p> },
    { path: '/member/checkout', element: <MemberCheckoutPage /> },
  ], { initialEntries: [...(previous ? [previous] : []), { pathname: '/member/checkout', state }], initialIndex: previous ? 1 : 0 });
  render(<I18nProvider initialLanguage="vi"><RouterProvider router={router} /></I18nProvider>);
  return router;
}

// Thinh, 2026-12-22: back from checkout returns to the page the Member came from.
describe('Back from checkout', () => {
  beforeEach(() => {
    Object.values(api).forEach(fn => fn.mockReset());
    api.getCart.mockResolvedValue({ lines: [] });
    api.listSavedVouchers.mockResolvedValue([]);
    api.listPublicProductPromotions.mockResolvedValue([]);
    api.listBranches.mockResolvedValue([]);
    getOwnAddresses.mockResolvedValue([]);
  });

  it('goes back to the product page after "Mua ngay"', async () => {
    renderAfter('/products/5', { cartLineIds: ['line-1'], buyNowQuantity: 1 });
    fireEvent.click(await screen.findByRole('link', { name: '← Quay lại sản phẩm' }));
    expect(await screen.findByText('Trang sản phẩm')).toBeInTheDocument();
  });

  it('goes back to the cart when the Member came from it', async () => {
    renderAfter('/member/cart', { cartLineIds: ['line-1'] });
    fireEvent.click(await screen.findByRole('link', { name: '← Quay lại giỏ hàng' }));
    expect(await screen.findByText('Trang giỏ hàng')).toBeInTheDocument();
  });

  it('links to the cart when checkout was opened directly', async () => {
    renderAfter(null, { cartLineIds: ['line-1'], buyNowQuantity: 1 });
    const back = await screen.findByRole('link', { name: '← Quay lại giỏ hàng' });
    expect(back).toHaveAttribute('href', '/member/cart');
    fireEvent.click(back);
    expect(await screen.findByText('Trang giỏ hàng')).toBeInTheDocument();
  });
});

describe('Checkout totals, payment and errors (T024, T034)', () => {
  beforeEach(() => {
    Object.values(api).forEach(fn => fn.mockReset());
    api.getCart.mockResolvedValue({ lines: [{ id: 'line-1', locationId: 1, variantId: 101, productId: 5, productName: 'Nhẫn', size: 12, quantity: 1, indicativePrice: '2000000' }] });
    api.listSavedVouchers.mockResolvedValue([]);
    api.listPublicProductPromotions.mockResolvedValue([]);
    api.listBranches.mockResolvedValue([{ id: 1, name: 'Mland Hoàn Kiếm' }]);
    api.previewBenefits.mockImplementation(async () => preview());
    getOwnAddresses.mockReset().mockResolvedValue([address]);
    assign.mockReset();
    vi.stubGlobal('location', { ...window.location, assign });
  });

  it('shows the subtotal, the voucher discount with its code, and the total to pay', async () => {
    api.previewBenefits.mockImplementation(async () => preview({ discountAmount: '200000', voucherDiscountAmount: '200000', autoDiscountAmount: '0',
      appliedVoucherCode: 'GIAM200', payableAmount: '1800000' }));
    renderPage();

    const details = (await screen.findByText('Tổng thanh toán')).closest('.retail-payment-details');
    expect(within(details).getByText('Tổng tiền hàng').nextSibling).toHaveTextContent('2.000.000');
    expect(within(details).getByText('(GIAM200)')).toBeInTheDocument();
    expect(within(details).getByText('Tổng thanh toán').nextSibling).toHaveTextContent('1.800.000');
  });

  it('allows cash at the counter for store pickup and places the order with it', async () => {
    api.createCheckout.mockResolvedValue({ id: 'checkout-1', paymentMethod: 'CASH_AT_COUNTER', branchOrders: [] });
    renderPage();
    await screen.findByText('Tổng thanh toán');
    fireEvent.click(screen.getByRole('radio', { name: /Tiền mặt tại quầy/ }));
    await waitFor(() => expect(placeButton()).toBeEnabled());
    fireEvent.click(placeButton());

    await waitFor(() => expect(api.createCheckout).toHaveBeenCalled());
    expect(api.createCheckout.mock.calls[0][0]).toMatchObject({ paymentMethod: 'CASH_AT_COUNTER', benefitPreviewId: 'preview-1', benefitTermsAccepted: true });
    expect(api.initiatePayment).not.toHaveBeenCalled();
  });

  it('turns cash off once a branch is delivered', async () => {
    api.quoteShipping.mockResolvedValue(shop);
    renderPage();
    await screen.findByText('Tổng thanh toán');
    fireEvent.click(screen.getByRole('radio', { name: /Tiền mặt tại quầy/ }));
    fireEvent.click(screen.getByLabelText(/Giao hàng/));

    await waitFor(() => expect(screen.getByRole('radio', { name: /Tiền mặt tại quầy/ })).toBeDisabled());
    await waitFor(() => expect(screen.getByRole('radio', { name: /VNPay/ })).toBeChecked());
    expect(screen.getByText('Chỉ áp dụng khi mọi chi nhánh đều nhận tại cửa hàng')).toBeInTheDocument();
  });

  it('opens VNPay right after placing the order', async () => {
    api.createCheckout.mockResolvedValue({ id: 'checkout-1', paymentMethod: 'VNPAY' });
    api.initiatePayment.mockResolvedValue({ paymentUrl: 'https://sandbox.vnpayment.vn/pay?x=1' });
    renderPage();
    await screen.findByText('Tổng thanh toán');
    await waitFor(() => expect(placeButton()).toBeEnabled());
    fireEvent.click(placeButton());

    await waitFor(() => expect(assign).toHaveBeenCalledWith('https://sandbox.vnpayment.vn/pay?x=1'));
    expect(api.initiatePayment.mock.calls[0][0]).toBe('checkout-1');
  });

  it('keeps the placed order and offers to pay again when VNPay cannot be opened', async () => {
    api.createCheckout.mockResolvedValue({ id: 'checkout-1', paymentMethod: 'VNPAY' });
    api.initiatePayment.mockRejectedValue(new ApiError({ status: 503, code: 'PAYMENT_UNAVAILABLE', message: 'VNPay tạm thời không phản hồi.', method: 'POST' }));
    renderPage();
    await screen.findByText('Tổng thanh toán');
    await waitFor(() => expect(placeButton()).toBeEnabled());
    fireEvent.click(placeButton());

    expect(await screen.findByText(/Đã đặt hàng nhưng chưa mở được trang thanh toán VNPay/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Thanh toán qua VNPay' })).toBeEnabled();
    expect(api.createCheckout).toHaveBeenCalledTimes(1);
  });

  it('says the quote changed when the server refuses the order with a conflict, and lets the Member refresh', async () => {
    api.createCheckout.mockRejectedValue(new ApiError({ status: 409, code: 'RETAIL_CONFLICT', message: 'Conflict', method: 'POST' }));
    renderPage();
    await screen.findByText('Tổng thanh toán');
    await waitFor(() => expect(placeButton()).toBeEnabled());
    fireEvent.click(placeButton());

    expect((await screen.findAllByText(/Báo giá đơn hàng đã thay đổi hoặc hết hạn/)).length).toBeGreaterThan(0);
    const before = api.previewBenefits.mock.calls.length;
    fireEvent.click(screen.getByRole('button', { name: 'Cập nhật lại' }));
    await waitFor(() => expect(api.previewBenefits.mock.calls.length).toBeGreaterThan(before));
  });

  it('refreshes an expired total before placing the order, and places it when the total is unchanged (T034)', async () => {
    let first = true;
    api.previewBenefits.mockImplementation(async () => {
      const expired = first; first = false;
      return preview({ expiresAt: expired ? new Date(Date.now() - 1000).toISOString() : later() });
    });
    api.createCheckout.mockResolvedValue({ id: 'checkout-1', paymentMethod: 'VNPAY' });
    api.initiatePayment.mockResolvedValue({ paymentUrl: 'https://sandbox.vnpayment.vn/pay?x=1' });
    renderPage();
    await screen.findByText('Tổng thanh toán');
    await waitFor(() => expect(placeButton()).toBeEnabled());
    const before = api.previewBenefits.mock.calls.length;
    fireEvent.click(placeButton());

    await waitFor(() => expect(api.createCheckout).toHaveBeenCalledTimes(1));
    expect(api.previewBenefits.mock.calls.length).toBeGreaterThan(before);
  });

  it('does not place the order when the refreshed total differs, and shows the new total (T034)', async () => {
    let calls = 0;
    api.previewBenefits.mockImplementation(async () => {
      calls += 1;
      return calls === 1 ? preview({ expiresAt: new Date(Date.now() - 1000).toISOString() }) : preview({ payableAmount: '1900000' });
    });
    renderPage();
    await screen.findByText('Tổng thanh toán');
    await waitFor(() => expect(placeButton()).toBeEnabled());
    fireEvent.click(placeButton());

    expect((await screen.findAllByText(/Tổng thanh toán đã thay đổi thành/)).length).toBeGreaterThan(0);
    expect(api.createCheckout).not.toHaveBeenCalled();
  });
});
