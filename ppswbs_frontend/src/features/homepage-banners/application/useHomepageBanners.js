import { useCallback, useEffect, useRef, useState } from 'react';
import { useBannerApi } from '../api/useBannerApi';
import {
  invalidateBannerCache,
  readBannerCache,
  shouldBypassBannerCache,
  writeBannerCache,
} from './bannerCache';

export const SPLASH_TIMEOUT_MS = 5000;
export const CHECKMARK_HOLD_MS = 450;

function preloadImage(url, signal) {
  if (!url || typeof Image === 'undefined') {
    return Promise.resolve({ ok: true });
  }
  return new Promise((resolve) => {
    const img = new Image();
    let settled = false;
    const finish = (ok) => {
      if (settled) return;
      settled = true;
      resolve({ ok });
    };
    if (signal) {
      if (signal.aborted) {
        finish(false);
        return;
      }
      signal.addEventListener('abort', () => finish(false), { once: true });
    }
    img.onload = () => finish(true);
    img.onerror = () => finish(false);
    img.src = url;
  });
}

function slide1ImageUrl(slide, viewportTier) {
  if (!slide) return '';
  if (viewportTier === 'phone' && slide.phoneImageUrl) return slide.phoneImageUrl;
  return slide.primaryImageUrl || '';
}

export function useHomepageBanners({ search = '', viewportTier = 'laptop' } = {}) {
  const api = useBannerApi();
  const bypass = shouldBypassBannerCache(search);

  const initialCache = !bypass ? readBannerCache() : { hit: false, payload: null };
  const initialHasSlides = Boolean(
    initialCache.hit &&
      initialCache.payload?.hasPublished &&
      Array.isArray(initialCache.payload.slides) &&
      initialCache.payload.slides.length > 0,
  );

  const [state, setState] = useState(() => {
    if (initialCache.hit) {
      return {
        splashPhase: 'hidden',
        source: initialHasSlides ? 'published' : 'fallback',
        slides: initialHasSlides ? initialCache.payload.slides : [],
        publishedRevision: initialCache.payload?.publishedRevision || 0,
      };
    }
    return {
      splashPhase: 'loading',
      source: 'fallback',
      slides: [],
      publishedRevision: 0,
    };
  });

  const recoveryAttemptedRef = useRef(false);
  const timersRef = useRef([]);

  const clearTimers = () => {
    timersRef.current.forEach((id) => clearTimeout(id));
    timersRef.current = [];
  };

  const finishSplash = useCallback((nextSource, nextSlides, nextRevision) => {
    setState({
      splashPhase: 'checkmark',
      source: nextSource,
      slides: nextSlides,
      publishedRevision: nextRevision,
    });
    const t1 = setTimeout(() => {
      setState((prev) => ({ ...prev, splashPhase: 'hidden' }));
    }, CHECKMARK_HOLD_MS);
    timersRef.current.push(t1);
  }, []);

  useEffect(() => {
    if (initialCache.hit && !bypass) {
      return undefined;
    }

    let active = true;
    const controller = new AbortController();
    let payloadArrived = false;
    let arrivedPayload = null;
    let settled = false;

    setState((prev) => ({ ...prev, splashPhase: 'loading' }));

    const timeoutId = setTimeout(() => {
      if (!active || settled) return;
      settled = true;
      controller.abort();
      if (payloadArrived && arrivedPayload?.hasPublished && arrivedPayload.slides?.length > 0) {
        // Payload arrived within 5s; only Slide #1 image was slow -> reveal over scrim
        finishSplash('published', arrivedPayload.slides, arrivedPayload.publishedRevision || 0);
      } else {
        finishSplash('fallback', [], 0);
      }
    }, SPLASH_TIMEOUT_MS);
    timersRef.current.push(timeoutId);

    api
      .getPublicHomepageBanners({ signal: controller.signal })
      .then(async (res) => {
        if (!active || settled) return;
        payloadArrived = true;
        arrivedPayload = res;

        const hasPublished = Boolean(res?.hasPublished && Array.isArray(res.slides) && res.slides.length > 0);
        if (!hasPublished) {
          settled = true;
          clearTimeout(timeoutId);
          writeBannerCache({ hasPublished: false, publishedRevision: res?.publishedRevision || 0, slides: [] });
          finishSplash('fallback', [], 0);
          return;
        }

        const firstImgUrl = slide1ImageUrl(res.slides[0], viewportTier);
        const imgResult = await preloadImage(firstImgUrl, controller.signal);
        if (!active || settled) return;

        settled = true;
        clearTimeout(timeoutId);

        if (!imgResult.ok) {
          invalidateBannerCache();
          finishSplash('fallback', [], 0);
          return;
        }

        writeBannerCache(res);
        finishSplash('published', res.slides, res.publishedRevision || 0);
      })
      .catch(() => {
        if (!active || settled) return;
        settled = true;
        clearTimeout(timeoutId);
        invalidateBannerCache();
        finishSplash('fallback', [], 0);
      });

    return () => {
      active = false;
      controller.abort();
      clearTimers();
    };
  }, [api, bypass, finishSplash]);

  const handleImageError = useCallback(async () => {
    invalidateBannerCache();
    if (recoveryAttemptedRef.current) {
      setState((prev) => ({ ...prev, source: 'fallback', slides: [] }));
      return;
    }
    recoveryAttemptedRef.current = true;
    try {
      const fresh = await api.getPublicHomepageBanners();
      if (fresh?.hasPublished && Array.isArray(fresh.slides) && fresh.slides.length > 0) {
        writeBannerCache(fresh);
        setState((prev) => ({
          ...prev,
          source: 'published',
          slides: fresh.slides,
          publishedRevision: fresh.publishedRevision || 0,
        }));
      } else {
        setState((prev) => ({ ...prev, source: 'fallback', slides: [] }));
      }
    } catch {
      setState((prev) => ({ ...prev, source: 'fallback', slides: [] }));
    }
  }, [api]);

  return {
    splashPhase: state.splashPhase,
    source: state.source,
    slides: state.slides,
    publishedRevision: state.publishedRevision,
    handleImageError,
  };
}
