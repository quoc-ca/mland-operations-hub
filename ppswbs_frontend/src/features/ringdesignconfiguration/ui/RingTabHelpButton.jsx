import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import RingGuidelineDemo from './RingGuidelineDemo';

/**
 * Interactive ? help popover for each tab.
 * Uses fixed viewport positioning clamped to screen bounds so parent overflow never clips it.
 */
export default function RingTabHelpButton({ tabId, tabLabel, feeText, demoVariant, tFn }) {
  const [open, setOpen] = useState(false);
  const [popoverPos, setPopoverPos] = useState(null);
  const wrapRef = useRef(null);
  const btnRef = useRef(null);
  const popoverRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    const updatePosition = () => {
      const btn = btnRef.current;
      if (!btn) return;
      const rect = btn.getBoundingClientRect();
      const popWidth = Math.min(320, Math.max(220, window.innerWidth - 16));
      const left = Math.max(8, Math.min(rect.right - popWidth, window.innerWidth - popWidth - 8));
      const top = Math.min(rect.bottom + 8, window.innerHeight - 180);
      setPopoverPos({ top, left, width: popWidth });
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);

    const handleOutside = (e) => {
      const inWrap = wrapRef.current && wrapRef.current.contains(e.target);
      const inPopover = popoverRef.current && popoverRef.current.contains(e.target);
      if (!inWrap && !inPopover) {
        setOpen(false);
      }
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const desc = tFn(`guide.tab.${tabId}.desc`);
  const demoCaption = demoVariant ? tFn(`guide.tab.${tabId}.demoCaption`) : null;

  return (
    <span ref={wrapRef} className="ring-price-tooltip-wrap ring-tab-help-wrap" onClick={(e) => e.stopPropagation()}>
      <button
        ref={btnRef}
        type="button"
        className={`ring-tooltip-trigger ring-tab-help-btn${open ? ' is-open' : ''}`}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        aria-expanded={open}
        aria-label={tFn('guide.tab.helpAria', { tab: tabLabel })}
        data-testid={`tab-help-btn-${tabId}`}
      >
        ?
      </button>

      {open &&
        createPortal(
          <div
            ref={popoverRef}
            className="ring-tab-help-popover ring-tab-help-popover-fixed"
            style={popoverPos ? { top: `${popoverPos.top}px`, left: `${popoverPos.left}px`, width: `${popoverPos.width}px` } : undefined}
            role="dialog"
            aria-label={tFn('guide.tab.helpAria', { tab: tabLabel })}
            data-testid={`tab-help-popover-${tabId}`}
            onClick={(e) => e.stopPropagation()}
          >
            <p className="ring-tab-help-desc">{desc}</p>
            {feeText && <p className="ring-tab-help-fee">{feeText}</p>}

            {demoVariant && (
              <div className="ring-tab-help-demo-area">
                <RingGuidelineDemo variant={demoVariant} caption={demoCaption} />
              </div>
            )}
          </div>,
          document.body,
        )}
    </span>
  );
}
