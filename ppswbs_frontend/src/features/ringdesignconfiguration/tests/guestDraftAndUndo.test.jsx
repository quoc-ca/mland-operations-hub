import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { fakeSession, json, mockFetch, renderRoutes } from '../../../test/render';
import { useLanguage } from '../../../shared/i18n/I18nProvider';
import { signInAs } from '../../loyalty-promotion/tests/fixtures';
import { ringDesignConfigurationRoutes } from '../routes';
import DesignEvaluationPage from '../ui/DesignEvaluationPage';
import LaserEngravingImageCropper from '../ui/LaserEngravingImageCropper';
import { messages } from '../messages';
import { GUIDELINE_STORAGE_KEY } from '../ui/Ring2dGuidelineTour';
import { GUIDELINE_3D_STORAGE_KEY } from '../ui/Ring3dGuidelineTour';
import {
  buildTempDraftKey,
  clearLocalTempDraft,
  readLocalTempDraft,
  saveLocalTempDraft,
} from '../domain/localTempDraftStorage';

vi.mock('../ui/threed/RingCanvas3D', () => ({
  default: function MockRingCanvas3D({ config }) {
    return (
      <div data-testid="mock-ring-canvas-3d">
        <span>mat:{config?.materialReference}</span>
        <span>size:{config?.ringSize}</span>
      </div>
    );
  },
}));

const testRoutes = [
  ...ringDesignConfigurationRoutes,
  {
    path: '/login',
    element: <div data-testid="mock-login-page">Mock Login Page</div>,
  },
];

function LanguageSwitchBar() {
  const { setLanguage } = useLanguage();
  return (
    <div>
      <button type="button" onClick={() => setLanguage('en')}>switch-en</button>
      <button type="button" onClick={() => setLanguage('vi')}>switch-vi</button>
    </div>
  );
}

const open = (path, options) => renderRoutes(testRoutes, { path, ...options });

const mockOptionsData = {
  packageReference: 'PKG-COUPLE-01',
  branchReference: 'BR-HCM-01',
  materials: [
    {
      reference: 'MAT-SILVER-925',
      name: 'Bạc Ý 925',
      description: 'Bạc cao cấp',
      unitPrice: 200000,
      currency: 'VND',
      available: true,
      selectable: true,
    },
    {
      reference: 'MAT-COPPER',
      name: 'Đồng Đỏ / Đồng Thau',
      description: 'Đồng nguyên chất',
      unitPrice: 150000,
      currency: 'VND',
      available: true,
      selectable: true,
    },
  ],
  shapes: [
    {
      reference: 'SHP-CLASSIC-ROUND',
      name: 'Tròn cổ điển',
      description: 'Trơn mượt',
      priceAdjustment: 0,
      available: true,
      selectable: true,
    },
    {
      reference: 'SHP-TWISTED',
      name: 'Dáng xoắn vô cực',
      description: 'Dáng xoắn',
      priceAdjustment: 50000,
      available: true,
      selectable: true,
    },
  ],
  sizes: Array.from({ length: 24 }, (_, i) => String(i + 6)),
  components: [
    {
      reference: 'GEM-CZ-WHITE-2MM',
      name: 'Đá CZ Trắng 2mm',
      description: 'Đá CZ',
      unitPrice: 50000,
      maxQuantity: 5,
      available: true,
      selectable: true,
    },
  ],
  attachments: [
    {
      reference: 'ATT-BEAD-EDGE',
      name: 'Hạt viền Milgrain',
      description: 'Viền bi',
      unitPrice: 40000,
      available: true,
      selectable: true,
    },
  ],
  models: [
    {
      modelReference: 'MOD-CLASSIC-ROUND',
      name: 'Mẫu Nhẫn Cưới Classic',
      renderMode: '2D',
      materialReference: 'MAT-SILVER-925',
      shapeReference: 'SHP-CLASSIC-ROUND',
      estimatedPrice: 200000,
      difficultyScore: 2.0,
    },
    {
      modelReference: 'MOD-3D-CROWN',
      name: 'Nhẫn Vương Miện 3D',
      renderMode: '3D',
      materialReference: 'MAT-SILVER-925',
      shapeReference: 'SHP-CLASSIC-ROUND',
      sectorCount: 1,
      sectors: [
        { sectorIndex: 0, bandWidthMm: 3.5, thicknessMm: 1.8, profileShape: 'domed', surfaceTexture: 'polished' },
      ],
      gemstones3d: [],
      defaultAttachments: [],
      estimatedPrice: 450000,
      difficultyScore: 3.2,
    },
  ],
};

describe('Feature-012 Guest Temp Draft Persistence, Ctrl+Z Undo & Single Save Flow', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    window.localStorage.setItem(GUIDELINE_STORAGE_KEY, '1');
    window.localStorage.setItem(GUIDELINE_3D_STORAGE_KEY, '1');
    vi.restoreAllMocks();
  });

  afterEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  describe('localTempDraftStorage unit checks', () => {
    it('isolates keys by renderMode and modelRef, handles TTL expiry, and clears cleanly', () => {
      const key2dBlank = buildTempDraftKey({ renderMode: '2D', modelRef: null });
      const key3dModel = buildTempDraftKey({ renderMode: '3D', modelRef: 'MOD-3D-CROWN' });
      expect(key2dBlank).not.toBe(key3dModel);

      saveLocalTempDraft({ renderMode: '2D' }, { materialReference: 'MAT-COPPER', ringSize: '14' }, 1000);
      expect(readLocalTempDraft({ renderMode: '2D' }, 2000)?.draft.ringSize).toBe('14');
      expect(readLocalTempDraft({ renderMode: '3D' }, 2000)).toBeNull();

      // Expired after TTL
      expect(readLocalTempDraft({ renderMode: '2D' }, 1000 + 25 * 60 * 60 * 1000)).toBeNull();

      saveLocalTempDraft({ renderMode: '3D', modelRef: 'MOD-3D-CROWN' }, { materialReference: 'MAT-COPPER' }, 1000);
      clearLocalTempDraft({ renderMode: '3D', modelRef: 'MOD-3D-CROWN' });
      expect(readLocalTempDraft({ renderMode: '3D', modelRef: 'MOD-3D-CROWN' }, 1500)).toBeNull();
    });
  });

  describe('2D Configurator (RingConfigurationPage)', () => {
    it('renders only one Save & Evaluate button, supports Ctrl+Z & Undo button, and restores Guest draft after login', async () => {
      const user = userEvent.setup();
      mockFetch({
        'GET /api/v1/workshop-design-options': json(200, mockOptionsData),
      });

      const { router, unmount } = open('/design/rings/configure?mode=BLANK', {
        session: fakeSession('signed-out'),
      });

      expect(await screen.findByTestId('ring-configuration-page')).toBeInTheDocument();
      // Duplicate save-and-go-history button must NOT exist
      expect(screen.queryByTestId('save-and-go-history-btn')).not.toBeInTheDocument();
      expect(screen.getByTestId('save-and-evaluate-btn')).toBeInTheDocument();

      const undoBtn = screen.getByTestId('undo-design-btn');
      expect(undoBtn).toHaveAttribute('aria-disabled', 'true');

      // Change ring size via stepper (+1 from default 8 => 9) and select copper material
      await user.click(screen.getByTestId('ring-size-increase'));
      expect(screen.getByTestId('ring-size-input')).toHaveValue(9);

      await user.click(screen.getByTestId('ring-drawer-trigger'));
      await user.click(screen.getByTestId('ring-tab-materials'));
      await user.click(await screen.findByTestId('material-card-MAT-COPPER'));

      expect(screen.getByTestId('undo-design-btn')).toHaveAttribute('aria-disabled', 'false');

      // Ctrl+Z undoes material back to MAT-SILVER-925 while keeping ring size 9
      fireEvent.keyDown(window, { key: 'z', ctrlKey: true });
      await waitFor(() => {
        expect(screen.getByTestId('ring-size-input')).toHaveValue(9);
      });

      // Undo button click undoes size 9 back to default 8
      await user.click(screen.getByTestId('undo-design-btn'));
      await waitFor(() => {
        expect(screen.getByTestId('ring-size-input')).toHaveValue(8);
      });
      expect(screen.getByTestId('undo-design-btn')).toHaveAttribute('aria-disabled', 'true');

      // Now verify discrete multi-step +1 increments undo 1 step at a time (8 -> 9 -> 10 -> 11, then undo -> 10 -> 9 -> 8)
      await user.click(screen.getByTestId('ring-size-increase'));
      await user.click(screen.getByTestId('ring-size-increase'));
      await user.click(screen.getByTestId('ring-size-increase'));
      expect(screen.getByTestId('ring-size-input')).toHaveValue(11);

      fireEvent.keyDown(window, { key: 'z', ctrlKey: true });
      await waitFor(() => expect(screen.getByTestId('ring-size-input')).toHaveValue(10));
      fireEvent.keyDown(window, { key: 'z', ctrlKey: true });
      await waitFor(() => expect(screen.getByTestId('ring-size-input')).toHaveValue(9));
      fireEvent.keyDown(window, { key: 'z', ctrlKey: true });
      await waitFor(() => expect(screen.getByTestId('ring-size-input')).toHaveValue(8));

      // Configure again (8 -> 10) before logging in as Guest
      await user.click(screen.getByTestId('ring-size-increase'));
      await user.click(screen.getByTestId('ring-size-increase'));
      expect(screen.getByTestId('ring-size-input')).toHaveValue(10);
      await user.click(await screen.findByTestId('material-card-MAT-COPPER'));

      // Verify Ctrl+Z inside a text input does NOT intercept typing undo
      await user.click(screen.getByTestId('back-to-tab-menu-btn'));
      await waitFor(() => {
        expect(screen.getByTestId('ring-tab-menu-drawer').closest('.ring-tab-menu-backdrop')).toHaveClass('is-open');
      });
      await user.click(screen.getByTestId('ring-tab-engraving'));
      await user.click(await screen.findByTestId('engraving-toggle'));
      const engInput = await screen.findByTestId('engraving-input');
      await user.type(engInput, 'MLAND');
      fireEvent.keyDown(engInput, { key: 'z', ctrlKey: true });
      expect(screen.getByTestId('ring-size-input')).toHaveValue(10);

      // Click Save & Evaluate as Guest -> redirects to /login with draft stored
      await user.click(screen.getByTestId('save-and-evaluate-btn'));
      await waitFor(() => {
        expect(router.state.location.pathname).toBe('/login');
      });

      const storedAfterRedirect = readLocalTempDraft({ renderMode: '2D', modelRef: null });
      expect(storedAfterRedirect?.draft?.ringSize).toBe('10');
      expect(storedAfterRedirect?.draft?.materialReference).toBe('MAT-COPPER');
      expect(storedAfterRedirect?.draft?.engraving?.text).toBe('MLAND');
      unmount();

      // Now user signs in and returns to the 2D configurator
      signInAs('MEMBER');
      mockFetch({
        'GET /api/v1/accounts/me/profile': json(200, {
          role: 'MEMBER',
          fullName: 'Test Member',
          emailVerified: true,
        }),
        'GET /api/v1/workshop-design-options': json(200, mockOptionsData),
        'POST /api/v1/workshop-designs': json(201, {
          designId: 'DSG-RESTORED-2D',
          designVersion: 1,
          status: 'DRAFT',
        }),
        'POST /api/v1/workshop-designs/DSG-RESTORED-2D/versions': json(200, {
          designId: 'DSG-RESTORED-2D',
          designVersion: 2,
          status: 'VALIDATED',
        }),
        'GET /api/v1/workshop-packages': json(200, []),
        'GET /api/v1/workshop-designs/DSG-RESTORED-2D': json(200, {
          designId: 'DSG-RESTORED-2D',
          designVersion: 2,
          status: 'VALIDATED',
          evaluation: { difficultyScore: 2.5, estimatedPrice: 350000, rulesVersion: 'v1.0' },
          componentSnapshot: {
            materialReference: 'MAT-COPPER',
            shapeReference: 'SHP-CLASSIC-ROUND',
            ringSize: '10',
            thicknessMm: 1.8,
            bandWidthMm: 3.5,
            components: [],
            attachments: [],
            engraving: { enabled: true, text: 'MLAND' },
          },
        }),
        'GET /api/v1/workshop-designs': json(200, []),
        'GET /api/v1/members/me/design-requests': json(200, []),
      });

      const returnSession = open('/design/rings/configure?mode=BLANK', {
        session: fakeSession('signed-in'),
      });

      expect(await screen.findByTestId('temp-draft-restored-banner')).toBeInTheDocument();
      expect(screen.getByTestId('ring-size-input')).toHaveValue(10);

      // Save & Evaluate now succeeds, clears temporary draft, and shows Saved navigation on evaluation page
      await user.click(screen.getByTestId('save-and-evaluate-btn'));

      await waitFor(() => {
        expect(returnSession.router.state.location.pathname).toBe('/design/rings/DSG-RESTORED-2D');
      });
      expect(readLocalTempDraft({ renderMode: '2D', modelRef: null })).toBeNull();

      // Evaluation page shows saved banner, bottom Saved Designs CTA, and top Back-to-list CTA to /my/designs
      expect(await screen.findByTestId('eval-just-saved-banner')).toBeInTheDocument();
      expect(screen.getByTestId('view-saved-designs-btn')).toBeInTheDocument();
      const topBackBtn = screen.getByTestId('eval-back-to-list-btn');
      expect(topBackBtn).toBeInTheDocument();
      await user.click(topBackBtn);
      await waitFor(() => {
        expect(returnSession.router.state.location.pathname).toBe('/my/designs');
      });
    }, 15000);
  });

  describe('3D Configurator (RingConfiguration3DPage)', () => {
    it('supports Ctrl+Z undo in 3D Studio and restores Guest 3D model edits after login without overwriting', async () => {
      const user = userEvent.setup();
      mockFetch({
        'GET /api/v1/workshop-design-options': json(200, mockOptionsData),
      });

      const { router, unmount } = open('/design/rings/configure-3d?mode=MODEL&modelRef=MOD-3D-CROWN', {
        session: fakeSession('signed-out'),
      });

      expect(await screen.findByTestId('ring-configuration-3d-page')).toBeInTheDocument();
      expect(screen.getByTestId('mock-ring-canvas-3d')).toHaveTextContent('mat:MAT-SILVER-925');
      expect(screen.getByTestId('undo-design-3d-btn')).toHaveAttribute('aria-disabled', 'true');

      // Change material to Copper and ring size to 11
      await user.click(screen.getByTestId('mat-3d-MAT-COPPER'));
      await user.click(screen.getByTestId('ring-size-increase-3d'));
      expect(screen.getByTestId('mock-ring-canvas-3d')).toHaveTextContent('mat:MAT-COPPER');
      expect(screen.getByTestId('mock-ring-canvas-3d')).toHaveTextContent('size:11');
      expect(screen.getByTestId('undo-design-3d-btn')).toHaveAttribute('aria-disabled', 'false');

      // Ctrl+Z undoes ring size back to 10 while retaining MAT-COPPER
      fireEvent.keyDown(window, { key: 'z', ctrlKey: true });
      await waitFor(() => {
        expect(screen.getByTestId('mock-ring-canvas-3d')).toHaveTextContent('size:10');
      });
      expect(screen.getByTestId('mock-ring-canvas-3d')).toHaveTextContent('mat:MAT-COPPER');

      // Verify rapid 3D +1 increments (10 -> 11 -> 12) undo one step at a time (12 -> 11 -> 10)
      await user.click(screen.getByTestId('ring-size-increase-3d'));
      await user.click(screen.getByTestId('ring-size-increase-3d'));
      expect(screen.getByTestId('mock-ring-canvas-3d')).toHaveTextContent('size:12');
      fireEvent.keyDown(window, { key: 'z', ctrlKey: true });
      await waitFor(() => {
        expect(screen.getByTestId('mock-ring-canvas-3d')).toHaveTextContent('size:11');
      });
      fireEvent.keyDown(window, { key: 'z', ctrlKey: true });
      await waitFor(() => {
        expect(screen.getByTestId('mock-ring-canvas-3d')).toHaveTextContent('size:10');
      });

      // Set size to 13 and click Save & Evaluate as Guest
      await user.click(screen.getByTestId('ring-size-increase-3d'));
      await user.click(screen.getByTestId('ring-size-increase-3d'));
      await user.click(screen.getByTestId('ring-size-increase-3d'));
      expect(screen.getByTestId('mock-ring-canvas-3d')).toHaveTextContent('size:13');

      await user.click(screen.getByTestId('save-and-evaluate-3d-btn'));
      await waitFor(() => {
        expect(router.state.location.pathname).toBe('/login');
      });

      const stored3d = readLocalTempDraft({ renderMode: '3D', modelRef: 'MOD-3D-CROWN' });
      expect(stored3d?.draft?.materialReference).toBe('MAT-COPPER');
      expect(stored3d?.draft?.ringSize).toBe('13');
      unmount();

      // Return after sign-in -> must restore MAT-COPPER + size 13 and NOT overwrite with MOD-3D-CROWN's MAT-SILVER-925
      mockFetch({
        'GET /api/v1/workshop-design-options': json(200, mockOptionsData),
      });

      open('/design/rings/configure-3d?mode=MODEL&modelRef=MOD-3D-CROWN', {
        session: fakeSession('signed-in'),
      });

      expect(await screen.findByTestId('temp-draft-restored-3d-banner')).toBeInTheDocument();
      expect(screen.getByTestId('mock-ring-canvas-3d')).toHaveTextContent('mat:MAT-COPPER');
      expect(screen.getByTestId('mock-ring-canvas-3d')).toHaveTextContent('size:13');
    });
  });

  describe('EN Localization Purity', () => {
    it('renders English preset engraving labels and localizes 3D NO_MAPPED_PACKAGE fallback + currency in EN mode', async () => {
      mockFetch({
        'GET /api/v1/workshop-packages': json(200, []),
        'GET /api/v1/workshop-designs/DSG-EN-3D': json(200, {
          designId: 'DSG-EN-3D',
          packageReference: 'PKG-COUPLE-01',
          designVersion: 1,
          status: 'VALIDATED',
          evaluation: {
            difficultyLevel: 'HARD',
            difficultyScore: 6.5,
            estimatedPrice: 520000,
            recommendationCode: 'NO_MAPPED_PACKAGE',
            recommendationReason:
              'Mức độ khó này hiện chưa được gán gói workshop đang mở bán; vui lòng khám phá các gói workshop chung.',
            materialDisclosure: 'Khối lượng ước tính vượt định mức 3g.',
            rulesVersion: 'v1.0',
          },
          componentSnapshot: {
            renderMode: '3D',
            materialReference: 'MAT-SILVER-925',
            ringSize: '12',
            sectorCount: 1,
            sectors: [{ sectorIndex: 0, bandWidthMm: 3.5, thicknessMm: 1.8, profileShape: 'domed', surfaceTexture: 'polished' }],
            components: [],
            attachments: [],
            engraving: { enabled: true, items: [{ id: 'e1', content: 'LOVE', placement: 'INNER_BAND' }] },
          },
        }),
      });

      renderRoutes(
        [
          {
            path: '/workshops/:packageReference/design/:designId',
            element: (
              <>
                <LanguageSwitchBar />
                <LaserEngravingImageCropper customImages={[]} onChangeCustomImages={() => {}} t={messages.en} />
                <DesignEvaluationPage />
              </>
            ),
          },
        ],
        { path: '/workshops/PKG-COUPLE-01/design/DSG-EN-3D', session: fakeSession('signed-in') }
      );

      expect(await screen.findByTestId('design-evaluation-page')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'switch-en' }));

      expect(screen.getByTestId('preset-engraving-clover')).toHaveTextContent('Four-leaf clover');
      expect(screen.queryByText('Cỏ 4 lá')).not.toBeInTheDocument();
      expect(screen.getByText('3D Design (1 sector)')).toBeInTheDocument();
      expect(screen.queryByText('3D Design (1 sectors)')).not.toBeInTheDocument();
      expect(screen.getByTestId('recommended-workshop-reason')).not.toHaveTextContent('Mức độ khó');
      expect(screen.getByTestId('recommended-workshop-note')).not.toHaveTextContent('Ghi chú:');
      expect(screen.queryByText('(+80.000 đ)')).not.toBeInTheDocument();
    });
  });
});
