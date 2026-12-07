import React, { Suspense, lazy } from 'react';

const LazyRingCanvas3DInner = lazy(() => import('./RingCanvas3DInner'));

export default function RingCanvas3D(props) {
  const height = props.height || 460;
  return (
    <Suspense
      fallback={
        <div
          style={{
            height: `${height}px`,
            borderRadius: '12px',
            background: '#0f172a',
            color: '#94a3b8',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '0.9rem',
          }}
        >
          Đang khởi tạo mô hình 3D...
        </div>
      }
    >
      <LazyRingCanvas3DInner {...props} />
    </Suspense>
  );
}
