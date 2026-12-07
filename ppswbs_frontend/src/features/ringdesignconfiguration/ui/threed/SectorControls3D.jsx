import React, { useMemo } from 'react';

export const PROFILE_OPTIONS_3D = [
  { id: 'domed', label: 'Vòm tròn (Domed)' },
  { id: 'flat', label: 'Đai phẳng (Flat)' },
  { id: 'comfort', label: 'Lòng mo (Comfort)' },
  { id: 'beveled', label: 'Vát cạnh (Beveled)' },
  { id: 'knife-edge', label: 'Sống dao (Knife-Edge)' },
  { id: 'concave', label: 'Lõm giữa (Concave)' },
];

export const TEXTURE_OPTIONS_3D = [
  { id: 'polished', label: 'Đánh bóng gương' },
  { id: 'matte', label: 'Nhám lì (Matte)' },
  { id: 'brushed', label: 'Phay xước (Brushed)' },
  { id: 'hammered', label: 'Đập búa (Hammered)' },
  { id: 'ball-peen', label: 'Búa bi (Ball-Peen)' },
  { id: 'knurled', label: 'Khía kim cương (Knurled)' },
  { id: 'ribbed', label: 'Kẻ gân (Ribbed)' },
];

export default function SectorControls3D({
  sectorCount,
  sectors,
  selectedIndices,
  onSelectIndices,
  onSetSectorCount,
  onUpdateSectors,
}) {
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
          Số phần chia đai nhẫn (1–8 phần)
        </div>
        <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => onSetSectorCount(n)}
              data-testid={`sector-count-btn-${n}`}
              style={{
                padding: '0.35rem 0.7rem',
                borderRadius: '6px',
                border: sectorCount === n ? '2px solid #b45309' : '1px solid #cbd5e1',
                background: sectorCount === n ? '#fef3c7' : '#ffffff',
                color: sectorCount === n ? '#92400e' : '#334155',
                fontWeight: sectorCount === n ? 700 : 500,
                cursor: 'pointer',
                fontSize: '0.85rem',
              }}
            >
              {n} phần
            </button>
          ))}
        </div>
      </div>

      {/* Multi-select tabs */}
      {sectorCount > 1 && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
            <span style={{ fontSize: '0.82rem', color: '#475569' }}>
              Chọn phần chỉnh sửa (giữ hoặc bấm nút để chọn nhiều phần):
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
              Chọn tất cả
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
                    padding: '0.3rem 0.65rem',
                    borderRadius: '6px',
                    border: active ? '2px solid #0284c7' : '1px solid #cbd5e1',
                    background: active ? '#e0f2fe' : '#ffffff',
                    color: active ? '#0369a1' : '#334155',
                    fontWeight: active ? 700 : 500,
                    fontSize: '0.82rem',
                    cursor: 'pointer',
                  }}
                >
                  Phần {idx + 1}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Thickness & Width sliders */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.83rem', fontWeight: 600 }}>
            <span>Độ dày (1.0 – 3.0 mm)</span>
            <span>
              {isMixedThick ? <em style={{ color: '#b45309' }}>Hỗn hợp</em> : `${Number(first.thicknessMm).toFixed(1)} mm`}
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
            <span>Bản rộng (1.5 – 6.0 mm)</span>
            <span>
              {isMixedWidth ? <em style={{ color: '#b45309' }}>Hỗn hợp</em> : `${Number(first.bandWidthMm).toFixed(1)} mm`}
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

      {/* Profile shapes (6) */}
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.4rem' }}>
          <span>Tiết diện mặt cắt đai</span>
          {isMixedProfile && <span style={{ fontSize: '0.75rem', color: '#b45309' }}>Đang chọn nhiều kiểu khác nhau</span>}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: '0.45rem' }}>
          {PROFILE_OPTIONS_3D.map((prof) => {
            const active = !isMixedProfile && first.profileShape === prof.id;
            return (
              <button
                key={prof.id}
                type="button"
                onClick={() => onUpdateSectors(safeSelected, { profileShape: prof.id })}
                data-testid={`profile-3d-${prof.id}`}
                style={{
                  padding: '0.45rem 0.65rem',
                  borderRadius: '8px',
                  border: active ? '2px solid #b45309' : '1px solid #cbd5e1',
                  background: active ? '#fffbeb' : '#ffffff',
                  color: active ? '#92400e' : '#1e293b',
                  fontWeight: active ? 700 : 500,
                  fontSize: '0.82rem',
                  textAlign: 'left',
                  cursor: 'pointer',
                }}
              >
                {prof.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Surface textures (7 incl. ball-peen) */}
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.4rem' }}>
          <span>Hiệu ứng bề mặt kim loại (PBR)</span>
          {isMixedTexture && <span style={{ fontSize: '0.75rem', color: '#b45309' }}>Đang chọn nhiều bề mặt</span>}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: '0.45rem' }}>
          {TEXTURE_OPTIONS_3D.map((tex) => {
            const active = !isMixedTexture && first.surfaceTexture === tex.id;
            return (
              <button
                key={tex.id}
                type="button"
                onClick={() => onUpdateSectors(safeSelected, { surfaceTexture: tex.id })}
                data-testid={`texture-3d-${tex.id}`}
                style={{
                  padding: '0.45rem 0.65rem',
                  borderRadius: '8px',
                  border: active ? '2px solid #b45309' : '1px solid #cbd5e1',
                  background: active ? '#fffbeb' : '#ffffff',
                  color: active ? '#92400e' : '#1e293b',
                  fontWeight: active ? 700 : 500,
                  fontSize: '0.82rem',
                  textAlign: 'left',
                  cursor: 'pointer',
                }}
              >
                {tex.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
