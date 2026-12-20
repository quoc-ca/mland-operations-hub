import React, { useId } from 'react';
import ProtectedMediaImg from '../../../shared/ui/ProtectedMediaImg';
import { MATERIAL_PALETTES } from '../domain/designPreview';

const GEM_COLOR_MAP = {
  RUBY: '#E11D48',
  SAPPHIRE: '#2563EB',
  EMERALD: '#10B981',
  AMETHYST: '#9333EA',
  DIAMOND: '#F8FAFC',
  CZ: '#E2E8F0',
  QUARTZ: '#F9A8D4',
  CITRINE: '#F59E0B',
  PEARL: '#FEF3C7',
};

function resolveGemColor(comp) {
  const ref = String(comp?.stoneType || comp?.gemstoneReference || comp?.componentReference || comp?.color || '').toUpperCase();
  const match = Object.keys(GEM_COLOR_MAP).find(key => ref.includes(key));
  return match ? GEM_COLOR_MAP[match] : '#F8FAFC';
}

function Ring2dFrontViewSvg({ snapshot, width, height, alt }) {
  const gradId = useId().replace(/:/g, '');
  const palette = MATERIAL_PALETTES[snapshot?.materialReference] || MATERIAL_PALETTES['MAT-SILVER-925'];
  const components = Array.isArray(snapshot?.components) ? snapshot.components : [];
  const gems = [];
  components.forEach((comp) => {
    const qty = Math.min(Math.max(Number(comp?.quantity) || 1, 1), 12);
    const color = resolveGemColor(comp);
    for (let i = 0; i < qty && gems.length < 12; i += 1) {
      gems.push(color);
    }
  });

  const cx = 32;
  const cy = 26;
  const radius = 15;
  const strokeWidth = Math.max(4, Math.min(6, Number(snapshot?.thicknessMm) ? Number(snapshot.thicknessMm) * 2.4 : 4.8));

  return (
    <div
      style={{
        width: `${width}px`,
        height: `${height}px`,
        borderRadius: '8px',
        border: '1px solid #e2e8f0',
        background: '#f8fafc',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        pointerEvents: 'none',
        userSelect: 'none',
      }}
      aria-label={alt || '2D ring preview'}
    >
      <svg
        width={Math.min(width, 64)}
        height={Math.min(height, 48)}
        viewBox="0 0 64 48"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`ringThumb-${gradId}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={palette.highlight} />
            <stop offset="40%" stopColor={palette.primary} />
            <stop offset="82%" stopColor={palette.shadow} />
            <stop offset="100%" stopColor={palette.highlight} />
          </linearGradient>
        </defs>
        <circle
          cx={cx}
          cy={cy}
          r={radius}
          fill="none"
          stroke={palette.shadow}
          strokeWidth={strokeWidth + 1.2}
          opacity="0.35"
        />
        <circle
          cx={cx}
          cy={cy}
          r={radius}
          fill="none"
          stroke={`url(#ringThumb-${gradId})`}
          strokeWidth={strokeWidth}
        />
        {gems.map((color, idx) => {
          const total = gems.length;
          // Distribute gemstones cleanly along the upper front arc for front-view clarity.
          const spread = total === 1 ? 0 : Math.min(180, (total - 1) * 28);
          const startDeg = -90 - spread / 2;
          const angleDeg = total === 1 ? -90 : startDeg + (spread * idx) / (total - 1);
          const rad = (angleDeg * Math.PI) / 180;
          const gx = cx + Math.cos(rad) * radius;
          const gy = cy + Math.sin(rad) * radius;
          return (
            <circle
              key={`gem-${idx}`}
              cx={gx}
              cy={gy}
              r={2.5}
              fill={color}
              stroke="#475569"
              strokeWidth="0.7"
            />
          );
        })}
      </svg>
    </div>
  );
}

/**
 * Locked static ring preview thumbnail for list rows (no WebGL context, no 3D rotation).
 * - 3D: renders snapshot image via ProtectedMediaImg (fallback: Google icon `view_in_ar`).
 * - 2D: renders static SVG front view with material gradient and gemstones (fallback: Google icon `diamond`).
 */
export function RingDesignThumbnail({
  snapshot = null,
  previewImageUrl = null,
  is3d = false,
  width = 64,
  height = 48,
  alt = '',
  fallbackIcon = 'diamond',
}) {
  const imageUrl = previewImageUrl || snapshot?.previewImageUrl || snapshot?.thumbnailUrl || '';

  if (is3d) {
    if (imageUrl) {
      return (
        <ProtectedMediaImg
          src={imageUrl}
          alt={alt || '3D ring preview'}
          style={{
            width: `${width}px`,
            height: `${height}px`,
            borderRadius: '8px',
            objectFit: 'cover',
            flexShrink: 0,
            border: '1px solid #cbd5e1',
            background: '#0f172a',
            pointerEvents: 'none',
            userSelect: 'none',
          }}
        />
      );
    }
    return (
      <div
        style={{
          width: `${width}px`,
          height: `${height}px`,
          borderRadius: '8px',
          border: '1px solid #334155',
          background: '#0f172a',
          color: '#fbbf24',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
          pointerEvents: 'none',
          userSelect: 'none',
        }}
        aria-label={alt || '3D ring'}
      >
        <span className="material-symbols-outlined" aria-hidden="true" style={{ fontSize: '22px' }}>
          view_in_ar
        </span>
      </div>
    );
  }

  if (snapshot) {
    return <Ring2dFrontViewSvg snapshot={snapshot} width={width} height={height} alt={alt} />;
  }

  if (imageUrl) {
    return (
      <ProtectedMediaImg
        src={imageUrl}
        alt={alt || 'Ring preview'}
        style={{
          width: `${width}px`,
          height: `${height}px`,
          borderRadius: '8px',
          objectFit: 'cover',
          flexShrink: 0,
          border: '1px solid #e2e8f0',
          background: '#f8fafc',
          pointerEvents: 'none',
          userSelect: 'none',
        }}
      />
    );
  }

  return (
    <div
      style={{
        width: `${width}px`,
        height: `${height}px`,
        borderRadius: '8px',
        border: '1px solid #e2e8f0',
        background: '#f8fafc',
        color: '#64748b',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        pointerEvents: 'none',
        userSelect: 'none',
      }}
      aria-label={alt || 'Design'}
    >
      <span className="material-symbols-outlined" aria-hidden="true" style={{ fontSize: '22px' }}>
        {fallbackIcon}
      </span>
    </div>
  );
}
