import React from 'react';
import { useT } from '../../../shared/i18n/I18nProvider';
import ProtectedMediaImg from '../../../shared/ui/ProtectedMediaImg';
import { messages } from '../messages';

export function RingDimensionSliders({
  thicknessMm = 1.8,
  bandWidthMm = 3.5,
  onThicknessChange,
  onBandWidthChange,
  readOnly = false,
}) {
  const t = useT(messages);
  return (
    <div className="ring-dimension-sliders-card" data-testid="ring-dimension-sliders">
      <h4 className="ring-dimension-title">{t('dimensionsHeading')}</h4>

      {/* Slider 1: Độ dày nhẫn (1.0mm - 3.0mm, step 0.1) */}
      <div className="ring-slider-group">
        <div className="ring-slider-meta">
          <label htmlFor="thickness-range" className="ring-slider-label">
            {t('thicknessLabel')}
          </label>
          <span className="ring-slider-value" data-testid="thickness-value">
            {thicknessMm.toFixed(1)} mm
          </span>
        </div>
        <input
          id="thickness-range"
          type="range"
          min="1.0"
          max="3.0"
          step="0.1"
          value={thicknessMm}
          disabled={readOnly}
          onChange={(e) => onThicknessChange?.(parseFloat(e.target.value))}
          className="ring-range-input"
          aria-label={t('preview.thicknessAria')}
          data-testid="thickness-slider"
        />
        <div className="ring-slider-ticks">
          <span>1.0 mm</span>
          <span>2.0 mm ({t('preview.standard')})</span>
          <span>3.0 mm</span>
        </div>
      </div>

      {/* Slider 2: Độ rộng bề mặt nhẫn (1.5mm - 6.0mm, step 0.1) */}
      <div className="ring-slider-group" style={{ marginTop: '1rem' }}>
        <div className="ring-slider-meta">
          <label htmlFor="bandwidth-range" className="ring-slider-label">
            {t('bandWidthLabel')}
          </label>
          <span className="ring-slider-value" data-testid="bandwidth-value">
            {bandWidthMm.toFixed(1)} mm
          </span>
        </div>
        <input
          id="bandwidth-range"
          type="range"
          min="1.5"
          max="6.0"
          step="0.1"
          value={bandWidthMm}
          disabled={readOnly}
          onChange={(e) => onBandWidthChange?.(parseFloat(e.target.value))}
          className="ring-range-input"
          aria-label={t('preview.widthAria')}
          data-testid="bandwidth-slider"
        />
        <div className="ring-slider-ticks">
          <span>1.5 mm</span>
          <span>3.5 mm</span>
          <span>6.0 mm</span>
        </div>
      </div>
    </div>
  );
}

const TOP_CENTER_X = 150;
const TOP_CENTER_Y = 128;
const TOP_RING_RADIUS = 105;

/**
 * 2D Interactive SVG Live Ring Preview with Dual Views:
 * 1. Top/Front View: Circular band with inner diameter, mounted gemstones, and inner engraving arc.
 * 2. Side View: Cylindrical profile showing band width (độ rộng bề mặt), wall thickness (độ dày), and surface texture.
 * Below the views: 2 Interactive Sliders for Thickness (1.0 - 3.0mm) and Surface Width (1.5 - 6.0mm).
 */
export default function RingPreview({
  previewModel,
  onThicknessChange,
  onBandWidthChange,
  onGemstoneMove,
  onGemstoneSwap,
  readOnly = false,
  viewMode = 'both',
}) {
  const [draggingStoneId, setDraggingStoneId] = React.useState(null);
  const [dragPreview, setDragPreview] = React.useState(null);
  const svgRef = React.useRef(null);
  const onGemstoneMoveRef = React.useRef(onGemstoneMove);
  onGemstoneMoveRef.current = onGemstoneMove;
  const onGemstoneSwapRef = React.useRef(onGemstoneSwap);
  onGemstoneSwapRef.current = onGemstoneSwap;
  const dragOriginAngleRef = React.useRef(0);
  const lastValidAngleRef = React.useRef(0);
  const dragPreviewRef = React.useRef(null);
  const activePointerRef = React.useRef({ target: null, pointerId: null });
  const t = useT(messages);
  const {
    material,
    shape,
    ringSize = '8',
    circumferenceMm = 48,
    diameterMm = '15.3',
    thicknessMm = 1.8,
    bandWidthMm = 3.5,
    gemstones = [],
    stones = [],
    attachments = [],
    engravingText = '',
    engravingItems = [],
    customImages = [],
    isNeutral = false,
  } = previewModel || {};

  const stonesToRender = stones.length > 0 ? stones : gemstones;
  const MIN_SEPARATION_DEG = 16;
  const SWAP_CENTER_DEG = 6;
  const minSpacingSvgPx = Math.round(2 * TOP_RING_RADIUS * Math.sin(((MIN_SEPARATION_DEG * Math.PI) / 180) / 2) * 10) / 10;

  const getStoneAngleDeg = (gem) => (
    gem.angleDeg !== undefined
      ? gem.angleDeg
      : gem.placement === 'ACCENT_LEFT'
        ? 245
        : gem.placement === 'ACCENT_RIGHT'
          ? 295
          : 270
  );

  const angleDiffDeg = (aDeg, bDeg) => {
    let diff = Math.abs(aDeg - bDeg) % 360;
    if (diff > 180) diff = 360 - diff;
    return diff;
  };

  const innerEngravings = (engravingItems && engravingItems.length > 0)
    ? engravingItems.filter((it) => !it.placement || it.placement === 'INNER_BAND')
    : (engravingText ? [{ id: 'legacy-text', content: engravingText, type: 'TEXT' }] : []);

  // Scaled stroke width for Top View based on thickness (1.0mm -> 10px, 3.0mm -> 22px)
  const topStrokeWidth = Math.round(9 + (thicknessMm - 1.0) * 6.5);

  const primaryColor = material?.primary || '#D6D8DC';
  const highlightColor = material?.highlight || '#FFFFFF';
  const shadowColor = material?.shadow || '#9CA3AF';

  const hasMilgrain = attachments.some((a) => a.reference === 'ATT-BEAD-EDGE');
  const hasSatin = attachments.some((a) => a.reference === 'ATT-SATIN-FINISH');
  const hasHeart = attachments.some((a) => a.reference === 'ATT-HEART-EMBOSS');

  // Side view geometry calculation using one shared px/mm scale so thickness and band width are proportional
  const sidePxPerMm = 9;
  const sideBandHeight = Math.round(bandWidthMm * sidePxPerMm);
  const sideThicknessPx = Math.round(thicknessMm * sidePxPerMm * 10) / 10;
  const sideCenterY = 58;
  const sideTopY = sideCenterY - sideBandHeight / 2;
  const sideBottomY = sideCenterY + sideBandHeight / 2;
  const sideStartX = 54;
  const sideEndX = 286;
  const sideWidth = sideEndX - sideStartX;

  const handlePointerDown = (id, currentAngleDeg, e) => {
    if (readOnly || !onGemstoneMoveRef.current) return;
    e.stopPropagation();
    e.preventDefault();
    try {
      e.currentTarget?.setPointerCapture?.(e.pointerId);
      activePointerRef.current = { target: e.currentTarget, pointerId: e.pointerId };
    } catch {
      activePointerRef.current = { target: null, pointerId: null };
    }
    dragOriginAngleRef.current = currentAngleDeg;
    lastValidAngleRef.current = currentAngleDeg;
    const initPreview = {
      stoneId: id,
      angleDeg: currentAngleDeg,
      isValid: true,
      isViolating: false,
      swapTargetId: null,
      swapTargetAngle: null,
    };
    dragPreviewRef.current = initPreview;
    setDragPreview(initPreview);
    setDraggingStoneId(id);
  };

  React.useEffect(() => {
    if (!draggingStoneId) return;

    const onMove = (e) => {
      if (!svgRef.current || !onGemstoneMoveRef.current) return;
      const rect = svgRef.current.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const svgX = ((e.clientX - rect.left) / rect.width) * 300;
      const svgY = ((e.clientY - rect.top) / rect.height) * 270;
      const dx = svgX - TOP_CENTER_X;
      const dy = svgY - TOP_CENTER_Y;

      let angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
      if (angleDeg < 0) angleDeg += 360;
      const roundedAngle = Math.round(angleDeg * 10) / 10;

      let closestId = null;
      let closestAngle = null;
      let minDiffDeg = Infinity;
      stonesToRender.forEach((g, idx) => {
        const gId = g.id || `gem-${g.reference || 'stone'}-${idx}`;
        if (gId === draggingStoneId) return;
        const gAngle = getStoneAngleDeg(g);
        const d = angleDiffDeg(roundedAngle, gAngle);
        if (d < minDiffDeg) {
          minDiffDeg = d;
          closestId = gId;
          closestAngle = gAngle;
        }
      });

      let nextPreview;
      if (closestId && minDiffDeg <= SWAP_CENTER_DEG) {
        nextPreview = {
          stoneId: draggingStoneId,
          angleDeg: closestAngle,
          isValid: true,
          isViolating: false,
          swapTargetId: closestId,
          swapTargetAngle: closestAngle,
        };
      } else if (minDiffDeg < MIN_SEPARATION_DEG) {
        nextPreview = {
          stoneId: draggingStoneId,
          angleDeg: roundedAngle,
          isValid: false,
          isViolating: true,
          swapTargetId: null,
          swapTargetAngle: null,
        };
      } else {
        lastValidAngleRef.current = roundedAngle;
        nextPreview = {
          stoneId: draggingStoneId,
          angleDeg: roundedAngle,
          isValid: true,
          isViolating: false,
          swapTargetId: null,
          swapTargetAngle: null,
        };
      }

      dragPreviewRef.current = nextPreview;
      setDragPreview(nextPreview);
    };

    const onUp = () => {
      const { target, pointerId } = activePointerRef.current;
      if (target && pointerId !== null) {
        try {
          if (target.hasPointerCapture?.(pointerId)) {
            target.releasePointerCapture(pointerId);
          }
        } catch {
          // ignore if already released
        }
      }
      activePointerRef.current = { target: null, pointerId: null };

      const finalPreview = dragPreviewRef.current;
      if (finalPreview?.swapTargetId && onGemstoneSwapRef.current) {
        onGemstoneSwapRef.current(
          draggingStoneId,
          finalPreview.swapTargetId,
          dragOriginAngleRef.current,
          finalPreview.swapTargetAngle,
        );
      } else if (finalPreview?.isValid) {
        onGemstoneMoveRef.current?.(draggingStoneId, finalPreview.angleDeg);
      } else if (finalPreview && !finalPreview.isValid) {
        onGemstoneMoveRef.current?.(draggingStoneId, lastValidAngleRef.current);
      }

      dragPreviewRef.current = null;
      setDragPreview(null);
      setDraggingStoneId(null);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);

    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [draggingStoneId]);

  const showFront = viewMode !== 'side';
  const showSide = viewMode !== 'front';
  const showSliders = viewMode === 'both';

  return (
    <div
      className="ring-preview-dual-wrapper"
      data-testid={viewMode === 'side' ? 'ring-preview-side-container' : 'ring-preview-container'}
    >
      {/* =========================================================================
          VIEW 1: CỬA SỔ MẶT CHÍNH DIỆN (TOP / FRONT VIEW)
          ========================================================================= */}
      {showFront && <div className="ring-view-card">
        <div className="ring-view-header">
          <span className="ring-view-badge">{t('topViewLabel')}</span>
          {viewMode === 'both' && (
            <span className="ring-view-meta">
              {t('sizeShort', { size: ringSize })} · {circumferenceMm} mm {stonesToRender.length > 0 && `· ${t('preview.stones', { count: stonesToRender.length })}`}
            </span>
          )}
        </div>

        {!readOnly && stonesToRender.length > 0 && (
          <div className="ring-drag-help-pill" data-testid="gemstone-drag-hint">
            <span>{t('preview.dragHint')}</span>
          </div>
        )}

        <div className="ring-svg-container" style={{ touchAction: draggingStoneId ? 'none' : 'pan-y' }}>
          <svg
            ref={svgRef}
            viewBox="0 0 300 270"
            className="ring-preview-svg"
            style={{ touchAction: draggingStoneId ? 'none' : 'pan-y' }}
            role="img"
            aria-label={t('preview.topAria', { material: material?.label || '', shape: shape?.label || '', size: ringSize })}
          >
            <defs>
              <linearGradient id="ringTopMetallicGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor={highlightColor} />
                <stop offset="35%" stopColor={primaryColor} />
                <stop offset="80%" stopColor={shadowColor} />
                <stop offset="100%" stopColor={highlightColor} />
              </linearGradient>

              <radialGradient id="ringTopInnerShadow" cx="50%" cy="50%" r="50%">
                <stop offset="70%" stopColor="transparent" />
                <stop offset="100%" stopColor="rgba(0,0,0,0.18)" />
              </radialGradient>

              <filter id="ringGemGlow" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="2" result="blur" />
                <feComposite in="SourceGraphic" in2="blur" operator="over" />
              </filter>
            </defs>

            {/* Ambient Drop Shadow */}
            <ellipse cx={TOP_CENTER_X} cy={252} rx={TOP_RING_RADIUS} ry="12" fill="rgba(0, 0, 0, 0.08)" />

            {/* Main Outer Contour */}
            <circle
              cx={TOP_CENTER_X}
              cy={TOP_CENTER_Y}
              r={TOP_RING_RADIUS}
              fill="none"
              stroke="url(#ringTopMetallicGrad)"
              strokeWidth={topStrokeWidth}
              strokeLinecap="round"
              strokeDasharray={shape?.style === 'twisted' ? '32 8' : shape?.style === 'single-twist' ? '60 12' : 'none'}
            />

            {/* Inner Ring Depth Shadow */}
            <circle
              cx={TOP_CENTER_X}
              cy={TOP_CENTER_Y}
              r={TOP_RING_RADIUS - topStrokeWidth / 2}
              fill="none"
              stroke="rgba(0,0,0,0.12)"
              strokeWidth="1.5"
            />

            {/* Ball-peen Hammered Texture (Small Circular Dimples / Lỗ tròn nhỏ) */}
            {(shape?.style === 'ball-peen' || shape?.reference === 'SHP-BALL-PEEN') && (
              <g>
                {[0, 24, 48, 72, 96, 120, 144, 168, 192, 216, 240, 264, 288, 312, 336].map((deg) => {
                  const rad = (deg * Math.PI) / 180;
                  const dotX = TOP_CENTER_X + TOP_RING_RADIUS * Math.cos(rad);
                  const dotY = TOP_CENTER_Y + TOP_RING_RADIUS * Math.sin(rad);
                  return (
                    <circle
                      key={`ball-peen-top-${deg}`}
                      cx={dotX}
                      cy={dotY}
                      r="2.5"
                      fill="rgba(0, 0, 0, 0.16)"
                      stroke="rgba(255, 255, 255, 0.45)"
                      strokeWidth="0.5"
                    />
                  );
                })}
              </g>
            )}

            {/* Wave Accent Silhouette */}
            {shape?.style === 'wave' && (
              <circle
                cx={TOP_CENTER_X}
                cy={TOP_CENTER_Y}
                r={TOP_RING_RADIUS}
                fill="none"
                stroke="rgba(255,255,255,0.4)"
                strokeWidth={topStrokeWidth * 0.4}
                strokeDasharray="16 12"
              />
            )}

            {/* Optional Satin Brushed Finish */}
            {hasSatin && (
              <circle
                cx={TOP_CENTER_X}
                cy={TOP_CENTER_Y}
                r={TOP_RING_RADIUS}
                fill="none"
                stroke="rgba(255, 255, 255, 0.3)"
                strokeWidth={topStrokeWidth}
                strokeDasharray="2 4"
              />
            )}

            {/* Optional Milgrain Beaded Edges */}
            {hasMilgrain && (
              <circle
                cx={TOP_CENTER_X}
                cy={TOP_CENTER_Y}
                r={TOP_RING_RADIUS + topStrokeWidth / 2 + 1.5}
                fill="none"
                stroke={shadowColor}
                strokeWidth="2"
                strokeDasharray="3 3"
              />
            )}

            {/* Inner Engraving Text Arc (supports multiple items) */}
            {innerEngravings.length > 0 && (
              <g data-testid="ring-preview-inner-engraving">
                <path id="topEngravingArc" d="M 75,146 A 75,75 0 0,0 225,146" fill="none" />
                <text fill="#475569" fontSize="8" fontWeight="600" letterSpacing="1.2">
                  <textPath href="#topEngravingArc" startOffset="50%" textAnchor="middle">
                    {innerEngravings.map((it) => it.content).join(' • ')}
                  </textPath>
                </text>
              </g>
            )}

            {/* Guideline track when dragging a stone */}
            {!readOnly && draggingStoneId && (
              <circle
                cx={TOP_CENTER_X}
                cy={TOP_CENTER_Y}
                r={TOP_RING_RADIUS}
                fill="none"
                stroke="#3B82F6"
                strokeWidth="1.5"
                strokeDasharray="4 4"
                opacity="0.75"
              />
            )}

            {/* 5mm Exclusion Rings while dragging a gemstone in Top View */}
            {draggingStoneId && dragPreview && (
              <g pointerEvents="none" data-testid="top-view-exclusion-rings">
                {stonesToRender.map((gem, idx) => {
                  const gId = gem.id || `gem-${gem.reference || 'stone'}-${idx}`;
                  if (gId === draggingStoneId) return null;
                  const gAngle = getStoneAngleDeg(gem);
                  const rad = (gAngle * Math.PI) / 180;
                  const gx = Math.round((TOP_CENTER_X + TOP_RING_RADIUS * Math.cos(rad)) * 10) / 10;
                  const gy = Math.round((TOP_CENTER_Y + TOP_RING_RADIUS * Math.sin(rad)) * 10) / 10;
                  const isSwapTarget = dragPreview.swapTargetId === gId;
                  const isViolated = !isSwapTarget && angleDiffDeg(dragPreview.angleDeg, gAngle) < MIN_SEPARATION_DEG;
                  return (
                    <circle
                      key={`excl-${gId}`}
                      cx={gx}
                      cy={gy}
                      r={isSwapTarget ? 15 : minSpacingSvgPx}
                      fill="none"
                      stroke={isSwapTarget ? '#10B981' : isViolated ? '#EF4444' : '#F59E0B'}
                      strokeWidth={isSwapTarget || isViolated ? 1.8 : 1.1}
                      strokeDasharray={isSwapTarget ? 'none' : '3 3'}
                      opacity={isSwapTarget || isViolated ? 0.95 : 0.6}
                    />
                  );
                })}
              </g>
            )}

            {/* Mounted Gemstones (Drag & Drop along the ring circle) */}
            {stonesToRender.map((gem, idx) => {
              const stoneId = gem.id || `gem-${gem.reference || 'stone'}-${idx}`;
              const isDragging = draggingStoneId === stoneId;
              const baseAngleDeg = getStoneAngleDeg(gem);
              const angleDeg = isDragging && dragPreview ? dragPreview.angleDeg : baseAngleDeg;

              const rad = (angleDeg * Math.PI) / 180;
              const cx = (isDragging && dragPreview) || gem.cx === undefined
                ? Math.round((TOP_CENTER_X + TOP_RING_RADIUS * Math.cos(rad)) * 10) / 10
                : gem.cx;
              const cy = (isDragging && dragPreview) || gem.cy === undefined
                ? Math.round((TOP_CENTER_Y + TOP_RING_RADIUS * Math.sin(rad)) * 10) / 10
                : gem.cy;
              const size = gem.reference === 'GEM-MOISSANITE-3MM' ? 9.5 : 7.5;
              const haloColor = isDragging && dragPreview?.swapTargetId
                ? '#10B981'
                : isDragging && dragPreview?.isViolating
                  ? '#EF4444'
                  : '#3B82F6';

              return (
                <g
                  key={stoneId}
                  id={stoneId}
                  className={`ring-preview-gemstone ${isDragging ? 'is-dragging' : ''}`}
                  style={{
                    cursor: readOnly ? 'default' : isDragging ? 'grabbing' : 'grab',
                    touchAction: 'none',
                  }}
                  onPointerDown={(e) => handlePointerDown(stoneId, baseAngleDeg, e)}
                  tabIndex={readOnly ? -1 : 0}
                  role={readOnly ? 'presentation' : 'button'}
                  aria-label={t('preview.gemAria', { label: gem.label || '', angle: Math.round(angleDeg) })}
                  data-testid={`gemstone-marker-${stoneId}`}
                >
                  {/* Outer mounting prong/base */}
                  <circle
                    cx={cx}
                    cy={cy}
                    r={size + 2.5}
                    fill={shadowColor}
                    stroke={isDragging ? '#2563EB' : 'rgba(0,0,0,0.2)'}
                    strokeWidth={isDragging ? 2.2 : 0.8}
                    strokeDasharray={isDragging ? '3 2' : 'none'}
                  />
                  {/* Gemstone Facet Polygon */}
                  <polygon
                    points={`
                      ${cx},${cy - size} 
                      ${cx + size},${cy - size / 3} 
                      ${cx + size * 0.7},${cy + size} 
                      ${cx - size * 0.7},${cy + size} 
                      ${cx - size},${cy - size / 3}
                    `}
                    fill={gem.fill || '#FFFFFF'}
                    stroke={gem.stroke || '#94A3B8'}
                    strokeWidth="0.8"
                  />
                  {/* Top Table Facet Highlight */}
                  <polygon
                    points={`
                      ${cx},${cy - size * 0.8} 
                      ${cx + size * 0.4},${cy - size * 0.2} 
                      ${cx},${cy + size * 0.4} 
                      ${cx - size * 0.4},${cy - size * 0.2}
                    `}
                    fill="#FFFFFF"
                    opacity="0.85"
                  />
                  {/* Drag halo indicator */}
                  {isDragging && (
                    <circle
                      cx={cx}
                      cy={cy}
                      r={size + 6}
                      fill="none"
                      stroke={haloColor}
                      strokeWidth="1.7"
                      strokeDasharray="4 2"
                      className="ring-gem-drag-halo"
                    />
                  )}
                </g>
              );
            })}

            {/* Center Size & Diameter Watermark */}
            <text x={TOP_CENTER_X} y={TOP_CENTER_Y - 4} textAnchor="middle" fontSize="15" fontWeight="600" fill="#64748B">
              {isNeutral ? t('preview.standardModel') : t('sizeShort', { size: ringSize })}
            </text>
            <text x={TOP_CENTER_X} y={TOP_CENTER_Y + 14} textAnchor="middle" fontSize="11" fontWeight="500" fill="#94A3B8">
              Ø ~{diameterMm} mm · C {circumferenceMm} mm
            </text>
          </svg>
        </div>
      </div>}

      {/* =========================================================================
          VIEW 2: CỬA SỔ MẶT CẠNH / TIẾT DIỆN (SIDE VIEW)
          ========================================================================= */}
      {showSide && <div className="ring-view-card" data-testid="ring-side-view-card">
        <div className="ring-view-header">
          <span className="ring-view-badge">{t('sideViewLabel')}</span>
          <span className="ring-view-meta">
            {t('preview.dims', { width: bandWidthMm.toFixed(1), thick: thicknessMm.toFixed(1) })}
          </span>
        </div>

        <div className="ring-svg-container side-view-container">
          <svg
            viewBox="0 0 340 116"
            className="ring-preview-svg ring-side-svg"
            role="img"
            aria-label={t('preview.sideAria', { material: material?.label || '', width: bandWidthMm, thick: thicknessMm })}
          >
            <defs>
              {/* Cylindrical horizontal metallic gradient */}
              <linearGradient id="ringSideMetallicGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor={highlightColor} />
                <stop offset="25%" stopColor={primaryColor} />
                <stop offset="75%" stopColor={shadowColor} />
                <stop offset="100%" stopColor={highlightColor} />
              </linearGradient>

              {/* End-cap depth gradient */}
              <linearGradient id="ringCapGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor={shadowColor} />
                <stop offset="100%" stopColor={highlightColor} />
              </linearGradient>
            </defs>

            {/* Side Ambient Shadow */}
            <ellipse cx="170" cy={sideBottomY + 11} rx="115" ry="5" fill="rgba(0, 0, 0, 0.07)" />


            {/* Main Side Cylindrical Band */}
            {shape?.style === 'wave' ? (
              /* Sinusoidal Wave Silhouette */
              <path
                d={`
                  M ${sideStartX},${sideTopY}
                  Q ${sideStartX + sideWidth * 0.25},${sideTopY - 6} ${sideStartX + sideWidth * 0.5},${sideTopY}
                  T ${sideEndX},${sideTopY}
                  L ${sideEndX},${sideBottomY}
                  Q ${sideStartX + sideWidth * 0.75},${sideBottomY + 6} ${sideStartX + sideWidth * 0.5},${sideBottomY}
                  T ${sideStartX},${sideBottomY}
                  Z
                `}
                fill="url(#ringSideMetallicGrad)"
                stroke={shadowColor}
                strokeWidth="1.2"
              />
            ) : shape?.style === 'twisted' || shape?.style === 'single-twist' ? (
              /* Twisted Ridge Lines across Band */
              <g>
                <rect
                  x={sideStartX}
                  y={sideTopY}
                  width={sideWidth}
                  height={sideBandHeight}
                  rx="3"
                  fill="url(#ringSideMetallicGrad)"
                  stroke={shadowColor}
                  strokeWidth="1.2"
                />
                {/* Diagonal twist highlights */}
                <line
                  x1={sideStartX + 50}
                  y1={sideTopY}
                  x2={sideStartX + 90}
                  y2={sideBottomY}
                  stroke={highlightColor}
                  strokeWidth="2.5"
                  opacity="0.7"
                />
                <line
                  x1={sideStartX + 110}
                  y1={sideTopY}
                  x2={sideStartX + 150}
                  y2={sideBottomY}
                  stroke={shadowColor}
                  strokeWidth="2"
                  opacity="0.8"
                />
              </g>
            ) : (
              /* Classic / Flat / Comfort Band */
              <rect
                x={sideStartX}
                y={sideTopY}
                width={sideWidth}
                height={sideBandHeight}
                rx={shape?.style === 'round' ? '4' : '2'}
                fill="url(#ringSideMetallicGrad)"
                stroke={shadowColor}
                strokeWidth="1.2"
              />
            )}

            {/* Ball-peen Texture (Búa bi tạo các lỗ tròn nhỏ) across Side Profile */}
            {(shape?.style === 'ball-peen' || shape?.reference === 'SHP-BALL-PEEN') && (
              <g>
                {[60, 85, 110, 135, 160, 185, 210, 235].map((x, colIdx) => {
                  const yOffsets = sideBandHeight > 30 ? [-0.25, 0.25] : [0];
                  return yOffsets.map((yFactor, rowIdx) => {
                    const dotY = sideCenterY + yFactor * (sideBandHeight * 0.6);
                    return (
                      <circle
                        key={`ball-peen-side-${colIdx}-${rowIdx}`}
                        cx={x + (rowIdx % 2 ? 10 : 0)}
                        cy={dotY}
                        r="3"
                        fill="rgba(0, 0, 0, 0.22)"
                        stroke="rgba(255, 255, 255, 0.5)"
                        strokeWidth="0.6"
                      />
                    );
                  });
                })}
              </g>
            )}

            {/* Faceted Hammered Lines */}
            {(shape?.style === 'hammered' || shape?.reference === 'SHP-HAMMERED') && (
              <g stroke="rgba(255, 255, 255, 0.4)" strokeWidth="1">
                {[75, 105, 135, 165, 195, 225].map((x) => (
                  <line key={`facet-${x}`} x1={x} y1={sideTopY} x2={x - 8} y2={sideBottomY} />
                ))}
              </g>
            )}

            {/* Satin Finish Hairline Strokes */}
            {hasSatin && (
              <g stroke="rgba(255, 255, 255, 0.25)" strokeWidth="0.8">
                <line x1={sideStartX + 10} y1={sideCenterY - 4} x2={sideEndX - 10} y2={sideCenterY - 4} />
                <line x1={sideStartX + 10} y1={sideCenterY + 4} x2={sideEndX - 10} y2={sideCenterY + 4} />
              </g>
            )}

            {/* Milgrain Beaded Edges on Top & Bottom Rims */}
            {hasMilgrain && (
              <g stroke={shadowColor} strokeWidth="2.5" strokeDasharray="3 3">
                <line x1={sideStartX} y1={sideTopY + 1} x2={sideEndX} y2={sideTopY + 1} />
                <line x1={sideStartX} y1={sideBottomY - 1} x2={sideEndX} y2={sideBottomY - 1} />
              </g>
            )}

            {/* Heart Stamp Emboss */}
            {hasHeart && (
              <path
                d={`M 150,${sideCenterY + 4} A 3.5,3.5 0 0,0 157,${sideCenterY - 2} A 3.5,3.5 0 0,0 150,${sideCenterY + 1} A 3.5,3.5 0 0,0 143,${sideCenterY - 2} A 3.5,3.5 0 0,0 150,${sideCenterY + 4} Z`}
                fill={shadowColor}
                opacity="0.75"
              />
            )}

            {/* Outer Band Engraving Text & Marks */}
            {engravingItems.some((it) => it.placement === 'OUTER_BAND') && (
              <text
                x="150"
                y={sideCenterY + 3}
                textAnchor="middle"
                fill="#1e293b"
                fontSize="8"
                fontWeight="700"
                letterSpacing="1.2"
                opacity="0.8"
                data-testid="ring-preview-outer-engraving"
              >
                {engravingItems
                  .filter((it) => it.placement === 'OUTER_BAND')
                  .map((it) => it.content)
                  .join(' • ')}
              </text>
            )}

            {/* Outer Band Custom Image Marks */}
            {customImages
              .filter((img) => img.placement === 'OUTER_BAND')
              .map((img, idx) => (
                <g key={img.id || idx} transform={`translate(${sideStartX + 18 + idx * 16}, ${sideCenterY - 6})`} data-testid={`outer-laser-mark-${img.id || idx}`}>
                  <rect width="12" height="12" rx="2" fill="none" stroke="#ef4444" strokeWidth="1" strokeDasharray="1 1" />
                  <text x="6" y="9" textAnchor="middle" fontSize="7" fill="#ef4444" fontWeight="bold">
                    <span className="material-symbols-outlined" aria-hidden="true" style={{ fontSize: '1rem', lineHeight: 1 }}>photo_camera</span>
                  </text>
                </g>
              ))}

            {/* Mounted Gemstones on Side Band Surface (only visible top/front half, circular) */}
            {stonesToRender.length > 0 && (
              <g data-testid="side-view-gemstones">
                {stonesToRender
                  .map((gem, idx) => {
                    const stoneId = gem.id || `gem-${gem.reference || 'stone'}-${idx}`;
                    const baseAngleDeg = getStoneAngleDeg(gem);
                    const angleDeg = draggingStoneId === stoneId && dragPreview
                      ? dragPreview.angleDeg
                      : baseAngleDeg;
                    const rad = (angleDeg * Math.PI) / 180;
                    if (Math.sin(rad) > -0.18) return null;
                    const offsetX = Math.round((170 + (sideWidth / 2 - 14) * Math.cos(rad)) * 10) / 10;
                    const r = Math.min(8.5, Math.max(4.5, sideBandHeight * 0.28));
                    const rx = Math.round(r * 10) / 10;
                    const ry = rx;
                    return { gem, idx, offsetX, rx, ry };
                  })
                  .filter(Boolean)
                  .map(({ gem, idx, offsetX, rx, ry }) => (
                    <g key={`side-gem-${gem.id || idx}`}>
                      {/* Bezel / Prong Setting Ring */}
                      <ellipse
                        cx={offsetX}
                        cy={sideCenterY}
                        rx={rx + 1.6}
                        ry={ry + 1.6}
                        fill={shadowColor}
                        opacity="0.85"
                      />
                      {/* Gemstone Face */}
                      <ellipse
                        cx={offsetX}
                        cy={sideCenterY}
                        rx={rx}
                        ry={ry}
                        fill={gem.fill || '#FFFFFF'}
                        stroke={gem.stroke || '#94A3B8'}
                        strokeWidth="0.9"
                      />
                      {/* Inner Table Facet */}
                      <polygon
                        points={`
                          ${offsetX},${sideCenterY - ry * 0.55}
                          ${offsetX + rx * 0.55},${sideCenterY - ry * 0.18}
                          ${offsetX + rx * 0.34},${sideCenterY + ry * 0.45}
                          ${offsetX - rx * 0.34},${sideCenterY + ry * 0.45}
                          ${offsetX - rx * 0.55},${sideCenterY - ry * 0.18}
                        `}
                        fill="none"
                        stroke={gem.stroke || '#94A3B8'}
                        strokeWidth="0.7"
                        opacity="0.85"
                      />
                    </g>
                  ))}
              </g>
            )}

            {/* Dimension Callout - Độ rộng bề mặt nhẫn (Height Indicator) */}
            <g>
              <line x1="298" y1={sideTopY} x2="298" y2={sideBottomY} stroke="#0284C7" strokeWidth="1.5" />
              <line x1="294" y1={sideTopY} x2="302" y2={sideTopY} stroke="#0284C7" strokeWidth="1.5" />
              <line x1="294" y1={sideBottomY} x2="302" y2={sideBottomY} stroke="#0284C7" strokeWidth="1.5" />
              <text x="306" y={sideCenterY + 4} fontSize="10" fontWeight="700" fill="#0284C7">
                {bandWidthMm.toFixed(1)}mm
              </text>
            </g>

            {/* Dimension Callout - Độ dày thành nhẫn (Thickness Indicator) */}
            <g>
              <line x1="42" y1={sideTopY} x2="42" y2={sideTopY + sideThicknessPx} stroke="#D97706" strokeWidth="1.5" />
              <line x1="38" y1={sideTopY} x2="46" y2={sideTopY} stroke="#D97706" strokeWidth="1.5" />
              <line x1="38" y1={sideTopY + sideThicknessPx} x2="46" y2={sideTopY + sideThicknessPx} stroke="#D97706" strokeWidth="1.5" />
              <text x="35" y={sideTopY + sideThicknessPx / 2 + 3.5} fontSize="9.5" fontWeight="700" fill="#D97706" textAnchor="end">
                {thicknessMm.toFixed(1)}mm
              </text>
            </g>
          </svg>
        </div>
      </div>}

      {/* =========================================================================
          2 SLIDERS ĐIỀU CHỈNH ĐỘ DÀY & ĐỘ RỘNG NHẪN
          ========================================================================= */}
      {showSliders && (
        <RingDimensionSliders
          thicknessMm={thicknessMm}
          bandWidthMm={bandWidthMm}
          onThicknessChange={onThicknessChange}
          onBandWidthChange={onBandWidthChange}
          readOnly={readOnly}
        />
      )}

      {/* =========================================================================
          BẢN XEM TRƯỚC KHẮC LASER 160x160 (KHI CÓ ẢNH UPLOAD)
          ========================================================================= */}
      {showSliders && customImages.length > 0 && (
        <div
          style={{
            marginTop: '1rem',
            padding: '1rem',
            borderRadius: '10px',
            border: '1px solid #cbd5e1',
            background: '#ffffff',
            boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
          }}
          data-testid="laser-preview-gallery"
        >
          <h4 style={{ margin: '0 0 0.5rem 0', fontSize: '0.9rem', color: '#1e293b' }}>
            {t('laserPreviewTitle')}
          </h4>
          <div
            style={{
              display: 'flex',
              gap: '0.75rem',
              flexWrap: 'nowrap',
              overflowX: 'auto',
              alignItems: 'flex-start',
            }}
          >
            {customImages.map((img, idx) => (
              <LaserPreviewThumbnail key={img.id || idx} img={img} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function LaserPreviewThumbnail({ img }) {
  const t = useT(messages);
  const [loadError, setLoadError] = React.useState(false);
  const imageSrc = img.previewDataUrl || img.processedPreviewReference || img.imageReference || img.imageUrl;
  const placementText = img.placement === 'OUTER_BAND' ? t('preview.outerPlus') : t('preview.innerPlus');
  const detailsText = img.contrast !== undefined ? ` · C:${img.contrast} S:${img.sharpness}` : '';
  const fullCaption = `${placementText}${detailsText}`;

  return (
    <div
      style={{
        width: '160px',
        maxWidth: '160px',
        minWidth: '160px',
        flex: '0 0 160px',
        textAlign: 'center',
        boxSizing: 'border-box',
      }}
      data-testid={`laser-preview-item-${img.id || 'custom'}`}
    >
      <div
        style={{
          width: '160px',
          height: '160px',
          border: '2px solid #0f172a',
          borderRadius: '6px',
          background: '#f8fafc',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          boxSizing: 'border-box',
        }}
      >
        {imageSrc && !loadError ? (
          <ProtectedMediaImg
            src={imageSrc}
            alt={t('preview.laserAlt')}
            onError={() => setLoadError(true)}
            style={{ width: '160px', height: '160px', objectFit: 'contain', imageRendering: 'pixelated' }}
            data-testid="laser-preview-image"
          />
        ) : (
          <div style={{ padding: '0.5rem', textAlign: 'center' }} data-testid="laser-preview-error">
            <span style={{ fontSize: '0.75rem', color: '#ef4444', display: 'block', fontWeight: 600 }}>
              {loadError ? t('imageLoadError') : t('preview.missingImage')}
            </span>
            {loadError && (
              <button
                type="button"
                onClick={() => setLoadError(false)}
                style={{
                  marginTop: '0.25rem',
                  fontSize: '0.7rem',
                  padding: '2px 8px',
                  borderRadius: '4px',
                  border: '1px solid #cbd5e1',
                  background: '#ffffff',
                  cursor: 'pointer',
                }}
                data-testid="laser-preview-retry-btn"
              >
                {t('imageRetry')}
              </button>
            )}
          </div>
        )}
      </div>
      <span
        style={{
          fontSize: '0.75rem',
          color: '#64748b',
          display: 'block',
          marginTop: '0.25rem',
          width: '100%',
          maxWidth: '160px',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
          boxSizing: 'border-box',
        }}
        title={fullCaption}
      >
        {placementText}
        {detailsText}
      </span>
    </div>
  );
}
