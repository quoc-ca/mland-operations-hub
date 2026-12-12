import React, { useEffect, useState } from 'react';
import { useHttp } from '../../../shared/api/useHttp';
import { fetchRingModelMediaBlob } from '../api/managerRingModelApi';

const DEFAULT_STYLE = {
  width: 96,
  height: 96,
  objectFit: 'cover',
  borderRadius: 8,
  background: '#f1f5f9',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  color: '#64748b',
  fontSize: 12,
  flexShrink: 0,
};

export function RingModelImage({ mediaId, alt = '', className = '', style = {} }) {
  const http = useHttp();
  const [objectUrl, setObjectUrl] = useState(null);
  const [loading, setLoading] = useState(Boolean(mediaId));
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!mediaId) {
      setObjectUrl(null);
      setLoading(false);
      setFailed(false);
      return undefined;
    }
    let active = true;
    let created = null;
    const controller = new AbortController();
    setLoading(true);
    setFailed(false);

    fetchRingModelMediaBlob(http, mediaId, { signal: controller.signal })
      .then((res) => {
        if (!active || !res?.blob) return;
        created = URL.createObjectURL(res.blob);
        setObjectUrl(created);
        setLoading(false);
      })
      .catch((err) => {
        if (err?.name === 'AbortError') return;
        if (active) {
          setObjectUrl(null);
          setLoading(false);
          setFailed(true);
        }
      });

    return () => {
      active = false;
      controller.abort();
      if (created) URL.revokeObjectURL(created);
    };
  }, [http, mediaId]);

  const mergedStyle = { ...DEFAULT_STYLE, ...style };

  if (!mediaId) {
    return (
      <div className={className} style={mergedStyle} data-testid="ring-model-image-placeholder">
        No image
      </div>
    );
  }

  if (loading) {
    return (
      <div className={className} style={mergedStyle} role="status" data-testid="ring-model-image-loading">
        ...
      </div>
    );
  }

  if (failed || !objectUrl) {
    return (
      <div className={className} style={mergedStyle} data-testid="ring-model-image-error">
        Unavailable
      </div>
    );
  }

  return <img src={objectUrl} alt={alt} className={className} style={{ ...mergedStyle, display: 'block' }} />;
}
