import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router';
import { I18nProvider } from '../../../../shared/i18n/I18nProvider';
import ManagerDeliveryZonePage from './ManagerDeliveryZonePage';

const { listBranches, getDeliveryZone, saveDeliveryZone } = vi.hoisted(() => ({
  listBranches: vi.fn(), getDeliveryZone: vi.fn(), saveDeliveryZone: vi.fn(),
}));
vi.mock('../../application/useRetailApi', () => ({ useRetailApi: () => ({ listBranches, getDeliveryZone, saveDeliveryZone }) }));
vi.mock('../../../../shared/auth/RequireSession', () => ({ RequireSession: ({ children }) => children }));

const zone = (overrides = {}) => ({
  locationId: 1, provinceCode: 'HN', provinceName: 'Thành phố Hà Nội', version: 3,
  suggestions: [{ code: 'W1', name: 'Phường Cửa Nam' }, { code: 'W2', name: 'Phường Hoàn Kiếm' }, { code: 'W3', name: 'Phường Ba Đình' }],
  selected: [{ code: 'W1', name: 'Phường Cửa Nam' }], updatedAt: '2026-12-09T03:00:00Z', ...overrides,
});
const renderPage = () => render(<I18nProvider initialLanguage="vi"><MemoryRouter><ManagerDeliveryZonePage /></MemoryRouter></I18nProvider>);

describe('ManagerDeliveryZonePage (FR-08-054)', () => {
  beforeEach(() => {
    listBranches.mockReset().mockResolvedValue([{ id: 1, name: 'Mland Hoàn Kiếm' }, { id: 2, name: 'Mland Tây Hồ' }]);
    getDeliveryZone.mockReset();
    saveDeliveryZone.mockReset();
  });

  it('shows the province, the selected wards and every ward of the province as suggestions', async () => {
    getDeliveryZone.mockResolvedValue(zone());
    renderPage();
    expect(await screen.findByText('Thành phố Hà Nội')).toBeInTheDocument();
    expect(getDeliveryZone).toHaveBeenCalledWith('1');
    expect(screen.getByRole('heading', { name: 'Phường nội thành đang chọn (1)' })).toBeInTheDocument();
    const suggestions = screen.getByRole('group', { name: 'Các phường của Thành phố Hà Nội' });
    expect(within(suggestions).getByLabelText('Phường Cửa Nam')).toBeChecked();
    expect(within(suggestions).getByLabelText('Phường Hoàn Kiếm')).not.toBeChecked();
    // Nothing changed yet: saving is not offered.
    expect(screen.getByRole('button', { name: 'Lưu' })).toBeDisabled();
  });

  it('searches ward names without Vietnamese marks', async () => {
    getDeliveryZone.mockResolvedValue(zone());
    renderPage();
    await screen.findByText('Thành phố Hà Nội');
    fireEvent.change(screen.getByLabelText('Tìm phường'), { target: { value: 'ba dinh' } });
    const suggestions = screen.getByRole('group', { name: 'Các phường của Thành phố Hà Nội' });
    expect(within(suggestions).getByLabelText('Phường Ba Đình')).toBeInTheDocument();
    expect(within(suggestions).queryByLabelText('Phường Hoàn Kiếm')).toBeNull();
    fireEvent.change(screen.getByLabelText('Tìm phường'), { target: { value: 'xyz' } });
    expect(screen.getByText('Không có phường nào khớp.')).toBeInTheDocument();
  });

  it('saves the whole set with the loaded version and reloads it', async () => {
    getDeliveryZone.mockResolvedValueOnce(zone()).mockResolvedValueOnce(zone({ version: 4,
      selected: [{ code: 'W2', name: 'Phường Hoàn Kiếm' }] }));
    saveDeliveryZone.mockResolvedValue(zone({ version: 4 }));
    renderPage();
    await screen.findByText('Thành phố Hà Nội');
    fireEvent.click(screen.getByLabelText('Phường Hoàn Kiếm'));
    fireEvent.click(screen.getByRole('button', { name: 'Bỏ Phường Cửa Nam' }));
    fireEvent.click(screen.getByRole('button', { name: 'Lưu' }));
    await waitFor(() => expect(saveDeliveryZone).toHaveBeenCalledWith('1', { expectedVersion: 3, communeCodes: ['W2'], shopDeliveryFee: 30000 }));
    expect(await screen.findByText('Đã lưu phí giao và danh sách phường nội thành.')).toBeInTheDocument();
    expect(getDeliveryZone).toHaveBeenCalledTimes(2);
  });

  it('says when another Manager saved first and reloads on request', async () => {
    getDeliveryZone.mockResolvedValue(zone());
    saveDeliveryZone.mockRejectedValue({ status: 409, code: 'RETAIL_ZONE_STALE', message: 'stale' });
    renderPage();
    await screen.findByText('Thành phố Hà Nội');
    fireEvent.click(screen.getByLabelText('Phường Hoàn Kiếm'));
    fireEvent.click(screen.getByRole('button', { name: 'Lưu' }));
    expect(await screen.findByText('Danh sách phường nội thành vừa được người khác thay đổi. Tải lại rồi lưu lại.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Lưu' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Tải lại' }));
    await waitFor(() => expect(getDeliveryZone).toHaveBeenCalledTimes(2));
  });

  it('shows the server refusal of a ward', async () => {
    getDeliveryZone.mockResolvedValue(zone());
    saveDeliveryZone.mockRejectedValue({ status: 409, code: 'RETAIL_ZONE_WARD_REFUSED', message: 'Mã W2 không phải phường.' });
    renderPage();
    await screen.findByText('Thành phố Hà Nội');
    fireEvent.click(screen.getByLabelText('Phường Hoàn Kiếm'));
    fireEvent.click(screen.getByRole('button', { name: 'Lưu' }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });

  it('asks to choose the wards again after the administrative directory changed (FR-08-087)', async () => {
    getDeliveryZone.mockResolvedValue(zone({ selected: [], outdatedWardCount: 4 }));
    renderPage();
    expect(await screen.findByText(/Danh mục hành chính đã được cập nhật\. 4 phường chọn theo danh mục cũ/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Phường nội thành đang chọn (0)' })).toBeInTheDocument();
    expect(screen.queryByText(/không có trong danh mục hành chính đang dùng/)).toBeNull();
  });

  it('says when the branch province is not in the active directory', async () => {
    getDeliveryZone.mockResolvedValue(zone({ provinceName: null, suggestions: [], selected: [], outdatedWardCount: 1 }));
    renderPage();
    expect(await screen.findByText(/Mã tỉnh\/thành HN của chi nhánh không có trong danh mục hành chính đang dùng/)).toBeInTheDocument();
  });

  it('explains a branch without a province and loads another branch on change', async () => {
    getDeliveryZone.mockResolvedValueOnce(zone({ provinceCode: null, provinceName: null, version: null, suggestions: [], selected: [] }))
      .mockResolvedValueOnce(zone({ locationId: 2 }));
    renderPage();
    expect(await screen.findByText(/Chi nhánh chưa được cấu hình tỉnh\/thành/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Lưu' })).toBeNull();
    fireEvent.change(screen.getByLabelText('Chi nhánh'), { target: { value: '2' } });
    await waitFor(() => expect(getDeliveryZone).toHaveBeenLastCalledWith('2'));
  });

  // FR-08-096, Session 2026-12-21: the branch's own inner-city fee, saved with the wards.
  it('shows the branch fee and saves a new one with the wards', async () => {
    getDeliveryZone.mockResolvedValueOnce(zone({ shopDeliveryFee: 30000, defaultShopDeliveryFee: 30000 }))
      .mockResolvedValueOnce(zone({ version: 4, shopDeliveryFee: 0, defaultShopDeliveryFee: 30000 }));
    saveDeliveryZone.mockResolvedValue(zone({ version: 4 }));
    renderPage();
    const input = await screen.findByLabelText('Phí giao nội thành mỗi đơn');
    expect(input).toHaveValue(30000);
    expect(screen.getByRole('button', { name: 'Lưu' })).toBeDisabled();

    fireEvent.change(input, { target: { value: '0' } });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    await waitFor(() => expect(saveDeliveryZone).toHaveBeenCalledWith('1', { expectedVersion: 3, communeCodes: ['W1'], shopDeliveryFee: 0 }));
    expect(await screen.findByText('Đã lưu phí giao và danh sách phường nội thành.')).toBeInTheDocument();
    expect(screen.getByLabelText('Phí giao nội thành mỗi đơn')).toHaveValue(0);
  });

  it('refuses a fee below zero or not in thousands before sending it, with no upper limit', async () => {
    getDeliveryZone.mockResolvedValue(zone({ shopDeliveryFee: 30000, defaultShopDeliveryFee: 30000 }));
    renderPage();
    const input = await screen.findByLabelText('Phí giao nội thành mỗi đơn');
    for (const value of ['25500', '-1000', '']) {
      fireEvent.change(input, { target: { value } });
      expect(screen.getByRole('alert')).toHaveTextContent('Nhập phí là bội số của 1.000đ (ví dụ 25000).');
      expect(screen.getByRole('button', { name: 'Lưu' })).toBeDisabled();
    }
    fireEvent.change(input, { target: { value: '500000' } });
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByRole('button', { name: 'Lưu' })).toBeEnabled();
    expect(saveDeliveryZone).not.toHaveBeenCalled();
  });
});
