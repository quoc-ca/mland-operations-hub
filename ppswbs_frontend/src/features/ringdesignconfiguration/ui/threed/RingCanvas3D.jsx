import React, { Suspense, lazy } from 'react';
import { useT } from '../../../../shared/i18n/I18nProvider';
import { messages } from '../../messages';

const LazyRingCanvas3DInner = lazy(() => import('./RingCanvas3DInner'));

export default function RingCanvas3D(props) {
  const t = useT(messages);
  const rawHeight = props.height ?? 460;
  const resolvedHeight = typeof rawHeight === 'number' ? `${rawHeight}px` : rawHeight;
  const isFullFill = resolvedHeight === '100%';
  return (
    <Suspense
      fallback={
        <div
          style={{
            height: resolvedHeight,
            borderRadius: isFullFill ? 0 : '12px',
            background: '#111318',
            color: '#94a3b8',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '0.9rem',
          }}
        >
          {t('threed.canvasLoading')}
        </div>
      }
    >
      <LazyRingCanvas3DInner {...props} />
    </Suspense>
  );
}
