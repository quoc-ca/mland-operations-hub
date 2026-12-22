import React, { useEffect, useState } from 'react';
import { useBannerApi } from '../api/useBannerApi';

/**
 * Loads an authenticated Manager preview image via Bearer fetch and revokes its
 * object URL cleanly on unmount or mediaId change.
 */
export function BannerMediaImage({ mediaId, alt = '', className = '' }) {
  const api = useBannerApi();
  const [objectUrl, setObjectUrl] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!mediaId) {
      setObjectUrl(null);
      setError(false);
      return undefined;
    }

    let active = true;
    let createdUrl = null;
    const controller = new AbortController();
    setError(false);

    api
      .fetchBannerMediaBlob(mediaId, { signal: controller.signal })
      .then((res) => {
        if (!active || !res?.blob) return;
        createdUrl = URL.createObjectURL(res.blob);
        setObjectUrl(createdUrl);
      })
      .catch((err) => {
        if (!active || err?.name === 'AbortError') return;
        setError(true);
      });

    return () => {
      active = false;
      controller.abort();
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [api, mediaId]);

  if (!mediaId || error || !objectUrl) {
    return null;
  }

  return <img src={objectUrl} alt={alt} className={className} />;
}
