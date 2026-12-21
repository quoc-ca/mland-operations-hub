import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render as rtlRender, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { I18nProvider } from '../../../shared/i18n/I18nProvider';

const render = ui => rtlRender(<I18nProvider initialLanguage="vi">{ui}</I18nProvider>);
import TemplateListPage from '../ui/TemplateListPage';
import TemplateDetailView from '../ui/TemplateDetailView';
import TemplateVersionEditorModal from '../ui/TemplateVersionEditorModal';
import TemplatePreviewModal from '../ui/TemplatePreviewModal';

const mockApi = {
  listTemplates: vi.fn(),
  getTemplate: vi.fn(),
  createDraftVersion: vi.fn(),
  updateDraftVersion: vi.fn(),
  activateVersion: vi.fn(),
  previewTemplate: vi.fn(),
  deleteDraftVersion: vi.fn(),
  testSendVersion: vi.fn(),
  restoreDefaultVersion: vi.fn(),
};

vi.mock('../application/useNotificationApi', () => ({
  useNotificationApi: () => mockApi,
}));

const sampleTemplates = [
  {
    code: 'BOOKING_CONFIRMED',
    name: 'Xác nhận đặt lịch Workshop',
    description: 'Gộp booking, tiền cọc và vé QR',
    owningModule: 'workshopbooking',
    lifecycleStatus: 'ACTIVE',
    allowedPlaceholders: ['customerName', 'bookingCode', 'startTime'],
    activeVersion: { versionNumber: 2, subjectTemplate: 'Xác nhận #{{bookingCode}}' },
    latestDraftVersionNumber: 3,
  },
  {
    code: 'AUTH_EMAIL_VERIFICATION',
    name: 'Xác minh Email',
    description: 'Xác minh tài khoản qua Firebase Auth',
    owningModule: 'firebase_auth',
    lifecycleStatus: 'EXTERNAL',
    allowedPlaceholders: ['firebaseVerificationUrl'],
    activeVersion: null,
    latestDraftVersionNumber: null,
  },
];

const sampleDetail = {
  code: 'BOOKING_CONFIRMED',
  name: 'Xác nhận đặt lịch Workshop',
  description: 'Gộp booking, tiền cọc và vé QR',
  owningModule: 'workshopbooking',
  lifecycleStatus: 'ACTIVE',
  allowedPlaceholders: ['customerName', 'bookingCode', 'startTime'],
  versions: [
    {
      versionNumber: 3,
      status: 'DRAFT',
      subjectTemplate: '[Mland] Bản nháp mới #{{bookingCode}}',
      htmlTemplate: '<p>Chào {{customerName}}</p>',
      plainTextTemplate: 'Chào {{customerName}}',
      createdAt: '2026-11-06T15:00:00Z',
      createdBy: 'acc_admin_01',
      activatedAt: null,
      activatedBy: null,
    },
    {
      versionNumber: 2,
      status: 'ACTIVE',
      subjectTemplate: '[Mland] Xác nhận đặt lịch #{{bookingCode}}',
      htmlTemplate: '<p>Chào {{customerName}}</p>',
      plainTextTemplate: 'Chào {{customerName}}',
      createdAt: '2026-11-05T09:00:00Z',
      createdBy: 'acc_mgr_01',
      activatedAt: '2026-11-05T10:00:00Z',
      activatedBy: 'acc_mgr_01',
    },
  ],
};

describe('Template Management UI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders TemplateListPage with template items and badges', async () => {
    mockApi.listTemplates.mockResolvedValue(sampleTemplates);

    render(
      <MemoryRouter initialEntries={['/admin/notifications/templates']}>
        <TemplateListPage />
      </MemoryRouter>
    );

    expect(screen.getByText('Đang tải danh sách mẫu thông báo…')).toBeInTheDocument();

    expect(await screen.findByText('BOOKING_CONFIRMED')).toBeInTheDocument();
    expect(screen.getByText('AUTH_EMAIL_VERIFICATION')).toBeInTheDocument();
    expect(screen.getByText('Đang kích hoạt')).toBeInTheDocument();
    expect(screen.getByText('Bên ngoài (Firebase)')).toBeInTheDocument();
    expect(screen.getByText('v2')).toBeInTheDocument();
    expect(screen.getByText('v3')).toBeInTheDocument();
  });

  it('handles fetch error and reload in TemplateListPage', async () => {
    mockApi.listTemplates
      .mockRejectedValueOnce(new Error('Network connection failed'))
      .mockResolvedValueOnce(sampleTemplates);

    render(
      <MemoryRouter initialEntries={['/admin/notifications/templates']}>
        <TemplateListPage />
      </MemoryRouter>
    );

    expect(await screen.findByRole('alert')).toHaveTextContent('Network connection failed');

    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(await screen.findByText('BOOKING_CONFIRMED')).toBeInTheDocument();
  });

  it('renders TemplateDetailView and handles version activation', async () => {
    mockApi.getTemplate.mockResolvedValue(sampleDetail);
    mockApi.activateVersion.mockResolvedValue({
      activatedVersionNumber: 3,
      deactivatedVersionNumber: 2,
    });

    render(
      <MemoryRouter initialEntries={['/admin/notifications/templates/BOOKING_CONFIRMED']}>
        <Routes>
          <Route
            path="/admin/notifications/templates/:code"
            element={<TemplateDetailView />}
          />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText('Xác nhận đặt lịch Workshop')).toBeInTheDocument();
    expect(screen.getByText('{{customerName}}')).toBeInTheDocument();
    expect(screen.getByText('{{bookingCode}}')).toBeInTheDocument();

    // Verify version rows
    expect(screen.getByText('v3')).toBeInTheDocument();
    expect(screen.getByText('Bản nháp')).toBeInTheDocument();
    expect(screen.getByText('v2')).toBeInTheDocument();
    expect(screen.getByText('Đang áp dụng')).toBeInTheDocument();

    // Click "Kích hoạt" button on draft version v3
    const activateButtons = screen.getAllByRole('button', { name: 'Kích hoạt' });
    fireEvent.click(activateButtons[0]);

    // Check confirmation modal appears
    expect(screen.getByText('Xác nhận kích hoạt phiên bản v3')).toBeInTheDocument();

    // Confirm activation
    fireEvent.click(screen.getByRole('button', { name: 'Xác nhận kích hoạt' }));

    await waitFor(() => {
      expect(mockApi.activateVersion).toHaveBeenCalledWith('BOOKING_CONFIRMED', 3);
    });
  });

  it('validates placeholders inside TemplateVersionEditorModal', () => {
    const onSave = vi.fn();
    const onClose = vi.fn();

    const { rerender } = render(
      <TemplateVersionEditorModal
        isOpen={true}
        onClose={onClose}
        template={sampleDetail}
        initialVersion={null}
        onSave={onSave}
      />
    );

    expect(screen.getByText('Tạo bản nháp mới (Xác nhận đặt lịch Workshop)')).toBeInTheDocument();

    // Enter subject with an invalid placeholder
    const subjectInput = screen.getByLabelText(/Tiêu đề email/i);
    fireEvent.change(subjectInput, {
      target: { value: 'Xác nhận đơn {{invalidPlaceholder}}' },
    });

    expect(
      screen.getByText(/Biến không hợp lệ sẽ bị máy chủ từ chối/i)
    ).toBeInTheDocument();

    // Save button should be disabled
    const saveBtn = screen.getByRole('button', { name: 'Lưu bản nháp' });
    expect(saveBtn).toBeDisabled();

    // Fix placeholder to valid one
    fireEvent.change(subjectInput, {
      target: { value: 'Xác nhận đơn {{bookingCode}}' },
    });

    const htmlInput = screen.getByLabelText(/Nội dung HTML/i);
    fireEvent.change(htmlInput, {
      target: { value: '<p>Xin chào {{customerName}}</p>' },
    });

    expect(saveBtn).not.toBeDisabled();
    fireEvent.click(saveBtn);

    expect(onSave).toHaveBeenCalledWith({
      subjectTemplate: 'Xác nhận đơn {{bookingCode}}',
      htmlTemplate: '<p>Xin chào {{customerName}}</p>',
      plainTextTemplate: '',
    });
  });

  it('renders safe preview in TemplatePreviewModal', async () => {
    const onPreview = vi.fn().mockResolvedValue({
      renderedSubject: '[Mland] Xác nhận đặt lịch #BK-SAMPLE-2026',
      renderedHtml: '<p>Chào Nguyễn Văn A</p>',
      renderedPlainText: 'Chào Nguyễn Văn A',
    });
    const onClose = vi.fn();

    render(
      <TemplatePreviewModal
        isOpen={true}
        onClose={onClose}
        template={sampleDetail}
        versionNumber={2}
        onPreview={onPreview}
      />
    );

    expect(screen.getByText(/Dữ liệu mẫu an toàn/i)).toBeInTheDocument();

    await waitFor(() => {
      expect(onPreview).toHaveBeenCalled();
    });

    expect(
      screen.getByText('[Mland] Xác nhận đặt lịch #BK-SAMPLE-2026')
    ).toBeInTheDocument();

    // Tab switching
    fireEvent.click(screen.getByRole('button', { name: 'Nội dung Plain Text' }));
    expect(screen.getByText('Chào Nguyễn Văn A')).toBeInTheDocument();
  });

  const renderDetail = () =>
    render(
      <MemoryRouter initialEntries={['/admin/notifications/templates/BOOKING_CONFIRMED']}>
        <Routes>
          <Route path="/admin/notifications/templates/:code" element={<TemplateDetailView />} />
        </Routes>
      </MemoryRouter>
    );

  it('deletes a never-activated draft after confirmation (FR-039)', async () => {
    mockApi.getTemplate.mockResolvedValue(sampleDetail);
    mockApi.deleteDraftVersion.mockResolvedValue(undefined);
    renderDetail();

    expect(await screen.findByText('v3')).toBeInTheDocument();
    // Only the draft row offers deletion; the ACTIVE v2 does not.
    const deleteButtons = screen.getAllByRole('button', { name: 'Xóa bản nháp' });
    expect(deleteButtons).toHaveLength(1);

    fireEvent.click(deleteButtons[0]);
    expect(screen.getByText('Xóa bản nháp v3')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Xóa vĩnh viễn' }));

    await waitFor(() => {
      expect(mockApi.deleteDraftVersion).toHaveBeenCalledWith('BOOKING_CONFIRMED', 3);
    });
    expect(await screen.findByText('Đã xóa bản nháp v3.')).toBeInTheDocument();
    expect(mockApi.getTemplate).toHaveBeenCalledTimes(2);
  });

  it('shows the server refusal and reloads when a draft cannot be deleted', async () => {
    mockApi.getTemplate.mockResolvedValue(sampleDetail);
    mockApi.deleteDraftVersion.mockRejectedValue(
      Object.assign(new Error('Version 3 is used by a notification request and cannot be deleted.'), { status: 409 })
    );
    renderDetail();

    fireEvent.click(await screen.findByRole('button', { name: 'Xóa bản nháp' }));
    fireEvent.click(screen.getByRole('button', { name: 'Xóa vĩnh viễn' }));

    expect(await screen.findByText(/cannot be deleted/)).toBeInTheDocument();
    await waitFor(() => expect(mockApi.getTemplate).toHaveBeenCalledTimes(2));
  });

  it('hides delete for a draft that was activated before', async () => {
    mockApi.getTemplate.mockResolvedValue({
      ...sampleDetail,
      versions: [{ ...sampleDetail.versions[0], activatedAt: '2026-11-07T10:00:00Z' }, sampleDetail.versions[1]],
    });
    renderDetail();

    expect(await screen.findByText('v3')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Xóa bản nháp' })).not.toBeInTheDocument();
  });

  it('restores the default as a new draft without activating it (FR-041)', async () => {
    mockApi.getTemplate.mockResolvedValue(sampleDetail);
    mockApi.restoreDefaultVersion.mockResolvedValue({ versionNumber: 4, status: 'DRAFT' });
    renderDetail();

    fireEvent.click(await screen.findByRole('button', { name: 'Khôi phục mặc định' }));
    expect(screen.getByText('Khôi phục nội dung mặc định')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Tạo bản nháp từ mặc định' }));

    await waitFor(() => {
      expect(mockApi.restoreDefaultVersion).toHaveBeenCalledWith('BOOKING_CONFIRMED');
    });
    expect(await screen.findByText(/Đã tạo bản nháp v4 từ nội dung mặc định/)).toBeInTheDocument();
    expect(mockApi.activateVersion).not.toHaveBeenCalled();
  });

  it('offers no restore, delete or test send for an EXTERNAL template', async () => {
    mockApi.getTemplate.mockResolvedValue({ ...sampleDetail, lifecycleStatus: 'EXTERNAL' });
    renderDetail();

    expect(await screen.findByText('v3')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Khôi phục mặc định' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Xóa bản nháp' })).not.toBeInTheDocument();
  });

  it('sends a test with the current sample data and shows the masked recipient (FR-040)', async () => {
    const onPreview = vi.fn().mockResolvedValue({ renderedSubject: 'S', renderedHtml: '<p>H</p>', renderedPlainText: 'T' });
    const onTestSend = vi.fn().mockResolvedValue({ versionNumber: 3, recipientMasked: 'm***r@example.com' });

    render(
      <TemplatePreviewModal
        isOpen={true}
        onClose={vi.fn()}
        template={sampleDetail}
        versionNumber={3}
        onPreview={onPreview}
        onTestSend={onTestSend}
      />
    );
    await waitFor(() => expect(onPreview).toHaveBeenCalled());
    expect(screen.getByText(/chỉ gửi tới email đăng nhập của bạn/)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('bookingCode'), { target: { value: 'BK-TEST-1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Gửi thử tới email của tôi' }));

    await waitFor(() => {
      expect(onTestSend).toHaveBeenCalledWith(3, expect.objectContaining({ bookingCode: 'BK-TEST-1' }));
    });
    expect(await screen.findByText('Đã gửi thử tới m***r@example.com.')).toBeInTheDocument();
  });

  it('explains the hourly limit when a test send answers 429', async () => {
    const onPreview = vi.fn().mockResolvedValue({ renderedSubject: 'S', renderedHtml: '', renderedPlainText: '' });
    const onTestSend = vi.fn().mockRejectedValue(Object.assign(new Error('rate'), { status: 429 }));

    render(
      <TemplatePreviewModal
        isOpen={true}
        onClose={vi.fn()}
        template={sampleDetail}
        versionNumber={3}
        onPreview={onPreview}
        onTestSend={onTestSend}
      />
    );
    await waitFor(() => expect(onPreview).toHaveBeenCalled());
    fireEvent.click(screen.getByRole('button', { name: 'Gửi thử tới email của tôi' }));

    expect(
      await screen.findByText('Bạn đã gửi thử quá 10 lần trong 60 phút. Vui lòng thử lại sau.')
    ).toBeInTheDocument();
  });

  it('hides test send in the preview of an EXTERNAL template', async () => {
    const onPreview = vi.fn().mockResolvedValue({ renderedSubject: 'S', renderedHtml: '', renderedPlainText: '' });
    render(
      <TemplatePreviewModal
        isOpen={true}
        onClose={vi.fn()}
        template={{ ...sampleDetail, lifecycleStatus: 'EXTERNAL' }}
        versionNumber={3}
        onPreview={onPreview}
        onTestSend={vi.fn()}
      />
    );
    await waitFor(() => expect(onPreview).toHaveBeenCalled());
    expect(screen.queryByRole('button', { name: 'Gửi thử tới email của tôi' })).not.toBeInTheDocument();
  });
});
