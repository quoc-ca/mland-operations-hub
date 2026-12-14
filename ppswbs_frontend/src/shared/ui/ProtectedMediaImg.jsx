import React, { useEffect, useState } from 'react';
import { useHttp } from '../api/useHttp';

function AuthFetchedMediaImg({ src, fallbackSrc, alt = '', ...props }) {
  const http = useHttp();
  const [resolved, setResolved] = useState({ src: null, objectUrl: null, failed: false });

  useEffect(() => {
    if (!src) return undefined;
    let active = true;
    let objectUrl = null;
    http(src, { method: 'GET', responseType: 'blob', auth: true })
      .then((res) => {
        if (!active) return;
        const blob = res?.blob || res;
        if (blob instanceof Blob) {
          objectUrl = URL.createObjectURL(blob);
          setResolved({ src, objectUrl, failed: false });
        } else {
          setResolved({ src, objectUrl: null, failed: true });
        }
      })
      .catch(() => {
        if (active) setResolved({ src, objectUrl: null, failed: true });
      });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [http, src]);

  let finalSrc;
  if (resolved.src === src && resolved.objectUrl) {
    finalSrc = resolved.objectUrl;
  } else if (resolved.src === src && resolved.failed && fallbackSrc) {
    finalSrc = fallbackSrc;
  }

  return <img {...props} src={finalSrc} alt={alt} />;
}

/**
 * Renders an image URL that may require Bearer authentication (e.g. `/api/v1/workshop-designs/media/{id}`
 * or non-public `/api/v1/reviews/.../media/{id}`), while passing through `data:`, `blob:`, and `https:` URLs
 * for dual-read compatibility.
 */
export default function ProtectedMediaImg({ src, fallbackSrc, alt = '', ...props }) {
  const needsAuthFetch = typeof src === 'string' && src.startsWith('/api/');
  if (needsAuthFetch) {
    return <AuthFetchedMediaImg src={src} fallbackSrc={fallbackSrc} alt={alt} {...props} />;
  }
  return <img {...props} src={src} alt={alt} />;
}
