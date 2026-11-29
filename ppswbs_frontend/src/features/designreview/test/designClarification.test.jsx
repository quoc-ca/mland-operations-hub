import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router';
import DesignDetailPage from '../workspace/DesignDetailPage';
import ReviewDetailPage from '../review/ReviewDetailPage';
import { AuthContext } from '../../../shared/auth/AuthProvider';
import * as rules from '../rules';

const mockApi = {
  getDesignRequest: vi.fn(),
  reviseCustomDesignRequest: vi.fn(),
  getCustomDesignQuote: vi.fn(),
  recordReviewDecision: vi.fn(),
  getClarificationImages: vi.fn().mockResolvedValue([]),
  saveClarificationImages: vi.fn().mockResolvedValue({ ok: true }),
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

    // Update description
    const descTextarea = screen.getByTestId('clarify-description-textarea');
    fireEvent.change(descTextarea, { target: { value: 'Mô tả nhẫn đã được cập nhật sang vàng 18K size 12.' } });

    // Upload an image
    const file = new File(['dummy-image-content'], 'reference_ring.png', { type: 'image/png' });
    const imageInput = screen.getByTestId('clarify-image-input');
    fireEvent.change(imageInput, { target: { files: [file] } });

    // Fill clarification response
    const clarifyTextarea = screen.getByTestId('clarify-response-textarea');
    fireEvent.change(clarifyTextarea, { target: { value: 'Đã đổi sang mẫu DSG-NEW-002 và gửi kèm ảnh mẫu thực tế.' } });

    // Wait for image validation to finish so submit button is enabled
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

    // Cache test clarification images in localStorage
    localStorage.setItem('mland_clarify_images_REQ-REVIEW-002', JSON.stringify(testImages));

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

    // Verify clarification images grid is rendered inside customer clarification response
    const imagesGrid = await screen.findByTestId('clarification-images-grid');
    expect(imagesGrid).toBeInTheDocument();
    expect(screen.getByText(/Hình ảnh đính kèm theo phản hồi/)).toBeInTheDocument();

    // Verify thumbnail is present
    const thumb = screen.getByTestId('clarification-image-thumb-0');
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

  it('ReviewDetailPage loads clarification images via getClarificationImages server API without localStorage', async () => {
    localStorage.clear();
    const serverImages = [
      {
        id: 'srv-img-1',
        name: 'remote_ring_model.png',
        originalFilename: 'remote_ring_model.png',
        imageUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        dataUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      },
    ];

    mockApi.getClarificationImages.mockResolvedValueOnce(serverImages);
    mockApi.getDesignRequest.mockResolvedValueOnce({
      id: 'REQ-SERVER-001',
      requestReference: 'DR-SRV-001',
      requestVersion: 2,
      reviewStatus: 'NEED_REVIEW',
      requestStatus: 'ACTIVE',
      clarificationResponse: 'Đây là ảnh gửi từ thiết bị khác của khách hàng.',
      description: 'Nhẫn kim cương vàng trắng',
      images: [],
    });

    render(
      <AuthContext.Provider value={{ status: 'signed-in', userId: 'staff-456' }}>
        <MemoryRouter initialEntries={['/design-review-requests/REQ-SERVER-001']}>
          <Routes>
            <Route path="/design-review-requests/:reviewRequestId" element={<ReviewDetailPage />} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    );

    const imagesGrid = await screen.findByTestId('clarification-images-grid');
    expect(imagesGrid).toBeInTheDocument();
    expect(within(imagesGrid).getByText('remote_ring_model.png')).toBeInTheDocument();

    const thumb = screen.getByTestId('clarification-image-thumb-0');
    fireEvent.click(thumb);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Đóng'));
  });

  it('ReviewDetailPage extracts referenced filenames from customer clarification text as fallback', async () => {
    localStorage.clear();
    mockApi.getClarificationImages.mockResolvedValueOnce([]);
    mockApi.getDesignRequest.mockResolvedValueOnce({
      id: 'REQ-TEXT-FALLBACK',
      requestReference: 'DR-TEXT-001',
      requestVersion: 2,
      reviewStatus: 'NEED_REVIEW',
      requestStatus: 'ACTIVE',
      clarificationResponse: 'Tôi đã cập nhật thông số. [Tệp ảnh tham khảo tải kèm: test-reference-ring.png]',
      description: 'Nhẫn bạc trơn',
      images: [],
    });

    render(
      <AuthContext.Provider value={{ status: 'signed-in', userId: 'staff-456' }}>
        <MemoryRouter initialEntries={['/design-review-requests/REQ-TEXT-FALLBACK']}>
          <Routes>
            <Route path="/design-review-requests/:reviewRequestId" element={<ReviewDetailPage />} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    );

    const imagesGrid = await screen.findByTestId('clarification-images-grid');
    expect(imagesGrid).toBeInTheDocument();
    expect(within(imagesGrid).getByText('test-reference-ring.png')).toBeInTheDocument();

    const thumb = screen.getByTestId('clarification-image-thumb-0');
    fireEvent.click(thumb);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Đóng'));
  });
});
