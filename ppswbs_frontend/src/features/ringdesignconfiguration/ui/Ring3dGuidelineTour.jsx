import React, { useEffect, useId, useState } from 'react';

export const GUIDELINE_3D_STORAGE_KEY = 'ppswbs_3d_guideline_seen_v1';

const STEP_CONFIG = [
  { id: 'intro', selector: null, sectionKey: null },
  { id: 'viewport', selector: '[data-testid="ring-3d-sub1"]', sectionKey: null },
  { id: 'material', selector: '[data-testid="ring-3d-sub1-material"]', sectionKey: 'material' },
  { id: 'profiles', selector: '[data-testid="ring-3d-sub2-profiles"]', sectionKey: 'profiles' },
  { id: 'gemstones', selector: '[data-testid="ring-3d-sub3-gemstones"]', sectionKey: 'gemstones' },
  { id: 'decoratives', selector: '[data-testid="ring-3d-sub4-decoratives"]', sectionKey: 'decoratives' },
  { id: 'engraving', selector: '[data-testid="ring-3d-sub5-engraving"]', sectionKey: 'engraving' },
  { id: 'laser', selector: '[data-testid="ring-3d-sub6-laser"]', sectionKey: 'laser' },
];

function measureSelector(selector) {
  if (!selector) return [];
  const el = document.querySelector(selector);
  if (!el) return [];
  const r = el.getBoundingClientRect();
  if (r.width <= 0 || r.height <= 0) return [];
  return [
    {
      top: Math.max(4, r.top - 4),
      left: Math.max(4, r.left - 4),
      width: r.width + 8,
      height: r.height + 8,
    },
  ];
}

/**
 * 8-step interactive spotlight tour for 3D Ring Design:
 * Intro -> 3D Viewport (with 1-shot live camera orbit demo + replay) -> 6 Control Sidebar sections.
 */
export default function Ring3dGuidelineTour({
  isOpen,
  onClose,
  demoControllerRef,
  onFocusSection,
  onRestoreSections,
  tFn,
}) {
  const [stepIndex, setStepIndex] = useState(0);
  const [targetRects, setTargetRects] = useState([]);
  const [isPlayingDemo, setIsPlayingDemo] = useState(false);
  const maskId = useId();

  const stopDemoAndClose = () => {
    demoControllerRef?.current?.stop?.();
    setIsPlayingDemo(false);
    onRestoreSections?.();
    onClose();
  };

  useEffect(() => {
    if (isOpen) {
      setStepIndex(0);
      setIsPlayingDemo(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        stopDemoAndClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  // Handle section auto-expand, scroll, and live 3D demo per step
  useEffect(() => {
    if (!isOpen) return undefined;
    const step = STEP_CONFIG[stepIndex];

    if (step.id === 'viewport') {
      onRestoreSections?.();
      setIsPlayingDemo(true);
      demoControllerRef?.current?.play?.(() => {
        setIsPlayingDemo(false);
      });
    } else {
      demoControllerRef?.current?.stop?.();
      setIsPlayingDemo(false);
      if (step.sectionKey) {
        onFocusSection?.(step.sectionKey);
      } else {
        onRestoreSections?.();
      }
    }

    let scrollTimer;
    if (step.selector && step.sectionKey) {
      scrollTimer = window.setTimeout(() => {
        const el = document.querySelector(step.selector);
        const sidebar = document.querySelector('[data-testid="ring-3d-sub2"]');
        const sub0 = document.querySelector('[data-testid="ring-3d-sub0"]');
        const isPhone = typeof window !== 'undefined' && window.innerWidth < 768;

        if (isPhone && el) {
          const previewEl = document.querySelector('[data-testid="ring-3d-sub1"]');
          const sub0H = sub0 ? sub0.offsetHeight : 56;
          const previewH = previewEl ? previewEl.offsetHeight : 300;
          const rect = el.getBoundingClientRect();
          const absoluteTop = rect.top + window.scrollY;
          window.scrollTo({
            top: Math.max(0, absoluteTop - (sub0H + previewH + 8)),
            behavior: 'smooth',
          });
        } else if (el && sidebar && typeof sidebar.scrollTo === 'function') {
          const stickyOffset = sub0 ? sub0.offsetHeight + 8 : 68;
          sidebar.scrollTo({
            top: Math.max(0, el.offsetTop - stickyOffset),
            behavior: 'smooth',
          });
        } else if (el && typeof el.scrollIntoView === 'function') {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 310);
    }

    return () => {
      if (scrollTimer) window.clearTimeout(scrollTimer);
    };
  }, [isOpen, stepIndex]);

  // Keep SVG spotlight cutout synced with target element bounds during collapse/scroll
  useEffect(() => {
    if (!isOpen) return undefined;
    const step = STEP_CONFIG[stepIndex];
    if (!step?.selector) {
      setTargetRects([]);
      return undefined;
    }

    const update = () => {
      setTargetRects(measureSelector(step.selector));
    };

    update();
    const raf = window.requestAnimationFrame(update);
    const settleTimer = window.setTimeout(update, 300);
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);

    let observer;
    const el = document.querySelector(step.selector);
    if (el && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(update);
      observer.observe(el);
    }

    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(settleTimer);
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
      if (observer) observer.disconnect();
    };
  }, [isOpen, stepIndex]);

  if (!isOpen) return null;

  const step = STEP_CONFIG[stepIndex];
  const totalSteps = STEP_CONFIG.length;
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === totalSteps - 1;
  const cardPositionClass =
    step.id === 'intro'
      ? 'ring-guide-card--intro'
      : step.id === 'viewport'
        ? 'ring-3d-guide-card--viewport'
        : 'ring-3d-guide-card--sidebar';

  const handleReplay = () => {
    setIsPlayingDemo(true);
    demoControllerRef?.current?.play?.(() => {
      setIsPlayingDemo(false);
    });
  };

  return (
    <div
      className="ring-guide-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ring-3d-guide-title"
      data-testid="ring-3d-guideline-tour"
    >
      <svg className="ring-guide-backdrop-svg" aria-hidden="true">
        <defs>
          <mask id={maskId}>
            <rect x="0" y="0" width="100%" height="100%" fill="white" />
            {targetRects.map((rect, idx) => (
              <rect
                key={idx}
                x={rect.left}
                y={rect.top}
                width={rect.width}
                height={rect.height}
                rx="12"
                fill="black"
              />
            ))}
          </mask>
        </defs>
        <rect
          x="0"
          y="0"
          width="100%"
          height="100%"
          fill="rgba(15, 23, 42, 0.72)"
          mask={`url(#${maskId})`}
        />
        {targetRects.map((rect, idx) => (
          <rect
            key={`dash-${idx}`}
            x={rect.left}
            y={rect.top}
            width={rect.width}
            height={rect.height}
            rx="12"
            fill="none"
            stroke="#60a5fa"
            strokeWidth="2.5"
            strokeDasharray="7 5"
          />
        ))}
      </svg>

      <div
        className={`ring-guide-card ${cardPositionClass}`}
        data-testid={`ring-3d-guide-step-${step.id}`}
      >
        <div className="ring-guide-card-head">
          <span className="ring-guide-step-pill">
            {tFn('guide.stepCounter', { current: stepIndex + 1, total: totalSteps })}
          </span>
          <button
            type="button"
            className="ring-guide-close-btn"
            onClick={stopDemoAndClose}
            aria-label={tFn('guide.close')}
            data-testid="ring-3d-guide-close-btn"
          >
            ×
          </button>
        </div>

        <h3 id="ring-3d-guide-title" className="ring-guide-title">
          {tFn(`guide3d.step${stepIndex + 1}.title`)}
        </h3>
        <p className="ring-guide-desc">
          {tFn(`guide3d.step${stepIndex + 1}.desc`)}
        </p>

        {step.id === 'viewport' && (
          <div className="ring-3d-guide-replay-row">
            <button
              type="button"
              className="ring-3d-guide-replay-btn"
              onClick={handleReplay}
              disabled={isPlayingDemo}
              data-testid="ring-3d-replay-demo-btn"
            >
              <span className="material-symbols-outlined" aria-hidden="true" style={{ fontSize: '1rem' }}>
                replay
              </span>
              <span>{isPlayingDemo ? tFn('guide3d.playing') : tFn('guide3d.replay')}</span>
            </button>
          </div>
        )}

        <div className="ring-guide-actions">
          <button
            type="button"
            className="ring-guide-skip-btn"
            onClick={stopDemoAndClose}
            data-testid="ring-3d-guide-skip-btn"
          >
            {tFn('guide.skip')}
          </button>
          <div className="ring-guide-nav-btns">
            {!isFirst && (
              <button
                type="button"
                className="ring-guide-prev-btn"
                onClick={() => setStepIndex((prev) => Math.max(0, prev - 1))}
                data-testid="ring-3d-guide-prev-btn"
              >
                {tFn('guide.prev')}
              </button>
            )}
            <button
              type="button"
              className="ring-guide-next-btn"
              onClick={() => {
                if (isLast) {
                  stopDemoAndClose();
                } else {
                  setStepIndex((prev) => Math.min(totalSteps - 1, prev + 1));
                }
              }}
              data-testid="ring-3d-guide-next-btn"
            >
              {isFirst ? tFn('guide.start') : isLast ? tFn('guide.done') : tFn('guide.next')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
