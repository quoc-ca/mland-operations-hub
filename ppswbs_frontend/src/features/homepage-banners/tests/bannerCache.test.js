import { beforeEach, describe, expect, it } from 'vitest';
import {
  BANNER_CACHE_KEY,
  BANNER_CACHE_TTL_MS,
  invalidateBannerCache,
  readBannerCache,
  shouldBypassBannerCache,
  writeBannerCache,
} from '../application/bannerCache';

describe('bannerCache', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('returns cache hit within 24h TTL and expires after 24h', () => {
    const now = 1_700_000_000_000;
    const payload = { hasPublished: true, publishedRevision: 2, slides: [{ slideKey: 's1' }] };
    writeBannerCache(payload, now);

    const hit = readBannerCache(now + BANNER_CACHE_TTL_MS - 1000);
    expect(hit.hit).toBe(true);
    expect(hit.payload.publishedRevision).toBe(2);

    const expired = readBannerCache(now + BANNER_CACHE_TTL_MS + 1);
    expect(expired.hit).toBe(false);
    expect(window.localStorage.getItem(BANNER_CACHE_KEY)).toBeNull();
  });

  it('invalidates cache and detects ?refreshBanner=1 bypass', () => {
    writeBannerCache({ hasPublished: true, publishedRevision: 1, slides: [] }, 1000);
    invalidateBannerCache();
    expect(readBannerCache(1001).hit).toBe(false);
    expect(shouldBypassBannerCache('?refreshBanner=1')).toBe(true);
    expect(shouldBypassBannerCache('?foo=bar')).toBe(false);
  });
});
