import React, { useEffect, useRef, useState } from 'react';
import RingGuidelineDemo from './RingGuidelineDemo';

/**
 * Interactive ? help popover for each of the 6 drawer tabs.
 * Shows concise purpose, optional fee note, and auto-playing sandboxed demo when supported.
 */
export default function RingTabHelpButton({ tabId, tabLabel, feeText, demoVariant, tFn }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const handleOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const desc = tFn(`guide.tab.${tabId}.desc`);
  const demoCaption = demoVariant ? tFn(`guide.tab.${tabId}.demoCaption`) : null;

  return (
    <span ref={wrapRef} className="ring-price-tooltip-wrap ring-tab-help-wrap">
      <button
        type="button"
        className={`ring-tooltip-trigger ring-tab-help-btn${open ? ' is-open' : ''}`}
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label={tFn('guide.tab.helpAria', { tab: tabLabel })}
        data-testid={`tab-help-btn-${tabId}`}
      >
        ?
      </button>

      {open && (
        <div
          className="ring-tab-help-popover"
          role="dialog"
          aria-label={tFn('guide.tab.helpAria', { tab: tabLabel })}
          data-testid={`tab-help-popover-${tabId}`}
        >
          <p className="ring-tab-help-desc">{desc}</p>
          {feeText && <p className="ring-tab-help-fee">{feeText}</p>}

          {demoVariant && (
            <div className="ring-tab-help-demo-area">
              <RingGuidelineDemo variant={demoVariant} caption={demoCaption} />
            </div>
          )}
        </div>
      )}
    </span>
  );
}
