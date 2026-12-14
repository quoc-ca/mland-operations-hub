import React, { useState } from 'react';
import { useLanguage, useT } from '../../../../shared/i18n/I18nProvider';
import { messages } from '../../messages';
import { findViolatingGemstoneIds } from '../../engine3d/gemstones3d';
import { localizeBilingualName } from '../../domain/designFormat';

export default function GemstoneControls3D({
  componentsOptions = [],
  draft,
  selectedGemstoneId,
  onSelectGemstone,
  onAddGemstone,
  onUpdateGemstoneRef,
  onRemoveGemstone,
}) {
  const { language } = useLanguage();
  const lang = language === 'en' ? 'en' : 'vi';
  const t = useT(messages);
  const [feedback, setFeedback] = useState(null);
  const gemstones3d = draft.gemstones3d || [];
  const totalCount = gemstones3d.length;
  const violatingIds = findViolatingGemstoneIds(draft);

  const selectableOptions = componentsOptions.filter((o) => o.selectable);
  const countByRef = gemstones3d.reduce((acc, g) => {
    acc[g.reference] = (acc[g.reference] || 0) + 1;
    return acc;
  }, {});

  const handleAddStone = () => {
    if (totalCount >= 10) {
      setFeedback(t('threed.gemLimitTotal'));
      return;
    }
    const candidate = selectableOptions.find(
      (opt) => (countByRef[opt.reference] || 0) < (opt.maxQuantity || 10),
    );
    if (!candidate) {
      setFeedback(t('threed.gemLimitTotal'));
      return;
    }
    const res = onAddGemstone(candidate.reference, candidate.maxQuantity || 10);
    if (!res.added) {
      if (res.reason === 'TOTAL_LIMIT') {
        setFeedback(t('threed.gemLimitTotal'));
      } else if (res.reason === 'TYPE_LIMIT') {
        setFeedback(t('threed.gemLimitType', { name: localizeBilingualName(candidate.name, lang), max: candidate.maxQuantity || 10 }));
      } else {
        setFeedback(t('threed.gemNoSlot'));
      }
    } else {
      setFeedback(null);
      onSelectGemstone?.(res.gemstone?.id || null);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }} data-testid="gemstone-controls-3d">
      {feedback && (
        <div role="alert" style={{ padding: '0.5rem 0.7rem', borderRadius: '8px', background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', fontSize: '0.78rem' }}>
          {feedback}
        </div>
      )}

      {violatingIds.size > 0 && (
        <div role="alert" style={{ padding: '0.5rem 0.7rem', borderRadius: '8px', background: '#fff7ed', border: '1px solid #fed7aa', color: '#9a3412', fontSize: '0.78rem' }}>
          {t('threed.gemViolatingWarning')}
        </div>
      )}

      {gemstones3d.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
          {gemstones3d.map((g, idx) => {
            const isSel = g.id === selectedGemstoneId;
            const isViolating = violatingIds.has(g.id);
            return (
              <div
                key={g.id}
                onClick={() => onSelectGemstone?.(g.id)}
                data-testid={`placed-gem-3d-${idx}`}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  padding: '0.45rem 0.55rem',
                  borderRadius: '8px',
                  border: isViolating ? '2px solid #ef4444' : isSel ? '2px solid #f59e0b' : '1px solid #e2e8f0',
                  background: isSel ? '#fffbeb' : '#ffffff',
                  cursor: 'pointer',
                }}
              >
                <span
                  style={{
                    flexShrink: 0,
                    minWidth: '2rem',
                    textAlign: 'center',
                    padding: '0.18rem 0.35rem',
                    borderRadius: '6px',
                    background: isSel ? '#fef3c7' : '#f1f5f9',
                    color: isSel ? '#92400e' : '#0f172a',
                    fontWeight: 700,
                    fontSize: '0.76rem',
                  }}
                >
                  {`G${idx + 1}`}
                </span>

                <select
                  value={g.reference}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => {
                    const targetOpt = componentsOptions.find((o) => o.reference === e.target.value);
                    onUpdateGemstoneRef(g.id, e.target.value, targetOpt?.maxQuantity || 10);
                  }}
                  aria-label={`Gemstone G${idx + 1} type`}
                  style={{
                    flex: 1,
                    minWidth: 0,
                    fontSize: '0.78rem',
                    padding: '0.3rem 0.4rem',
                    borderRadius: '6px',
                    border: '1px solid #cbd5e1',
                    background: '#ffffff',
                  }}
                >
                  {selectableOptions.map((opt) => (
                    <option key={opt.reference} value={opt.reference}>
                      {localizeBilingualName(opt.name, lang)}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemoveGemstone(g.id);
                    setFeedback(null);
                  }}
                  data-testid={`remove-gem-3d-${idx}`}
                  aria-label={`Remove gemstone G${idx + 1}`}
                  style={{
                    flexShrink: 0,
                    width: '26px',
                    height: '26px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: '6px',
                    border: '1px solid #fecaca',
                    background: '#fef2f2',
                    color: '#b91c1c',
                    fontWeight: 700,
                    fontSize: '0.82rem',
                    cursor: 'pointer',
                  }}
                >
                  ×
                </button>
              </div>
            );
          })}
        </div>
      )}

      {totalCount < 10 && selectableOptions.length > 0 && (
        <button
          type="button"
          onClick={handleAddStone}
          data-testid="add-gem-3d-btn"
          aria-label={lang === 'en' ? 'Add gemstone' : 'Thêm viên đá'}
          style={{
            width: '100%',
            padding: '0.45rem 0.75rem',
            borderRadius: '8px',
            border: '1px dashed #94a3b8',
            background: '#f8fafc',
            color: '#0f172a',
            fontWeight: 700,
            fontSize: '1rem',
            lineHeight: 1.2,
            cursor: 'pointer',
          }}
        >
          +
        </button>
      )}
    </div>
  );
}
