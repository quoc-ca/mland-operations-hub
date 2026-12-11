import React, { useEffect, useRef, useState } from 'react';
import { useT } from '../../../../shared/i18n/I18nProvider';
import { useHttp } from '../../../../shared/api/useHttp';
import ProtectedMediaImg from '../../../../shared/ui/ProtectedMediaImg';
import { messages } from '../../messages';
import { RingSceneManager3d } from '../../engine3d/RingSceneManager3d';

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('Failed to read media blob'));
    reader.readAsDataURL(blob);
  });
}

function isWebGLSupported() {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(window.WebGLRenderingContext && (canvas.getContext('webgl2') || canvas.getContext('webgl')));
  } catch {
    return false;
  }
}

export default function RingCanvas3DInner({
  config,
  readOnly = false,
  selectedGemstoneId = null,
  selectedEngravingKey = null,
  selectedSectorIndices = [0],
  onSelectGemstone,
  onSelectEngraving,
  onGemstoneMove,
  onEngravingMove,
  onDragBlockedChange,
  captureSnapshotRef,
  fallbackImageUrl = null,
  height = 460,
}) {
  const t = useT(messages);
  const request = useHttp();
  const wrapperRef = useRef(null);
  const containerRef = useRef(null);
  const managerRef = useRef(null);
  const [webglError, setWebglError] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const onFsChange = () => {
      const active = document.fullscreenElement === wrapperRef.current;
      setIsFullscreen(active);
      setTimeout(() => managerRef.current?.handleResize(), 50);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    const el = wrapperRef.current;
    if (!el) return;
    try {
      if (document.fullscreenElement === el) {
        await document.exitFullscreen();
      } else if (el.requestFullscreen) {
        await el.requestFullscreen();
      } else {
        setIsFullscreen((prev) => !prev);
      }
    } catch {
      setIsFullscreen((prev) => !prev);
    }
  };

  const callbacksRef = useRef({
    onSelectGemstone,
    onSelectEngraving,
    onGemstoneMove,
    onEngravingMove,
    onDragBlockedChange,
  });

  useEffect(() => {
    callbacksRef.current = {
      onSelectGemstone,
      onSelectEngraving,
      onGemstoneMove,
      onEngravingMove,
      onDragBlockedChange,
    };
  }, [onSelectGemstone, onSelectEngraving, onGemstoneMove, onEngravingMove, onDragBlockedChange]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !isWebGLSupported()) {
      setWebglError(true);
      return;
    }

    let manager = null;
    try {
      manager = new RingSceneManager3d(
        el,
        config,
        {
          onSelectGemstone: (id) => callbacksRef.current.onSelectGemstone?.(id),
          onSelectEngraving: (key) => callbacksRef.current.onSelectEngraving?.(key),
          onGemstoneMove: (id, theta, v) => callbacksRef.current.onGemstoneMove?.(id, theta, v),
          onEngravingMove: (id, isCustom, theta, v) => callbacksRef.current.onEngravingMove?.(id, isCustom, theta, v),
          onDragBlockedChange: (b) => callbacksRef.current.onDragBlockedChange?.(b),
        },
        {
          readOnly,
          resolveImageUrl: async (url) => {
            const res = await request(url, { method: 'GET', responseType: 'blob', auth: true });
            const blob = res?.blob || res;
            if (!(blob instanceof Blob)) return null;
            return blobToDataUrl(blob);
          },
        },
      );
      managerRef.current = manager;
      if (captureSnapshotRef) {
        captureSnapshotRef.current = () => managerRef.current?.captureSnapshotDataUrl() || null;
      }
      setWebglError(false);
    } catch (err) {
      console.error('WebGL initialization failed:', err);
      setWebglError(true);
    }

    return () => {
      if (captureSnapshotRef) captureSnapshotRef.current = null;
      manager?.dispose();
      managerRef.current = null;
    };
  }, [readOnly]);

  useEffect(() => {
    managerRef.current?.updateRing(config);
  }, [config]);

  useEffect(() => {
    managerRef.current?.setSelectedGemstone(selectedGemstoneId);
  }, [selectedGemstoneId]);

  useEffect(() => {
    managerRef.current?.setSelectedEngraving(selectedEngravingKey);
  }, [selectedEngravingKey]);

  useEffect(() => {
    managerRef.current?.setSelectedSectors(selectedSectorIndices);
  }, [selectedSectorIndices]);

  const resolvedHeight = typeof height === 'number' ? `${height}px` : height;
  const isFullFill = resolvedHeight === '100%';

  if (webglError) {
    return (
      <div
        data-testid="ring-canvas-3d-fallback"
        style={{
          height: resolvedHeight,
          borderRadius: isFullFill ? 0 : '12px',
          background: '#111318',
          color: '#e2e8f0',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '1.5rem',
          textAlign: 'center',
          border: '1px solid #334155',
        }}
      >
        {fallbackImageUrl ? (
          <ProtectedMediaImg
            src={fallbackImageUrl}
            alt="3D Ring Preview"
            style={{ maxWidth: '100%', maxHeight: '75%', borderRadius: '8px', objectFit: 'contain' }}
          />
        ) : (
          <div style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>💍</div>
        )}
        <p style={{ fontSize: '0.85rem', marginTop: '0.5rem', color: '#94a3b8' }}>
          {t('threed.canvasFallback', { count: config?.sectors?.length || config?.sectorCount || 1 })}
        </p>
      </div>
    );
  }

  return (
    <div
      ref={wrapperRef}
      style={
        isFullscreen
          ? {
              position: 'fixed',
              inset: 0,
              width: '100vw',
              height: '100vh',
              zIndex: 9999,
              background: '#111318',
              overflow: 'hidden',
            }
          : { position: 'relative', width: '100%', height: resolvedHeight, borderRadius: isFullFill ? 0 : '12px', overflow: 'hidden' }
      }
      data-testid="ring-canvas-3d-wrapper"
    >
      <div ref={containerRef} style={{ width: '100%', height: '100%' }} data-testid="ring-canvas-3d-webgl" />
      <div
        style={{
          position: 'absolute',
          top: '0.65rem',
          right: '0.65rem',
          display: 'flex',
          gap: '0.45rem',
        }}
      >
        <button
          type="button"
          onClick={toggleFullscreen}
          style={{
            padding: '0.35rem 0.7rem',
            borderRadius: '8px',
            border: '1px solid rgba(255,255,255,0.2)',
            background: 'rgba(15, 23, 42, 0.78)',
            color: '#f8fafc',
            fontSize: '0.78rem',
            fontWeight: 600,
            cursor: 'pointer',
          }}
          data-testid="fullscreen-3d-btn"
        >
          {isFullscreen ? (t('threed.canvasExitFullscreen') || 'Thu nhỏ') : (t('threed.canvasFullscreen') || 'Toàn màn hình')}
        </button>
        <button
          type="button"
          onClick={() => managerRef.current?.resetCamera()}
          style={{
            padding: '0.35rem 0.7rem',
            borderRadius: '8px',
            border: '1px solid rgba(255,255,255,0.2)',
            background: 'rgba(15, 23, 42, 0.78)',
            color: '#f8fafc',
            fontSize: '0.78rem',
            fontWeight: 600,
            cursor: 'pointer',
          }}
          data-testid="reset-3d-camera-btn"
        >
          {t('threed.canvasReset')}
        </button>
      </div>
      <div
        style={{
          position: 'absolute',
          bottom: '0.55rem',
          left: '0.65rem',
          padding: '0.25rem 0.6rem',
          borderRadius: '6px',
          background: 'rgba(15, 23, 42, 0.72)',
          color: '#cbd5e1',
          fontSize: '0.72rem',
          pointerEvents: 'none',
        }}
      >
        {readOnly
          ? t('threed.canvasHintReadOnly')
          : t('threed.canvasHintInteractive')}
      </div>
    </div>
  );
}
