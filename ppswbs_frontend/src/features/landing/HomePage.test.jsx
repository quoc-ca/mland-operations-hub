import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { I18nProvider } from '../../shared/i18n/I18nProvider';
import HomePage from './HomePage';
import { AuthProvider } from '../../shared/auth/AuthProvider';
import * as workshopApi from '../../api/workshops';
import * as catalogueApi from '../../api/catalogue';
import { json, mockFetch } from '../../test/render';
import { firebaseAuthClient } from '../accountmanagement/auth/FirebaseAuthClient';
import * as useCurrentAccountModule from '../accountmanagement/hooks/useCurrentAccount';

function renderHomePage({
  initialAuthState = { status: 'signed-out' },
  language = 'vi',
  routeState,
} = {}) {
  const mockAuthSource = {
    watch: (listener) => {
      listener(initialAuthState);
      return () => {};
    },
    getIdToken: vi.fn().mockResolvedValue('mock-token'),
    signOut: vi.fn().mockResolvedValue(undefined),
  };

  return render(
    <I18nProvider initialLanguage={language}>
      <AuthProvider source={mockAuthSource}>
        <MemoryRouter initialEntries={[{ pathname: '/', state: routeState }]}>
          <HomePage />
        </MemoryRouter>
      </AuthProvider>
    </I18nProvider>,
  );
}

function signedInRole(role) {
  vi.spyOn(useCurrentAccountModule, 'useCurrentAccount').mockReturnValue({
    account: { role },
    status: 'authenticated',
    refetch: vi.fn(),
  });
}

describe('Landing HomePage (Atelier Light Redesign)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('does not render screen heading annotations or technical handoff banner in production UI', () => {
    renderHomePage();
    expect(screen.queryByText(/LAPTOP · 1024/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/MOBILE · 320/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/HANDOFF ·/i)).not.toBeInTheDocument();
  });

  it('renders topbar brand icon from public, navigation links, and floating AI chat button', () => {
    renderHomePage();
    const banner = screen.getByRole('banner');
    const brandLink = banner.querySelector('.main-topbar-brand');
    expect(brandLink).toHaveAttribute('href', '/');
    expect(brandLink.querySelector('img.main-topbar-brand-icon')).toHaveAttribute('src', '/icon-192.png');

    const nav = within(banner).getByRole('navigation', { name: 'Khám phá' });
    expect(within(nav).getByRole('link', { name: 'Workshop' })).toHaveAttribute('href', '/workshops');
    expect(within(nav).getByRole('link', { name: 'Thiết kế nhẫn' })).toHaveAttribute('href', '/design/rings');
    expect(within(nav).getByRole('link', { name: 'Nhẫn có sẵn' })).toHaveAttribute('href', '/products');
    expect(within(nav).getByRole('link', { name: 'Kho Voucher' })).toHaveAttribute('href', '/promotions');
    expect(within(nav).getByRole('link', { name: 'Tra cứu' })).toHaveAttribute('href', '/workshop-booking/lookup');
    expect(within(nav).queryByRole('link', { name: 'Đánh giá' })).not.toBeInTheDocument();
    expect(within(nav).queryByRole('link', { name: 'Trợ lý AI' })).not.toBeInTheDocument();
    expect(screen.getByTestId('floating-ai-chat-btn')).toBeInTheDocument();
  });

  it('renders Guest topbar CTA when unauthenticated', () => {
    renderHomePage({ initialAuthState: { status: 'signed-out' } });
    const loginLink = screen.getByRole('banner').querySelector('.main-topbar-login-btn');
    expect(loginLink).toBeInTheDocument();
    expect(loginLink).toHaveAttribute('href', '/login');
  });

  it('renders Member chip, upcoming workshop pill, and orders FAB when Member has an upcoming confirmed ticket', async () => {
    signedInRole('MEMBER');
    const start = new Date(Date.now() + 3 * 24 * 3600 * 1000).toISOString();
    vi.spyOn(workshopApi, 'listMemberBookingGroups').mockResolvedValue([
      {
        groupCode: 'WG-NEXT-1',
        groupStatus: 'CONFIRMED',
        tickets: [{ ticketCode: 'WT-1', ticketStatus: 'CONFIRMED', sessions: [{ sessionReference: 's1', scheduledStart: start, scheduledEnd: start }] }],
      },
    ]);
    renderHomePage({ initialAuthState: { status: 'signed-in' } });
    expect(screen.getByRole('button', { name: /Tùy chọn tài khoản/i })).toBeInTheDocument();
    const upcomingLink = await screen.findByText(/Buổi workshop sắp tới:/i);
    expect(upcomingLink.closest('a')).toHaveAttribute('href', '/workshop-booking/lookup?code=WG-NEXT-1');
    expect(screen.getByRole('link', { name: /Đơn hàng của tôi/i })).toHaveAttribute('href', '/member/orders');
  });

  it('hides upcoming workshop pill when Member has no confirmed upcoming ticket', async () => {
    signedInRole('MEMBER');
    vi.spyOn(workshopApi, 'listMemberBookingGroups').mockResolvedValue([]);
    renderHomePage({ initialAuthState: { status: 'signed-in' } });
    await waitFor(() => expect(workshopApi.listMemberBookingGroups).toHaveBeenCalled());
    expect(screen.queryByText(/Buổi workshop sắp tới:/i)).not.toBeInTheDocument();
  });

  it('opens dropdown menu with account options when user chip is clicked', () => {
    signedInRole('MEMBER');
    renderHomePage({ initialAuthState: { status: 'signed-in' } });
    const memberChip = screen.getByRole('button', { name: /Tùy chọn tài khoản/i });
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();

    fireEvent.click(memberChip);
    const menu = screen.getByRole('menu');
    expect(menu).toBeInTheDocument();

    expect(within(menu).getByRole('menuitem', { name: /Hồ sơ cá nhân/i })).toHaveAttribute('href', '/profile');
    expect(within(menu).getByRole('menuitem', { name: /Đơn hàng của tôi/i })).toHaveAttribute('href', '/member/orders');
    expect(within(menu).getByRole('menuitem', { name: /Điểm của tôi/i })).toHaveAttribute('href', '/me/loyalty');
    expect(within(menu).getByRole('menuitem', { name: /Voucher của tôi/i })).toHaveAttribute(
      'href',
      '/me/saved-vouchers',
    );
    expect(within(menu).getByRole('menuitem', { name: /Đăng xuất/i })).toBeInTheDocument();
  });

  it('displays real dynamic account name without hardcoding', () => {
    signedInRole('MEMBER');
    vi.spyOn(firebaseAuthClient, 'getCurrentUser').mockReturnValue({
      displayName: 'Đặng Ngọc Sơn',
      email: 'ngocson@mland.vn',
    });

    renderHomePage({ initialAuthState: { status: 'signed-in' } });
    expect(screen.getByRole('button', { name: /Tùy chọn tài khoản: Đặng Ngọc Sơn/i })).toBeInTheDocument();
    expect(screen.getAllByText('Đặng Ngọc Sơn').length).toBeGreaterThan(0);
    expect(screen.queryByText(/Minh Anh/i)).not.toBeInTheDocument();
  });

  it('renders Hero section with Workshop slideshow CTAs', () => {
    renderHomePage();
    expect(screen.getByText('Tự tay chế tác kỷ vật mang dấu ấn riêng')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Khám phá Workshop' })).toHaveAttribute('href', '/workshops');
    expect(screen.getByRole('link', { name: 'Tra cứu vé đã đặt' })).toHaveAttribute(
      'href',
      '/workshop-booking/lookup',
    );
  });

  it('renders 3 static fallback workshop packages with pending price placeholder when API fails', async () => {
    vi.spyOn(workshopApi, 'listWorkshopPackages').mockRejectedValue(new Error('offline'));
    renderHomePage();
    expect(screen.getByRole('heading', { level: 1, name: 'Gói Workshop nổi bật' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Signature Workshop - Silver 925' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Signature Workshop - Brass' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Silver Clay Workshop - 5g' })).toBeInTheDocument();
    expect(screen.getAllByText('— · Đang cập nhật giá')).toHaveLength(3);
  });

  it('fetches and dynamically displays live workshop packages from Feature 003 API', async () => {
    const livePackagesMock = [
      {
        packageId: 'pkg-live-1',
        status: 'PUBLISHED',
        name: 'Workshop Bạc Tinh Xảo 2026',
        description: 'Chế tác tự do cùng nghệ nhân kim hoàn cao cấp',
        publicPrice: 550000,
        requiredSessionCount: 2,
      },
      {
        packageId: 'pkg-live-2',
        status: 'PUBLISHED',
        name: 'Workshop Silver Clay Nung Lò',
        description: 'Bạc 999 nặn hình và đính đá CZ',
        publicPrice: 750000,
        requiredSessionCount: 1,
      },
    ];

    vi.spyOn(workshopApi, 'listWorkshopPackages').mockResolvedValue(livePackagesMock);
    renderHomePage();

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 3, name: 'Workshop Bạc Tinh Xảo 2026' })).toBeInTheDocument();
    });

    expect(screen.getByRole('heading', { level: 3, name: 'Workshop Silver Clay Nung Lò' })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Đặt chỗ' })[0]).toHaveAttribute('href', '/workshops/pkg-live-1');
  });

  it('fetches and dynamically displays live ready ring products from Feature 002 Catalogue API', async () => {
    vi.spyOn(catalogueApi, 'listPublicProducts').mockResolvedValue({
      items: [
        {
          id: 'prod-live-101',
          name: 'Nhẫn Bạc Kim Cương Nhân Tạo',
          priceRange: { minimum: 580000 },
          images: [{ url: '/media/ring1.png', altText: 'Nhẫn 1', position: 0 }],
          variants: [{ sku: 'ML-LIVE-01' }],
          canBuy: true,
        },
      ],
    });

    renderHomePage();

    await waitFor(() => {
      expect(screen.getByText('Nhẫn Bạc Kim Cương Nhân Tạo')).toBeInTheDocument();
    });
    expect(screen.getByText('Nhẫn Bạc Kim Cương Nhân Tạo').closest('a')).toHaveAttribute(
      'href',
      '/products/prod-live-101',
    );
    expect(screen.getByText('580.000 ₫')).toBeInTheDocument();
    expect(screen.getByText('Còn hàng')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Thêm vào giỏ hàng' })).toBeEnabled();
    expect(screen.getByRole('list')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sản phẩm tiếp theo' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Xem tất cả' })).toHaveAttribute('href', '/products');
  });

  it('shows up to 12 products across carousel pages', async () => {
    const items = Array.from({ length: 7 }, (_, index) => ({
      id: `p${index}`,
      name: `Nhẫn số ${index}`,
      priceRange: { minimum: '100000' },
      images: [],
      variants: [],
      canBuy: true,
    }));
    vi.spyOn(catalogueApi, 'listPublicProducts').mockResolvedValue({ items });
    renderHomePage();
    await waitFor(() => expect(screen.getByText('Nhẫn số 6')).toBeInTheDocument());
    expect(within(screen.getByRole('list')).getAllByRole('listitem')).toHaveLength(7);
  });

  it('renders sessionNotice inside unified R -> L notification stack', () => {
    renderHomePage({ routeState: { sessionNotice: 'Bạn đã đăng xuất.' } });
    const notice = screen.getByText('Bạn đã đăng xuất.').closest('[role="status"]');
    expect(notice).toBeInTheDocument();
    expect(notice.closest('.main-topbar-notifications')).not.toBeNull();
  });

  it('renders drawer with 6 navigation links and hamburger trigger', () => {
    renderHomePage();
    const hamburger = screen.getByRole('button', { name: 'Mở menu điều hướng' });
    expect(hamburger).toBeInTheDocument();
    fireEvent.click(hamburger);
    const drawer = document.getElementById('main-topbar-mobile-drawer');
    expect(drawer).toHaveClass('is-open');
    expect(within(drawer).getByRole('link', { name: 'Trang chủ' })).toHaveAttribute('href', '/');
    expect(within(drawer).getByRole('link', { name: 'Workshop' })).toHaveAttribute('href', '/workshops');
    expect(within(drawer).getByRole('link', { name: 'Thiết kế nhẫn' })).toHaveAttribute('href', '/design/rings');
    expect(within(drawer).getByRole('link', { name: 'Nhẫn có sẵn' })).toHaveAttribute('href', '/products');
    expect(within(drawer).getByRole('link', { name: 'Kho Voucher' })).toHaveAttribute('href', '/promotions');
    expect(within(drawer).getByRole('link', { name: 'Tra cứu' })).toHaveAttribute('href', '/workshop-booking/lookup');
  });

  it('renders Showroom Footer', () => {
    renderHomePage();
    expect(screen.getByText(/2F, 83 Mã Mây, Hà Nội/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '0362904178' })).toHaveAttribute('href', 'tel:0362904178');
    expect(screen.getByRole('link', { name: 'https://www.instagram.com/mland_ws/' })).toHaveAttribute(
      'href',
      'https://www.instagram.com/mland_ws/',
    );
    expect(screen.getByRole('link', { name: 'https://www.facebook.com/vungkyuc.09' })).toHaveAttribute(
      'href',
      'https://www.facebook.com/vungkyuc.09',
    );
  });

  it('shows the landing page in English when the language is en', () => {
    renderHomePage({ language: 'en' });
    expect(screen.getByText('Handcraft a keepsake that carries your story')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Explore Workshops' })).toHaveAttribute('href', '/workshops');
    expect(screen.getByRole('heading', { level: 1, name: 'Featured Workshop Packages' })).toBeInTheDocument();
    expect(screen.getByText(/Branch 1: 2F, 83 Ma May, Hanoi/i)).toBeInTheDocument();
    expect(screen.queryByText(/Gói Workshop nổi bật/)).not.toBeInTheDocument();
  });

  it.each(['STAFF', 'MANAGER', 'ADMIN', 'CARRIER'])('offers %s no Member journey, cart or Member menu entry', (role) => {
    signedInRole(role);
    const { container } = renderHomePage({ initialAuthState: { status: 'signed-in' } });
    expect(container.querySelector('.main-topbar-cart')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Tùy chọn tài khoản/i }));
    const targets = within(screen.getByRole('menu'))
      .getAllByRole('menuitem')
      .map((item) => item.getAttribute('href'));
    for (const path of ['/my/designs', '/member/orders', '/me/loyalty', '/me/saved-vouchers', '/member/consultations', '/account/my-custom-orders']) {
      expect(targets).not.toContain(path);
    }
    const nav = within(screen.getByRole('banner')).getByRole('navigation', { name: 'Khám phá' });
    expect(within(nav).queryByRole('link', { name: 'Thiết kế nhẫn' })).not.toBeInTheDocument();
    expect(within(nav).queryByRole('link', { name: 'Trợ lý AI' })).not.toBeInTheDocument();
    expect(screen.queryByTestId('floating-ai-chat-btn')).not.toBeInTheDocument();
    if (role !== 'CARRIER') {
      expect(within(nav).getByRole('link', { name: 'Workshop' })).toBeInTheDocument();
      expect(within(nav).getByRole('link', { name: 'Nhẫn có sẵn' })).toBeInTheDocument();
    } else {
      expect(screen.getByRole('banner').querySelector('.main-topbar-brand')).toHaveAttribute('href', '/carrier');
    }
  });

  it('opens WorkshopOfferModal when clicking workshop offer badges in Div 2 and closes via close button or Escape', async () => {
    vi.spyOn(workshopApi, 'listWorkshopPackages').mockResolvedValue([
      {
        packageId: 7,
        name: 'Silverclay 2 phiên',
        description: 'Mô tả workshop',
        publicPrice: 500000,
        requiredSessionCount: 1,
        status: 'PUBLISHED',
      },
    ]);
    mockFetch({
      'GET /api/v1/promotions': json(200, {
        items: [
          {
            id: 'ws-v1',
            kind: 'VOUCHER',
            scope: 'WORKSHOP',
            name: 'Ưu đãi Workshop cuối tuần',
            code: 'MLWS2026',
            createdAt: '2026-11-01T00:00:00Z',
            discount: { kind: 'PERCENT', percentage: '20', maxDiscountAmount: '100000' },
            minimumEligibleAmount: '0',
            targets: { packageIds: ['7'] },
          },
        ],
      }),
    });

    renderHomePage();

    const trigger = await screen.findByRole('button', { name: /Bấm để xem chi tiết voucher & ưu đãi/i });
    fireEvent.click(trigger);

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(/Ưu đãi & Voucher: Silverclay 2 phiên/i)).toBeInTheDocument();
    expect(within(dialog).getByText('Ưu đãi Workshop cuối tuần')).toBeInTheDocument();
    expect(within(dialog).getByText(/Mã:\s*MLWS2026/i)).toBeInTheDocument();
    expect(within(dialog).getByRole('link', { name: /Mở Kho Voucher/i })).toHaveAttribute('href', '/promotions');

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(trigger);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.click(within(screen.getByRole('dialog')).getAllByRole('button', { name: 'Đóng' })[0]);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
