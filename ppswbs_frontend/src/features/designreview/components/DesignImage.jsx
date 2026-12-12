import React, { useEffect, useState } from 'react';
import { useDesignReviewApi } from '../api/useDesignReviewApi';
import ProtectedMediaImg from '../../../shared/ui/ProtectedMediaImg';

export const FALLBACK_RING_PLACEHOLDER = 'data:image/svg+xml;utf8,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200">' +
  '<rect width="100%" height="100%" fill="#f8fafc" rx="8"/>' +
  '<circle cx="100" cy="100" r="50" fill="none" stroke="#94a3b8" stroke-width="12"/>' +
  '<polygon points="100,40 112,60 100,80 88,60" fill="#38bdf8"/>' +
  '<text x="100" y="170" text-anchor="middle" font-family="sans-serif" font-size="11" fill="#64748b">Ảnh tham khảo</text>' +
  '</svg>'
);

/**
 * A private design reference image. The endpoint needs the session token, which a plain <img src> cannot send, so the
 * bytes are fetched through the shared client and shown from an object URL that is released on unmount.
 */
export default function DesignImage({ image, style, ...props }) {
  const api = useDesignReviewApi();
  const reference = image?.imageReference;
  const directUrl = image?.imageUrl || image?.dataUrl || image?.previewUrl;
  const [loaded, setLoaded] = useState({ reference: null, url: null, failed: false });

  const isProtectedApiUrl = typeof directUrl === 'string' && directUrl.startsWith('/api/');

  useEffect(() => {
    if (directUrl || !reference) return undefined;
    let active = true;
    let objectUrl = null;
    api
      .getDesignImage(reference)
      .then(({ blob }) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setLoaded({ reference, url: objectUrl, failed: false });
      })
      .catch(() => {
        if (active) setLoaded({ reference, url: null, failed: true });
      });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [api, reference, directUrl]);

  if (isProtectedApiUrl) {
    return (
      <ProtectedMediaImg
        {...props}
        src={directUrl}
        fallbackSrc={FALLBACK_RING_PLACEHOLDER}
        style={style}
      />
    );
  }

  const current = loaded.reference === reference ? loaded : { url: null, failed: false };
  const resolvedSrc = directUrl || current.url || (current.failed ? FALLBACK_RING_PLACEHOLDER : undefined);

  return (
    <img
      {...props}
      src={resolvedSrc}
      onError={(e) => {
        if (e.target.src !== FALLBACK_RING_PLACEHOLDER) {
          e.target.src = FALLBACK_RING_PLACEHOLDER;
        }
      }}
      style={style}
    />
  );
}
