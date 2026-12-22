import React, { useEffect, useRef, useState } from 'react';
import { useLanguage, useT } from '../../../../shared/i18n/I18nProvider';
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
  onEngravingTransform,
  onDragBlockedChange,
  captureSnapshotRef,
  demoControllerRef,
  fallbackImageUrl = null,
  height = 460,
}) {
  const { language } = useLanguage();
  const lang = language === 'en' ? 'en' : 'vi';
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
      if (!active) {
        try {
          window.screen?.orientation?.unlock?.();
        } catch {
          // Ignore orientation unlock errors
        }
      }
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
        try {
          window.screen?.orientation?.unlock?.();
        } catch {
          // Ignore
        }
        await document.exitFullscreen();
      } else if (el.requestFullscreen) {
        await el.requestFullscreen();
        try {
          await window.screen?.orientation?.lock?.('landscape');
        } catch {
          // Orientation lock is only supported on some mobile browsers
        }
      } else {
        setIsFullscreen((prev) => {
          const next = !prev;
          setTimeout(() => managerRef.current?.handleResize(), 50);
          return next;
        });
      }
    } catch {
      setIsFullscreen((prev) => {
        const next = !prev;
        setTimeout(() => managerRef.current?.handleResize(), 50);
        return next;
      });
    }
  };

  const callbacksRef = useRef({
    onSelectGemstone,
    onSelectEngraving,
    onGemstoneMove,
    onEngravingMove,
    onEngravingTransform,
    onDragBlockedChange,
  });

  useEffect(() => {
    callbacksRef.current = {
      onSelectGemstone,
      onSelectEngraving,
      onGemstoneMove,
      onEngravingMove,
      onEngravingTransform,
      onDragBlockedChange,
    };
  }, [onSelectGemstone, onSelectEngraving, onGemstoneMove, onEngravingMove, onEngravingTransform, onDragBlockedChange]);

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
          onEngravingTransform: (id, isCustom, patch) => callbacksRef.current.onEngravingTransform?.(id, isCustom, patch),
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
      if (demoControllerRef) {
        demoControllerRef.current = {
          play: (onComplete) => managerRef.current?.playOrbitDemo(onComplete),
          stop: () => managerRef.current?.stopOrbitDemo({ reset: true }),
          focusTheta: (theta) => managerRef.current?.focusCameraOnTheta(theta),
        };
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
          {(() => {
            const count = config?.sectors?.length || config?.sectorCount || 1;
            return lang === 'en' && count === 1
              ? '3D Ring Model (1 sector)'
              : t('threed.canvasFallback', { count });
          })()}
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
          className="ring-3d-canvas-action-btn"
          data-testid="fullscreen-3d-btn"
        >
          <span className="material-symbols-outlined" aria-hidden="true" style={{ fontSize: '1rem' }}>
            {isFullscreen ? 'fullscreen_exit' : 'fullscreen'}
          </span>
          <span>{isFullscreen ? (t('threed.canvasExitFullscreen') || 'Thu nhỏ') : (t('threed.canvasFullscreen') || 'Toàn màn hình')}</span>
        </button>
      </div>
    </div>
  );
}
