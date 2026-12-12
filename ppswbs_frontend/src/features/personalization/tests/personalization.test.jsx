import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { I18nProvider } from '../../../shared/i18n/I18nProvider';
import { messages } from '../messages';
import { personalizationApi } from '../infrastructure/personalizationApi';
import { RecommendationStrip } from '../ui/RecommendationStrip';
import { PrivacySettingsSection } from '../ui/PrivacySettingsSection';
import { PersonalizationPrompt } from '../ui/PersonalizationPrompt';
import { PersonalizationPromptRoute } from '../ui/PersonalizationPromptRoute';
import { usePreferredCategories } from '../application/usePreferredCategories';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { useRecordProductView } from '../application/useRecordProductView';
import { consumeInteractiveSignIn, markInteractiveSignIn } from '../application/signInMarker';
import { RETAIL_CART_CHANGED } from '../../retail-order/infrastructure/retailApi';

const mockApi = {
  getSetting: vi.fn(),
  updateSetting: vi.fn(),
  recordView: vi.fn(),
  deleteViews: vi.fn(),
  listRecommendations: vi.fn(),
  listCategoryInterests: vi.fn(),
};
let mockRole = 'MEMBER';
let mockStatus = 'signed-in';

vi.mock('../application/usePersonalizationApi', () => ({ usePersonalizationApi: () => mockApi }));
vi.mock('../../../shared/auth/useRole', () => ({ useRole: () => mockRole }));
vi.mock('../../../shared/auth/AuthProvider', () => ({ useAuth: () => ({ status: mockStatus }) }));
// The FE-02 grid is replaced by a list that shows each card's caption, so the strip's own logic is tested here.
vi.mock('../../product-management', () => ({
  PublicProductGrid: ({ products, caption, standalone }) => (
    <ul data-testid="grid" data-standalone={String(Boolean(standalone))}>
      {products.map(product => <li key={product.id}><a href={`/products/${product.id}`}>{product.name}</a> <span>{caption?.(product)}</span></li>)}
    </ul>
  ),
}));

const wrap = ui => render(<I18nProvider initialLanguage="vi">{ui}</I18nProvider>);
const product = (id, name = `Nhẫn ${id}`) => ({ id: String(id), name, canBuy: true, category: { id: '1', name: 'Nhẫn cưới' } });

beforeEach(() => {
  vi.clearAllMocks();
  mockRole = 'MEMBER';
  mockStatus = 'signed-in';
  window.sessionStorage.clear();
  window.localStorage.clear();
});

afterEach(() => {
  window.sessionStorage.clear();
});

describe('messages', () => {
  it('keeps vi and en dictionaries on the same key set', () => {
    expect(Object.keys(messages.en).sort()).toEqual(Object.keys(messages.vi).sort());
  });
});

describe('personalizationApi', () => {
  it('calls the six routes without a member ID and never triggers the shared 403 routing', async () => {
    const request = vi.fn().mockResolvedValue(undefined);
    const api = personalizationApi(request);
    await api.getSetting();
    await api.updateSetting('ON');
    await api.recordView(42);
    await api.deleteViews();
    await api.listRecommendations();
    await api.listCategoryInterests();

    expect(request.mock.calls).toEqual([
      ['/api/v1/members/me/personalization-settings', { suppressAccessDenied: true }],
      ['/api/v1/members/me/personalization-settings', { suppressAccessDenied: true, method: 'PUT', body: { state: 'ON' } }],
      ['/api/v1/members/me/product-views', { suppressAccessDenied: true, method: 'POST', body: { productId: '42' } }],
      ['/api/v1/members/me/product-views', { suppressAccessDenied: true, method: 'DELETE' }],
      ['/api/v1/members/me/product-recommendations', { suppressAccessDenied: true }],
      ['/api/v1/members/me/category-interests', { suppressAccessDenied: true }],
    ]);
  });
});

describe('RecommendationStrip', () => {
  it('shows a four-card skeleton while loading', () => {
    mockApi.listRecommendations.mockReturnValue(new Promise(() => {}));
    const { container } = wrap(<RecommendationStrip />);
    expect(screen.getByRole('heading', { name: 'Có thể bạn cũng thích' })).toBeTruthy();
    expect(container.querySelectorAll('.recommendation-skeleton-card')).toHaveLength(4);
  });

  it('shows the products in the standalone grid with one reason line each', async () => {
    mockApi.listRecommendations.mockResolvedValue({
      personalized: true,
      items: [
        { product: product(1), reason: { code: 'PURCHASED', sourceProductId: '9', sourceProductName: 'Nhẫn A' } },
        { product: product(2), reason: { code: 'IN_CART', sourceProductId: '8', sourceProductName: 'Nhẫn B' } },
        { product: product(3), reason: { code: 'VIEWED', sourceProductId: '7', sourceProductName: 'Nhẫn C' } },
        { product: product(4), reason: { code: 'BEST_SELLER' } },
        { product: product(5), reason: { code: 'NEW_ARRIVAL' } },
      ],
    });
    wrap(<RecommendationStrip />);

    expect(await screen.findByText('Cùng loại với Nhẫn A bạn đã mua')).toBeTruthy();
    expect(screen.getByText('Cùng loại với Nhẫn B trong giỏ của bạn')).toBeTruthy();
    expect(screen.getByText('Cùng loại với Nhẫn C bạn đã xem')).toBeTruthy();
    expect(screen.getByText('Bán chạy')).toBeTruthy();
    expect(screen.getByText('Mới về')).toBeTruthy();
    expect(screen.getByTestId('grid').dataset.standalone).toBe('true');
    expect(screen.getByRole('link', { name: 'Nhẫn 1' }).getAttribute('href')).toBe('/products/1');
  });

  it('hides itself when the list is empty', async () => {
    mockApi.listRecommendations.mockResolvedValue({ personalized: false, items: [] });
    const { container } = wrap(<RecommendationStrip />);
    await waitFor(() => expect(container.querySelector('.recommendation-strip')).toBeNull());
  });

  it('hides itself without a message when the call fails', async () => {
    mockApi.listRecommendations.mockRejectedValue(Object.assign(new Error('x'), { status: 403 }));
    const { container } = wrap(<RecommendationStrip />);
    await waitFor(() => expect(container.querySelector('.recommendation-strip')).toBeNull());
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('reloads when the cart changes and does not retry on its own', async () => {
    mockApi.listRecommendations
      .mockResolvedValueOnce({ personalized: false, items: [{ product: product(1), reason: { code: 'BEST_SELLER' } }] })
      .mockResolvedValueOnce({ personalized: true, items: [{ product: product(2), reason: { code: 'IN_CART', sourceProductName: 'Nhẫn X' } }] });
    wrap(<RecommendationStrip />);
    expect(await screen.findByText('Nhẫn 1')).toBeTruthy();
    expect(mockApi.listRecommendations).toHaveBeenCalledTimes(1);

    act(() => { window.dispatchEvent(new Event(RETAIL_CART_CHANGED)); });

    expect(await screen.findByText('Cùng loại với Nhẫn X trong giỏ của bạn')).toBeTruthy();
    expect(mockApi.listRecommendations).toHaveBeenCalledTimes(2);
  });
});

describe('useRecordProductView', () => {
  it('records once per product for a Member and again for another product', async () => {
    mockApi.recordView.mockResolvedValue(undefined);
    const { rerender } = renderHook(({ id }) => useRecordProductView(id), { initialProps: { id: undefined } });
    rerender({ id: '5' });
    rerender({ id: '5' });
    await waitFor(() => expect(mockApi.recordView).toHaveBeenCalledTimes(1));
    rerender({ id: '6' });
    rerender({ id: '5' });
    await waitFor(() => expect(mockApi.recordView).toHaveBeenCalledTimes(2));
    expect(mockApi.recordView.mock.calls).toEqual([['5'], ['6']]);
  });

  it('swallows every failure', async () => {
    mockApi.recordView.mockRejectedValue(new Error('network'));
    renderHook(() => useRecordProductView('5'));
    await waitFor(() => expect(mockApi.recordView).toHaveBeenCalledTimes(1));
    await act(async () => { await Promise.resolve(); });
  });

  it.each([['STAFF'], ['MANAGER'], ['ADMIN']])('never calls for role %s', async role => {
    mockRole = role;
    renderHook(() => useRecordProductView('5'));
    await act(async () => { await Promise.resolve(); });
    expect(mockApi.recordView).not.toHaveBeenCalled();
  });

  it('never calls for a Guest', async () => {
    mockStatus = 'signed-out';
    mockRole = null;
    renderHook(() => useRecordProductView('5'));
    await act(async () => { await Promise.resolve(); });
    expect(mockApi.recordView).not.toHaveBeenCalled();
  });

  it('calls while the role of a signed-in user is still unknown (just registered); the server decides', async () => {
    mockRole = null;
    renderHook(() => useRecordProductView('5'));
    await waitFor(() => expect(mockApi.recordView).toHaveBeenCalledWith('5'));
  });
});

describe('PrivacySettingsSection', () => {
  it.each([['NOT_ANSWERED', 'false'], ['OFF', 'false'], ['ON', 'true']])('shows state %s as switch %s', async (state, checked) => {
    mockApi.getSetting.mockResolvedValue({ state, changedAt: null });
    wrap(<PrivacySettingsSection />);
    const toggle = await screen.findByRole('switch', { name: 'Cá nhân hóa gợi ý' });
    expect(toggle.getAttribute('aria-checked')).toBe(checked);
    expect(screen.getByText('Dùng đơn hàng, giỏ hàng và lượt xem để gợi ý sản phẩm.')).toBeTruthy();
  });

  it('leaves the loading state under StrictMode (mount, unmount, mount in development)', async () => {
    mockApi.getSetting.mockResolvedValue({ state: 'ON', changedAt: null });
    wrap(<React.StrictMode><PrivacySettingsSection /></React.StrictMode>);
    const toggle = await screen.findByRole('switch', { name: 'Cá nhân hóa gợi ý' });
    expect(toggle.getAttribute('aria-checked')).toBe('true');
  });

  it('turns personalization on and confirms', async () => {
    mockApi.getSetting.mockResolvedValue({ state: 'NOT_ANSWERED', changedAt: null });
    mockApi.updateSetting.mockResolvedValue({ state: 'ON', changedAt: '2026-12-01T00:00:00Z' });
    wrap(<PrivacySettingsSection />);
    fireEvent.click(await screen.findByRole('switch'));
    expect(mockApi.updateSetting).toHaveBeenCalledWith('ON');
    expect(await screen.findByText('Đã lưu cài đặt.')).toBeTruthy();
    expect(screen.getByRole('switch').getAttribute('aria-checked')).toBe('true');
  });

  it('puts the switch back with a message when the change fails', async () => {
    mockApi.getSetting.mockResolvedValue({ state: 'ON', changedAt: '2026-12-01T00:00:00Z' });
    mockApi.updateSetting.mockRejectedValue(new Error('down'));
    wrap(<PrivacySettingsSection />);
    fireEvent.click(await screen.findByRole('switch'));
    expect(mockApi.updateSetting).toHaveBeenCalledWith('OFF');
    expect((await screen.findByRole('alert')).textContent).toContain('Chưa lưu được cài đặt');
    expect(screen.getByRole('switch').getAttribute('aria-checked')).toBe('true');
  });

  it('offers a retry when the setting cannot be loaded', async () => {
    mockApi.getSetting.mockRejectedValueOnce(new Error('down')).mockResolvedValueOnce({ state: 'OFF', changedAt: null });
    wrap(<PrivacySettingsSection />);
    fireEvent.click(await screen.findByRole('button', { name: 'Thử lại' }));
    expect(await screen.findByRole('switch')).toBeTruthy();
  });

  it('deletes the viewing history only after confirmation', async () => {
    mockApi.getSetting.mockResolvedValue({ state: 'ON', changedAt: null });
    mockApi.deleteViews.mockResolvedValue(undefined);
    wrap(<PrivacySettingsSection />);
    fireEvent.click(await screen.findByRole('button', { name: 'Xóa lịch sử xem hàng' }));
    expect(mockApi.deleteViews).not.toHaveBeenCalled();
    const confirm = screen.getByRole('alertdialog', { name: 'Xóa toàn bộ lịch sử xem hàng?' });
    expect(confirm.textContent).toContain('Đơn hàng và giỏ hàng không bị ảnh hưởng.');
    expect(confirm.textContent).toContain('Thao tác này không hoàn tác được.');

    fireEvent.click(screen.getByRole('button', { name: 'Hủy' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(mockApi.deleteViews).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Xóa lịch sử xem hàng' }));
    fireEvent.click(screen.getByRole('button', { name: 'Xóa' }));
    expect(await screen.findByText('Đã xóa lịch sử xem hàng')).toBeTruthy();
    expect(mockApi.deleteViews).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('switch').getAttribute('aria-checked')).toBe('true');
  });

  it('keeps the delete button with a message when deletion fails', async () => {
    mockApi.getSetting.mockResolvedValue({ state: 'OFF', changedAt: null });
    mockApi.deleteViews.mockRejectedValue(new Error('down'));
    wrap(<PrivacySettingsSection />);
    fireEvent.click(await screen.findByRole('button', { name: 'Xóa lịch sử xem hàng' }));
    fireEvent.click(screen.getByRole('button', { name: 'Xóa' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Chưa xóa được lịch sử xem hàng');
    expect(screen.getByRole('button', { name: 'Xóa lịch sử xem hàng' })).toBeTruthy();
  });
});

describe('signInMarker', () => {
  it('is read once', () => {
    expect(consumeInteractiveSignIn()).toBe(false);
    markInteractiveSignIn();
    expect(consumeInteractiveSignIn()).toBe(true);
    expect(consumeInteractiveSignIn()).toBe(false);
  });
});

describe('PersonalizationPrompt', () => {
  const openPrompt = async () => {
    mockApi.getSetting.mockResolvedValue({ state: 'NOT_ANSWERED', changedAt: null });
    markInteractiveSignIn();
    wrap(<PersonalizationPrompt />);
    return screen.findByRole('dialog', { name: 'Gợi ý dành riêng cho bạn' });
  };

  it('shows after an interactive sign-in of an unanswered Member, as an accessible modal dialog', async () => {
    const dialog = await openPrompt();
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.textContent).toContain('Lượt xem chỉ lưu tối đa 90 ngày');
    expect(dialog.textContent).toContain('Hồ sơ › Quyền riêng tư');
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Bật' })));
    expect(consumeInteractiveSignIn()).toBe(false);
  });

  it('shows under StrictMode', async () => {
    mockApi.getSetting.mockResolvedValue({ state: 'NOT_ANSWERED', changedAt: null });
    markInteractiveSignIn();
    wrap(<React.StrictMode><PersonalizationPrompt /></React.StrictMode>);
    expect(await screen.findByRole('dialog', { name: 'Gợi ý dành riêng cho bạn' })).toBeTruthy();
    expect(consumeInteractiveSignIn()).toBe(false);
  });

  it('keeps the marker when the layout is replaced before the answer arrives', async () => {
    let answer;
    mockApi.getSetting.mockReturnValueOnce(new Promise(resolve => { answer = resolve; }))
      .mockResolvedValue({ state: 'NOT_ANSWERED', changedAt: null });
    markInteractiveSignIn();
    const first = wrap(<PersonalizationPrompt />);
    await waitFor(() => expect(mockApi.getSetting).toHaveBeenCalledTimes(1));
    first.unmount();
    await act(async () => { answer({ state: 'NOT_ANSWERED', changedAt: null }); });
    wrap(<PersonalizationPrompt />);
    expect(await screen.findByRole('dialog')).toBeTruthy();
  });

  it('does not show on a reload (no marker)', async () => {
    mockApi.getSetting.mockResolvedValue({ state: 'NOT_ANSWERED', changedAt: null });
    wrap(<PersonalizationPrompt />);
    await act(async () => { await Promise.resolve(); });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(mockApi.getSetting).not.toHaveBeenCalled();
  });

  it.each([['ON'], ['OFF']])('does not show when the Member already answered %s', async state => {
    mockApi.getSetting.mockResolvedValue({ state, changedAt: '2026-12-01T00:00:00Z' });
    markInteractiveSignIn();
    wrap(<PersonalizationPrompt />);
    await waitFor(() => expect(mockApi.getSetting).toHaveBeenCalled());
    await act(async () => { await Promise.resolve(); });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('does not show for a non-Member and drops the marker', async () => {
    mockRole = 'STAFF';
    markInteractiveSignIn();
    wrap(<PersonalizationPrompt />);
    await act(async () => { await Promise.resolve(); });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(mockApi.getSetting).not.toHaveBeenCalled();
    expect(consumeInteractiveSignIn()).toBe(false);
  });

  it('shows right after a registration while the role is still unknown', async () => {
    mockRole = null;
    mockApi.getSetting.mockResolvedValue({ state: 'NOT_ANSWERED', changedAt: null });
    wrap(<PersonalizationPrompt />);
    act(() => { markInteractiveSignIn(); });
    expect(await screen.findByRole('dialog')).toBeTruthy();
  });

  it('drops the marker when the server refuses a user whose role is unknown', async () => {
    mockRole = null;
    mockApi.getSetting.mockRejectedValue(Object.assign(new Error('forbidden'), { status: 403 }));
    markInteractiveSignIn();
    wrap(<PersonalizationPrompt />);
    await waitFor(() => expect(mockApi.getSetting).toHaveBeenCalled());
    await act(async () => { await Promise.resolve(); });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(consumeInteractiveSignIn()).toBe(false);
  });

  it('shows when a marker arrives after the layout is mounted', async () => {
    mockApi.getSetting.mockResolvedValue({ state: 'NOT_ANSWERED', changedAt: null });
    wrap(<PersonalizationPrompt />);
    await act(async () => { await Promise.resolve(); });
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => { markInteractiveSignIn(); });
    expect(await screen.findByRole('dialog')).toBeTruthy();
  });

  it('Turn on saves ON and closes', async () => {
    mockApi.updateSetting.mockResolvedValue({ state: 'ON' });
    await openPrompt();
    fireEvent.click(screen.getByRole('button', { name: 'Bật' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(mockApi.updateSetting).toHaveBeenCalledWith('ON');
  });

  it('No thanks saves OFF and closes', async () => {
    mockApi.updateSetting.mockResolvedValue({ state: 'OFF' });
    await openPrompt();
    fireEvent.click(screen.getByRole('button', { name: 'Không, cảm ơn' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(mockApi.updateSetting).toHaveBeenCalledWith('OFF');
  });

  it('closing with × saves nothing', async () => {
    await openPrompt();
    fireEvent.click(screen.getByRole('button', { name: 'Đóng' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(mockApi.updateSetting).not.toHaveBeenCalled();
  });

  it('Esc closes and saves nothing', async () => {
    const dialog = await openPrompt();
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(mockApi.updateSetting).not.toHaveBeenCalled();
  });

  it('keeps the dialog open with a message when saving fails, and the buttons are disabled while saving', async () => {
    let fail;
    mockApi.updateSetting.mockReturnValue(new Promise((resolve, reject) => { fail = reject; }));
    await openPrompt();
    fireEvent.click(screen.getByRole('button', { name: 'Bật' }));
    expect(screen.getByRole('button', { name: 'Bật' }).disabled).toBe(true);
    expect(screen.getByRole('button', { name: 'Không, cảm ơn' }).disabled).toBe(true);
    expect(screen.getByText('Đang lưu…')).toBeTruthy();
    await act(async () => { fail(new Error('down')); });
    expect((await screen.findByRole('alert')).textContent).toContain('Chưa lưu được lựa chọn');
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Bật' }).disabled).toBe(false);
  });

  it('keeps focus inside the dialog with Tab', async () => {
    await openPrompt();
    const buttons = screen.getAllByRole('button');
    const last = buttons[buttons.length - 1];
    last.focus();
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Tab' });
    expect(document.activeElement).toBe(buttons[0]);
  });
});

describe('PersonalizationPromptRoute', () => {
  it('shows the prompt over the home page "/" where a Member lands after signing in', async () => {
    mockApi.getSetting.mockResolvedValue({ state: 'NOT_ANSWERED', changedAt: null });
    markInteractiveSignIn();
    const router = createMemoryRouter([
      { element: <PersonalizationPromptRoute />, children: [{ path: '/', element: <h1>Trang chủ</h1> }] },
    ], { initialEntries: ['/'] });
    wrap(<RouterProvider router={router} />);
    expect(screen.getByRole('heading', { name: 'Trang chủ' })).toBeTruthy();
    expect(await screen.findByRole('dialog', { name: 'Gợi ý dành riêng cho bạn' })).toBeTruthy();
  });
});

describe('usePreferredCategories', () => {
  it('asks for a signed-in Member and returns the category IDs as strings', async () => {
    mockApi.listCategoryInterests.mockResolvedValue({ categoryIds: ['12', 14], bestSellerProductIds: [31, '22'] });
    const { result } = renderHook(() => usePreferredCategories());
    expect(result.current.ready).toBe(false);
    await waitFor(() => expect(result.current).toEqual({ ready: true, ids: ['12', '14'], productIds: ['31', '22'] }));
  });

  it('also asks while the role is still unknown, and a refusal gives no categories', async () => {
    mockRole = null;
    mockApi.listCategoryInterests.mockRejectedValue(Object.assign(new Error('forbidden'), { status: 403 }));
    const { result } = renderHook(() => usePreferredCategories());
    await waitFor(() => expect(result.current).toEqual({ ready: true, ids: [], productIds: [] }));
    expect(mockApi.listCategoryInterests).toHaveBeenCalledTimes(1);
  });

  it.each([['signed-out', null], ['signed-in', 'STAFF']])('is ready at once with none for %s %s, without a call', async (status, role) => {
    mockStatus = status;
    mockRole = role;
    const { result } = renderHook(() => usePreferredCategories());
    await waitFor(() => expect(result.current).toEqual({ ready: true, ids: [], productIds: [] }));
    expect(mockApi.listCategoryInterests).not.toHaveBeenCalled();
  });

  it('waits while the session is still loading', async () => {
    mockStatus = 'loading';
    const { result } = renderHook(() => usePreferredCategories());
    await act(async () => { await Promise.resolve(); });
    expect(result.current.ready).toBe(false);
    expect(mockApi.listCategoryInterests).not.toHaveBeenCalled();
  });
});
