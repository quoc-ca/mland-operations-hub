import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './app/App';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

// Tải sẵn các chunk nạp động, để deploy mới không làm hỏng tab đang mở.
function preloadLazyChunks() {
  import('./features/ringdesignconfiguration/ui/threed/RingCanvas3DInner').catch(() => {});
  import('@zxing/browser').catch(() => {});
}

if (document.readyState === 'complete') preloadLazyChunks();
else window.addEventListener('load', preloadLazyChunks, { once: true });
