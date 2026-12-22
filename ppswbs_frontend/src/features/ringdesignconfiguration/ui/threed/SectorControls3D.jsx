import React, { useMemo } from 'react';
import { useLanguage, useT } from '../../../../shared/i18n/I18nProvider';
import { localizeBilingualName } from '../../domain/designFormat';
import { messages } from '../../messages';

export const PROFILE_OPTIONS_3D = [
  { id: 'domed', labelKey: 'threed.profile.domed', label: 'Vòm tròn (Domed)' },
  { id: 'flat', labelKey: 'threed.profile.flat', label: 'Đai phẳng (Flat)' },
  { id: 'comfort', labelKey: 'threed.profile.comfort', label: 'Lòng mo (Comfort)' },
  { id: 'beveled', labelKey: 'threed.profile.beveled', label: 'Vát cạnh (Beveled)' },
  { id: 'knife-edge', labelKey: 'threed.profile.knife-edge', label: 'Sống dao (Knife-Edge)' },
  { id: 'concave', labelKey: 'threed.profile.concave', label: 'Lõm giữa (Concave)' },
];

export const TEXTURE_OPTIONS_3D = [
  { id: 'polished', labelKey: 'threed.texture.polished', label: 'Đánh bóng gương' },
  { id: 'matte', labelKey: 'threed.texture.matte', label: 'Nhám lì (Matte)' },
  { id: 'brushed', labelKey: 'threed.texture.brushed', label: 'Phay xước (Brushed)' },
  { id: 'hammered', labelKey: 'threed.texture.hammered', label: 'Đập búa (Hammered)' },
  { id: 'ball-peen', labelKey: 'threed.texture.ball-peen', label: 'Búa bi (Ball-Peen)' },
  { id: 'knurled', labelKey: 'threed.texture.knurled', label: 'Khía kim cương (Knurled)' },
  { id: 'ribbed', labelKey: 'threed.texture.ribbed', label: 'Kẻ gân (Ribbed)' },
];

export default function SectorControls3D({
  sectorCount,
  sectors,
  selectedIndices,
  onSelectIndices,
  onSetSectorCount,
  onUpdateSectors,
  lockDimensions = false,
}) {
  const { language } = useLanguage();
  const lang = language === 'en' ? 'en' : 'vi';
  const t = useT(messages);
  const safeSelected = useMemo(() => {
    const valid = selectedIndices.filter((i) => i >= 0 && i < sectors.length);
    return valid.length > 0 ? valid : [0];
  }, [selectedIndices, sectors.length]);

  const selectedSectors = safeSelected.map((i) => sectors[i]).filter(Boolean);
  const first = selectedSectors[0] || sectors[0] || {
    bandWidthMm: 3.5,
    thicknessMm: 1.8,
    profileShape: 'domed',
    surfaceTexture: 'polished',
  };

  const isMixedWidth = new Set(selectedSectors.map((s) => s.bandWidthMm)).size > 1;
  const isMixedThick = new Set(selectedSectors.map((s) => s.thicknessMm)).size > 1;
  const isMixedProfile = new Set(selectedSectors.map((s) => s.profileShape)).size > 1;
  const isMixedTexture = new Set(selectedSectors.map((s) => s.surfaceTexture)).size > 1;

  const toggleIndex = (idx, multi) => {
    if (!multi) {
      onSelectIndices([idx]);
      return;
    }
    if (safeSelected.includes(idx)) {
      if (safeSelected.length > 1) {
        onSelectIndices(safeSelected.filter((i) => i !== idx));
      }
    } else {
      onSelectIndices([...safeSelected, idx].sort((a, b) => a - b));
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }} data-testid="sector-controls-3d">
      {/* Sector Count 1..8 */}
      <div>
        <div style={{ fontSize: '0.85rem', fontWeight: 600, color: '#0f172a', marginBottom: '0.4rem' }}>
          {t('threed.sectorCountHeading')}
        </div>
        <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => onSetSectorCount(n)}
              data-testid={`sector-count-btn-${n}`}
              style={{
                padding: '0.3rem 0.55rem',
                borderRadius: '6px',
                border: sectorCount === n ? '2px solid #b45309' : '1px solid #cbd5e1',
                background: sectorCount === n ? '#fef3c7' : '#ffffff',
                color: sectorCount === n ? '#92400e' : '#334155',
                fontWeight: sectorCount === n ? 700 : 500,
                cursor: 'pointer',
                fontSize: '0.85rem',
              }}
            >
              {n === 1 && lang === 'en' ? '1 sector' : t('threed.sectorUnit', { n })}
            </button>
          ))}
        </div>
      </div>

      {/* Multi-select tabs */}
      {sectorCount > 1 && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
            <span style={{ fontSize: '0.82rem', color: '#475569' }}>
              {t('threed.selectSectorsHelp')}
            </span>
            <button
              type="button"
              onClick={() => onSelectIndices(sectors.map((_, i) => i))}
              data-testid="select-all-sectors-btn"
              style={{
                fontSize: '0.78rem',
                padding: '0.2rem 0.55rem',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                background: '#f8fafc',
                cursor: 'pointer',
              }}
            >
              {t('threed.selectAll')}
            </button>
          </div>
          <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
            {sectors.map((_, idx) => {
              const active = safeSelected.includes(idx);
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={(e) => toggleIndex(idx, e.ctrlKey || e.metaKey || e.shiftKey)}
                  data-testid={`sector-tab-${idx}`}
                  style={{
                    padding: '0.28rem 0.55rem',
                    borderRadius: '6px',
                    border: active ? '2px solid #0284c7' : '1px solid #cbd5e1',
                    background: active ? '#e0f2fe' : '#ffffff',
                    color: active ? '#0369a1' : '#334155',
                    fontWeight: active ? 700 : 500,
                    fontSize: '0.82rem',
                    cursor: 'pointer',
                  }}
                >
                  {t('threed.sectorTab', { n: idx + 1 })}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Thickness & Width sliders (1-column, hidden when locked by Manager 3D preset) */}
      {!lockDimensions && (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.83rem', fontWeight: 600 }}>
            <span>{t('threed.thicknessRange')}</span>
            <span>
              {isMixedThick ? <em style={{ color: '#b45309' }}>{t('threed.mixed')}</em> : `${Number(first.thicknessMm).toFixed(1)} mm`}
            </span>
          </div>
          <input
            type="range"
            min="1.0"
            max="3.0"
            step="0.1"
            value={Number(first.thicknessMm) || 1.8}
            onChange={(e) => onUpdateSectors(safeSelected, { thicknessMm: parseFloat(e.target.value) })}
            data-testid="sector-thickness-slider"
            style={{ width: '100%', accentColor: '#b45309', marginTop: '0.3rem' }}
          />
        </div>

        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.83rem', fontWeight: 600 }}>
            <span>{t('threed.bandWidthRange')}</span>
            <span>
              {isMixedWidth ? <em style={{ color: '#b45309' }}>{t('threed.mixed')}</em> : `${Number(first.bandWidthMm).toFixed(1)} mm`}
            </span>
          </div>
          <input
            type="range"
            min="1.5"
            max="6.0"
            step="0.1"
            value={Number(first.bandWidthMm) || 3.5}
            onChange={(e) => onUpdateSectors(safeSelected, { bandWidthMm: parseFloat(e.target.value) })}
            data-testid="sector-width-slider"
            style={{ width: '100%', accentColor: '#b45309', marginTop: '0.3rem' }}
          />
        </div>
      </div>
      )}

      {/* Profile shapes (6) */}
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.4rem' }}>
          <span>{t('threed.profileHeading')}</span>
          {isMixedProfile && <span style={{ fontSize: '0.75rem', color: '#b45309' }}>{t('threed.mixedProfile')}</span>}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.4rem' }}>
          {PROFILE_OPTIONS_3D.map((prof) => {
            const active = !isMixedProfile && first.profileShape === prof.id;
            return (
              <button
                key={prof.id}
                type="button"
                onClick={() => onUpdateSectors(safeSelected, { profileShape: prof.id })}
                data-testid={`profile-3d-${prof.id}`}
                style={{
                  minWidth: 0,
                  padding: '0.4rem 0.5rem',
                  borderRadius: '8px',
                  border: active ? '2px solid #b45309' : '1px solid #cbd5e1',
                  background: active ? '#fffbeb' : '#ffffff',
                  color: active ? '#92400e' : '#1e293b',
                  fontWeight: active ? 700 : 500,
                  fontSize: '0.78rem',
                  textAlign: 'left',
                  wordBreak: 'break-word',
                  cursor: 'pointer',
                }}
              >
                {localizeBilingualName(t(prof.labelKey), lang)}
              </button>
            );
          })}
        </div>
      </div>

      {/* Surface textures (7 incl. ball-peen) */}
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.4rem' }}>
          <span>{t('threed.textureHeading')}</span>
          {isMixedTexture && <span style={{ fontSize: '0.75rem', color: '#b45309' }}>{t('threed.mixedTexture')}</span>}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.4rem' }}>
          {TEXTURE_OPTIONS_3D.map((tex) => {
            const active = !isMixedTexture && first.surfaceTexture === tex.id;
            return (
              <button
                key={tex.id}
                type="button"
                onClick={() => onUpdateSectors(safeSelected, { surfaceTexture: tex.id })}
                data-testid={`texture-3d-${tex.id}`}
                style={{
                  minWidth: 0,
                  padding: '0.4rem 0.5rem',
                  borderRadius: '8px',
                  border: active ? '2px solid #b45309' : '1px solid #cbd5e1',
                  background: active ? '#fffbeb' : '#ffffff',
                  color: active ? '#92400e' : '#1e293b',
                  fontWeight: active ? 700 : 500,
                  fontSize: '0.78rem',
                  textAlign: 'left',
                  wordBreak: 'break-word',
                  cursor: 'pointer',
                }}
              >
                {localizeBilingualName(t(tex.labelKey), lang)}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
