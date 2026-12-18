import React from 'react';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeSession, json, mockFetch, renderRoutes } from '../../../test/render';
import { ringDesignConfigurationRoutes } from '../routes';
import { GUIDELINE_STORAGE_KEY } from '../ui/Ring2dGuidelineTour';
import { GUIDELINE_3D_STORAGE_KEY } from '../ui/Ring3dGuidelineTour';

const testRoutes = [
  ...ringDesignConfigurationRoutes,
  { path: '/workshops', element: <div data-testid="mock-workshops-page">Workshops</div> },
];

const mockOptionsData = {
  packageReference: 'PKG-COUPLE-01',
  branchReference: 'BR-HCM-01',
  materials: [
    { reference: 'MAT-SILVER-925', name: 'Bạc 925', unitPrice: 300000, currency: 'VND', selectable: true },
  ],
  shapes: [
    { reference: 'SHP-ROUND', name: 'Tròn cổ điển', description: 'Classic', priceAdjustment: 0, selectable: true },
  ],
  components: [
    { reference: 'GEM-CZ', name: 'CZ Trắng 2mm', description: 'Đá tròn', unitPrice: 50000, maxQuantity: 10, selectable: true },
  ],
  attachments: [
    { reference: 'ATT-MILGRAIN', name: 'Viền bi Milgrain', description: 'Chạm viền bi', priceAdjustment: 100000, selectable: true },
  ],
};

function setupFetch() {
  mockFetch({
    'GET /api/v1/workshop-design-options': json(200, mockOptionsData),
  });
}

describe('2D Ring Design Guideline Tour & Tab Help Popover', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it('auto-opens 4-step guideline tour on first visit, walks all steps, and persists seen flag', async () => {
    setupFetch();
    const user = userEvent.setup();
    renderRoutes(testRoutes, {
      path: '/design/rings/blank?packageReference=PKG-COUPLE-01',
      session: fakeSession('signed-out'),
    });

    const tour = await screen.findByTestId('ring-2d-guideline-tour');
    expect(tour).toBeInTheDocument();
    expect(screen.getByTestId('ring-guide-step-intro')).toBeInTheDocument();

    await user.click(screen.getByTestId('ring-guide-next-btn'));
    expect(screen.getByTestId('ring-guide-step-views')).toBeInTheDocument();
    expect(screen.queryByTestId('ring-guide-demo-views')).not.toBeInTheDocument();

    await user.click(screen.getByTestId('ring-guide-next-btn'));
    expect(screen.getByTestId('ring-guide-step-dimensions')).toBeInTheDocument();
    expect(screen.queryByTestId('ring-guide-demo-dimensions')).not.toBeInTheDocument();

    await user.click(screen.getByTestId('ring-guide-next-btn'));
    expect(screen.getByTestId('ring-guide-step-drawer')).toBeInTheDocument();

    await user.click(screen.getByTestId('ring-guide-next-btn'));
    await waitFor(() => {
      expect(screen.queryByTestId('ring-2d-guideline-tour')).not.toBeInTheDocument();
    });
    expect(localStorage.getItem(GUIDELINE_STORAGE_KEY)).toBe('1');
  });

  it('does not auto-open when already seen, and re-opens from Div 0 guide button', async () => {
    localStorage.setItem(GUIDELINE_STORAGE_KEY, '1');
    setupFetch();
    const user = userEvent.setup();
    renderRoutes(testRoutes, {
      path: '/design/rings/blank?packageReference=PKG-COUPLE-01',
      session: fakeSession('signed-out'),
    });

    await screen.findByTestId('ring-configuration-page');
    expect(screen.queryByTestId('ring-2d-guideline-tour')).not.toBeInTheDocument();

    await user.click(screen.getByTestId('open-guideline-tour-btn'));
    expect(screen.getByTestId('ring-2d-guideline-tour')).toBeInTheDocument();

    await user.click(screen.getByTestId('ring-guide-skip-btn'));
    expect(screen.queryByTestId('ring-2d-guideline-tour')).not.toBeInTheDocument();
  });

  it('opens tab ? help popover and toggles sandboxed demo without marking draft dirty', async () => {
    localStorage.setItem(GUIDELINE_STORAGE_KEY, '1');
    setupFetch();
    const user = userEvent.setup();
    renderRoutes(testRoutes, {
      path: '/design/rings/blank?packageReference=PKG-COUPLE-01',
      session: fakeSession('signed-out'),
    });

    await screen.findByTestId('ring-configuration-page');
    await user.click(screen.getByTestId('ring-drawer-trigger'));
    await user.click(screen.getByTestId('ring-tab-gemstones'));

    const helpBtn = await screen.findByTestId('tab-help-btn-gemstones');
    await user.click(helpBtn);

    expect(screen.getByTestId('tab-help-popover-gemstones')).toBeInTheDocument();
    expect(screen.getByTestId('ring-guide-demo-gemstones')).toBeInTheDocument();
    expect(screen.queryByTestId('unsaved-badge')).not.toBeInTheDocument();
  });

  it('keeps guest temp-save silent (no banner or unsaved badge) and shows updated save button label', async () => {
    localStorage.setItem(GUIDELINE_STORAGE_KEY, '1');
    setupFetch();
    const user = userEvent.setup();
    renderRoutes(testRoutes, {
      path: '/design/rings/blank?packageReference=PKG-COUPLE-01',
      session: fakeSession('signed-out'),
    });

    await screen.findByTestId('ring-configuration-page');
    expect(screen.queryByTestId('save-and-go-history-btn')).not.toBeInTheDocument();
    expect(screen.getByTestId('save-and-evaluate-btn')).toHaveTextContent('Lưu & Thẩm định');
    expect(screen.getByTestId('undo-design-btn')).toBeInTheDocument();

    expect(screen.queryByTestId('guest-preview-banner')).not.toBeInTheDocument();
    expect(screen.queryByTestId('unsaved-badge')).not.toBeInTheDocument();

    await user.click(screen.getByTestId('open-size-guide-modal-btn'));
    expect(screen.getByTestId('size-guide-modal')).toBeInTheDocument();
  });
});

describe('3D Ring Design Guideline Tour, Layout Cleanup & Tab Help', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it('auto-opens 8-step 3D guideline tour, auto-expands each sidebar tab, and restores sections on close', async () => {
    setupFetch();
    const user = userEvent.setup();
    renderRoutes(testRoutes, {
      path: '/design/rings/configure-3d?packageReference=PKG-COUPLE-01',
      session: fakeSession('signed-out'),
    });

    await screen.findByTestId('ring-configuration-3d-page');
    expect(screen.getByTestId('back-3d-btn')).toBeInTheDocument();
    expect(screen.getByTestId('open-guideline-tour-3d-btn')).toBeInTheDocument();
    expect(screen.getByTestId('save-and-evaluate-3d-btn')).toHaveClass('ring-3d-save-btn-three-fifths');

    // Step 1: Intro
    expect(screen.getByTestId('ring-3d-guide-step-intro')).toBeInTheDocument();

    // Step 2: Viewport + Replay button
    await user.click(screen.getByTestId('ring-3d-guide-next-btn'));
    expect(screen.getByTestId('ring-3d-guide-step-viewport')).toBeInTheDocument();
    expect(screen.getByTestId('ring-3d-replay-demo-btn')).toBeInTheDocument();

    // Step 3: Material
    await user.click(screen.getByTestId('ring-3d-guide-next-btn'));
    expect(screen.getByTestId('ring-3d-guide-step-material')).toBeInTheDocument();
    expect(screen.getByTestId('toggle-section-material')).toHaveAttribute('aria-expanded', 'true');

    // Step 4: Profiles
    await user.click(screen.getByTestId('ring-3d-guide-next-btn'));
    expect(screen.getByTestId('ring-3d-guide-step-profiles')).toBeInTheDocument();
    expect(screen.getByTestId('toggle-section-profiles')).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByTestId('toggle-section-material')).toHaveAttribute('aria-expanded', 'false');

    // Step 5: Gemstones (was collapsed by default, auto-expands)
    await user.click(screen.getByTestId('ring-3d-guide-next-btn'));
    expect(screen.getByTestId('ring-3d-guide-step-gemstones')).toBeInTheDocument();
    expect(screen.getByTestId('toggle-section-gemstones')).toHaveAttribute('aria-expanded', 'true');

    // Skip closes tour, saves flag, and restores original openSections
    await user.click(screen.getByTestId('ring-3d-guide-skip-btn'));
    await waitFor(() => {
      expect(screen.queryByTestId('ring-3d-guideline-tour')).not.toBeInTheDocument();
    });
    expect(localStorage.getItem(GUIDELINE_3D_STORAGE_KEY)).toBe('1');
    expect(screen.getByTestId('toggle-section-gemstones')).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByTestId('toggle-section-material')).toHaveAttribute('aria-expanded', 'true');
  });

  it('keeps 3D guest temp-save silent (no guest hint or unsaved tag) and opens ? help popover without toggling collapse', async () => {
    localStorage.setItem(GUIDELINE_3D_STORAGE_KEY, '1');
    setupFetch();
    const user = userEvent.setup();
    renderRoutes(testRoutes, {
      path: '/design/rings/configure-3d?packageReference=PKG-COUPLE-01',
      session: fakeSession('signed-out'),
    });

    await screen.findByTestId('ring-configuration-3d-page');
    expect(screen.queryByTestId('ring-3d-guideline-tour')).not.toBeInTheDocument();

    // Mutate ring size and verify neither guest-hint-3d nor unsaved-badge-3d is displayed
    await user.click(screen.getByTestId('ring-size-increase-3d'));
    expect(screen.queryByTestId('guest-hint-3d')).not.toBeInTheDocument();
    expect(screen.queryByTestId('unsaved-badge-3d')).not.toBeInTheDocument();

    const helpBtn = screen.getByTestId('tab-help-btn-3d_material');
    await user.click(helpBtn);
    expect(screen.getByTestId('tab-help-popover-3d_material')).toBeInTheDocument();
    expect(screen.getByTestId('toggle-section-material')).toHaveAttribute('aria-expanded', 'true');
  });
});
