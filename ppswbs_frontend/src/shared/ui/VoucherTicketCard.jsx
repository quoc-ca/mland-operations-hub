import React from 'react';
import './voucherTicketModal.css';

/**
 * Shared realistic voucher ticket card used by both Workshop Booking and Retail Checkout.
 * Left stamp div is visually separated from the right content div by a vertical dashed line
 * with top/bottom semicircular notches like a physical voucher.
 */
export function VoucherTicketCard({
  stampTitle = 'MLAND',
  stampSubtitle = '',
  headline = '',
  capText = '',
  name = '',
  code = '',
  metaText = '',
  reasonText = '',
  bestLabel = '',
  selected = false,
  disabled = false,
  role = 'radio',
  onClick,
}) {
  const titleParts = [name, code].map(s => String(s || '').trim()).filter(Boolean);
  const subline = titleParts.length > 0 ? titleParts.join(' - ') : '';

  return (
    <button
      type="button"
      role={role}
      aria-checked={role === 'radio' ? selected : undefined}
      aria-pressed={role === 'button' ? selected : undefined}
      disabled={disabled}
      className={`vtm-card${selected ? ' is-selected' : ''}${disabled ? ' is-disabled' : ''}`}
      onClick={onClick}
    >
      {bestLabel && (
        <span className="vtm-best-badge">{bestLabel}</span>
      )}

      {/* Left div: Stamp */}
      <div className="vtm-stamp">
        <strong className="vtm-stamp-brand">{stampTitle}</strong>
        {stampSubtitle && <small className="vtm-stamp-sub">{stampSubtitle}</small>}
      </div>

      {/* Right div: Separated by dashed divider + notches */}
      <div className="vtm-content">
        <div className="vtm-body">
          <h3 className="vtm-headline">
            <span>{headline || name || code}</span>
            {capText && <small className="vtm-cap">{capText}</small>}
          </h3>

          {subline && (
            <h4 className="vtm-subline">{subline}</h4>
          )}

          {reasonText ? (
            <p className="vtm-meta is-reason">{reasonText}</p>
          ) : metaText ? (
            <p className="vtm-meta">{metaText}</p>
          ) : null}
        </div>

        <span className="vtm-radio" aria-hidden="true">
          {selected && <span className="vtm-radio-dot" />}
        </span>
      </div>
    </button>
  );
}
