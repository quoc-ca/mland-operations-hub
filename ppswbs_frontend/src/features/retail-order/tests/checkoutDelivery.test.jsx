import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router';
import { I18nProvider } from '../../../shared/i18n/I18nProvider';
import MemberCheckoutPage from '../ui/checkout/MemberCheckoutPage';

// Session 2026-12-09 checkout (T097): the Member chooses pickup or delivery, the server says who delivers.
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
const lastPreview = () => api.previewBenefits.mock.calls.map(call => call[0]).filter(body => !body.estimateOnly).at(-1);
const branchCard = () => screen.getByText('Mland Hoàn Kiếm', { selector: 'strong' }).closest('.checkout-branch');

describe('Checkout delivery (FR-08-053, 056 to 058)', () => {
  beforeEach(() => {
    Object.values(api).forEach(fn => fn.mockReset());
    api.getCart.mockResolvedValue({ lines: [{ id: 'line-1', locationId: 1, variantId: 101, productId: 5, productName: 'Nhẫn', size: 12, quantity: 1, indicativePrice: '2000000' }] });
    api.listSavedVouchers.mockResolvedValue([]);
    api.listPublicProductPromotions.mockResolvedValue([]);
    api.listBranches.mockResolvedValue([{ id: 1, name: 'Mland Hoàn Kiếm' }]);
    api.previewBenefits.mockImplementation(async body => ({ previewId: 'preview-1', currency: 'VND', merchandiseSubtotal: '2000000', shippingExcluded: true,
      discountAmount: '0', pointsDiscountAmount: '0', payableAmount: '2000000', expiresAt: later(), shippingTotal: '0', eligible: true, reasons: [],
      maxPoints: '0', minRedeemPoints: '0', body }));
    getOwnAddresses.mockReset().mockResolvedValue([address]);
  });

  it('returns to the address list after saving an address, with the saved one marked until the Member confirms it', async () => {
    const office = { ...address, id: 8, communeName: 'Phường Hoàn Kiếm', detailAddress: '1 Tràng Tiền', isDefault: false };
    createOwnAddress.mockReset().mockResolvedValue(office);
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Đổi địa chỉ nhận hàng' }));
    getOwnAddresses.mockResolvedValue([address, office]);
    fireEvent.click(screen.getByRole('button', { name: '+ Thêm địa chỉ mới' }));
    fireEvent.click(screen.getByRole('button', { name: 'Lưu thử' }));

    const list = await screen.findByRole('dialog', { name: 'Địa chỉ của tôi' });
    await waitFor(() => expect(within(list).getAllByRole('radio')[1]).toBeChecked());
    // Still the old address on the page until "Xác nhận".
    expect(screen.getByRole('button', { name: 'Đổi địa chỉ nhận hàng' })).toHaveTextContent('Phường Cửa Nam');
    fireEvent.click(within(list).getByRole('button', { name: 'Xác nhận' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Đổi địa chỉ nhận hàng' })).toHaveTextContent('Phường Hoàn Kiếm'));
    expect(screen.queryByRole('dialog', { name: 'Địa chỉ của tôi' })).toBeNull();
  });

  it('"Mua ngay" 1 of a size the cart holds 3 of shows, quotes and orders 1 (FR-08-097)', async () => {
    api.getCart.mockResolvedValue({ lines: [{ id: 'line-1', locationId: 1, variantId: 101, productId: 5, productName: 'Nhẫn', size: 12, quantity: 3, indicativePrice: '2000000' }] });
    api.quoteShipping.mockResolvedValue(shop);
    render(<I18nProvider initialLanguage="vi"><MemoryRouter initialEntries={[{ pathname: '/member/checkout', state: { cartLineIds: ['line-1'], buyNowQuantity: 1 } }]}><MemberCheckoutPage /></MemoryRouter></I18nProvider>);
    const card = await waitFor(() => branchCard());
    expect(within(card).getByText(/Số lượng 1/)).toBeInTheDocument();
    expect(within(card).queryByText(/6\.000\.000/)).toBeNull();
    await waitFor(() => expect(lastPreview()).toMatchObject({ cartLineIds: ['line-1'], buyNowQuantity: 1 }));
    fireEvent.click(screen.getByLabelText(/Giao hàng/));
    await waitFor(() => expect(api.quoteShipping).toHaveBeenCalled());
    expect(api.quoteShipping.mock.calls[0][0]).toMatchObject({ cartLineIds: ['line-1'], buyNowQuantity: 1 });
  });

  it('ignores a buy-now quantity unless exactly one line is being bought', async () => {
    api.getCart.mockResolvedValue({ lines: [
      { id: 'line-1', locationId: 1, variantId: 101, productId: 5, productName: 'Nhẫn', size: 12, quantity: 3, indicativePrice: '2000000' },
      { id: 'line-2', locationId: 1, variantId: 102, productId: 5, productName: 'Nhẫn', size: 13, quantity: 1, indicativePrice: '2000000' }] });
    render(<I18nProvider initialLanguage="vi"><MemoryRouter initialEntries={[{ pathname: '/member/checkout', state: { cartLineIds: ['line-1', 'line-2'], buyNowQuantity: 1 } }]}><MemberCheckoutPage /></MemoryRouter></I18nProvider>);
    await waitFor(() => expect(lastPreview()).toBeDefined());
    expect(lastPreview().buyNowQuantity).toBeUndefined();
    expect(within(branchCard()).getByText(/Số lượng 3/)).toBeInTheDocument();
  });

  it('offers "Nhận tại cửa hàng" and "Giao hàng" without the dropped "Nhanh" label', async () => {
    renderPage();
    expect(await screen.findByLabelText(/Nhận tại cửa hàng/)).toBeChecked();
    expect(screen.getByLabelText(/Giao hàng/)).not.toBeChecked();
    expect(screen.queryByText('Nhanh')).toBeNull();
  });

  it('shows the inner-city shop delivery at 30.000đ with a window, and sends delivery with the saved address', async () => {
    api.quoteShipping.mockResolvedValue(shop);
    renderPage();
    fireEvent.click(await screen.findByLabelText(/Giao hàng/));
    await waitFor(() => expect(api.quoteShipping).toHaveBeenCalled());
    expect(api.quoteShipping.mock.calls[0][0].recipient).toMatchObject({ addressId: 7, ward: 'Phường Cửa Nam' });
    const card = branchCard();
    expect(await within(card).findByText('Shop giao nội thành')).toBeInTheDocument();
    expect(within(card).getByText(/30\.000/)).toBeInTheDocument();
    expect(within(card).getByLabelText(/Bất kỳ lúc nào/)).toBeChecked();
    expect(within(card).getByText('8:00–17:00, thứ Hai đến thứ Sáu')).toBeInTheDocument();
    await waitFor(() => expect(lastPreview()?.branchOrders[0]).toMatchObject({ method: 'DELIVERY', shippingQuoteId: null, deliveryWindow: 'ANY_TIME',
      recipient: expect.objectContaining({ addressId: 7 }) }));

    fireEvent.click(within(card).getByLabelText(/Giờ hành chính/));
    await waitFor(() => expect(lastPreview()?.branchOrders[0].deliveryWindow).toBe('OFFICE_HOURS'));
    // Delivery is prepaid by VNPay only (FR-08-041, FR-08-058).
    expect(screen.getByRole('radio', { name: /Tiền mặt|tiền mặt/ })).toBeDisabled();
  });

  it('shows GHTK with its quoted fee and no window outside the inner city', async () => {
    api.quoteShipping.mockResolvedValue(ghtk);
    renderPage();
    fireEvent.click(await screen.findByLabelText(/Giao hàng/));
    const card = branchCard();
    expect(await within(card).findByText('Giao qua GHTK')).toBeInTheDocument();
    expect(within(card).getByText(/42\.000/)).toBeInTheDocument();
    expect(within(card).queryByText('Khung giờ giao')).toBeNull();
    await waitFor(() => expect(lastPreview()?.branchOrders[0]).toMatchObject({ method: 'DELIVERY', shippingQuoteId: 'ghtk-1', deliveryWindow: null }));
  });

  it('says only store pickup is possible over the GHTK limit and keeps the branch on pickup', async () => {
    api.quoteShipping.mockResolvedValue(overLimit);
    renderPage();
    fireEvent.click(await screen.findByLabelText(/Giao hàng/));
    const card = branchCard();
    expect(await within(card).findByText(/Chỉ nhận tại cửa hàng — Đơn trên 20\.000\.000đ/)).toBeInTheDocument();
    expect(within(card).getByLabelText(/Nhận tại cửa hàng/)).toBeChecked();
    expect(within(card).getByRole('radio', { name: /Giao hàng/ })).toBeDisabled();
    await waitFor(() => expect(lastPreview()?.branchOrders[0]).toMatchObject({ method: 'PICKUP', recipient: null }));
  });
});
