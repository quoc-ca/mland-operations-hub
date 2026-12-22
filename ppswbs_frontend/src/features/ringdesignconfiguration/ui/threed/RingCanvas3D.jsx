import React, { Component, Suspense, lazy } from 'react';
import { useT } from '../../../../shared/i18n/I18nProvider';
import { sharedMessages } from '../../../../shared/ui/messages';
import { isChunkLoadError } from '../../../../app/RouteErrorFallback';
import { messages } from '../../messages';

const LazyRingCanvas3DInner = lazy(() => import('./RingCanvas3DInner'));

class RingCanvasErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return this.props.fallback(this.state.error);
    }
    return this.props.children;
  }
}

export default function RingCanvas3D(props) {
  const t = useT(messages);
  const tShared = useT(sharedMessages);
  const rawHeight = props.height ?? 460;
  const resolvedHeight = typeof rawHeight === 'number' ? `${rawHeight}px` : rawHeight;
  const isFullFill = resolvedHeight === '100%';
  const containerStyle = {
    height: resolvedHeight,
    borderRadius: isFullFill ? 0 : '12px',
    background: '#111318',
    color: '#94a3b8',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.75rem',
    padding: '1rem',
    textAlign: 'center',
    fontSize: '0.9rem',
  };
  const onReload = props.onReload ?? (() => window.location.reload());

  return (
    <RingCanvasErrorBoundary
      fallback={(error) => (
        <div role="alert" style={containerStyle}>
          <div style={{ color: '#f8fafc', fontWeight: 600 }}>
            {tShared('errorBoundary.canvas3dTitle')}
          </div>
          <div style={{ maxWidth: '380px', lineHeight: '1.45' }}>
            {tShared(isChunkLoadError(error) ? 'errorBoundary.chunkBody' : 'errorBoundary.body')}
          </div>
          <button
            type="button"
            className="button primary"
            onClick={onReload}
          >
            {tShared('errorBoundary.reload')}
          </button>
        </div>
      )}
    >
      <Suspense
        fallback={
          <div style={containerStyle}>
            {t('threed.canvasLoading')}
          </div>
        }
      >
        <LazyRingCanvas3DInner {...props} />
      </Suspense>
    </RingCanvasErrorBoundary>
  );
}
