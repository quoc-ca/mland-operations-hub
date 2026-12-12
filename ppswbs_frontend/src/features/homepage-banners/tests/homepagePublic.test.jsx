import React from 'react';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { AuthProvider } from '../../../shared/auth/AuthProvider';
import { I18nProvider } from '../../../shared/i18n/I18nProvider';
import { fakeSession } from '../../../test/render';
import { BannerCarousel } from '../ui/BannerCarousel';
import { HomepageSplashGate } from '../ui/HomepageSplashGate';
import { useHomepageBanners, SPLASH_TIMEOUT_MS } from '../application/useHomepageBanners';
import { writeBannerCache, BANNER_CACHE_KEY } from '../application/bannerCache';

const mockGetPublic = vi.fn();
const mockApi = {
  getPublicHomepageBanners: mockGetPublic,
};

vi.mock('../api/useBannerApi', () => ({
  useBannerApi: () => mockApi,
}));

function HookHarness({ search = '', viewportTier = 'laptop' }) {
  const state = useHomepageBanners({ search, viewportTier });
  return (
    <div>
      <HomepageSplashGate phase={state.splashPhase} />
      <div data-testid="source">{state.source}</div>
      <div data-testid="count">{state.slides.length}</div>
      <button type="button" onClick={state.handleImageError}>
        trigger-img-err
      </button>
    </div>
  );
}

describe('HomepageSplashGate, BannerCarousel & useHomepageBanners', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('hides arrows and dots when 1 published slide is active, and shows them for 2+ slides', () => {
    const oneSlide = [
      {
        slideKey: 's1',
        primaryImageUrl: '/api/v1/homepage-banners/media/1',
        scrimOpacity: 30,
        layoutMode: 'SHARED',
        gridConfig: {
          shared: {
            rows: 2,
            cols: 2,
            regions: [{ blockType: 'HEADING', rowStart: 1, rowEnd: 1, colStart: 1, colEnd: 2 }],
          },
        },
        content: {
          heading: { vi: 'Một slide', en: 'One slide', fontSizePx: 32, colorHex: '#FFFFFF', align: 'left' },
          ctaGroup: {
            align: 'left',
            fontSizePx: 16,
            buttons: [
              { labelVi: 'Xem', labelEn: 'View', targetType: 'PAGE', targetRef: 'WORKSHOPS', available: true },
              { labelVi: 'Ẩn', labelEn: 'Dead', targetType: 'PRODUCT', targetRef: 'gone', available: false },
            ],
          },
        },
      },
    ];

    const { rerender } = render(
      <MemoryRouter>
        <I18nProvider initialLanguage="vi">
          <BannerCarousel source="published" publishedSlides={oneSlide} fallbackSlides={[]} />
        </I18nProvider>
      </MemoryRouter>,
    );

    expect(screen.queryByRole('button', { name: 'Previous slide' })).not.toBeInTheDocument();
    expect(screen.getByText('Một slide')).toBeInTheDocument();

    rerender(
      <MemoryRouter>
        <I18nProvider initialLanguage="vi">
          <BannerCarousel
            source="published"
            publishedSlides={[...oneSlide, { ...oneSlide[0], slideKey: 's2' }]}
            fallbackSlides={[]}
          />
        </I18nProvider>
      </MemoryRouter>,
    );

    expect(screen.getByRole('button', { name: 'Previous slide' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next slide' })).toBeInTheDocument();
  });

  it('skips splash immediately on valid 24h cache hit and recovers on image error', async () => {
    writeBannerCache({
      hasPublished: true,
      publishedRevision: 4,
      slides: [{ slideKey: 'cached-1', primaryImageUrl: '/img/1.jpg', scrimOpacity: 20, layoutMode: 'SHARED', gridConfig: {}, content: {} }],
    });

    mockGetPublic.mockResolvedValue({ hasPublished: false, publishedRevision: 4, slides: [] });

    render(
      <MemoryRouter>
        <I18nProvider initialLanguage="vi">
          <AuthProvider source={fakeSession('signed-out')}>
            <HookHarness />
          </AuthProvider>
        </I18nProvider>
      </MemoryRouter>,
    );

    expect(screen.queryByTestId('homepage-splash-gate')).not.toBeInTheDocument();
    expect(screen.getByTestId('source')).toHaveTextContent('published');
    expect(screen.getByTestId('count')).toHaveTextContent('1');
    expect(mockGetPublic).not.toHaveBeenCalled();

    await act(async () => {
      fireEvent.click(screen.getByText('trigger-img-err'));
    });

    expect(window.localStorage.getItem(BANNER_CACHE_KEY)).toBeNull();
    expect(screen.getByTestId('source')).toHaveTextContent('fallback');
  });

  it('falls back to 3 static slides when API exceeds 5s splash timeout', async () => {
    vi.useFakeTimers();
    mockGetPublic.mockImplementation(() => new Promise(() => {}));

    render(
      <MemoryRouter>
        <I18nProvider initialLanguage="vi">
          <AuthProvider source={fakeSession('signed-out')}>
            <HookHarness />
          </AuthProvider>
        </I18nProvider>
      </MemoryRouter>,
    );

    expect(screen.getByTestId('homepage-splash-gate')).toBeInTheDocument();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(SPLASH_TIMEOUT_MS + 50);
    });

    expect(screen.getByTestId('source')).toHaveTextContent('fallback');
  });
});
