import React, { useEffect, useRef, useState } from 'react';
import { useT } from '../../../shared/i18n/I18nProvider';
import {
  resolveBlockStyle,
  resolveViewportLayout,
  sortRegionsReadingOrder,
  VIEWPORTS,
} from '../domain/gridRules';
import { BannerMediaImage } from './BannerMediaImage';
import { bannerMessages } from './messages';

function renderBlock(slide, blockType, viewport, lang) {
  const content = slide?.content || {};
  const style = resolveBlockStyle(slide, blockType, viewport);
  const textStyle = {
    fontSize: `${style.fontSizePx}px`,
    color: style.colorHex,
    textAlign: style.align,
    margin: 0,
    lineHeight: 1.25,
  };

  if (blockType === 'EYEBROW' && content.eyebrow) {
    return (
      <p style={{ ...textStyle, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
        {lang === 'en' ? content.eyebrow.en : content.eyebrow.vi}
      </p>
    );
  }
  if (blockType === 'HEADING' && content.heading) {
    return <h2 style={textStyle}>{lang === 'en' ? content.heading.en : content.heading.vi}</h2>;
  }
  if (blockType === 'DESCRIPTION' && content.description) {
    return <p style={textStyle}>{lang === 'en' ? content.description.en : content.description.vi}</p>;
  }
  if (blockType === 'CTA_GROUP' && content.ctaGroup?.buttons?.length) {
    const justify =
      style.align === 'center' ? 'center' : style.align === 'right' ? 'flex-end' : 'flex-start';
    return (
      <div className="hbs-cta-row" style={{ justifyContent: justify }}>
        {content.ctaGroup.buttons.map((btn, idx) => (
          <span
            key={idx}
            className={idx === 0 ? 'hbs-cta-primary' : 'hbs-cta-secondary'}
            style={{ fontSize: `${style.fontSizePx}px` }}
          >
            {lang === 'en' ? btn.labelEn : btn.labelVi}
          </span>
        ))}
      </div>
    );
  }
  return null;
}

export function SlidePreviewFrame({
  slide,
  onOverflowReport,
  viewport: controlledViewport,
  onViewportChange,
  previewLang: controlledLang,
  onPreviewLangChange,
  hideViewportTabs = false,
  compact = false,
}) {
  const t = useT(bannerMessages);
  const [internalViewport, setInternalViewport] = useState('laptop');
  const activeViewport = controlledViewport || internalViewport;
  const setActiveViewport = onViewportChange || setInternalViewport;
  const [internalLang, setInternalLang] = useState('vi');
  const previewLang = controlledLang || internalLang;
  const setPreviewLang = onPreviewLangChange || setInternalLang;
  const stageRefs = useRef({});
  const [overflowMap, setOverflowMap] = useState({ laptop: false, tablet: false, phone: false });

  useEffect(() => {
    const next = { laptop: false, tablet: false, phone: false };
    for (const vp of VIEWPORTS) {
      const el = stageRefs.current[vp];
      if (el) {
        next[vp] = el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1;
      }
    }
    setOverflowMap(next);
    onOverflowReport?.(slide.slideKey, next);
  }, [slide, previewLang, onOverflowReport]);

  return (
    <section className="hbs-panel" aria-label={t('preview.title')} style={compact ? { padding: 0, border: 'none', background: 'transparent' } : undefined}>
      {!hideViewportTabs && (
        <div className="hbs-preview-tabs">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {VIEWPORTS.map((vp) => (
              <button
                key={vp}
                type="button"
                className={activeViewport === vp ? 'hbs-cta-primary' : ''}
                onClick={() => setActiveViewport(vp)}
              >
                {t(`preview.${vp}`)}{' '}
                {overflowMap[vp] ? (
                  <span data-testid={`overflow-badge-${vp}`} style={{ color: '#fee2e2', marginLeft: 4 }}>
                    ({t('preview.overflowBadge')})
                  </span>
                ) : null}
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span>{t('preview.langToggle')}</span>
            <button type="button" onClick={() => setPreviewLang((l) => (l === 'vi' ? 'en' : 'vi'))}>
              {previewLang.toUpperCase()}
            </button>
          </div>
        </div>
      )}

      {VIEWPORTS.map((vp) => {
        const layout = resolveViewportLayout(slide, vp);
        const isSharedPhone = slide.layoutMode !== 'PER_DEVICE' && vp === 'phone';
        const orderedRegions = sortRegionsReadingOrder(layout.regions);
        const mediaId =
          vp === 'phone' && slide.phoneMediaId ? slide.phoneMediaId : slide.primaryMediaId;
        const scrimAlpha = Math.min(80, Math.max(0, Number(slide.scrimOpacity) || 0)) / 100;

        return (
          <div
            key={vp}
            data-testid={`preview-frame-${vp}`}
            className={`hbs-preview-viewport hbs-preview-viewport--${vp}${compact ? ' hbs-preview-viewport--compact' : ''}`}
            style={{ display: activeViewport === vp ? 'block' : 'none' }}
          >
            <div
              ref={(el) => {
                stageRefs.current[vp] = el;
              }}
              className="hbs-slide-stage"
            >
              <BannerMediaImage mediaId={mediaId} alt="" className="hbs-slide-bg" />
              <div
                className="hbs-slide-scrim"
                style={{ background: `rgba(18, 15, 12, ${scrimAlpha})` }}
              />
              {isSharedPhone ? (
                <div className="hbs-slide-layer2-stack">
                  {orderedRegions.map((r) => (
                    <div key={r.blockType}>
                      {renderBlock(slide, r.blockType, vp, previewLang)}
                    </div>
                  ))}
                </div>
              ) : (
                <div
                  className="hbs-slide-layer2-grid"
                  style={{
                    gridTemplateColumns: `repeat(${layout.cols}, minmax(0, 1fr))`,
                    gridTemplateRows: `repeat(${layout.rows}, minmax(0, 1fr))`,
                  }}
                >
                  {orderedRegions.map((r) => (
                    <div
                      key={r.blockType}
                      style={{
                        gridRow: `${r.rowStart} / ${r.rowEnd + 1}`,
                        gridColumn: `${r.colStart} / ${r.colEnd + 1}`,
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'center',
                      }}
                    >
                      {renderBlock(slide, r.blockType, vp, previewLang)}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </section>
  );
}
