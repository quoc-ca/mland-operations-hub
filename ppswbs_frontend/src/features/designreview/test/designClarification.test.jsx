import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render as rtlRender, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router';
import { I18nProvider } from '../../../shared/i18n/I18nProvider';

const render = ui => rtlRender(<I18nProvider initialLanguage="vi">{ui}</I18nProvider>);
import DesignDetailPage from '../workspace/DesignDetailPage';
import ReviewDetailPage from '../review/ReviewDetailPage';
import { AuthContext } from '../../../shared/auth/AuthProvider';
import * as rules from '../rules';

const mockApi = {
  getDesignRequest: vi.fn(),
  reviseCustomDesignRequest: vi.fn(),
  getCustomDesignQuote: vi.fn(),
  recordReviewDecision: vi.fn(),
  listMyCustomOrders: vi.fn().mockResolvedValue({ items: [] }),
};

const mockWorkshopRingApi = {
  listMyDesigns: vi.fn().mockResolvedValue([]),
};

vi.mock('../api/useDesignReviewApi', () => ({
  useDesignReviewApi: () => mockApi,
}));

vi.mock('../../ringdesignconfiguration/api/useWorkshopRingDesignApi', () => ({
  useWorkshopRingDesignApi: () => mockWorkshopRingApi,
}));

describe('Clarification Required Flow & Status Correction on DesignDetailPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const authValue = {
    status: 'signed-in',
    userId: 'user-123',
  };

  it('renders "Cần làm rõ thêm" badge and reviewer explanation when status is CLARIFICATION_REQUIRED', async () => {
    mockApi.getDesignRequest.mockResolvedValue({
      id: 'REQ-CLARIFY-001',
      requestReference: 'REQ-CLARIFY-001',
      reviewStatus: 'CLARIFICATION_REQUIRED',
      version: 1,
      decisionExplanation: 'Vui lòng cung cấp kích thước bản rộng nhẫn và họa tiết mặt trong cụ thể.',
      description: 'Mẫu nhẫn bạc đính đá sapphire',
      designSnapshot: {
        ringSize: 14,
        thicknessMm: 1.8,
        bandWidthMm: 3.5,
        materialReference: 'Bạc Ý 925',
      },
    });

    render(
      <AuthContext.Provider value={authValue}>
        <MemoryRouter initialEntries={['/design-requests/REQ-CLARIFY-001']}>
          <Routes>
            <Route path="/design-requests/:designRequestId" element={<DesignDetailPage />} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    );

    // Verify badge text is "Cần làm rõ thêm" (NOT "Đang chờ nhân viên thẩm duyệt")
    expect(await screen.findByText('Cần làm rõ thêm')).toBeInTheDocument();
    expect(screen.queryByText('Đang chờ nhân viên thẩm duyệt')).not.toBeInTheDocument();

    // Verify clarification callout box is rendered with reviewer guidance
    expect(screen.getByTestId('clarification-callout-box')).toBeInTheDocument();
    expect(screen.getByTestId('clarification-explanation-text')).toHaveTextContent(
      'Vui lòng cung cấp kích thước bản rộng nhẫn và họa tiết mặt trong cụ thể.'
    );

    // Verify the action button to open clarify modal is present
    expect(screen.getByTestId('open-clarify-modal-btn')).toBeInTheDocument();
    expect(screen.getByTestId('open-clarify-modal-btn')).toHaveTextContent('Phản hồi & Chỉnh sửa yêu cầu');
  });

  it('opens clarify modal and submits revision to API', async () => {
    mockApi.getDesignRequest.mockResolvedValue({
      id: 'REQ-CLARIFY-002',
      requestReference: 'REQ-CLARIFY-002',
      reviewStatus: 'CLARIFICATION_REQUIRED',
      version: 2,
      decisionExplanation: 'Cần làm rõ font chữ khắc laser.',
      description: 'Nhẫn vàng trắng',
    });
    mockApi.reviseCustomDesignRequest.mockResolvedValue({
      id: 'REQ-CLARIFY-002',
      reviewStatus: 'NEED_REVIEW',
      version: 3,
    });

    render(
      <AuthContext.Provider value={authValue}>
        <MemoryRouter initialEntries={['/design-requests/REQ-CLARIFY-002']}>
          <Routes>
            <Route path="/design-requests/:designRequestId" element={<DesignDetailPage />} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    );

    const openBtn = await screen.findByTestId('open-clarify-modal-btn');
    fireEvent.click(openBtn);

    // Modal opens
    expect(screen.getByTestId('clarify-revision-modal')).toBeInTheDocument();

    const textarea = screen.getByTestId('clarify-response-textarea');
    fireEvent.change(textarea, { target: { value: 'Tôi muốn khắc font chữ Script uốn lượn.' } });

    const submitBtn = screen.getByTestId('submit-clarify-btn');
    expect(submitBtn).not.toBeDisabled();
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(mockApi.reviseCustomDesignRequest).toHaveBeenCalledWith(
        'REQ-CLARIFY-002',
        expect.objectContaining({
          clarificationResponse: 'Tôi muốn khắc font chữ Script uốn lượn.',
        }),
        expect.objectContaining({
          ifMatchVersion: 2,
        })
      );
    });
  });

  it('allows member to change ring design reference and upload images when responding to clarification', async () => {
    mockApi.getDesignRequest.mockResolvedValue({
      id: 'REQ-CLARIFY-003',
      requestReference: 'REQ-CLARIFY-003',
      reviewStatus: 'CLARIFICATION_REQUIRED',
      version: 1,
      decisionExplanation: 'Vui lòng chọn lại mẫu thiết kế và thêm ảnh tham khảo.',
      description: 'Nhẫn ban đầu',
      designReference: 'DSG-OLD-001',
    });
    mockWorkshopRingApi.listMyDesigns.mockResolvedValue([
      { designId: 'DSG-OLD-001', designVersion: 1, componentSnapshot: { ringSize: 10, material: { label: 'Bạc Ý 925' } } },
      { designId: 'DSG-NEW-002', designVersion: 2, componentSnapshot: { ringSize: 12, material: { label: 'Vàng 18K' } } },
    ]);
    mockApi.reviseCustomDesignRequest.mockResolvedValue({
      id: 'REQ-CLARIFY-003',
      reviewStatus: 'NEED_REVIEW',
      version: 2,
    });

    render(
      <AuthContext.Provider value={authValue}>
        <MemoryRouter initialEntries={['/design-requests/REQ-CLARIFY-003']}>
          <Routes>
            <Route path="/design-requests/:designRequestId" element={<DesignDetailPage />} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    );

    const openBtn = await screen.findByTestId('open-clarify-modal-btn');
    fireEvent.click(openBtn);

    expect(screen.getByTestId('clarify-revision-modal')).toBeInTheDocument();

    // Select different design
    await waitFor(() => {
      expect(screen.getByTestId('clarify-design-select')).toBeInTheDocument();
    });
    const designSelect = screen.getByTestId('clarify-design-select');
    fireEvent.change(designSelect, { target: { value: 'DSG-NEW-002' } });

    // Old description is displayed in disabled textarea (non-editable)
    const descTextarea = screen.getByTestId('clarify-description-textarea');
    expect(descTextarea).toBeDisabled();
    expect(descTextarea).toHaveValue('Nhẫn ban đầu');

    // Upload an image
    const file = new File(['dummy-image-content'], 'reference_ring.png', { type: 'image/png' });
    const imageInput = screen.getByTestId('clarify-image-input');
    fireEvent.change(imageInput, { target: { files: [file] } });

    // Fill clarification response
    const clarifyTextarea = screen.getByTestId('clarify-response-textarea');
    fireEvent.change(clarifyTextarea, { target: { value: 'Đã đổi sang mẫu DSG-NEW-002 và gửi kèm ảnh mẫu thực tế.' } });

    // Request had no prior images: user must read & accept consent before submitting
    await waitFor(() => {
      expect(screen.getByTestId('clarify-consent-checkbox')).not.toBeChecked();
    });
    expect(screen.getByTestId('submit-clarify-btn')).toBeDisabled();

    fireEvent.click(screen.getByTestId('clarify-consent-checkbox'));
    const termsBox = await screen.findByTestId('clarify-terms-scroll-box');
    Object.defineProperty(termsBox, 'scrollHeight', { value: 500, configurable: true });
    Object.defineProperty(termsBox, 'clientHeight', { value: 260, configurable: true });
    Object.defineProperty(termsBox, 'scrollTop', { value: 240, configurable: true });
    fireEvent.scroll(termsBox);
    fireEvent.click(screen.getByTestId('clarify-terms-accept-btn'));

    // Wait for image validation + consent to finish so submit button is enabled
    await waitFor(() => {
      expect(screen.getByTestId('submit-clarify-btn')).not.toBeDisabled();
    });

    const submitBtn = screen.getByTestId('submit-clarify-btn');
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(mockApi.reviseCustomDesignRequest).toHaveBeenCalledWith(
        'REQ-CLARIFY-003',
        expect.objectContaining({
          designReference: 'DSG-NEW-002',
          designVersion: 2,
          clarificationResponse: 'Đã đổi sang mẫu DSG-NEW-002 và gửi kèm ảnh mẫu thực tế.',
          consentVersion: rules.CONSENT_VERSION,
          removedImageReferences: [],
          images: expect.arrayContaining([file]),
        }),
        expect.objectContaining({
          ifMatchVersion: 1,
        })
      );
    });
  });

  it('ReviewDetailPage renders customer clarification response callout and clean description for staff', async () => {
    mockApi.getDesignRequest.mockResolvedValue({
      id: 'REQ-REVIEW-001',
      requestReference: 'DR-TEST-001',
      requestVersion: 2,
      reviewStatus: 'NEED_REVIEW',
      requestStatus: 'ACTIVE',
      decisionExplanation: 'Vui lòng làm rõ kích cỡ bản rộng nhẫn.',
      clarificationResponse: 'Dạ em muốn bản rộng 3.5mm và bề mặt xước mờ satin.',
      description: 'Mẫu nhẫn đai trơn kim loại quý\n\n--- [Phản hồi làm rõ từ khách hàng] ---\nDạ em muốn bản rộng 3.5mm và bề mặt xước mờ satin.',
    });

    render(
      <AuthContext.Provider value={{ status: 'signed-in', userId: 'staff-456' }}>
        <MemoryRouter initialEntries={['/design-review-requests/REQ-REVIEW-001']}>
          <Routes>
            <Route path="/design-review-requests/:reviewRequestId" element={<ReviewDetailPage />} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    );

    // Verify Customer Clarification Response box is visible to staff
    const clarifBox = await screen.findByTestId('customer-clarification-response-box');
    expect(clarifBox).toBeInTheDocument();
    expect(screen.getByTestId('customer-clarification-text')).toHaveTextContent(
      'Dạ em muốn bản rộng 3.5mm và bề mặt xước mờ satin.'
    );

    // Verify staff sees clean description without duplicated clarification raw text
    const descEl = screen.getByTestId('staff-view-description');
    expect(descEl).toHaveTextContent('Mẫu nhẫn đai trơn kim loại quý');
    expect(descEl.textContent).not.toContain('--- [Phản hồi làm rõ từ khách hàng] ---');
  });

  it('ReviewDetailPage renders clarification attached images and allows clicking to view full-size modal', async () => {
    const testImages = [
      {
        id: 'img-clarify-1',
        name: 'sample_ring_sketch.png',
        originalFilename: 'sample_ring_sketch.png',
        imageUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        dataUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      },
    ];

    mockApi.getDesignRequest.mockResolvedValue({
      id: 'REQ-REVIEW-002',
      requestReference: 'DR-TEST-002',
      requestVersion: 3,
      reviewStatus: 'NEED_REVIEW',
      requestStatus: 'ACTIVE',
      decisionExplanation: 'Vui lòng bổ sung ảnh mẫu phác thảo.',
      clarificationResponse: 'Tôi đã bổ sung bản vẽ chi tiết góc nghiêng.',
      description: 'Nhẫn vàng đính kim cương',
      images: testImages,
    });

    render(
      <AuthContext.Provider value={{ status: 'signed-in', userId: 'staff-456' }}>
        <MemoryRouter initialEntries={['/design-review-requests/REQ-REVIEW-002']}>
          <Routes>
            <Route path="/design-review-requests/:reviewRequestId" element={<ReviewDetailPage />} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    );

    // Verify clarification images grid is rendered in Sub div 3 gallery
    const imagesGrid = await screen.findByTestId('clarification-images-grid');
    expect(imagesGrid).toBeInTheDocument();
    expect(screen.getByText(/Hình ảnh mẫu & đính kèm/)).toBeInTheDocument();

    // Verify thumbnail is present
    const thumb = screen.getByTestId('sample-image-thumb-0');
    expect(thumb).toBeInTheDocument();
    expect(within(imagesGrid).getByText('sample_ring_sketch.png')).toBeInTheDocument();

    // Click thumbnail to open full-size modal
    fireEvent.click(thumb);
    const modal = screen.getByRole('dialog');
    expect(modal).toBeInTheDocument();
    expect(screen.getByText('Đóng')).toBeInTheDocument();

    // Close modal
    fireEvent.click(screen.getByText('Đóng'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('blocks submission and displays blurry image warning when an uploaded image is too blurry', async () => {
    vi.spyOn(rules, 'detectImageBlur').mockResolvedValue({
      status: 'TOO_BLURRY',
      score: 14.2,
      reason: 'Ảnh quá mờ (14.2 < 80.0)',
    });

    mockApi.getDesignRequest.mockResolvedValue({
      id: 'REQ-CLARIFY-BLUR',
      requestReference: 'DR-BLUR-001',
      reviewStatus: 'CLARIFICATION_REQUIRED',
      version: 1,
      decisionExplanation: 'Vui lòng tải ảnh rõ nét hơn.',
      description: 'Nhẫn bạc',
    });

    render(
      <AuthContext.Provider value={authValue}>
        <MemoryRouter initialEntries={['/design-requests/REQ-CLARIFY-BLUR']}>
          <Routes>
            <Route path="/design-requests/:designRequestId" element={<DesignDetailPage />} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    );

    const openBtn = await screen.findByTestId('open-clarify-modal-btn');
    fireEvent.click(openBtn);

    const clarifyTextarea = screen.getByTestId('clarify-response-textarea');
    fireEvent.change(clarifyTextarea, { target: { value: 'Tôi gửi lại ảnh phác thảo.' } });

    // Upload an image that triggers TOO_BLURRY
    const blurryFile = new File(['blurry-content'], 'blurry_ring.png', { type: 'image/png' });
    const imageInput = screen.getByTestId('clarify-image-input');
    fireEvent.change(imageInput, { target: { files: [blurryFile] } });

    // Wait for blur detection to complete and verify blurry warning
    const warning = await screen.findByTestId('blurry-image-warning');
    expect(warning).toBeInTheDocument();
    expect(warning).toHaveTextContent('Ảnh quá mờ');

    // Verify blurry badge on the image item
    expect(screen.getByTestId('image-blurry-badge')).toHaveTextContent('Quá mờ');

    // Verify submit button is disabled
    const submitBtn = screen.getByTestId('submit-clarify-btn');
    expect(submitBtn).toBeDisabled();

    // Verify API is NOT called
    expect(mockApi.reviseCustomDesignRequest).not.toHaveBeenCalled();
  });

  it('allows removing existing images to replace within 5-image limit and pre-checks consent when request already has images', async () => {
    vi.spyOn(rules, 'detectImageBlur').mockResolvedValue({ status: 'PASS', score: 150, reason: '' });
    const existingImages = Array.from({ length: 5 }, (_, i) => ({
      imageReference: `IMG-EXIST-${i}`,
      originalFilename: `existing_${i}.png`,
      imageUrl: `/api/v1/design-requests/images/IMG-EXIST-${i}`,
    }));

    mockApi.getDesignRequest.mockResolvedValue({
      id: 'REQ-CLARIFY-REPLACE',
      requestReference: 'DR-REPLACE-001',
      reviewStatus: 'CLARIFICATION_REQUIRED',
      version: 4,
      decisionExplanation: 'Vui lòng thay 1 ảnh rõ hơn.',
      description: 'Nhẫn vàng',
      images: existingImages,
    });
    mockApi.reviseCustomDesignRequest.mockResolvedValue({
      id: 'REQ-CLARIFY-REPLACE',
      reviewStatus: 'NEED_REVIEW',
      version: 5,
    });

    render(
      <AuthContext.Provider value={authValue}>
        <MemoryRouter initialEntries={['/design-requests/REQ-CLARIFY-REPLACE']}>
          <Routes>
            <Route path="/design-requests/:designRequestId" element={<DesignDetailPage />} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    );

    fireEvent.click(await screen.findByTestId('open-clarify-modal-btn'));
    expect(screen.getByTestId('clarify-existing-images-list')).toBeInTheDocument();

    // At 5/5 existing images, upload button is disabled
    expect(screen.getByTestId('clarify-upload-image-btn')).toBeDisabled();

    // Remove one existing image -> frees 1 slot (4/5)
    fireEvent.click(screen.getByTestId('clarify-toggle-remove-existing-0'));
    expect(screen.getByTestId('clarify-upload-image-btn')).not.toBeDisabled();

    // Upload 1 replacement image -> 5/5 active
    const newFile = new File(['sharp-bytes'], 'replacement.png', { type: 'image/png' });
    fireEvent.change(screen.getByTestId('clarify-image-input'), { target: { files: [newFile] } });

    // Request already had images -> consent checkbox is pre-checked
    const consentCheckbox = await screen.findByTestId('clarify-consent-checkbox');
    expect(consentCheckbox).toBeChecked();

    fireEvent.change(screen.getByTestId('clarify-response-textarea'), {
      target: { value: 'Đã thay ảnh 0 bằng ảnh mới rõ nét hơn.' },
    });

    await waitFor(() => {
      expect(screen.getByTestId('submit-clarify-btn')).not.toBeDisabled();
    });
    fireEvent.click(screen.getByTestId('submit-clarify-btn'));

    await waitFor(() => {
      expect(mockApi.reviseCustomDesignRequest).toHaveBeenCalledWith(
        'DR-REPLACE-001',
        expect.objectContaining({
          consentVersion: rules.CONSENT_VERSION,
          removedImageReferences: ['IMG-EXIST-0'],
          images: [newFile],
        }),
        expect.objectContaining({ ifMatchVersion: 4 })
      );
    });
  });

  it('renders top back/create-new/reload buttons, inline specs without fullscreen modal, and ReviewDetailPage-style layout', async () => {
    mockApi.getDesignRequest.mockResolvedValue({
      id: 'REQ-LAYOUT-001',
      requestReference: 'DR-LAYOUT-001',
      reviewStatus: 'NEED_REVIEW',
      requestVersion: 2,
      description: 'Nhẫn bạc khắc chữ\n\n--- [Phản hồi làm rõ từ khách hàng] ---\nĐã xác nhận size 14.',
      designReference: 'DSG-LAYOUT-1',
      designSnapshot: {
        ringSize: 14,
        thicknessMm: 1.8,
        bandWidthMm: 3.5,
        materialReference: 'Bạc Ý 925',
        engraving: { text: 'MLAND', placement: 'INNER_BAND' },
        components: [{ label: 'Kim cương 2mm', quantity: 1 }],
      },
      images: [
        {
          imageReference: 'IMG-1',
          originalFilename: 'ring_ref.png',
          imageUrl: '/api/v1/design-requests/images/IMG-1',
        },
      ],
    });

    const { container } = render(
      <AuthContext.Provider value={authValue}>
        <MemoryRouter initialEntries={['/design-requests/REQ-LAYOUT-001']}>
          <Routes>
            <Route path="/design-requests/:designRequestId" element={<DesignDetailPage />} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    );

    const topActions = await screen.findByTestId('design-detail-top-actions');
    const backBtn = within(topActions).getByTestId('back-to-designs-btn');
    const createBtn = within(topActions).getByTestId('create-new-design-btn');
    const reloadBtn = within(topActions).getByTestId('reload-design-detail-btn');

    expect(backBtn).toHaveAttribute('href', '/my/designs?tab=custom');
    expect(createBtn).toHaveAttribute('href', '/design-requests/new');

    // No fullscreen popup button
    expect(screen.queryByTestId('open-specs-modal-btn')).not.toBeInTheDocument();

    // Specs & layout match ReviewDetailPage (.rd-page, .rd-div1, .rd-div2, .rd-div3)
    expect(container.querySelector('.rd-page')).toBeInTheDocument();
    expect(container.querySelector('.rd-div1')).toBeInTheDocument();
    expect(container.querySelector('.rd-div2')).toBeInTheDocument();
    expect(container.querySelector('.rd-div3')).toBeInTheDocument();
    expect(screen.getByText('1. Kích thước & Vật liệu')).toBeInTheDocument();
    expect(screen.getByText('2. Đá quý đính kèm')).toBeInTheDocument();
    expect(screen.getByText('3. Nội dung Khắc Laser')).toBeInTheDocument();
    expect(screen.getByText(/Kim cương 2mm/)).toBeInTheDocument();
    expect(screen.getByTestId('member-images-gallery')).toBeInTheDocument();

    // Reload button triggers getDesignRequest again
    expect(mockApi.getDesignRequest).toHaveBeenCalledTimes(1);
    fireEvent.click(reloadBtn);
    await waitFor(() => {
      expect(mockApi.getDesignRequest).toHaveBeenCalledTimes(2);
    });
  });

  it('shows only a single status notification matching current state and renders clarify modal 6-div structure', async () => {
    mockApi.getDesignRequest.mockResolvedValue({
      id: 'REQ-SINGLE-NOTICE',
      requestReference: 'DR-SINGLE-001',
      reviewStatus: 'CLARIFICATION_REQUIRED',
      version: 2,
      decisionExplanation: 'test clarify 1',
      description: 'Nhẫn bạc cổ điển',
    });

    render(
      <AuthContext.Provider value={authValue}>
        <MemoryRouter
          initialEntries={[
            {
              pathname: '/design-requests/REQ-SINGLE-NOTICE',
              state: { successMessage: 'Yêu cầu đã được gửi thành công, đang đợi phản hồi của nhân viên' },
            },
          ]}
        >
          <Routes>
            <Route path="/design-requests/:designRequestId" element={<DesignDetailPage />} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    );

    // Only CLARIFICATION_REQUIRED callout is shown; stale successMessage & pending card are NOT shown
    expect(await screen.findByTestId('clarification-callout-box')).toBeInTheDocument();
    expect(screen.queryByText('Yêu cầu đã được gửi thành công, đang đợi phản hồi của nhân viên')).not.toBeInTheDocument();
    expect(screen.queryByText('Yêu cầu đang chờ nhân viên thẩm duyệt')).not.toBeInTheDocument();

    // Open clarify modal and verify 6-div headings & col 2-10 class
    fireEvent.click(screen.getByTestId('open-clarify-modal-btn'));
    const modal = screen.getByTestId('clarify-revision-modal');
    expect(modal.querySelector('.rd-clarify-modal')).toBeInTheDocument();
    expect(within(modal).getByRole('heading', { level: 1, name: 'Phản hồi làm rõ thông tin' })).toBeInTheDocument();
    expect(within(modal).getByRole('heading', { level: 2, name: 'Ghi chú từ staff' })).toBeInTheDocument();
    expect(within(modal).getByRole('heading', { level: 2, name: 'Nội dung cũ' })).toBeInTheDocument();
    expect(within(modal).getByRole('heading', { level: 2, name: /Thông tin bổ sung/ })).toBeInTheDocument();
    expect(within(modal).getByRole('heading', { level: 2, name: 'Mẫu thiết kế (Tùy chọn thay đổi)' })).toBeInTheDocument();
    expect(within(modal).getByRole('heading', { level: 2, name: /Ảnh tham khảo/ })).toBeInTheDocument();

    // Verify 3 subdivs, duplicate image check, card structure, and concise consent
    expect(screen.getByTestId('clarify-images-subdiv1')).toBeInTheDocument();
    expect(screen.getByTestId('clarify-images-subdiv2')).toBeInTheDocument();
    const dupFile1 = new File(['same-bytes'], 'dup_ring.png', { type: 'image/png' });
    const dupFile2 = new File(['same-bytes'], 'dup_ring.png', { type: 'image/png' });
    const imageInput = screen.getByTestId('clarify-image-input');
    fireEvent.change(imageInput, { target: { files: [dupFile1] } });
    fireEvent.change(imageInput, { target: { files: [dupFile2] } });

    expect(await screen.findByTestId('clarify-image-error')).toHaveTextContent('trùng lặp');
    expect(screen.getAllByTestId(/clarify-selected-image-/)).toHaveLength(1);
    const card = screen.getByTestId('clarify-selected-image-0');
    expect(card.querySelector('.rd-clarify-card-media')).toBeInTheDocument();
    expect(card.querySelector('.rd-clarify-card-body')).toBeInTheDocument();
    expect(screen.getByTestId('clarify-images-subdiv3')).toBeInTheDocument();
    expect(within(screen.getByTestId('clarify-consent-box')).getByText('Điều khoản sử dụng')).toBeInTheDocument();

    // Background scroll is locked while modal is open
    expect(document.body.style.overflow).toBe('hidden');

    // Open terms modal: clicking outside terms modal does NOT close it
    fireEvent.click(screen.getByTestId('clarify-review-terms-btn'));
    const termsModal = await screen.findByTestId('clarify-terms-modal');
    fireEvent.click(termsModal);
    expect(screen.getByTestId('clarify-terms-modal')).toBeInTheDocument();

    // Close terms modal via Decline, then clicking outside clarify modal closes it and restores scroll
    fireEvent.click(within(termsModal).getByText('Từ chối'));
    expect(screen.queryByTestId('clarify-terms-modal')).not.toBeInTheDocument();

    fireEvent.click(modal);
    expect(screen.queryByTestId('clarify-revision-modal')).not.toBeInTheDocument();
    expect(document.body.style.overflow).not.toBe('hidden');
  });

  it('hides clarification response box when ACCEPTED after clarification and shows payment CTA for valid payable order', async () => {
    mockApi.getDesignRequest.mockResolvedValue({
      id: 'REQ-ACC-001',
      requestReference: 'DR-ACC-001',
      reviewStatus: 'ACCEPTED',
      requestVersion: 15,
      decisionExplanation: 'Thiết kế đạt chuẩn gia công.',
      description: 'Nhẫn bạc\n\n--- [Phản hồi làm rõ từ khách hàng] ---\nclarification 1',
    });
    mockApi.listMyCustomOrders.mockResolvedValue({
      items: [
        {
          id: 'ORD-001',
          customOrderReference: 'CO-001',
          designRequestId: 'REQ-ACC-001',
          status: 'FULL_PAYMENT_PENDING',
          quote: {
            status: 'QUOTE_ACTIVE',
            expiresAt: new Date(Date.now() + 86400000).toISOString(),
          },
        },
      ],
    });

    render(
      <AuthContext.Provider value={authValue}>
        <MemoryRouter initialEntries={['/design-requests/REQ-ACC-001']}>
          <Routes>
            <Route path="/design-requests/:designRequestId" element={<DesignDetailPage />} />
            <Route
              path="/account/my-custom-orders/:customOrderReference/checkout"
              element={<div data-testid="checkout-route-landed">Checkout CO-001</div>}
            />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    );

    expect(await screen.findByTestId('decision-notice-box')).toBeInTheDocument();
    expect(screen.getByText(/Thiết kế đạt chuẩn gia công\./)).toBeInTheDocument();
    expect(screen.queryByTestId('member-clarification-response-box')).not.toBeInTheDocument();
    expect(screen.queryByText(/Phản hồi làm rõ đã gửi/)).not.toBeInTheDocument();

    const payBtn = await screen.findByTestId('design-detail-pay-btn');
    expect(payBtn).toHaveTextContent('Thanh toán ngay');
    fireEvent.click(payBtn);
    expect(await screen.findByTestId('checkout-route-landed')).toBeInTheDocument();
  });

  it('does not show payment CTA when ACCEPTED order is expired or already paid', async () => {
    mockApi.getDesignRequest.mockResolvedValue({
      id: 'REQ-ACC-EXP',
      requestReference: 'DR-ACC-EXP',
      reviewStatus: 'ACCEPTED',
      requestVersion: 3,
      decisionExplanation: '',
      description: 'Nhẫn vàng',
    });
    mockApi.listMyCustomOrders.mockResolvedValue({
      items: [
        {
          id: 'ORD-EXP',
          customOrderReference: 'CO-EXP',
          designRequestId: 'REQ-ACC-EXP',
          status: 'FULL_PAYMENT_PENDING',
          quote: {
            status: 'QUOTE_ACTIVE',
            expiresAt: new Date(Date.now() - 86400000).toISOString(),
          },
        },
      ],
    });

    render(
      <AuthContext.Provider value={authValue}>
        <MemoryRouter initialEntries={['/design-requests/REQ-ACC-EXP']}>
          <Routes>
            <Route path="/design-requests/:designRequestId" element={<DesignDetailPage />} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    );

    expect(await screen.findByTestId('decision-notice-box')).toBeInTheDocument();
    expect(screen.getByText(/Không có ghi chú thêm/)).toBeInTheDocument();
    await waitFor(() => {
      expect(mockApi.listMyCustomOrders).toHaveBeenCalled();
    });
    expect(screen.queryByTestId('design-detail-pay-btn')).not.toBeInTheDocument();
  });

  it('shows immediate payment CTA on approved design request with PAY_FULL_AMOUNT nextAction and navigates to checkout', async () => {
    mockApi.getDesignRequest.mockResolvedValue({
      id: 'REQ-APPROVED-001',
      requestReference: 'REQ-APPROVED-001',
      reviewStatus: 'ACCEPTED',
      decisionExplanation: 'Đã duyệt mẫu nhẫn.',
      description: 'Nhẫn vàng 18k',
    });
    mockApi.listMyCustomOrders.mockResolvedValue([
      {
        customOrderReference: 'CO-001',
        designRequestReference: 'REQ-APPROVED-001',
        status: 'FULL_PAYMENT_PENDING',
        nextAction: 'PAY_FULL_AMOUNT',
      },
    ]);
    const ensureVerifiedEmail = vi.fn().mockResolvedValue(true);

    render(
      <AuthContext.Provider value={{ ...authValue, ensureVerifiedEmail }}>
        <MemoryRouter initialEntries={['/design-requests/REQ-APPROVED-001']}>
          <Routes>
            <Route path="/design-requests/:designRequestId" element={<DesignDetailPage />} />
            <Route
              path="/account/my-custom-orders/:customOrderReference/checkout"
              element={<div data-testid="checkout-route-landed">Checkout CO-001</div>}
            />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    );

    const payBtn = await screen.findByTestId('design-detail-pay-btn');
    expect(payBtn).toHaveTextContent('Thanh toán ngay');
    fireEvent.click(payBtn);

    expect(await screen.findByTestId('checkout-route-landed')).toBeInTheDocument();
  });
});
