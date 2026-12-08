import React, { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useLanguage } from '../../../shared/i18n/I18nProvider';
import { filterPublicButtons, resolveCtaHref } from '../domain/ctaAllowlist';
import {
  resolveBlockStyle,
  resolveViewportLayout,
  sortRegionsReadingOrder,
} from '../domain/gridRules';
import './homepage-banners.css';

const HERO_INTERVAL_MS = 10_000;

function renderPublishedBlock(slide, blockType, viewport, language) {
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
      <span className="hd-hero-eyebrow" style={{ ...textStyle, display: 'block' }}>
        {language === 'en' ? content.eyebrow.en : content.eyebrow.vi}
      </span>
    );
  }
  if (blockType === 'HEADING' && content.heading) {
    return (
      <h2 className="hd-hero-title" style={textStyle}>
        {language === 'en' ? content.heading.en : content.heading.vi}
      </h2>
    );
  }
  if (blockType === 'DESCRIPTION' && content.description) {
    return (
      <p className="hd-hero-desc" style={textStyle}>
        {language === 'en' ? content.description.en : content.description.vi}
      </p>
    );
  }
  if (blockType === 'CTA_GROUP' && content.ctaGroup?.buttons?.length) {
    const publicButtons = filterPublicButtons(content.ctaGroup.buttons);
    if (publicButtons.length === 0) return null;
    const justify =
      style.align === 'center' ? 'center' : style.align === 'right' ? 'flex-end' : 'flex-start';
    return (
      <div className="hd-hero-actions" style={{ justifyContent: justify }}>
        {publicButtons.map((btn, idx) => {
          const href = resolveCtaHref(btn);
          if (!href) return null;
          return (
            <Link
              key={idx}
              to={href}
              className={idx === 0 ? 'hd-btn-accent' : 'hd-btn-ghost-light'}
              style={{ fontSize: `${style.fontSizePx}px` }}
            >
              {language === 'en' ? btn.labelEn : btn.labelVi}
            </Link>
          );
        })}
      </div>
    );
  }
  return null;
}

export function BannerCarousel({
  source = 'fallback',
  publishedSlides = [],
  fallbackSlides = [],
  viewportTier = 'laptop',
  onImageError,
  prevAriaLabel = 'Previous slide',
  nextAriaLabel = 'Next slide',
  dotAriaLabel = (n) => `Slide ${n}`,
}) {
  const { language } = useLanguage();
  const isPublished = source === 'published' && publishedSlides.length > 0;
  const activeSlides = isPublished ? publishedSlides : fallbackSlides;
  const slideCount = activeSlides.length;
  const [heroIndex, setHeroIndex] = useState(0);

  useEffect(() => {
    setHeroIndex(0);
  }, [slideCount, source]);

  useEffect(() => {
    if (slideCount <= 1) return undefined;
    const timer = setInterval(() => {
      setHeroIndex((prev) => (prev + 1) % slideCount);
    }, HERO_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [slideCount]);

  return (
    <section
      className={`hd-hero-section${viewportTier === 'phone' ? ' hbs-public-hero' : ''}`}
      aria-roledescription="carousel"
      aria-label="Workshop Slideshow"
    >
      <div className="hd-hero-track" style={{ transform: `translateX(-${heroIndex * 100}%)` }}>
        {isPublished
          ? publishedSlides.map((slide, idx) => {
              const imgUrl =
                viewportTier === 'phone' && slide.phoneImageUrl
                  ? slide.phoneImageUrl
                  : slide.primaryImageUrl;
              const scrimAlpha = Math.min(80, Math.max(0, Number(slide.scrimOpacity) || 0)) / 100;
              const layout = resolveViewportLayout(slide, viewportTier);
              const isSharedPhone = slide.layoutMode !== 'PER_DEVICE' && viewportTier === 'phone';
              const orderedRegions = sortRegionsReadingOrder(layout.regions);

              return (
                <article
                  key={slide.slideKey || idx}
                  className="hd-hero-slide"
                  aria-hidden={heroIndex !== idx}
                >
                  <div className="hd-hero-layer1">
                    <img
                      src={imgUrl}
                      alt=""
                      className="hd-hero-bg-img"
                      onError={() => onImageError?.(slide)}
                    />
                    <div
                      className="hd-hero-scrim"
                      style={{ background: `rgba(18, 15, 12, ${scrimAlpha})` }}
                    />
                  </div>
                  <div className="hd-hero-layer2 hd-hero-layer2--grid">
                    {isSharedPhone ? (
                      <div className="hbs-slide-layer2-stack">
                        {orderedRegions.map((r) => (
                          <div key={r.blockType}>
                            {renderPublishedBlock(slide, r.blockType, viewportTier, language)}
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
                            {renderPublishedBlock(slide, r.blockType, viewportTier, language)}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </article>
              );
            })
          : fallbackSlides.map((slide, idx) => (
              <article key={slide.key} className="hd-hero-slide" aria-hidden={heroIndex !== idx}>
                <div className={`hd-hero-layer1 hd-hero-layer1--${idx % 3}`}>
                  <img src="/og-image.png" alt="" className="hd-hero-bg-img" />
                  <div className="hd-hero-scrim" />
                </div>
                <div className="hd-hero-layer2">
                  <div className={`hd-hero-content hd-hero-content--${slide.layout}`}>
                    <span className="hd-hero-eyebrow">{slide.eyebrow}</span>
                    <h2 className="hd-hero-title">{slide.title}</h2>
                    <p className="hd-hero-desc">{slide.desc}</p>
                    <div className="hd-hero-actions">
                      <Link to={slide.ctaPrimaryTo} className="hd-btn-accent">
                        {slide.ctaPrimary}
                      </Link>
                      <Link to={slide.ctaSecondaryTo} className="hd-btn-ghost-light">
                        {slide.ctaSecondary}
                      </Link>
                    </div>
                  </div>
                </div>
              </article>
            ))}
      </div>

      {slideCount > 1 && (
        <div className="hd-hero-controls">
          <button
            type="button"
            className="hd-hero-arrow"
            onClick={() => setHeroIndex((prev) => (prev - 1 + slideCount) % slideCount)}
            aria-label={prevAriaLabel}
          >
            ‹
          </button>
          <div className="hd-hero-dots">
            {activeSlides.map((_, idx) => (
              <button
                key={idx}
                type="button"
                className={`hd-hero-dot ${heroIndex === idx ? 'is-active' : ''}`}
                onClick={() => setHeroIndex(idx)}
                aria-label={dotAriaLabel(idx + 1)}
              />
            ))}
          </div>
          <button
            type="button"
            className="hd-hero-arrow"
            onClick={() => setHeroIndex((prev) => (prev + 1) % slideCount)}
            aria-label={nextAriaLabel}
          >
            ›
          </button>
        </div>
      )}
    </section>
  );
}
