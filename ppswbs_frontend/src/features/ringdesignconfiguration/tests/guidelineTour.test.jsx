import React from 'react';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeSession, json, mockFetch, renderRoutes } from '../../../test/render';
import { ringDesignConfigurationRoutes } from '../routes';
import { GUIDELINE_STORAGE_KEY } from '../ui/Ring2dGuidelineTour';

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
  mockFetch([
    {
      match: /\/api\/v1\/workshop-ring-design\/packages\/PKG-COUPLE-01\/options/,
      respond: () => json(mockOptionsData),
    },
  ]);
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

  it('allows dismissing guest login notice and shows updated history button label', async () => {
    localStorage.setItem(GUIDELINE_STORAGE_KEY, '1');
    setupFetch();
    const user = userEvent.setup();
    renderRoutes(testRoutes, {
      path: '/design/rings/blank?packageReference=PKG-COUPLE-01',
      session: fakeSession('signed-out'),
    });

    await screen.findByTestId('ring-configuration-page');
    expect(screen.getByTestId('save-and-go-history-btn')).toHaveTextContent('Lưu & Xem lịch sử');

    const guestBanner = screen.getByTestId('guest-preview-banner');
    expect(guestBanner).toBeInTheDocument();
    await user.click(screen.getByTestId('dismiss-guest-banner-btn'));
    expect(screen.queryByTestId('guest-preview-banner')).not.toBeInTheDocument();

    await user.click(screen.getByTestId('open-size-guide-modal-btn'));
    expect(screen.getByTestId('size-guide-modal')).toBeInTheDocument();
  });
});
