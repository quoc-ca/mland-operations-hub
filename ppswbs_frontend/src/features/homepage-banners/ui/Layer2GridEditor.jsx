import React, { useEffect, useMemo, useState } from 'react';
import { useT } from '../../../shared/i18n/I18nProvider';
import {
  ALIGNMENTS,
  BLOCK_TYPES,
  blockKeyForType,
  canPlaceRegion,
  HEX_COLOR_RE,
  isContiguousRectangle,
  MAX_FONT_SIZE_PX,
  MAX_GRID_SIZE,
  MIN_FONT_SIZE_PX,
  MIN_GRID_SIZE,
  resolveViewportLayout,
  VIEWPORTS,
} from '../domain/gridRules';

function BoundedIntInput({ value, min, max, disabled, onCommit, width = 70 }) {
  const [draft, setDraft] = useState(String(value ?? min));

  useEffect(() => {
    setDraft(String(value ?? min));
  }, [value, min]);

  const commit = () => {
    const num = Number(draft);
    if (!Number.isFinite(num) || draft.trim() === '') {
      setDraft(String(value ?? min));
      return;
    }
    const clamped = Math.min(max, Math.max(min, Math.round(num)));
    setDraft(String(clamped));
    if (clamped !== value) {
      onCommit(clamped);
    }
  };

  return (
    <input
      type="text"
      inputMode="numeric"
      disabled={disabled}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.currentTarget.blur();
        }
      }}
      style={{ width }}
    />
  );
}
import { DEFAULT_CTA_PAGES } from '../domain/ctaAllowlist';
import { bannerMessages } from './messages';

function defaultBlockContent(blockType) {
  if (blockType === 'CTA_GROUP') {
    return {
      align: 'left',
      fontSizePx: 16,
      buttons: [
        {
          labelVi: 'Khám phá ngay',
          labelEn: 'Explore now',
          targetType: 'PAGE',
          targetRef: 'WORKSHOPS',
        },
      ],
    };
  }
  return {
    vi: '',
    en: '',
    fontSizePx: blockType === 'HEADING' ? 40 : 16,
    colorHex: '#FFFFFF',
    align: 'left',
  };
}

export function Layer2GridEditor({
  slide,
  editable,
  ctaAllowlist,
  onChangeSlide,
}) {
  const t = useT(bannerMessages);
  const [activeViewport, setActiveViewport] = useState('laptop');
  const [selectedCells, setSelectedCells] = useState([]);
  const [gridError, setGridError] = useState(null);
  const [targetBlockType, setTargetBlockType] = useState('HEADING');

  const editingTarget = slide.layoutMode === 'PER_DEVICE' ? activeViewport : 'shared';
  const layout = resolveViewportLayout(slide, activeViewport);
  const regions = layout.regions || [];

  const cellOwnerMap = useMemo(() => {
    const map = new Map();
    for (const r of regions) {
      for (let row = r.rowStart; row <= r.rowEnd; row += 1) {
        for (let col = r.colStart; col <= r.colEnd; col += 1) {
          map.set(`${row}:${col}`, r);
        }
      }
    }
    return map;
  }, [regions]);

  const selectedCellKeys = useMemo(
    () => new Set(selectedCells.map((c) => `${c.row}:${c.col}`)),
    [selectedCells],
  );

  const updateViewportLayout = (updater) => {
    if (!editable) return;
    onChangeSlide((prev) => {
      const current = prev.gridConfig?.[editingTarget] || { rows: 4, cols: 4, regions: [] };
      const nextLayout = updater(current);
      return {
        ...prev,
        gridConfig: {
          ...(prev.gridConfig || {}),
          [editingTarget]: nextLayout,
        },
      };
    });
  };

  const handleDimensionChange = (field, rawValue) => {
    const num = Number(rawValue);
    if (!Number.isInteger(num) || num < MIN_GRID_SIZE || num > MAX_GRID_SIZE) return;
    setSelectedCells([]);
    setGridError(null);
    updateViewportLayout((cur) => {
      const nextRows = field === 'rows' ? num : cur.rows;
      const nextCols = field === 'cols' ? num : cur.cols;
      const validRegions = (cur.regions || []).filter(
        (r) => r.rowEnd <= nextRows && r.colEnd <= nextCols,
      );
      return { ...cur, rows: nextRows, cols: nextCols, regions: validRegions };
    });
  };

  const toggleCell = (row, col) => {
    if (!editable) return;
    setGridError(null);
    const owner = cellOwnerMap.get(`${row}:${col}`);
    if (owner) return;
    const key = `${row}:${col}`;
    setSelectedCells((prev) =>
      prev.some((c) => `${c.row}:${c.col}` === key)
        ? prev.filter((c) => `${c.row}:${c.col}` !== key)
        : [...prev, { row, col }],
    );
  };

  const handleAssignBlock = () => {
    if (!editable) return;
    const rect = isContiguousRectangle(selectedCells, layout.rows, layout.cols);
    if (!rect.valid) {
      setGridError(t('layer2.nonRectangular'));
      return;
    }
    const candidate = { blockType: targetBlockType, ...rect.region };
    if (!canPlaceRegion(regions, candidate, layout.rows, layout.cols)) {
      setGridError(t('layer2.nonRectangular'));
      return;
    }

    setGridError(null);
    setSelectedCells([]);

    onChangeSlide((prev) => {
      const currentLayout = prev.gridConfig?.[editingTarget] || { rows: 4, cols: 4, regions: [] };
      const nextRegions = [
        ...(currentLayout.regions || []).filter((r) => r.blockType !== targetBlockType),
        candidate,
      ];
      const blockKey = blockKeyForType(targetBlockType);
      const nextContent = { ...(prev.content || {}) };
      if (blockKey && !nextContent[blockKey]) {
        nextContent[blockKey] = defaultBlockContent(targetBlockType);
      }
      return {
        ...prev,
        gridConfig: {
          ...(prev.gridConfig || {}),
          [editingTarget]: { ...currentLayout, regions: nextRegions },
        },
        content: nextContent,
      };
    });
  };

  const handleRemoveBlock = (blockType) => {
    if (!editable) return;
    updateViewportLayout((cur) => ({
      ...cur,
      regions: (cur.regions || []).filter((r) => r.blockType !== blockType),
    }));
  };

  const updateBlockField = (blockKey, patch) => {
    if (!editable) return;
    onChangeSlide((prev) => {
      const prevContent = prev.content || {};
      const currentBlock = prevContent[blockKey] || defaultBlockContent(
        blockKey === 'ctaGroup' ? 'CTA_GROUP' : blockKey.toUpperCase(),
      );
      if (
        prev.layoutMode === 'PER_DEVICE' &&
        (Object.prototype.hasOwnProperty.call(patch, 'fontSizePx') ||
          Object.prototype.hasOwnProperty.call(patch, 'align'))
      ) {
        const prevOverrides = prevContent.deviceStyleOverrides || {};
        const vpStyles = prevOverrides[activeViewport] || {};
        const blockStyle = vpStyles[blockKey] || {};
        return {
          ...prev,
          content: {
            ...prevContent,
            deviceStyleOverrides: {
              ...prevOverrides,
              [activeViewport]: {
                ...vpStyles,
                [blockKey]: {
                  fontSizePx: patch.fontSizePx ?? blockStyle.fontSizePx ?? currentBlock.fontSizePx,
                  align: patch.align ?? blockStyle.align ?? currentBlock.align,
                },
              },
            },
          },
        };
      }
      return {
        ...prev,
        content: {
          ...prevContent,
          [blockKey]: { ...currentBlock, ...patch },
        },
      };
    });
  };

  const pages = ctaAllowlist?.pages?.length ? ctaAllowlist.pages : DEFAULT_CTA_PAGES;
  const products = ctaAllowlist?.products || [];
  const packages = ctaAllowlist?.workshopPackages || [];

  const updateCtaButton = (btnIndex, patch) => {
    if (!editable) return;
    onChangeSlide((prev) => {
      const prevCta = prev.content?.ctaGroup || defaultBlockContent('CTA_GROUP');
      const nextButtons = [...(prevCta.buttons || [])];
      nextButtons[btnIndex] = { ...(nextButtons[btnIndex] || {}), ...patch };
      return {
        ...prev,
        content: {
          ...(prev.content || {}),
          ctaGroup: { ...prevCta, buttons: nextButtons },
        },
      };
    });
  };

  const toggleSecondButton = (add) => {
    if (!editable) return;
    onChangeSlide((prev) => {
      const prevCta = prev.content?.ctaGroup || defaultBlockContent('CTA_GROUP');
      const curButtons = [...(prevCta.buttons || [])];
      const nextButtons = add
        ? [
            curButtons[0] || defaultBlockContent('CTA_GROUP').buttons[0],
            { labelVi: 'Tìm hiểu thêm', labelEn: 'Learn more', targetType: 'PAGE', targetRef: 'PRODUCTS' },
          ]
        : [curButtons[0] || defaultBlockContent('CTA_GROUP').buttons[0]];
      return {
        ...prev,
        content: {
          ...(prev.content || {}),
          ctaGroup: { ...prevCta, buttons: nextButtons },
        },
      };
    });
  };

  const placedTypes = new Set(regions.map((r) => r.blockType));

  return (
    <section className="hbs-panel" aria-label={t('layer2.title')}>
      <h3>{t('layer2.title')}</h3>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
        <label>
          {t('layer2.layoutMode')}:{' '}
          <select
            aria-label={t('layer2.layoutMode')}
            disabled={!editable}
            value={slide.layoutMode || 'SHARED'}
            onChange={(e) => {
              const mode = e.target.value;
              onChangeSlide((prev) => ({ ...prev, layoutMode: mode }));
            }}
          >
            <option value="SHARED">{t('layer2.sharedMode')}</option>
            <option value="PER_DEVICE">{t('layer2.perDeviceMode')}</option>
          </select>
        </label>

        {slide.layoutMode === 'PER_DEVICE' && (
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <span>{t('layer2.editingViewport')}</span>
            {VIEWPORTS.map((vp) => (
              <button
                key={vp}
                type="button"
                className={activeViewport === vp ? 'hbs-cta-primary' : ''}
                onClick={() => {
                  setActiveViewport(vp);
                  setSelectedCells([]);
                }}
              >
                {vp.toUpperCase()}
              </button>
            ))}
          </div>
        )}

        <label>
          {t('layer2.rows')}:{' '}
          <BoundedIntInput
            value={layout.rows}
            min={MIN_GRID_SIZE}
            max={MAX_GRID_SIZE}
            disabled={!editable}
            width={56}
            onCommit={(val) => handleDimensionChange('rows', val)}
          />
        </label>
        <label>
          {t('layer2.cols')}:{' '}
          <BoundedIntInput
            value={layout.cols}
            min={MIN_GRID_SIZE}
            max={MAX_GRID_SIZE}
            disabled={!editable}
            width={56}
            onCommit={(val) => handleDimensionChange('cols', val)}
          />
        </label>
      </div>

      <p style={{ margin: 0, fontSize: 13, color: '#475569' }}>{t('layer2.gridHint')}</p>

      <div
        className="hbs-grid-canvas"
        style={{
          gridTemplateColumns: `repeat(${layout.cols}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${layout.rows}, minmax(44px, auto))`,
        }}
      >
        {Array.from({ length: layout.rows }, (_, rIdx) =>
          Array.from({ length: layout.cols }, (_, cIdx) => {
            const row = rIdx + 1;
            const col = cIdx + 1;
            const owner = cellOwnerMap.get(`${row}:${col}`);
            const isSelected = selectedCellKeys.has(`${row}:${col}`);
            return (
              <button
                key={`${row}:${col}`}
                type="button"
                disabled={!editable || Boolean(owner)}
                aria-label={`R${row}C${col}${owner ? ` (${owner.blockType})` : ''}`}
                className={`hbs-grid-cell${isSelected ? ' hbs-grid-cell--selected' : ''}${
                  owner ? ' hbs-grid-cell--occupied' : ''
                }`}
                onClick={() => toggleCell(row, col)}
              >
                {owner ? owner.blockType : `${row},${col}`}
              </button>
            );
          }),
        )}
      </div>

      {gridError && (
        <div className="hbs-banner-alert hbs-banner-alert--error" role="alert">
          {gridError}
        </div>
      )}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
        <select
          aria-label={t('layer2.assignBlock')}
          disabled={!editable}
          value={targetBlockType}
          onChange={(e) => setTargetBlockType(e.target.value)}
        >
          {BLOCK_TYPES.map((bt) => (
            <option key={bt} value={bt}>
              {t(`layer2.blockTypes.${bt}`)}
            </option>
          ))}
        </select>
        <button type="button" disabled={!editable || selectedCells.length === 0} onClick={handleAssignBlock}>
          {t('layer2.assignBlock')}
        </button>
        <button type="button" disabled={!editable || selectedCells.length === 0} onClick={() => setSelectedCells([])}>
          {t('layer2.clearSelection')}
        </button>
      </div>

      {regions.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {regions.map((r) => (
            <span
              key={r.blockType}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '4px 10px',
                borderRadius: 6,
                background: '#f1f5f9',
                fontSize: 13,
              }}
            >
              <strong>{t(`layer2.blockTypes.${r.blockType}`)}</strong>
              <span>
                (R{r.rowStart}–{r.rowEnd}, C{r.colStart}–{r.colEnd})
              </span>
              {editable && (
                <button type="button" onClick={() => handleRemoveBlock(r.blockType)}>
                  ×
                </button>
              )}
            </span>
          ))}
        </div>
      )}

      <hr style={{ width: '100%', border: 0, borderTop: '1px solid #e5e0d8' }} />
      <h4>{t('layer2.contentTitle')}</h4>

      {(['EYEBROW', 'HEADING', 'DESCRIPTION']).map((blockType) => {
        if (!placedTypes.has(blockType) && !slide.content?.[blockKeyForType(blockType)]) {
          return null;
        }
        const key = blockKeyForType(blockType);
        const block = slide.content?.[key] || defaultBlockContent(blockType);
        const override =
          slide.layoutMode === 'PER_DEVICE'
            ? slide.content?.deviceStyleOverrides?.[activeViewport]?.[key]
            : null;
        const effectiveFont = override?.fontSizePx ?? block.fontSizePx ?? 16;
        const effectiveAlign = override?.align ?? block.align ?? 'left';

        return (
          <div key={blockType} style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: 12 }}>
            <strong>{t(`layer2.blockTypes.${blockType}`)}</strong>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 8 }}>
              <label>
                {t('layer2.viLabel')}
                <input
                  type="text"
                  disabled={!editable}
                  value={block.vi || ''}
                  onChange={(e) => updateBlockField(key, { vi: e.target.value })}
                  style={{ width: '100%' }}
                />
              </label>
              <label>
                {t('layer2.enLabel')}
                <input
                  type="text"
                  disabled={!editable}
                  value={block.en || ''}
                  onChange={(e) => updateBlockField(key, { en: e.target.value })}
                  style={{ width: '100%' }}
                />
              </label>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, marginTop: 8, alignItems: 'center' }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <span>{t('layer2.fontSizePx')}:</span>
                <BoundedIntInput
                  value={effectiveFont}
                  min={MIN_FONT_SIZE_PX}
                  max={MAX_FONT_SIZE_PX}
                  disabled={!editable}
                  onCommit={(clamped) => updateBlockField(key, { fontSizePx: clamped })}
                />
              </label>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <span>{t('layer2.colorHex')}:</span>
                <input
                  type="color"
                  aria-label={`${t('layer2.colorHex')} picker`}
                  disabled={!editable}
                  value={HEX_COLOR_RE.test(block.colorHex || '') ? block.colorHex : '#FFFFFF'}
                  onChange={(e) => updateBlockField(key, { colorHex: e.target.value.toUpperCase() })}
                  style={{ width: 34, height: 28, padding: 0, border: '1px solid #cbd5e1', borderRadius: 4, cursor: 'pointer' }}
                />
                <input
                  type="text"
                  disabled={!editable}
                  value={block.colorHex || '#FFFFFF'}
                  onChange={(e) => updateBlockField(key, { colorHex: e.target.value })}
                  style={{ width: 92 }}
                />
              </label>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <span>{t('layer2.align')}:</span>
                <select
                  disabled={!editable}
                  value={effectiveAlign}
                  onChange={(e) => updateBlockField(key, { align: e.target.value })}
                >
                  {ALIGNMENTS.map((al) => (
                    <option key={al} value={al}>
                      {al}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>
        );
      })}

      {(placedTypes.has('CTA_GROUP') || slide.content?.ctaGroup) && (
        <div style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: 12 }}>
          <strong>{t('layer2.ctaButtonsTitle')}</strong>
          {(slide.content?.ctaGroup?.buttons || defaultBlockContent('CTA_GROUP').buttons).map(
            (btn, idx) => (
              <div
                key={idx}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: 12,
                  marginTop: 10,
                  paddingTop: idx > 0 ? 10 : 0,
                  borderTop: idx > 0 ? '1px dashed #cbd5e1' : 'none',
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <span>{t('layer2.buttonLabelVi')} #{idx + 1}</span>
                    <input
                      type="text"
                      disabled={!editable}
                      value={btn.labelVi || ''}
                      onChange={(e) => updateCtaButton(idx, { labelVi: e.target.value })}
                      style={{ width: '100%' }}
                    />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <span>{t('layer2.buttonLabelEn')} #{idx + 1}</span>
                    <input
                      type="text"
                      disabled={!editable}
                      value={btn.labelEn || ''}
                      onChange={(e) => updateCtaButton(idx, { labelEn: e.target.value })}
                      style={{ width: '100%' }}
                    />
                  </label>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <span>{t('layer2.targetType')}</span>
                    <select
                      disabled={!editable}
                      value={btn.targetType || 'PAGE'}
                      onChange={(e) =>
                        updateCtaButton(idx, { targetType: e.target.value, targetRef: '' })
                      }
                      style={{ width: '100%' }}
                    >
                      <option value="PAGE">{t('layer2.targetTypes.PAGE')}</option>
                      <option value="PRODUCT">{t('layer2.targetTypes.PRODUCT')}</option>
                      <option value="WORKSHOP_PACKAGE">{t('layer2.targetTypes.WORKSHOP_PACKAGE')}</option>
                    </select>
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <span>{t('layer2.targetRef')}</span>
                    <select
                      disabled={!editable}
                      value={btn.targetRef || ''}
                      onChange={(e) => updateCtaButton(idx, { targetRef: e.target.value })}
                      style={{ width: '100%' }}
                    >
                      <option value="">{t('layer2.selectTarget')}</option>
                      {btn.targetType === 'PAGE' &&
                        pages.map((p) => (
                          <option key={p.key} value={p.key}>
                            {p.labelVi} ({p.path})
                          </option>
                        ))}
                      {btn.targetType === 'PRODUCT' &&
                        products.map((p) => (
                          <option key={p.productId} value={p.productId}>
                            {p.name}
                          </option>
                        ))}
                      {btn.targetType === 'WORKSHOP_PACKAGE' &&
                        packages.map((p) => (
                          <option key={p.packageId} value={p.packageId}>
                            {p.name}
                          </option>
                        ))}
                    </select>
                  </label>
                </div>
              </div>
            ),
          )}
          {editable && (
            <div style={{ marginTop: 10 }}>
              {(slide.content?.ctaGroup?.buttons || []).length < 2 ? (
                <button type="button" onClick={() => toggleSecondButton(true)}>
                  {t('layer2.addSecondButton')}
                </button>
              ) : (
                <button type="button" onClick={() => toggleSecondButton(false)}>
                  {t('layer2.removeSecondButton')}
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
