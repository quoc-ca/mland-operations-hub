import React, { useEffect, useId, useState } from 'react';
import RingGuidelineDemo from './RingGuidelineDemo';

export const GUIDELINE_STORAGE_KEY = 'ppswbs_2d_guideline_seen_v1';

const STEP_CONFIG = [
  { id: 'intro', selectors: [], demo: null },
  { id: 'views', selectors: ['[data-testid="ring-div1-front"]', '[data-testid="ring-div2-sub1"]'], demo: null },
  { id: 'dimensions', selectors: ['[data-testid="ring-div2-sub2"]'], demo: null },
  { id: 'drawer', selectors: ['[data-testid="ring-drawer-trigger"]', '[data-testid="phone-hamburger-btn"]'], demo: null },
];

function isElementVisible(el) {
  if (!el) return false;
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return false;
  const style = window.getComputedStyle(el);
  return style.display !== 'none' && style.visibility !== 'hidden';
}

function measureTargets(selectors, stepId) {
  const activeSelectors =
    stepId === 'drawer'
      ? selectors.filter((sel) => isElementVisible(document.querySelector(sel))).slice(0, 1)
      : selectors;

  const rects = [];
  activeSelectors.forEach((sel) => {
    const el = document.querySelector(sel);
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) {
      rects.push({
        top: Math.max(4, r.top - 4),
        left: Math.max(4, r.left - 4),
        width: r.width + 8,
        height: r.height + 8,
      });
    }
  });
  return rects;
}

/**
 * 4-step spotlight onboarding overlay for 2D Ring Design.
 * Uses an SVG mask cutout with dashed highlight borders so target regions stay bright.
 */
export default function Ring2dGuidelineTour({ isOpen, onClose, tFn }) {
  const [stepIndex, setStepIndex] = useState(0);
  const [targetRects, setTargetRects] = useState([]);
  const [isPhoneTarget, setIsPhoneTarget] = useState(false);
  const maskId = useId();

  useEffect(() => {
    if (isOpen) {
      setStepIndex(0);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const step = STEP_CONFIG[stepIndex];
    if (!step || step.selectors.length === 0) {
      setTargetRects([]);
      setIsPhoneTarget(false);
      return undefined;
    }

    if (step.id === 'dimensions') {
      const dimEl = document.querySelector(step.selectors[0]);
      if (dimEl && typeof dimEl.scrollIntoView === 'function') {
        dimEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    }

    const update = () => {
      if (step.id === 'drawer') {
        const triggerVisible = isElementVisible(document.querySelector('[data-testid="ring-drawer-trigger"]'));
        setIsPhoneTarget(!triggerVisible);
      } else {
        setIsPhoneTarget(false);
      }
      setTargetRects(measureTargets(step.selectors, step.id));
    };

    update();
    const raf = window.requestAnimationFrame(update);
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);

    let observer;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(update);
      step.selectors.forEach((sel) => {
        const el = document.querySelector(sel);
        if (el) observer.observe(el);
      });
    }

    return () => {
      window.cancelAnimationFrame(raf);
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

  const title = tFn(`guide.step${stepIndex + 1}.title`);
  const description =
    step.id === 'drawer'
      ? tFn(isPhoneTarget ? 'guide.step4.descPhone' : 'guide.step4.descDesktop')
      : tFn(`guide.step${stepIndex + 1}.desc`);
  const demoCaption = step.demo ? tFn(`guide.step${stepIndex + 1}.demoCaption`) : null;

  return (
    <div
      className="ring-guide-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ring-guide-title"
      data-testid="ring-2d-guideline-tour"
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

      <div className={`ring-guide-card ring-guide-card--${step.id}`} data-testid={`ring-guide-step-${step.id}`}>
        <div className="ring-guide-card-head">
          <span className="ring-guide-step-pill">
            {tFn('guide.stepCounter', { current: stepIndex + 1, total: totalSteps })}
          </span>
          <button
            type="button"
            className="ring-guide-close-btn"
            onClick={onClose}
            aria-label={tFn('guide.close')}
            data-testid="ring-guide-close-btn"
          >
            ×
          </button>
        </div>

        <h3 id="ring-guide-title" className="ring-guide-title">
          {title}
        </h3>
        <p className="ring-guide-desc">{description}</p>

        {step.demo && <RingGuidelineDemo variant={step.demo} caption={demoCaption} />}

        <div className="ring-guide-actions">
          <button
            type="button"
            className="ring-guide-skip-btn"
            onClick={onClose}
            data-testid="ring-guide-skip-btn"
          >
            {tFn('guide.skip')}
          </button>
          <div className="ring-guide-nav-btns">
            {!isFirst && (
              <button
                type="button"
                className="ring-guide-prev-btn"
                onClick={() => setStepIndex((prev) => Math.max(0, prev - 1))}
                data-testid="ring-guide-prev-btn"
              >
                {tFn('guide.prev')}
              </button>
            )}
            <button
              type="button"
              className="ring-guide-next-btn"
              onClick={() => {
                if (isLast) {
                  onClose();
                } else {
                  setStepIndex((prev) => Math.min(totalSteps - 1, prev + 1));
                }
              }}
              data-testid="ring-guide-next-btn"
            >
              {isFirst ? tFn('guide.start') : isLast ? tFn('guide.done') : tFn('guide.next')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
