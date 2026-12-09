import React, { useEffect, useState } from 'react';
import { useHttp } from '../../../shared/api/useHttp';
import { fetchRingModelMediaBlob } from '../api/managerRingModelApi';

export function RingModelImage({ mediaId, alt = '', className = '' }) {
  const http = useHttp();
  const [objectUrl, setObjectUrl] = useState(null);

  useEffect(() => {
    if (!mediaId) {
      setObjectUrl(null);
      return undefined;
    }
    let active = true;
    let created = null;
    const controller = new AbortController();

    fetchRingModelMediaBlob(http, mediaId, { signal: controller.signal })
      .then((res) => {
        if (!active || !res?.blob) return;
        created = URL.createObjectURL(res.blob);
        setObjectUrl(created);
      })
      .catch(() => {
        if (active) setObjectUrl(null);
      });

    return () => {
      active = false;
      controller.abort();
      if (created) URL.revokeObjectURL(created);
    };
  }, [http, mediaId]);

  if (!mediaId || !objectUrl) return null;
  return <img src={objectUrl} alt={alt} className={className} />;
}
