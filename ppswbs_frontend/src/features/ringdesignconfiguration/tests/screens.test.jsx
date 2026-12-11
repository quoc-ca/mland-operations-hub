import React from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fakeSession, json, mockFetch, renderRoutes } from '../../../test/render';
import { signInAs } from '../../loyalty-promotion/tests/fixtures';
import { ringDesignConfigurationRoutes } from '../routes';
import { I18nProvider } from '../../../shared/i18n/I18nProvider';
import RingPreview from '../ui/RingPreview';

const testRoutes = [
  ...ringDesignConfigurationRoutes,
  {
    path: '/workshops',
    element: <div data-testid="mock-workshops-page">Mock Workshops Page</div>,
  },
  {
    path: '/workshops/booking',
    element: <div data-testid="mock-booking-page">Mock Booking Page</div>,
  },
  {
    path: '/design-requests/new',
    element: <div data-testid="mock-design-requests-page">Mock Design Requests Page</div>,
  },
];

const open = (path, options) => renderRoutes(testRoutes, { path, ...options });

describe('Feature-012 Workshop Ring Design Configuration Screens', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  const mockOptionsData = {
    packageReference: 'PKG-COUPLE-01',
    branchReference: 'BR-HCM-01',
    materials: [
      {
        reference: 'MAT-SILVER-925',
        name: 'Bạc Ý 925',
        description: 'Bạc cao cấp chuẩn 92.5% sáng bóng',
        unitPrice: 200000,
        currency: 'VND',
        available: true,
      },
      {
        reference: 'MAT-COPPER',
        name: 'Đồng Đỏ / Đồng Thau',
        description: 'Đồng nguyên chất vintage',
        unitPrice: 150000,
        currency: 'VND',
        available: true,
      },
      {
        reference: 'MAT-STAINLESS-STEEL',
        name: 'Thép Không Gỉ 316L',
        description: 'Thép y tế 316L siêu bền',
        unitPrice: 180000,
        currency: 'VND',
        available: true,
      },
    ],
    shapes: [
      {
        reference: 'SHP-CLASSIC-ROUND',
        name: 'Tròn cổ điển',
        description: 'Dáng nhẫn tròn trơn mượt mà',
        priceAdjustment: 0,
        available: true,
      },
      {
        reference: 'SHP-TWISTED',
        name: 'Dáng xoắn vô cực',
        description: 'Dáng xoắn biểu tượng tình yêu vĩnh cửu',
        priceAdjustment: 50000,
        available: true,
      },
    ],
    sizes: Array.from({ length: 24 }, (_, i) => String(i + 6)),
    components: [
      {
        reference: 'GEM-CZ-WHITE-2MM',
        name: 'Đá CZ Trắng 2mm',
        description: 'Đá nhân tạo lấp lánh giác cắt kim cương',
        unitPrice: 50000,
        maxQuantity: 5,
        available: true,
      },
    ],
    attachments: [
      {
        reference: 'ATT-BEAD-EDGE',
        name: 'Hạt viền Milgrain',
        description: 'Chạm viền bi cổ điển vintage',
        unitPrice: 40000,
        available: true,
      },
    ],
    models: [
      {
        modelReference: 'MOD-CLASSIC-ROUND',
        name: 'Mẫu Nhẫn Cưới Classic',
        description: 'Thiết kế tinh giản, sang trọng vượt thời gian',
        materialReference: 'MAT-SILVER-925',
        shapeReference: 'SHP-CLASSIC-ROUND',
        estimatedPrice: 200000,
        difficultyScore: 2.0,
      },
      {
        modelReference: 'MOD-TWIST-DUO',
        name: 'Mẫu Nhẫn Xoắn Đôi',
        description: 'Điểm nhấn tạo nét uyển chuyển độc đáo',
        materialReference: 'MAT-GOLD-14K',
        shapeReference: 'SHP-TWISTED',
        estimatedPrice: 1650000,
        difficultyScore: 3.5,
      },
    ],
  };

  describe('RingDesignEntryPage (/workshops/:packageReference/design)', () => {
    it('renders disclaimer banner and starting choices', async () => {
      open('/workshops/PKG-COUPLE-01/design', { session: fakeSession('signed-out') });

      expect(await screen.findByTestId('ring-design-entry-page')).toBeInTheDocument();
      expect(screen.getByText(/Thiết kế nhẫn áp dụng cho buổi chế tác Workshop/)).toBeInTheDocument();
      expect(screen.getByText('Mẫu gợi ý theo gói')).toBeInTheDocument();
      expect(screen.getByText('Tự thiết kế từ phôi trắng')).toBeInTheDocument();
    });

    it('navigates to model catalogue when selecting model choice', async () => {
      const user = userEvent.setup();
      const { router } = open('/workshops/PKG-COUPLE-01/design', { session: fakeSession('signed-out') });

      const selectModelBtn = screen.getByRole('button', { name: 'Chọn mẫu này' });
      await user.click(selectModelBtn);

      expect(router.state.location.pathname).toBe('/workshops/PKG-COUPLE-01/design/models');
    });

    it('navigates to blank configurator when selecting blank choice', async () => {
      const user = userEvent.setup();
      const { router } = open('/workshops/PKG-COUPLE-01/design', { session: fakeSession('signed-out') });

      const startBlankBtn = screen.getByRole('button', { name: 'Bắt đầu cấu hình' });
      await user.click(startBlankBtn);

      expect(router.state.location.pathname).toBe('/workshops/PKG-COUPLE-01/design/configure');
      expect(router.state.location.search).toBe('?mode=BLANK');
    });
  });

  describe('RingModelSelectionPage (/workshops/:packageReference/design/models)', () => {
    it('loads and displays catalogue models', async () => {
      mockFetch({
        'GET /api/v1/workshop-design-options': json(200, mockOptionsData),
      });

      open('/workshops/PKG-COUPLE-01/design/models', { session: fakeSession('signed-out') });

      expect(await screen.findByText('Mẫu Nhẫn Cưới Classic')).toBeInTheDocument();
      expect(screen.getByText('Mẫu Nhẫn Xoắn Đôi')).toBeInTheDocument();
      expect(screen.getAllByText('2.0')[0]).toBeInTheDocument();
      expect(screen.getAllByText(/Dễ/i)[0]).toBeInTheDocument();
    });

    it('navigates to configurator with selected model reference on card click', async () => {
      const user = userEvent.setup();
      mockFetch({
        'GET /api/v1/workshop-design-options': json(200, mockOptionsData),
      });

      const { router } = open('/workshops/PKG-COUPLE-01/design/models', { session: fakeSession('signed-out') });

      const modelCard = await screen.findByText('Mẫu Nhẫn Cưới Classic');
      await user.click(modelCard);

      expect(router.state.location.pathname).toBe('/workshops/PKG-COUPLE-01/design/configure');
      expect(router.state.location.search).toContain('mode=MODEL');
      expect(router.state.location.search).toContain('modelRef=MOD-CLASSIC-ROUND');
    });
  });

  describe('RingConfigurationPage (/workshops/:packageReference/design/configure)', () => {
    it('renders 2D SVG preview and interactive control fields', async () => {
      mockFetch({
        'GET /api/v1/workshop-design-options': json(200, mockOptionsData),
      });

      open('/workshops/PKG-COUPLE-01/design/configure?mode=BLANK', { session: fakeSession('signed-out') });

      expect(await screen.findByTestId('ring-configuration-page')).toBeInTheDocument();
      expect(screen.getByTestId('ring-preview-container')).toBeInTheDocument();
      expect(screen.getByTestId('ring-side-view-card')).toBeInTheDocument();
      expect(screen.getByTestId('ring-size-input')).toBeInTheDocument();
      expect(screen.getByTestId('thickness-slider')).toBeInTheDocument();
      expect(screen.getByTestId('bandwidth-slider')).toBeInTheDocument();

      const user = userEvent.setup();
      await user.click(screen.getByTestId('ring-drawer-trigger'));
      expect(screen.getByTestId('ring-tab-menu-drawer').closest('.ring-tab-menu-backdrop')).toHaveClass('is-open');

      await user.click(screen.getByTestId('ring-tab-materials'));
      expect(await screen.findByTestId('material-card-MAT-SILVER-925')).toBeInTheDocument();
      expect(screen.getByTestId('material-card-MAT-COPPER')).toBeInTheDocument();
      expect(screen.getByTestId('material-card-MAT-STAINLESS-STEEL')).toBeInTheDocument();
      expect(screen.queryByTestId('material-card-MAT-GOLD-14K')).not.toBeInTheDocument();

      await user.click(screen.getByTestId('back-to-tab-menu-btn'));
      await waitFor(() => {
        expect(screen.getByTestId('ring-tab-menu-drawer').closest('.ring-tab-menu-backdrop')).toHaveClass('is-open');
      });

      await user.click(screen.getByTestId('ring-tab-shapes'));
      expect(await screen.findByTestId('shape-card-SHP-CLASSIC-ROUND')).toBeInTheDocument();

      await user.click(screen.getByTestId('close-tab-drawer-btn'));
      expect(screen.getByTestId('ring-tab-drawer')).not.toHaveClass('is-open');
    });

    it('redirects unauthenticated guest to login when clicking save and evaluate', async () => {
      const user = userEvent.setup();
      mockFetch({
        'GET /api/v1/workshop-design-options': json(200, mockOptionsData),
      });

      const { router } = open('/workshops/PKG-COUPLE-01/design/configure?mode=BLANK', {
        session: fakeSession('signed-out'),
      });

      expect(await screen.findByTestId('ring-configuration-page')).toBeInTheDocument();
      const saveBtn = screen.getByTestId('save-and-evaluate-btn');
      await user.click(saveBtn);

      await waitFor(() => {
        expect(router.state.location.pathname).toBe('/login');
      });
    });

    it('updates size, toggles engraving, and executes create and save commands for signed-in member', async () => {
      const user = userEvent.setup();

      mockFetch({
        'GET /api/v1/workshop-design-options': json(200, mockOptionsData),
        'POST /api/v1/workshop-designs': json(201, {
          designId: 'DSG-NEW-456',
          designVersion: 1,
          status: 'DRAFT',
        }),
        'POST /api/v1/workshop-designs/DSG-NEW-456/versions': json(200, {
          designId: 'DSG-NEW-456',
          designVersion: 2,
          status: 'DRAFT',
        }),
      });

      const { router } = open('/workshops/PKG-COUPLE-01/design/configure?mode=BLANK', {
        session: fakeSession('signed-in'),
      });

      expect(await screen.findByTestId('ring-configuration-page')).toBeInTheDocument();

      // Update ring size to 12 via number input
      const sizeInput = screen.getByTestId('ring-size-input');
      await user.clear(sizeInput);
      await user.type(sizeInput, '12');

      // Switch to Engraving tab and toggle engraving
      await user.click(screen.getByTestId('ring-drawer-trigger'));
      await user.click(screen.getByTestId('ring-tab-engraving'));
      const engravingToggle = await screen.findByTestId('engraving-toggle');
      await user.click(engravingToggle);

      const engravingInput = await screen.findByTestId('engraving-input');
      await user.type(engravingInput, 'Love Forever');

      // Click Save & Evaluate
      const saveBtn = screen.getByTestId('save-and-evaluate-btn');
      await user.click(saveBtn);

      await waitFor(() => {
        expect(router.state.location.pathname).toBe('/workshops/PKG-COUPLE-01/design/DSG-NEW-456');
      });
    });

    it('shows surface texture warning when outer engraving is selected on a textured shape', async () => {
      mockFetch({
        'GET /api/v1/workshop-design-options': json(200, mockOptionsData),
      });

      const user = userEvent.setup();
      open('/workshops/PKG-COUPLE-01/design/configure?mode=BLANK', {
        session: fakeSession('signed-out'),
      });

      expect(await screen.findByTestId('ring-configuration-page')).toBeInTheDocument();

      // Switch to Band Shape tab and select Twisted shape (SHP-TWISTED)
      await user.click(screen.getByTestId('ring-drawer-trigger'));
      await user.click(screen.getByTestId('ring-tab-shapes'));
      const twistedShape = await screen.findByTestId('shape-card-SHP-TWISTED');
      await user.click(twistedShape);

      // Switch to Engraving tab and enable engraving
      await user.click(screen.getByTestId('back-to-tab-menu-btn'));
      await waitFor(() => {
        expect(screen.getByTestId('ring-tab-menu-drawer').closest('.ring-tab-menu-backdrop')).toHaveClass('is-open');
      });
      await user.click(screen.getByTestId('ring-tab-engraving'));
      const engravingToggle = await screen.findByTestId('engraving-toggle');
      await user.click(engravingToggle);

      // Select OUTER_BAND
      const outerBtn = await screen.findByTestId('placement-outer');
      const innerBtn = screen.getByTestId('placement-inner');
      expect(outerBtn).toHaveClass('ring-placement-pill');
      expect(innerBtn).toHaveClass('ring-placement-pill');
      await user.click(outerBtn);
      expect(outerBtn).toHaveClass('selected');

      // Surface texture warning must be visible
      expect(await screen.findByTestId('surface-texture-warning')).toBeInTheDocument();
      expect(screen.getByTestId('surface-texture-warning')).toHaveTextContent(/kết cấu bề mặt gồ ghề/);
    });

    it('allows adding multiple engraving items and custom image cropper', async () => {
      mockFetch({
        'GET /api/v1/workshop-design-options': json(200, mockOptionsData),
      });

      const user = userEvent.setup();
      open('/workshops/PKG-COUPLE-01/design/configure?mode=BLANK', {
        session: fakeSession('signed-out'),
      });

      expect(await screen.findByTestId('ring-configuration-page')).toBeInTheDocument();

      // Switch to Engraving tab and enable engraving
      await user.click(screen.getByTestId('ring-drawer-trigger'));
      await user.click(screen.getByTestId('ring-tab-engraving'));
      const engravingToggle = await screen.findByTestId('engraving-toggle');
      await user.click(engravingToggle);

      // Add a second item
      const addBtn = await screen.findByTestId('add-engraving-item-btn');
      await user.click(addBtn);

      expect(screen.getByTestId('engraving-item-0')).toBeInTheDocument();
      expect(screen.getByTestId('engraving-item-1')).toBeInTheDocument();

      // Switch to Laser tab for custom image cropper
      await user.click(screen.getByTestId('back-to-tab-menu-btn'));
      await waitFor(() => {
        expect(screen.getByTestId('ring-tab-menu-drawer').closest('.ring-tab-menu-backdrop')).toHaveClass('is-open');
      });
      await user.click(screen.getByTestId('ring-tab-laser'));
      expect(await screen.findByTestId('upload-engraving-image-btn')).toBeInTheDocument();
    });
  });

  describe('DesignEvaluationPage (/workshops/:packageReference/design/:designId)', () => {
    const mockDesignData = {
      designId: 'DSG-EVAL-789',
      packageReference: 'PKG-COUPLE-01',
      designVersion: 2,
      status: 'VALIDATED',
      evaluation: {
        status: 'VALIDATED',
        difficultyScore: 3.5,
        estimatedPrice: 350000,
        rulesVersion: 'v1.0',
        message: 'Thiết kế đạt chuẩn gia công tại workshop.',
      },
      componentSnapshot: {
        packageReference: 'PKG-COUPLE-01',
        materialReference: 'MAT-SILVER-925',
        shapeReference: 'SHP-CLASSIC-ROUND',
        ringSize: '12',
        components: [{ reference: 'GEM-CZ-WHITE-2MM', quantity: 1, placement: 'CENTER' }],
        attachments: [],
        engraving: { enabled: true, text: 'Love Forever', placement: 'INNER_BAND' },
      },
    };

    it('shows login requirement when guest visits evaluation page', async () => {
      open('/workshops/PKG-COUPLE-01/design/DSG-EVAL-789', { session: fakeSession('signed-out') });
      expect(await screen.findByText('Vui lòng đăng nhập để xem thông tin mẫu thiết kế đã lưu.')).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Đăng nhập' })).toBeInTheDocument();
    });

    it('renders evaluation status, estimated price, and difficulty score', async () => {
      mockFetch({
        'GET /api/v1/workshop-designs/DSG-EVAL-789': json(200, mockDesignData),
      });

      open('/workshops/PKG-COUPLE-01/design/DSG-EVAL-789', { session: fakeSession('signed-in') });

      expect(await screen.findByTestId('design-evaluation-page')).toBeInTheDocument();
      expect(screen.getByText(/Mã thiết kế:/)).toBeInTheDocument();
      expect(screen.getByText('DSG-EVAL-789')).toBeInTheDocument();
      expect(screen.getByText('350.000 ₫')).toBeInTheDocument();
      expect(screen.getByText('3.5')).toBeInTheDocument();
      expect(screen.getByTestId('difficulty-badge')).toHaveTextContent('Trung bình');
      expect(screen.getByTestId('difficulty-note')).toHaveTextContent('Trung bình');
      expect(screen.getByTestId('proceed-booking-btn')).toBeInTheDocument();
    });

    it('renders very hard difficulty score (> 9.0) with warning advice', async () => {
      const veryHardData = {
        ...mockDesignData,
        evaluation: {
          ...mockDesignData.evaluation,
          difficultyScore: '9.4',
        },
      };
      mockFetch({
        'GET /api/v1/workshop-designs/DSG-EVAL-789': json(200, veryHardData),
      });

      open('/workshops/PKG-COUPLE-01/design/DSG-EVAL-789', { session: fakeSession('signed-in') });

      expect(await screen.findByTestId('design-evaluation-page')).toBeInTheDocument();
      expect(screen.getByText('9.4')).toBeInTheDocument();
      expect(screen.getByTestId('difficulty-badge')).toHaveTextContent('Rất khó');
      expect(screen.getByTestId('difficulty-note')).toHaveTextContent('Khuyến cáo người dùng đổi lại mẫu thiết kế');
      expect(screen.getByTestId('difficulty-very-hard-warning')).toBeInTheDocument();
    });

    it('navigates to workshops page when clicking proceed to booking', async () => {
      const user = userEvent.setup();
      mockFetch({
        'GET /api/v1/workshop-designs/DSG-EVAL-789': json(200, mockDesignData),
      });

      const { router } = open('/workshops/PKG-COUPLE-01/design/DSG-EVAL-789', {
        session: fakeSession('signed-in'),
      });

      const proceedBtn = await screen.findByTestId('proceed-booking-btn');
      await user.click(proceedBtn);

      expect(router.state.location.pathname).toBe('/workshops');
    });

    it('navigates to custom design request workspace with designReference when clicking request custom order', async () => {
      const user = userEvent.setup();
      mockFetch({
        'GET /api/v1/workshop-designs/DSG-EVAL-789': json(200, mockDesignData),
      });

      const { router } = open('/workshops/PKG-COUPLE-01/design/DSG-EVAL-789', {
        session: fakeSession('signed-in'),
      });

      const requestCustomBtn = await screen.findByTestId('request-custom-order-btn');
      expect(requestCustomBtn).toHaveTextContent(/Yêu cầu chế tác theo mẫu này/);
      await user.click(requestCustomBtn);

      expect(router.state.location.pathname).toBe('/design-requests/new');
      expect(router.state.location.search).toBe('?designReference=DSG-EVAL-789');
    });

    it('archives design when user confirms archive action', async () => {
      const user = userEvent.setup();
      vi.spyOn(window, 'confirm').mockImplementation(() => true);

      mockFetch({
        'GET /api/v1/workshop-designs/DSG-EVAL-789': json(200, mockDesignData),
        'POST /api/v1/workshop-designs/DSG-EVAL-789/archive': json(200, {
          ...mockDesignData,
          status: 'ARCHIVED',
        }),
      });

      open('/workshops/PKG-COUPLE-01/design/DSG-EVAL-789', { session: fakeSession('signed-in') });

      const archiveBtn = await screen.findByTestId('archive-design-btn');
      await user.click(archiveBtn);
      const confirmBtn = await screen.findByTestId('confirm-archive-btn');
      await user.click(confirmBtn);

      expect(await screen.findByText('Đã lưu trữ')).toBeInTheDocument();
    });
  });

  describe('BranchCompatibilityPage (/workshops/:packageReference/design/recovery)', () => {
    it('displays incompatibility notice, reason, and recovery actions', async () => {
      open(
        '/workshops/PKG-COUPLE-01/design/recovery?packageReference=PKG-COUPLE-01&designId=DSG-REC-01&reason=Thieu+may+khac+laser',
        { session: fakeSession('signed-out') }
      );

      expect(await screen.findByTestId('branch-compatibility-page')).toBeInTheDocument();
      expect(screen.getByText(/Chi nhánh workshop bạn vừa chọn chưa hỗ trợ/)).toBeInTheDocument();
      expect(screen.getByText('Thieu may khac laser')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Điều chỉnh thiết kế/ })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Chọn chi nhánh khác/ })).toBeInTheDocument();
    });
  });

  describe('MemberDesignHistoryPage (/my/designs)', () => {
    it('requires session when signed out', async () => {
      open('/my/designs', { session: fakeSession('signed-out') });

      expect(await screen.findByText('Bạn cần đăng nhập để tiếp tục.')).toBeInTheDocument();
    });

    it('displays saved designs list when signed in as member', async () => {
      signInAs('MEMBER');
      mockFetch({
        'GET /api/v1/accounts/me/profile': json(200, { role: 'MEMBER' }),
        'GET /api/v1/workshop-designs': json(200, [
          {
            designId: 'DSG-DEMO-MEMBER-01',
            packageReference: 'PKG-COUPLE-01',
            status: 'DRAFT',
            designVersion: 1,
            estimatedPrice: '250000.00',
            difficultyScore: 2.0,
            componentSnapshot: {
              materialReference: 'MAT-SILVER-925',
              shapeReference: 'SHP-CLASSIC-ROUND',
              ringSize: '8',
              components: [],
            },
            updatedAt: '2026-11-14T10:00:00Z',
          },
        ]),
      });

      open('/my/designs', { session: fakeSession('signed-in') });

      expect(await screen.findByTestId('member-design-history-page')).toBeInTheDocument();
      expect(await screen.findByText('DSG-DEMO-MEMBER-01')).toBeInTheDocument();
      expect(screen.getByText('250.000 ₫')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Xem chi tiết →' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Chỉnh sửa' })).toBeInTheDocument();
      expect(screen.getByTestId('delete-design-btn-DSG-DEMO-MEMBER-01')).toBeInTheDocument();
    });

    it('shows confirmation popup with warning when delete button is clicked and soft deletes on confirm', async () => {
      signInAs('MEMBER');
      const user = userEvent.setup();
      let archivedDesignId = null;

      mockFetch({
        'GET /api/v1/accounts/me/profile': json(200, { role: 'MEMBER' }),
        'GET /api/v1/workshop-designs': json(200, [
          {
            designId: 'DSG-TO-DELETE-01',
            packageReference: 'PKG-COUPLE-01',
            status: 'DRAFT',
            designVersion: 1,
            estimatedPrice: '300000.00',
            difficultyScore: 1.5,
            componentSnapshot: {
              materialReference: 'MAT-SILVER-925',
              shapeReference: 'SHP-CLASSIC-ROUND',
              ringSize: '9',
              components: [],
            },
            updatedAt: '2026-11-14T10:00:00Z',
          },
        ]),
        'POST /api/v1/workshop-designs/DSG-TO-DELETE-01/archive': (req) => {
          archivedDesignId = 'DSG-TO-DELETE-01';
          return json(200, {
            designId: 'DSG-TO-DELETE-01',
            status: 'ARCHIVED',
            designVersion: 1,
          });
        },
      });

      open('/my/designs', { session: fakeSession('signed-in') });

      const deleteBtn = await screen.findByTestId('delete-design-btn-DSG-TO-DELETE-01');
      expect(deleteBtn).toBeInTheDocument();

      // Click delete button
      await user.click(deleteBtn);

      // Warning modal dialog should be displayed
      const modal = await screen.findByTestId('delete-confirm-modal');
      expect(modal).toBeInTheDocument();
      expect(screen.getByText(/Cảnh báo: Mẫu thiết kế DSG-TO-DELETE-01 của bạn sẽ bị xóa vĩnh viễn/)).toBeInTheDocument();

      // Confirm delete
      const confirmBtn = screen.getByTestId('confirm-delete-btn');
      await user.click(confirmBtn);

      // Verify archive API was called and item is removed from view
      expect(archivedDesignId).toBe('DSG-TO-DELETE-01');
      await waitFor(() => {
        expect(screen.queryByTestId('design-item-DSG-TO-DELETE-01')).not.toBeInTheDocument();
      });
    });

    it('paginates workshop designs list with 5 items per page', async () => {
      signInAs('MEMBER');
      const user = userEvent.setup();
      const mockItems = Array.from({ length: 12 }, (_, i) => ({
        designId: `DSG-PAGE-${i + 1}`,
        packageReference: 'PKG-COUPLE-01',
        status: 'DRAFT',
        designVersion: 1,
        estimatedPrice: '200000.00',
        difficultyScore: 1.0,
        componentSnapshot: {
          materialReference: 'MAT-SILVER-925',
          shapeReference: 'SHP-CLASSIC-ROUND',
          ringSize: '8',
          components: [],
        },
        updatedAt: '2026-11-14T10:00:00Z',
      }));

      mockFetch({
        'GET /api/v1/accounts/me/profile': json(200, { role: 'MEMBER' }),
        'GET /api/v1/workshop-designs': json(200, mockItems),
      });

      open('/my/designs', { session: fakeSession('signed-in') });

      // Page 1 should show first 5 items (DSG-PAGE-1 to DSG-PAGE-5)
      expect(await screen.findByText('DSG-PAGE-1')).toBeInTheDocument();
      expect(screen.getByText('DSG-PAGE-5')).toBeInTheDocument();
      expect(screen.queryByText('DSG-PAGE-6')).not.toBeInTheDocument();

      // Check pagination info
      expect(screen.getByTestId('workshop-pagination-info')).toHaveTextContent('Hiển thị 1–5 trên tổng số 12 mục');

      // Click Next
      const nextBtn = screen.getByTestId('workshop-pagination-next');
      await user.click(nextBtn);

      // Page 2 should show DSG-PAGE-6 to DSG-PAGE-10
      expect(await screen.findByText('DSG-PAGE-6')).toBeInTheDocument();
      expect(screen.getByText('DSG-PAGE-10')).toBeInTheDocument();
      expect(screen.queryByText('DSG-PAGE-1')).not.toBeInTheDocument();
      expect(screen.getByTestId('workshop-pagination-info')).toHaveTextContent('Hiển thị 6–10 trên tổng số 12 mục');
    });

    it('renders laser preview gallery on a single non-wrapping row with text-overflow ellipsis when contrast and sharpness are 100', () => {
      const mockModel = {
        material: { primary: '#D6D8DC' },
        shape: { name: 'Round' },
        customImages: [
          {
            id: 'img-1',
            placement: 'OUTER_BAND',
            contrast: 100,
            sharpness: 100,
            previewDataUrl: 'data:image/png;base64,mock1',
          },
          {
            id: 'img-2',
            placement: 'INNER_BAND',
            contrast: 100,
            sharpness: 100,
            previewDataUrl: 'data:image/png;base64,mock2',
          },
        ],
      };

      const { getByTestId } = render(
        <I18nProvider initialLanguage="vi">
          <RingPreview previewModel={mockModel} />
        </I18nProvider>
      );

      const gallery = getByTestId('laser-preview-gallery');
      expect(gallery).toBeInTheDocument();

      const flexContainer = gallery.querySelector('div[style*="display: flex"]');
      expect(flexContainer).toHaveStyle({ flexWrap: 'nowrap' });

      const item1 = getByTestId('laser-preview-item-img-1');
      const item2 = getByTestId('laser-preview-item-img-2');
      expect(item1).toHaveStyle({ maxWidth: '160px', flex: '0 0 160px' });
      expect(item2).toHaveStyle({ maxWidth: '160px', flex: '0 0 160px' });

      const caption1 = item1.querySelector('span[title]');
      expect(caption1).toHaveStyle({ textOverflow: 'ellipsis', whiteSpace: 'nowrap' });
      expect(caption1.title).toBe('Mặt ngoài (+100k) · C:100 S:100');

      const caption2 = item2.querySelector('span[title]');
      expect(caption2).toHaveStyle({ textOverflow: 'ellipsis', whiteSpace: 'nowrap' });
      expect(caption2.title).toBe('Mặt trong (+100k) · C:100 S:100');
    });
  });
});
