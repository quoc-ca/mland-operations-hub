import React, { useEffect, useState } from 'react';

const ORBIT_MOVE_MS = 2500;
const ORBIT_REST_MS = 5000;
const ORBIT_CYCLE_MS = ORBIT_MOVE_MS + ORBIT_REST_MS;

function useOrbitAngle(active) {
  const [angle, setAngle] = useState(0);

  useEffect(() => {
    if (!active) {
      setAngle(0);
      return undefined;
    }

    let rafId = 0;
    const start = performance.now();

    const tick = (now) => {
      const elapsed = (now - start) % ORBIT_CYCLE_MS;
      if (elapsed <= ORBIT_MOVE_MS) {
        const t = elapsed / ORBIT_MOVE_MS;
        // Ease-in-out: accelerates then decelerates smoothly back to 360deg
        const eased = 0.5 - 0.5 * Math.cos(Math.PI * t);
        setAngle(eased * 360);
      } else {
        setAngle(0);
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [active]);

  return angle;
}

/**
 * Sandboxed CSS/SVG mini-animations illustrating 2D ring design interactions.
 * Purely presentational — never mutates real draft state or triggers isDirty.
 */
export default function RingGuidelineDemo({ variant, caption }) {
  const isOrbitVariant = variant === 'views' || variant === 'gemstones';
  const orbitAngle = useOrbitAngle(isOrbitVariant);

  if (!variant) return null;

  return (
    <div className="ring-guide-demo" data-testid={`ring-guide-demo-${variant}`}>
      {isOrbitVariant ? (
        <svg viewBox="0 0 180 104" className="ring-guide-demo-svg" aria-hidden="true">
          <circle cx="90" cy="52" r="32" fill="none" stroke="#cbd5e1" strokeWidth="11" />
          <circle cx="90" cy="52" r="32" fill="none" stroke="#94a3b8" strokeWidth="1.5" strokeDasharray="3 3" />
          <g transform={`rotate(${orbitAngle} 90 52)`}>
            <circle cx="90" cy="20" r="8" fill="#38bdf8" stroke="#0284c7" strokeWidth="2" />
            <circle cx="90" cy="20" r="3" fill="#ffffff" />
          </g>
        </svg>
      ) : null}

      {variant === 'dimensions' ? (
        <svg viewBox="0 0 180 96" className="ring-guide-demo-svg" aria-hidden="true">
          <rect x="20" y="24" width="88" height="6" rx="3" fill="#e2e8f0" />
          <rect x="20" y="24" width="48" height="6" rx="3" fill="#2563eb" className="ring-demo-bar-grow" />
          <circle cx="68" cy="27" r="6" fill="#1d4ed8" className="ring-demo-thumb-slide" />

          <rect x="20" y="54" width="88" height="6" rx="3" fill="#e2e8f0" />
          <rect x="20" y="54" width="60" height="6" rx="3" fill="#0ea5e9" />
          <circle cx="80" cy="57" r="6" fill="#0284c7" />

          <rect x="132" y="20" width="22" height="52" rx="4" fill="#cbd5e1" stroke="#64748b" strokeWidth="1.5" className="ring-demo-band-pulse" />
        </svg>
      ) : null}

      {variant === 'shapes' ? (
        <svg viewBox="0 0 180 96" className="ring-guide-demo-svg" aria-hidden="true">
          <rect x="22" y="26" width="34" height="40" rx="17" fill="#e2e8f0" stroke="#475569" strokeWidth="2" />
          <rect x="73" y="26" width="34" height="40" rx="4" fill="#dbeafe" stroke="#2563eb" strokeWidth="2" className="ring-demo-shape-pulse" />
          <path d="M124 26 h34 v40 h-34 q8 -20 0 -40 z" fill="#e2e8f0" stroke="#475569" strokeWidth="2" />
        </svg>
      ) : null}

      {variant === 'engraving' ? (
        <svg viewBox="0 0 180 96" className="ring-guide-demo-svg" aria-hidden="true">
          <path d="M26 56 Q90 22 154 56" fill="none" stroke="#cbd5e1" strokeWidth="18" strokeLinecap="round" />
          <text x="90" y="45" textAnchor="middle" fontSize="11" fontWeight="700" fill="#1e293b" className="ring-demo-fade-pulse">
            LOVE ♥ 2026
          </text>
          <text x="90" y="79" textAnchor="middle" fontSize="9" fill="#64748b">
            Inner / Outer Band
          </text>
        </svg>
      ) : null}

      {variant === 'laser' ? (
        <svg viewBox="0 0 180 96" className="ring-guide-demo-svg" aria-hidden="true">
          <rect x="22" y="16" width="58" height="58" rx="6" fill="#f1f5f9" stroke="#94a3b8" strokeWidth="1.5" />
          <circle cx="51" cy="45" r="14" fill="#cbd5e1" />
          <rect x="31" y="25" width="36" height="36" fill="none" stroke="#dc2626" strokeWidth="1.8" strokeDasharray="4 2" className="ring-demo-crop-move" />
          <text x="90" y="48" textAnchor="middle" fontSize="14" fill="#64748b">→</text>
          <rect x="104" y="16" width="58" height="58" rx="6" fill="#0f172a" />
          <circle cx="133" cy="45" r="13" fill="none" stroke="#ffffff" strokeWidth="2.5" />
          <circle cx="133" cy="45" r="5" fill="#ffffff" />
        </svg>
      ) : null}

      {caption && <div className="ring-guide-demo-caption">{caption}</div>}
    </div>
  );
}
