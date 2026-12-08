export const BANNER_CACHE_KEY = 'mland:homepage-banner:v1';
export const BANNER_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

export function shouldBypassBannerCache(search = '') {
  try {
    const params = new URLSearchParams(search || '');
    return params.get('refreshBanner') === '1';
  } catch {
    return false;
  }
}

export function readBannerCache(now = Date.now()) {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { hit: false, payload: null };
  }
  try {
    const raw = window.localStorage.getItem(BANNER_CACHE_KEY);
    if (!raw) return { hit: false, payload: null };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.savedAt !== 'number' || !parsed.payload) {
      window.localStorage.removeItem(BANNER_CACHE_KEY);
      return { hit: false, payload: null };
    }
    if (now - parsed.savedAt >= BANNER_CACHE_TTL_MS) {
      window.localStorage.removeItem(BANNER_CACHE_KEY);
      return { hit: false, payload: null };
    }
    return { hit: true, payload: parsed.payload };
  } catch {
    try {
      window.localStorage.removeItem(BANNER_CACHE_KEY);
    } catch {
      // ignore storage errors
    }
    return { hit: false, payload: null };
  }
}

export function writeBannerCache(payload, now = Date.now()) {
  if (typeof window === 'undefined' || !window.localStorage || !payload) return;
  try {
    window.localStorage.setItem(
      BANNER_CACHE_KEY,
      JSON.stringify({ savedAt: now, payload }),
    );
  } catch {
    // ignore quota errors
  }
}

export function invalidateBannerCache() {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(BANNER_CACHE_KEY);
  } catch {
    // ignore storage errors
  }
}
