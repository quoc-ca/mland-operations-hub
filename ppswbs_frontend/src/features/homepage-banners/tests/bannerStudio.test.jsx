import React from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { AuthProvider } from '../../../shared/auth/AuthProvider';
import { I18nProvider } from '../../../shared/i18n/I18nProvider';
import { fakeSession } from '../../../test/render';
import BannerStudioPage from '../ui/BannerStudioPage';

const mockApi = {
  getStudioState: vi.fn(),
  uploadBannerMedia: vi.fn(),
  fetchBannerMediaBlob: vi.fn(),
  saveBannerDraft: vi.fn(),
  discardBannerDraft: vi.fn(),
  publishBannerDraft: vi.fn(),
};

vi.mock('../api/useBannerApi', () => ({
  useBannerApi: () => mockApi,
}));

function renderStudio() {
  return render(
    <MemoryRouter>
      <I18nProvider initialLanguage="vi">
        <AuthProvider source={fakeSession()}>
          <BannerStudioPage />
        </AuthProvider>
      </I18nProvider>
    </MemoryRouter>,
  );
}

describe('BannerStudioPage (12-col Redesign)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.matchMedia = vi.fn().mockImplementation((query) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    mockApi.fetchBannerMediaBlob.mockResolvedValue({ blob: new Blob(['x'], { type: 'image/png' }) });
  });

  it('blocks editing on phone viewport (<= 767px)', async () => {
    window.matchMedia = vi.fn().mockImplementation((query) => ({
      matches: query.includes('767px'),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    mockApi.getStudioState.mockResolvedValue({
      hasDraft: false,
      editableByCaller: true,
      draftVersion: 0,
      publishedRevision: 0,
      draftSlides: [],
      publishedSlides: [],
      staleWarnings: [],
      ctaAllowlist: { pages: [], products: [], workshopPackages: [] },
    });

    renderStudio();
    expect(await screen.findByText(/≥ 768px/)).toBeInTheDocument();
  });

  it('shows Overview with Tạo mới banner when empty, and Xem chi tiết modal when published banner exists', async () => {
    mockApi.getStudioState.mockResolvedValue({
      hasDraft: false,
      editableByCaller: true,
      draftVersion: 0,
      publishedRevision: 2,
      draftSlides: [],
      publishedSlides: [
        {
          slideKey: 'pub-1',
          displayOrder: 0,
          active: true,
          primaryMediaId: '11111111-1111-1111-1111-111111111111',
          phoneMediaId: null,
          scrimOpacity: 30,
          layoutMode: 'SHARED',
          gridConfig: { shared: { rows: 4, cols: 4, regions: [] } },
          content: { heading: { vi: 'Banner Đang Chạy', en: 'Live Banner', fontSizePx: 36, colorHex: '#FFFFFF', align: 'left' } },
        },
      ],
      staleWarnings: [],
      ctaAllowlist: { pages: [], products: [], workshopPackages: [] },
    });

    renderStudio();
    expect(await screen.findByRole('heading', { name: 'Banner studio' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tạo banner mới' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Xem chi tiết' }));
    expect(await screen.findByRole('dialog', { name: 'Chi tiết banner' })).toBeInTheDocument();
  });

  it('opens empty Editor on Tạo mới banner, adds slides with + button, switches Layer 1/2 tabs, and guards sole active slide deletion', async () => {
    mockApi.getStudioState.mockResolvedValue({
      hasDraft: false,
      editableByCaller: true,
      draftVersion: 0,
      publishedRevision: 0,
      draftSlides: [],
      publishedSlides: [],
      staleWarnings: [],
      ctaAllowlist: { pages: [], products: [], workshopPackages: [] },
    });

    renderStudio();
    const createBtn = await screen.findByRole('button', { name: 'Tạo mới banner' });
    fireEvent.click(createBtn);

    expect(screen.getByRole('button', { name: 'Hủy' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Lưu' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Xuất bản' })).toBeInTheDocument();

    // Add first slide via + button on col 12
    fireEvent.click(screen.getByRole('button', { name: 'Thêm mới slide' }));
    expect(screen.getByText(/Slide 1 \/ 1/)).toBeInTheDocument();

    // Switch to Layer 2 tab
    fireEvent.click(screen.getByRole('button', { name: 'Layer 2' }));
    expect(screen.getByLabelText(/Lớp 2|Layer 2/i)).toBeInTheDocument();

    // Guard deleting sole active slide
    fireEvent.click(screen.getByRole('button', { name: /Xóa slide|Delete slide/i }));
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/1 slide/);
    });
  });

  it('shows saved Draft in Overview and resumes editing with draftSlides intact', async () => {
    mockApi.getStudioState.mockResolvedValue({
      hasDraft: true,
      draftOwnerId: '1',
      draftOwnerName: 'Manager A',
      editableByCaller: true,
      draftVersion: 2,
      publishedRevision: 0,
      draftSlides: [
        {
          slideKey: 'draft-1',
          displayOrder: 0,
          active: true,
          primaryMediaId: '11111111-1111-1111-1111-111111111111',
          phoneMediaId: null,
          scrimOpacity: 35,
          layoutMode: 'SHARED',
          gridConfig: { shared: { rows: 4, cols: 4, regions: [] } },
          content: {},
        },
      ],
      publishedSlides: [],
      staleWarnings: [],
      ctaAllowlist: { pages: [], products: [], workshopPackages: [] },
    });

    renderStudio();
    expect(await screen.findByText(/Bản nháp \(Draft\) đang lưu \(1 slide\)/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Tiếp tục chỉnh sửa Draft' }));
    expect(screen.getByText(/Slide 1 \/ 1/)).toBeInTheDocument();
  });

  it('shows read-only lock banner when Draft is owned by another Manager', async () => {
    mockApi.getStudioState.mockResolvedValue({
      hasDraft: true,
      draftOwnerId: '99',
      draftOwnerName: 'Manager B',
      editableByCaller: false,
      draftVersion: 3,
      publishedRevision: 1,
      draftSlides: [],
      publishedSlides: [],
      staleWarnings: ['CTA product X unpublished'],
      ctaAllowlist: { pages: [], products: [], workshopPackages: [] },
    });

    renderStudio();
    expect(await screen.findByText(/Draft đang được chỉnh bởi Manager B/)).toBeInTheDocument();
    expect(screen.getByText(/CTA product X unpublished/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Tạo mới banner' })).not.toBeInTheDocument();
  });
});
