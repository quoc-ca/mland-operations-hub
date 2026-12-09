import React, { useState } from 'react';
import { useT } from '../../../../shared/i18n/I18nProvider';
import { messages } from '../../messages';
import { findViolatingGemstoneIds } from '../../engine3d/gemstones3d';
import { wholeMoney } from '../../domain/designFormat';

export default function GemstoneControls3D({
  componentsOptions = [],
  draft,
  selectedGemstoneId,
  onSelectGemstone,
  onAddGemstone,
  onUpdateGemstoneRef,
  onRemoveGemstone,
  fmt,
}) {
  const t = useT(messages);
  const [feedback, setFeedback] = useState(null);
  const gemstones3d = draft.gemstones3d || [];
  const totalCount = gemstones3d.length;
  const violatingIds = findViolatingGemstoneIds(draft);

  const countByRef = gemstones3d.reduce((acc, g) => {
    acc[g.reference] = (acc[g.reference] || 0) + 1;
    return acc;
  }, {});

  const handleAdd = (opt) => {
    const res = onAddGemstone(opt.reference, opt.maxQuantity || 10);
    if (!res.added) {
      if (res.reason === 'TOTAL_LIMIT') {
        setFeedback(t('threed.gemLimitTotal'));
      } else if (res.reason === 'TYPE_LIMIT') {
        setFeedback(t('threed.gemLimitType', { name: opt.name, max: opt.maxQuantity || 10 }));
      } else {
        setFeedback(t('threed.gemNoSlot'));
      }
    } else {
      setFeedback(null);
      onSelectGemstone?.(res.gemstone?.id || null);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }} data-testid="gemstone-controls-3d">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
        <span style={{ fontSize: '0.85rem', color: '#475569' }}>
          {t('threed.gemSpacingGuide')}
        </span>
        <span
          data-testid="gemstone-3d-total-badge"
          style={{
            padding: '0.25rem 0.65rem',
            borderRadius: '999px',
            background: totalCount >= 10 ? '#fef2f2' : '#f1f5f9',
            color: totalCount >= 10 ? '#b91c1c' : '#334155',
            fontSize: '0.8rem',
            fontWeight: 700,
          }}
        >
          {t('threed.gemTotalBadge', { count: totalCount })}
        </span>
      </div>

      {feedback && (
        <div role="alert" style={{ padding: '0.6rem 0.8rem', borderRadius: '8px', background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', fontSize: '0.82rem' }}>
          {feedback}
        </div>
      )}

      {violatingIds.size > 0 && (
        <div role="alert" style={{ padding: '0.6rem 0.8rem', borderRadius: '8px', background: '#fff7ed', border: '1px solid #fed7aa', color: '#9a3412', fontSize: '0.82rem' }}>
          {t('threed.gemViolatingWarning')}
        </div>
      )}

      {/* Catalogue options */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '0.7rem' }}>
        {componentsOptions.map((opt) => {
          const count = countByRef[opt.reference] || 0;
          const maxQ = opt.maxQuantity || 10;
          const disabled = !opt.selectable || totalCount >= 10 || count >= maxQ;
          return (
            <div
              key={opt.reference}
              style={{
                border: '1px solid #e2e8f0',
                borderRadius: '10px',
                padding: '0.75rem',
                background: opt.selectable ? '#ffffff' : '#f8fafc',
                opacity: opt.selectable ? 1 : 0.65,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '0.5rem',
              }}
            >
              <div>
                <div style={{ fontWeight: 600, fontSize: '0.9rem', color: '#0f172a' }}>{opt.name}</div>
                <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                  {t('threed.gemPerStone', { price: wholeMoney(fmt, opt.unitPrice) })} <strong>{count}</strong>/{maxQ}
                </div>
                {!opt.selectable && (
                  <div style={{ fontSize: '0.75rem', color: '#b45309', marginTop: '0.2rem' }}>
                    {t('threed.pendingDifficulty')}
                  </div>
                )}
              </div>
              <button
                type="button"
                disabled={disabled}
                onClick={() => handleAdd(opt)}
                data-testid={`add-gem-3d-${opt.reference}`}
                className="ring-btn-secondary"
                style={{ width: '100%', padding: '0.4rem 0.65rem', fontSize: '0.82rem' }}
              >
                {t('threed.gemAddBtn')}
              </button>
            </div>
          );
        })}
      </div>

      {/* Placed gemstones list */}
      {gemstones3d.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', marginTop: '0.3rem' }}>
          <div style={{ fontSize: '0.84rem', fontWeight: 600, color: '#334155' }}>
            {t('threed.gemPlacedHeading', { count: gemstones3d.length })}
          </div>
          {gemstones3d.map((g, idx) => {
            const isSel = g.id === selectedGemstoneId;
            const isViolating = violatingIds.has(g.id);
            const thetaDeg = Math.round(((Number(g.theta) || 0) * 180) / Math.PI) % 360;
            return (
              <div
                key={g.id}
                onClick={() => onSelectGemstone?.(g.id)}
                data-testid={`placed-gem-3d-${idx}`}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.6rem',
                  padding: '0.5rem 0.7rem',
                  borderRadius: '8px',
                  border: isViolating ? '2px solid #ef4444' : isSel ? '2px solid #f59e0b' : '1px solid #e2e8f0',
                  background: isSel ? '#fffbeb' : '#f8fafc',
                  cursor: 'pointer',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ fontSize: '0.82rem' }}>
                  <strong>{t('threed.gemPlacedItem', { idx: idx + 1, deg: thetaDeg, v: Number(g.vOffset || 0).toFixed(2) })}</strong>
                  {isViolating && <span style={{ color: '#dc2626', marginLeft: '0.4rem', fontWeight: 600 }}>(&lt; 5mm)</span>}
                </div>
                <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }} onClick={(e) => e.stopPropagation()}>
                  <select
                    value={g.reference}
                    onChange={(e) => {
                      const targetOpt = componentsOptions.find((o) => o.reference === e.target.value);
                      onUpdateGemstoneRef(g.id, e.target.value, targetOpt?.maxQuantity || 10);
                    }}
                    style={{ fontSize: '0.78rem', padding: '0.25rem 0.4rem', borderRadius: '6px', border: '1px solid #cbd5e1' }}
                  >
                    {componentsOptions.filter((o) => o.selectable).map((opt) => (
                      <option key={opt.reference} value={opt.reference}>
                        {opt.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => onRemoveGemstone(g.id)}
                    data-testid={`remove-gem-3d-${idx}`}
                    style={{
                      padding: '0.25rem 0.55rem',
                      borderRadius: '6px',
                      border: '1px solid #fecaca',
                      background: '#fef2f2',
                      color: '#b91c1c',
                      fontSize: '0.78rem',
                      cursor: 'pointer',
                    }}
                  >
                    {t('threed.gemRemoveBtn')}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
