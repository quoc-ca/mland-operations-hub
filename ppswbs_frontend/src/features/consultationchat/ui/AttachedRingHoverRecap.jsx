import React, { useState } from 'react';
import ProtectedMediaImg from '../../../shared/ui/ProtectedMediaImg';
import { useLanguage } from '../../../shared/i18n/I18nProvider';
import { MATERIAL_PALETTES, SHAPE_STROKES, getRingCircumferenceMm, getRingDiameterMm } from '../../ringdesignconfiguration/domain/designPreview';

export default function AttachedRingHoverRecap({ conversation, children, inlineOnly = false }) {
  const { language } = useLanguage();
  const isEn = language === 'en';
  const [isHovered, setIsHovered] = useState(false);

  if (!conversation || !conversation.contextType) {
    return children;
  }

  const snapshot = conversation.contextSnapshot || {};
  const isWorkshopDesign = conversation.contextType === 'WORKSHOP_RING_DESIGN';
  const code = snapshot.displayCode || conversation.contextReference || 'Thiết kế';
  const customName =
    snapshot.displayName && snapshot.displayName !== 'Thiết kế nhẫn tùy chỉnh'
      ? snapshot.displayName
      : '';
  const version = snapshot.designVersion || conversation.contextVersion || 1;
  const summary = snapshot.preview?.summary || '';

  // Extract or parse specifications
  let matCode = 'MAT-SILVER-925';
  let shapeCode = 'SHP-CLASSIC-ROUND';
  let sizeVal = '8';
  let thicknessVal = 1.8;
  let bandWidthVal = 3.5;
  let engravingVal = '';
  let engravingPlacement = 'INNER_BAND';
  let stoneCount = 0;
  let stoneType = '';
  let attachmentsList = [];
  let estimatedPrice = snapshot.estimatedPrice || null;

  let sectorCountFromSummary = null;
  if (summary) {
    const sectorMatch = summary.match(/Thiết kế 3D\s*\((\d+)\s*phần\)/i);
    if (sectorMatch) sectorCountFromSummary = parseInt(sectorMatch[1], 10);
    const matMatch = summary.match(/(?:Chất liệu:\s*|·\s*)(MAT-[A-Za-z0-9_-]+)/i);
    if (matMatch) matCode = matMatch[1].trim();
    const shapeMatch = summary.match(/Dáng:\s*([A-Za-z0-9_-]+)/i);
    if (shapeMatch) shapeCode = shapeMatch[1].trim();
    const sizeMatch = summary.match(/(?:Kích thước:|Size)\s*([0-9]+)/i);
    if (sizeMatch) sizeVal = sizeMatch[1].trim();
    const thickMatch = summary.match(/Độ dày:\s*([0-9.]+)\s*mm/i);
    if (thickMatch) thicknessVal = parseFloat(thickMatch[1]) || 1.8;
    const widthMatch = summary.match(/Bản rộng:\s*([0-9.]+)\s*mm/i);
    if (widthMatch) bandWidthVal = parseFloat(widthMatch[1]) || 3.5;
    const engMatch = summary.match(/Khắc:\s*["“']?([^"”',]+)["”']?/i);
    if (engMatch) engravingVal = engMatch[1].trim();
    const stonesMatch = summary.match(/Đá:\s*(\d+)\s*viên(?:\s*([A-Za-z0-9\s_-]+))?/i);
    if (stonesMatch) {
      stoneCount = parseInt(stonesMatch[1], 10) || 0;
      if (stonesMatch[2]) stoneType = stonesMatch[2].trim();
    }
  }

  // Also check if componentSnapshot object is present
  const compSnap = snapshot.componentSnapshot || {};
  const is3dMode = compSnap.renderMode === '3D' || /^Thiết kế 3D/i.test(summary);
  const sectorCount3d = compSnap.sectorCount || (Array.isArray(compSnap.sectors) && compSnap.sectors.length > 0 ? compSnap.sectors.length : sectorCountFromSummary) || 1;
  const thumbnailUrl = snapshot.preview?.imageUrl || compSnap.previewImageUrl || null;
  if (compSnap.materialReference) matCode = compSnap.materialReference;
  if (compSnap.shapeReference) shapeCode = compSnap.shapeReference;
  if (compSnap.ringSize) sizeVal = String(compSnap.ringSize);
  if (compSnap.thicknessMm) thicknessVal = compSnap.thicknessMm;
  if (compSnap.bandWidthMm) bandWidthVal = compSnap.bandWidthMm;
  if (compSnap.engraving?.text) engravingVal = compSnap.engraving.text;
  if (compSnap.engraving?.placement) engravingPlacement = compSnap.engraving.placement;
  if (Array.isArray(compSnap.components) && compSnap.components.length > 0) {
    stoneCount = compSnap.components.reduce((sum, c) => sum + (Number(c.quantity) || 1), 0);
  }
  if (Array.isArray(compSnap.attachments)) {
    attachmentsList = compSnap.attachments.map((a) => a.reference || a.name || a);
  }

  const material = MATERIAL_PALETTES[matCode] || MATERIAL_PALETTES['MAT-SILVER-925'];
  const shape = SHAPE_STROKES[shapeCode] || SHAPE_STROKES['SHP-CLASSIC-ROUND'];

  const matLabel =
    matCode === 'MAT-SILVER-925' ? (isEn ? '925 Sterling Silver' : 'Bạc Ý 925') :
    matCode === 'MAT-COPPER' ? (isEn ? 'Artisanal Copper' : 'Đồng nghệ thuật') :
    matCode === 'MAT-STAINLESS-STEEL' ? (isEn ? '316L Stainless Steel' : 'Thép không gỉ 316L') :
    matCode === 'MAT-GOLD-14K' ? (isEn ? '14K Gold' : 'Vàng 14K') :
    matCode === 'MAT-ROSE-GOLD-14K' ? (isEn ? '14K Rose Gold' : 'Vàng hồng 14K') :
    matCode === 'MAT-WHITE-GOLD-14K' ? (isEn ? '14K White Gold' : 'Vàng trắng 14K') : (material.label || matCode);

  const shapeLabel =
    shapeCode === 'SHP-CLASSIC-ROUND' ? (isEn ? 'Classic Round' : 'Tròn cổ điển') :
    shapeCode === 'SHP-COMFORT-FIT' ? (isEn ? 'Comfort Fit' : 'Viền vát Comfort') :
    shapeCode === 'SHP-TWISTED' ? (isEn ? 'Twisted' : 'Xoắn nghệ thuật') :
    shapeCode === 'SHP-HAMMERED' ? (isEn ? 'Hammered' : 'Vân búa Hammered') :
    shapeCode === 'SHP-SINGLE-TWIST' ? (isEn ? 'Single-twist' : 'Xoắn đơn Single-twist') : (shape.label || shapeCode);

  const primaryColor = material.primary || '#D6D8DC';
  const highlightColor = material.highlight || '#FFFFFF';
  const shadowColor = material.shadow || '#9CA3AF';

  const circMm = getRingCircumferenceMm(sizeVal);
  const diamMm = getRingDiameterMm(sizeVal);

  const hasMilgrain = attachmentsList.some((r) => String(r).includes('BEAD') || String(r).includes('MILGRAIN'));
  const hasSatin = attachmentsList.some((r) => String(r).includes('SATIN'));
  const hasHeart = attachmentsList.some((r) => String(r).includes('HEART'));

  // Side view geometry
  const sideBandHeight = Math.round(14 + ((bandWidthVal - 1.5) / 4.5) * 26);
  const sideCenterY = 25;
  const sideTopY = sideCenterY - sideBandHeight / 2;

  const cardContent = (
    <>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.65rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.5rem', gap: '0.5rem' }}>
        {customName ? (
          <span style={{ fontWeight: 700, fontSize: '0.95rem', color: '#0f172a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '230px' }} title={customName}>
            💍 {customName}
          </span>
        ) : (
          <span style={{ fontWeight: 700, fontSize: '0.9rem', color: '#0f172a' }}>
            {isEn ? '💍 Ring Specifications' : '💍 Thông số thiết kế'}
          </span>
        )}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexShrink: 0 }}>
          {estimatedPrice && (
            <span style={{ fontSize: '0.8rem', color: '#b45309', fontWeight: 700 }}>
              {estimatedPrice}
            </span>
          )}
          <span style={{ fontSize: '0.75rem', fontWeight: 600, background: '#fef3c7', color: '#92400e', padding: '0.15rem 0.5rem', borderRadius: '4px' }}>
            v{version}
          </span>
        </div>
      </div>

        {isWorkshopDesign ? (
          <>
            {is3dMode ? (
              <div style={{ background: '#0f172a', borderRadius: '8px', padding: '0.6rem', marginBottom: '0.85rem', border: '1px solid #334155', textAlign: 'center' }} data-testid="recap-3d-snapshot">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.72rem', color: '#fbbf24', marginBottom: '0.4rem', fontWeight: 700 }}>
                  <span>{isEn ? '🧊 3D Preview' : '🧊 Bản xem trước 3D'}</span>
                  <span>{isEn ? `${sectorCount3d} sectors` : `${sectorCount3d} phần`}</span>
                </div>
                {thumbnailUrl ? (
                  <ProtectedMediaImg
                    src={thumbnailUrl}
                    alt={`3D ${code}`}
                    style={{ width: '100%', maxHeight: '140px', borderRadius: '6px', objectFit: 'contain' }}
                  />
                ) : (
                  <div style={{ padding: '1.2rem 0.5rem', color: '#cbd5e1', fontSize: '0.8rem' }}>
                    {isEn ? `3D Design (${sectorCount3d} sectors)` : `Thiết kế 3D (${sectorCount3d} phần)`} · {matLabel}
                  </div>
                )}
              </div>
            ) : (
              /* SVG Ring Graphic - Dual View Preview (Top View & Side Profile) */
              <div style={{ background: 'radial-gradient(circle, #f8fafc 0%, #f1f5f9 100%)', borderRadius: '8px', padding: '0.65rem', marginBottom: '0.85rem', border: '1px solid #e2e8f0' }}>
              {!inlineOnly && (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', color: '#64748b', marginBottom: '0.25rem', fontWeight: 600 }}>
                  <span>{isEn ? 'Top View' : 'Mặt chính diện (Top View)'}</span>
                  <span>{isEn ? 'Side Profile' : 'Bản ngang (Side Profile)'}</span>
                </div>
              )}
              <div
                style={{
                  display: 'flex',
                  flexDirection: inlineOnly ? 'column' : 'row',
                  alignItems: 'center',
                  justifyContent: 'space-around',
                  gap: inlineOnly ? '0.85rem' : '0.5rem',
                }}
              >
                {/* Top View Circular Ring SVG */}
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.25rem' }}>
                  {inlineOnly && (
                    <span style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600 }}>
                      {isEn ? 'Top View' : 'Mặt chính diện (Top View)'}
                    </span>
                  )}
                  <svg width="120" height="120" viewBox="0 0 160 160" style={{ filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.1))' }}>
                  <defs>
                    <linearGradient id="popoverRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor={highlightColor} />
                      <stop offset="35%" stopColor={primaryColor} />
                      <stop offset="85%" stopColor={shadowColor} />
                      <stop offset="100%" stopColor={highlightColor} />
                    </linearGradient>
                    <filter id="popoverShadow" x="-20%" y="-20%" width="140%" height="140%">
                      <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#000000" floodOpacity="0.2" />
                    </filter>
                  </defs>

                  {/* Main Circular Ring Band */}
                  <circle
                    cx="80"
                    cy="80"
                    r="50"
                    fill="none"
                    stroke="url(#popoverRingGrad)"
                    strokeWidth={Math.round(11 + (thicknessVal - 1.0) * 5.5)}
                    filter="url(#popoverShadow)"
                  />

                  {/* Inner highlight circle */}
                  <circle
                    cx="80"
                    cy="80"
                    r="43"
                    fill="none"
                    stroke="#ffffff"
                    strokeWidth="1.5"
                    opacity="0.45"
                  />

                  {/* Milgrain bead edge simulation if attached */}
                  {hasMilgrain && (
                    <circle
                      cx="80"
                      cy="80"
                      r="56"
                      fill="none"
                      stroke="#94a3b8"
                      strokeWidth="1.5"
                      strokeDasharray="2,3"
                      opacity="0.8"
                    />
                  )}

                  {/* Mounted Gemstone at top */}
                  <g transform="translate(80, 24)">
                    <circle cx="0" cy="0" r={stoneCount > 0 ? 8 : 6} fill="#ffffff" stroke="#cbd5e1" strokeWidth="1" />
                    <polygon points="0,-7 6,-2 4,6 -4,6 -6,-2" fill={stoneCount > 0 ? '#38bdf8' : '#e0f2fe'} opacity="0.95" />
                    <polygon points="0,-7 3,-1 -3,-1" fill="#ffffff" />
                    <circle cx="-1.5" cy="-2" r="1.5" fill="#ffffff" />
                  </g>

                  {/* Additional stones along the top arc if stoneCount > 1 */}
                  {stoneCount > 1 && (
                    <>
                      <g transform="translate(62, 28) scale(0.75)">
                        <circle cx="0" cy="0" r="5" fill="#38bdf8" stroke="#ffffff" strokeWidth="1" />
                      </g>
                      <g transform="translate(98, 28) scale(0.75)">
                        <circle cx="0" cy="0" r="5" fill="#38bdf8" stroke="#ffffff" strokeWidth="1" />
                      </g>
                    </>
                  )}

                  {/* Center Finger Hole Info */}
                  <text x="80" y="80" textAnchor="middle" fontSize="11" fill="#475569" fontWeight="700">
                    Size {sizeVal}
                  </text>
                  <text x="80" y="93" textAnchor="middle" fontSize="9" fill="#94a3b8">
                    Ø {diamMm} mm
                  </text>
                  </svg>
                </div>

                {/* Side Profile View SVG */}
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.25rem' }}>
                  {inlineOnly && (
                    <span style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600 }}>
                      {isEn ? 'Side Profile' : 'Bản ngang (Side Profile)'}
                    </span>
                  )}
                  <svg width="130" height="70" viewBox="0 0 130 50">
                  <defs>
                    <linearGradient id="popoverSideGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                      <stop offset="0%" stopColor={highlightColor} />
                      <stop offset="30%" stopColor={primaryColor} />
                      <stop offset="85%" stopColor={shadowColor} />
                      <stop offset="100%" stopColor={highlightColor} />
                    </linearGradient>
                  </defs>
                  {/* Side band cylinder */}
                  <rect
                    x="10"
                    y={sideTopY}
                    width="110"
                    height={sideBandHeight}
                    rx="3"
                    fill="url(#popoverSideGrad)"
                    stroke="#94a3b8"
                    strokeWidth="1"
                  />
                  {hasSatin && (
                    <line x1="15" y1={sideCenterY} x2="115" y2={sideCenterY} stroke="#ffffff" strokeDasharray="3,2" strokeWidth="1" opacity="0.7" />
                  )}
                  {hasHeart && (
                    <text x="65" y={sideCenterY + 3} textAnchor="middle" fontSize="10" fill="#e11d48">❤</text>
                  )}
                  <text x="65" y="46" textAnchor="middle" fontSize="8.5" fill="#64748b" fontWeight="600">
                    {isEn ? `W: ${bandWidthVal}mm · T: ${thicknessVal}mm` : `Bản: ${bandWidthVal}mm · Dày: ${thicknessVal}mm`}
                  </text>
                  </svg>
                </div>
              </div>
            </div>
            )}

            {/* Specifications Detailed Table */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '0.35rem', fontSize: '0.8rem', color: '#334155' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f8fafc', paddingBottom: '0.2rem' }}>
                <span style={{ color: '#64748b' }}>{isEn ? 'Material:' : 'Chất liệu:'}</span>
                <strong style={{ color: '#0f172a' }}>{matLabel}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f8fafc', paddingBottom: '0.2rem' }}>
                <span style={{ color: '#64748b' }}>{isEn ? 'Shape:' : 'Dáng nhẫn:'}</span>
                <strong style={{ color: '#0f172a' }}>{is3dMode ? (isEn ? `3D (${sectorCount3d} sectors)` : `3D (${sectorCount3d} phần)`) : shapeLabel}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f8fafc', paddingBottom: '0.2rem' }}>
                <span style={{ color: '#64748b' }}>{isEn ? 'Ring Size:' : 'Kích thước:'}</span>
                <strong style={{ color: '#0f172a' }}>{isEn ? `Size ${sizeVal}` : `Ni ${sizeVal}`} (~{circMm}mm / Ø {diamMm}mm)</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f8fafc', paddingBottom: '0.2rem' }}>
                <span style={{ color: '#64748b' }}>{isEn ? 'Thickness & Width:' : 'Độ dày & Bản rộng:'}</span>
                <strong style={{ color: '#0f172a' }}>{thicknessVal} mm &times; {bandWidthVal} mm</strong>
              </div>
              {stoneCount > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f8fafc', paddingBottom: '0.2rem' }}>
                  <span style={{ color: '#64748b' }}>{isEn ? 'Gemstones:' : 'Đá đính kèm:'}</span>
                  <strong style={{ color: '#0284c7' }}>
                    {isEn ? `${stoneCount} ${stoneType || 'accent'} stone(s)` : `${stoneCount} viên ${stoneType || 'trang trí'}`}
                  </strong>
                </div>
              )}
              {engravingVal && (
                <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f8fafc', paddingBottom: '0.2rem' }}>
                  <span style={{ color: '#64748b' }}>
                    {isEn
                      ? `Engraving (${engravingPlacement === 'OUTER_BAND' ? 'outer' : 'inner'}):`
                      : `Khắc chữ (${engravingPlacement === 'OUTER_BAND' ? 'ngoài' : 'trong'}):`}
                  </span>
                  <strong style={{ color: '#7c3aed' }}>&ldquo;{engravingVal}&rdquo;</strong>
                </div>
              )}
              {attachmentsList.length > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f8fafc', paddingBottom: '0.2rem' }}>
                  <span style={{ color: '#64748b' }}>{isEn ? 'Accents:' : 'Họa tiết bổ trợ:'}</span>
                  <strong style={{ color: '#0f172a' }}>
                    {isEn
                      ? ([hasMilgrain && 'Milgrain Edge', hasSatin && 'Satin Finish', hasHeart && 'Heart Motif'].filter(Boolean).join(', ') || 'Standard')
                      : ([hasMilgrain && 'Viền bi Milgrain', hasSatin && 'Mặt mờ Satin', hasHeart && 'Họa tiết tim'].filter(Boolean).join(', ') || 'Tiêu chuẩn')}
                  </strong>
                </div>
              )}
            </div>
          </>
        ) : (
          /* Independent Design Request recap */
          <div style={{ fontSize: '0.82rem', color: '#334155', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
            <div style={{ background: '#f8fafc', padding: '0.65rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
              <span style={{ color: '#64748b', fontSize: '0.75rem', display: 'block', marginBottom: '0.2rem' }}>
                {isEn ? 'Design evaluation request:' : 'Nội dung yêu cầu thẩm duyệt:'}
              </span>
              <p style={{ margin: 0, fontStyle: 'italic', color: '#1e293b', lineHeight: 1.4 }}>
                {summary || snapshot.description || (isEn ? 'Customer custom jewelry design evaluation request.' : 'Yêu cầu thẩm duyệt thiết kế trang sức tùy chỉnh của khách hàng.')}
              </p>
            </div>
          </div>
        )}

        <div style={{ marginTop: '0.75rem', paddingTop: '0.5rem', borderTop: '1px dashed #e2e8f0', fontSize: '0.72rem', color: '#16a34a', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
          <span>🔒</span>
          <span>{isEn ? 'Design profile securely stored for this consultation' : 'Hồ sơ thiết kế lưu trữ bảo mật cho phiên tư vấn'}</span>
        </div>
    </>
  );

  if (inlineOnly) {
    return (
      <div className="attached-ring-inline-recap" style={{ width: '100%', textAlign: 'left', boxSizing: 'border-box' }}>
        {cardContent}
      </div>
    );
  }

  return (
    <div
      className="attached-ring-hover-wrapper"
      style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      data-testid="attached-ring-hover-trigger"
    >
      <div style={{ cursor: 'pointer' }}>{children}</div>

      <div
        role="tooltip"
        data-testid="attached-ring-recap-popover"
        className="attached-ring-popover-content"
        style={{
          display: isHovered ? 'block' : 'none',
          position: 'absolute',
          top: '100%',
          left: 0,
          paddingTop: '8px',
          zIndex: 1000,
          width: '340px',
          pointerEvents: isHovered ? 'auto' : 'none',
          textAlign: 'left',
          boxSizing: 'border-box',
        }}
      >
        <div
          style={{
            backgroundColor: '#ffffff',
            borderRadius: '12px',
            boxShadow: '0 12px 30px -5px rgba(0, 0, 0, 0.2), 0 8px 12px -6px rgba(0, 0, 0, 0.1)',
            border: '1px solid #cbd5e1',
            padding: '1.15rem',
            boxSizing: 'border-box',
          }}
        >
          {cardContent}
        </div>
      </div>
    </div>
  );
}
