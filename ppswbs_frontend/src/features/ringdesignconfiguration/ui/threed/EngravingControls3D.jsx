import React, { useState } from 'react';
import LaserEngravingImageCropper from '../LaserEngravingImageCropper';
import {
  computeAutoFittedEngravingMetrics,
  isOuterEngravingPositionValid,
} from '../../engine3d/engraving3d';

const QUICK_SYMBOLS = ['🍀', '❤️', '☀️', '🌙', '⭐', '♾️'];

export default function EngravingControls3D({
  draft,
  selectedEngravingKey,
  onSelectEngraving,
  onUpdateEngraving,
  onMoveEngravingTransform,
  onAutoPlaceOuterEngraving,
  showSurfaceTextureWarning,
}) {
  const [imageNotice, setImageNotice] = useState('');
  const [placementNotice, setPlacementNotice] = useState('');
  const eng = draft.engraving || { enabled: false, items: [], customImages: [] };
  const items = eng.items || [];
  const customImages = eng.customImages || [];
  const hasStones = (draft.gemstones3d || []).length > 0;

  const textCount = items.filter((it) => (it.type || 'TEXT').toUpperCase() !== 'SYMBOL').length;
  const symbolCount = items.filter((it) => (it.type || 'TEXT').toUpperCase() === 'SYMBOL').length;

  const toggleEnabled = (checked) => {
    const nextItems = checked && items.length === 0
      ? [{
          id: `eng-${Date.now()}`,
          type: 'TEXT',
          content: 'MLAND',
          placement: 'INNER_BAND',
          transform: { theta: 0, vOffset: 0, rotationDeg: 0, scale: 1.0 },
        }]
      : items;
    onUpdateEngraving({ enabled: checked, items: nextItems });
    if (checked && nextItems[0]) {
      onSelectEngraving?.(`item:${nextItems[0].id}`);
    }
  };

  const addItem = (type, defaultContent = '') => {
    if (items.length >= 2) return;
    if (type === 'TEXT' && textCount >= 2) return;
    if (type === 'SYMBOL' && symbolCount >= 2) return;
    const newItem = {
      id: `eng-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      type,
      content: defaultContent || (type === 'SYMBOL' ? '❤️' : 'Forever'),
      placement: 'INNER_BAND',
      transform: { theta: items.length === 0 ? 0 : Math.PI / 2, vOffset: 0, rotationDeg: 0, scale: 1.0 },
    };
    onUpdateEngraving({ enabled: true, items: [...items, newItem] });
    onSelectEngraving?.(`item:${newItem.id}`);
  };

  const updateItemField = (id, patch) => {
    setPlacementNotice('');
    if (patch.placement === 'OUTER_BAND' && hasStones) {
      const target = items.find((i) => i.id === id);
      if (target) {
        const validSlot = onAutoPlaceOuterEngraving(target, false);
        if (!validSlot) {
          setPlacementNotice('Mặt ngoài hiện không còn khoảng trống cách đá >= 5.0 mm. Hãy di chuyển đá hoặc chọn mặt trong.');
          return;
        }
        patch = { ...patch, transform: validSlot };
      }
    }
    onUpdateEngraving({
      items: items.map((it) => (it.id === id ? { ...it, ...patch } : it)),
    });
  };

  const removeItem = (id) => {
    const remaining = items.filter((it) => it.id !== id);
    onUpdateEngraving({ items: remaining, enabled: remaining.length > 0 });
  };

  const handleImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file || customImages.length >= 2) return;
    const reader = new FileReader();
    reader.onload = () => {
      const newImg = {
        id: `img-${Date.now()}`,
        placement: 'INNER_BAND',
        imageUrl: String(reader.result),
        previewDataUrl: String(reader.result),
        cropX: 0,
        cropY: 0,
        cropWidth: 160,
        cropHeight: 160,
        contrast: 50,
        sharpness: 50,
        price: 100000,
        transform: { theta: Math.PI, vOffset: 0, rotationDeg: 0, scale: 1.0 },
      };
      onUpdateEngraving({ customImages: [...customImages, newImg] });
      onSelectEngraving?.(`image:${newImg.id}`);
      setImageNotice('');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const updateImageField = (id, patch) => {
    setPlacementNotice('');
    if (patch.placement === 'OUTER_BAND' && hasStones) {
      const target = customImages.find((im) => im.id === id);
      if (target) {
        const validSlot = onAutoPlaceOuterEngraving(target, true);
        if (!validSlot) {
          setPlacementNotice('Mặt ngoài hiện không còn khoảng trống cách đá >= 5.0 mm cho ảnh khắc này.');
          return;
        }
        patch = { ...patch, transform: validSlot };
      }
    }
    onUpdateEngraving({
      customImages: customImages.map((img) => (img.id === id ? { ...img, ...patch } : img)),
    });
  };

  const removeImage = (id) => {
    onUpdateEngraving({ customImages: customImages.filter((img) => img.id !== id) });
  };

  const renderTransformControls = (entry, isCustomImage) => {
    const tr = entry.transform || { theta: 0, vOffset: 0, rotationDeg: 0, scale: 1.0 };
    const metrics = computeAutoFittedEngravingMetrics(entry, draft, isCustomImage);
    const thetaDeg = Math.round(((Number(tr.theta) || 0) * 180) / Math.PI) % 360;
    const conflict = !isOuterEngravingPositionValid(entry, draft, isCustomImage);

    return (
      <div style={{ marginTop: '0.6rem', padding: '0.65rem', borderRadius: '8px', background: '#ffffff', border: '1px solid #cbd5e1' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem', marginBottom: '0.45rem' }}>
          <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#334155' }}>
            Điều chỉnh trên bề mặt nhẫn ({entry.placement === 'OUTER_BAND' ? 'Mặt ngoài' : 'Mặt trong'})
          </span>
          {metrics.autoResized && (
            <span
              data-testid={`auto-resize-badge-${entry.id}`}
              style={{ fontSize: '0.72rem', fontWeight: 600, color: '#0369a1', background: '#e0f2fe', padding: '0.15rem 0.45rem', borderRadius: '6px' }}
            >
              Auto-resize: thu còn {(metrics.effectiveScale * 100).toFixed(0)}% để vừa đai {metrics.bandWidthAtTheta.toFixed(1)}mm
            </span>
          )}
          {conflict && (
            <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#dc2626', background: '#fef2f2', padding: '0.15rem 0.45rem', borderRadius: '6px' }}>
              ⚠️ Gần đá &lt; 5.0 mm
            </span>
          )}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.55rem' }}>
          <label style={{ fontSize: '0.75rem', color: '#475569' }}>
            Vị trí vòng tròn ({thetaDeg}°)
            <input
              type="range"
              min="0"
              max="359"
              value={(thetaDeg + 360) % 360}
              onChange={(e) =>
                onMoveEngravingTransform(entry.id, isCustomImage, {
                  theta: (Number(e.target.value) * Math.PI) / 180,
                })
              }
              data-testid={`engraving-theta-${entry.id}`}
              style={{ width: '100%' }}
            />
          </label>
          <label style={{ fontSize: '0.75rem', color: '#475569' }}>
            Cao / Thấp ({Number(tr.vOffset || 0).toFixed(2)})
            <input
              type="range"
              min="-0.38"
              max="0.38"
              step="0.02"
              value={Number(tr.vOffset) || 0}
              onChange={(e) =>
                onMoveEngravingTransform(entry.id, isCustomImage, { vOffset: parseFloat(e.target.value) })
              }
              data-testid={`engraving-v-${entry.id}`}
              style={{ width: '100%' }}
            />
          </label>
          <label style={{ fontSize: '0.75rem', color: '#475569' }}>
            Xoay góc ({Math.round(Number(tr.rotationDeg) || 0)}°)
            <input
              type="range"
              min="-180"
              max="180"
              step="5"
              value={Number(tr.rotationDeg) || 0}
              onChange={(e) =>
                onMoveEngravingTransform(entry.id, isCustomImage, { rotationDeg: parseFloat(e.target.value) })
              }
              data-testid={`engraving-rot-${entry.id}`}
              style={{ width: '100%' }}
            />
          </label>
          <label style={{ fontSize: '0.75rem', color: '#475569' }}>
            Kích cỡ ({Number(tr.scale || 1).toFixed(2)}×)
            <input
              type="range"
              min="0.4"
              max="2.0"
              step="0.05"
              value={Number(tr.scale) || 1.0}
              onChange={(e) =>
                onMoveEngravingTransform(entry.id, isCustomImage, { scale: parseFloat(e.target.value) })
              }
              data-testid={`engraving-scale-${entry.id}`}
              style={{ width: '100%' }}
            />
          </label>
        </div>
      </div>
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }} data-testid="engraving-controls-3d">
      <div style={{ fontSize: '0.82rem', color: '#475569', background: '#f8fafc', padding: '0.6rem 0.85rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
        ℹ️ Trên mô hình 3D, bạn có thể khắc <strong>Mặt trong</strong> hoặc <strong>Mặt ngoài</strong> (khi cách mọi viên đá tối thiểu <strong>5.0 mm</strong>), đồng thời di chuyển, xoay góc và phóng to/thu nhỏ trực tiếp không tràn sang mặt đối diện.
      </div>

      {placementNotice && (
        <div role="alert" style={{ padding: '0.6rem 0.8rem', borderRadius: '8px', background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', fontSize: '0.82rem' }}>
          {placementNotice}
        </div>
      )}

      {showSurfaceTextureWarning && (
        <div role="note" data-testid="surface-texture-warning-3d" style={{ padding: '0.65rem 0.85rem', borderRadius: '8px', background: '#fffbeb', border: '1px solid #fcd34d', color: '#92400e', fontSize: '0.82rem' }}>
          ⚠️ Lưu ý: Một hoặc nhiều phần nhẫn đang dùng bề mặt gồ ghề (đập búa / búa bi / khía / rãnh). Hình khắc ở mặt ngoài có thể giảm độ sắc nét.
        </div>
      )}

      {/* Standard Text/Symbol Engraving */}
      <div style={{ border: '1px solid #e2e8f0', borderRadius: '10px', padding: '0.9rem' }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', fontWeight: 700, cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={Boolean(eng.enabled)}
            onChange={(e) => toggleEnabled(e.target.checked)}
            data-testid="toggle-standard-engraving-3d"
          />
          <span>Khắc chữ &amp; biểu tượng tiêu chuẩn (+80.000 đ) — tối đa 2 vị trí ({items.length}/2)</span>
        </label>

        {eng.enabled && (
          <div style={{ marginTop: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
              <button
                type="button"
                className="ring-btn-secondary"
                disabled={items.length >= 2 || textCount >= 2}
                onClick={() => addItem('TEXT', 'Forever')}
                data-testid="add-text-engraving-3d"
                style={{ fontSize: '0.8rem', padding: '0.35rem 0.7rem' }}
              >
                + Thêm chữ ({textCount}/2)
              </button>
              <button
                type="button"
                className="ring-btn-secondary"
                disabled={items.length >= 2 || symbolCount >= 2}
                onClick={() => addItem('SYMBOL', '❤️')}
                data-testid="add-symbol-engraving-3d"
                style={{ fontSize: '0.8rem', padding: '0.35rem 0.7rem' }}
              >
                + Thêm biểu tượng ({symbolCount}/2)
              </button>
            </div>

            {items.map((item, idx) => {
              const key = `item:${item.id}`;
              const isSelected = key === selectedEngravingKey;
              return (
                <div
                  key={item.id}
                  onClick={() => onSelectEngraving?.(key)}
                  data-testid={`engraving-3d-item-${idx}`}
                  style={{
                    padding: '0.7rem',
                    borderRadius: '8px',
                    border: isSelected ? '2px solid #b45309' : '1px solid #cbd5e1',
                    background: '#f8fafc',
                  }}
                >
                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                    <input
                      type="text"
                      maxLength={50}
                      value={item.content || ''}
                      onChange={(e) => updateItemField(item.id, { content: e.target.value })}
                      placeholder="Nhập chữ hoặc chọn biểu tượng..."
                      data-testid={`engraving-content-input-${idx}`}
                      style={{ flex: '1 1 180px', padding: '0.4rem 0.6rem', borderRadius: '6px', border: '1px solid #cbd5e1' }}
                    />
                    <select
                      value={item.placement || 'INNER_BAND'}
                      onChange={(e) => updateItemField(item.id, { placement: e.target.value })}
                      data-testid={`engraving-placement-select-${idx}`}
                      style={{ padding: '0.4rem 0.6rem', borderRadius: '6px', border: '1px solid #cbd5e1' }}
                    >
                      <option value="INNER_BAND">Mặt trong (Lòng nhẫn)</option>
                      <option value="OUTER_BAND">Mặt ngoài (Thân nhẫn)</option>
                    </select>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeItem(item.id);
                      }}
                      style={{ padding: '0.35rem 0.6rem', borderRadius: '6px', border: '1px solid #fecaca', background: '#fef2f2', color: '#b91c1c', fontSize: '0.78rem', cursor: 'pointer' }}
                    >
                      Xóa
                    </button>
                  </div>
                  {(item.type || 'TEXT').toUpperCase() === 'SYMBOL' && (
                    <div style={{ display: 'flex', gap: '0.35rem', marginTop: '0.4rem', flexWrap: 'wrap' }}>
                      {QUICK_SYMBOLS.map((sym) => (
                        <button
                          key={sym}
                          type="button"
                          onClick={() => updateItemField(item.id, { content: sym })}
                          style={{ padding: '0.2rem 0.45rem', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer' }}
                        >
                          {sym}
                        </button>
                      ))}
                    </div>
                  )}
                  {renderTransformControls(item, false)}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Custom Laser Image Upload */}
      <div style={{ border: '1px solid #e2e8f0', borderRadius: '10px', padding: '0.9rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>Khắc hình ảnh cá nhân hóa (+100.000 đ / ảnh)</div>
            <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
              Khung đen trắng laser 160×160 px ({customImages.length}/2 ảnh). Ảnh tự co kích thước vừa mặt nhẫn 3D.
            </div>
          </div>
          <label
            style={{
              padding: '0.4rem 0.75rem',
              borderRadius: '8px',
              border: '1px solid #b45309',
              background: customImages.length >= 2 ? '#e2e8f0' : '#fffbeb',
              color: customImages.length >= 2 ? '#64748b' : '#92400e',
              fontWeight: 600,
              fontSize: '0.82rem',
              cursor: customImages.length >= 2 ? 'not-allowed' : 'pointer',
            }}
          >
            + Tải ảnh khắc ({customImages.length}/2)
            <input
              type="file"
              accept="image/*"
              disabled={customImages.length >= 2}
              onChange={handleImageUpload}
              style={{ display: 'none' }}
              data-testid="upload-custom-image-3d"
            />
          </label>
        </div>

        {imageNotice && <div style={{ color: '#b91c1c', fontSize: '0.8rem', marginTop: '0.4rem' }}>{imageNotice}</div>}

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '0.75rem' }}>
          {customImages.map((img, idx) => (
            <div
              key={img.id}
              onClick={() => onSelectEngraving?.(`image:${img.id}`)}
              data-testid={`custom-image-3d-item-${idx}`}
              style={{ padding: '0.75rem', borderRadius: '8px', border: selectedEngravingKey === `image:${img.id}` ? '2px solid #b45309' : '1px solid #cbd5e1', background: '#f8fafc' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem', gap: '0.5rem', flexWrap: 'wrap' }}>
                <strong>Ảnh laser #{idx + 1}</strong>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <select
                    value={img.placement || 'INNER_BAND'}
                    onChange={(e) => updateImageField(img.id, { placement: e.target.value })}
                    data-testid={`custom-image-placement-${idx}`}
                    style={{ padding: '0.3rem 0.5rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.8rem' }}
                  >
                    <option value="INNER_BAND">Mặt trong (Lòng nhẫn)</option>
                    <option value="OUTER_BAND">Mặt ngoài (Thân nhẫn)</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => removeImage(img.id)}
                    style={{ padding: '0.3rem 0.6rem', borderRadius: '6px', border: '1px solid #fecaca', background: '#fef2f2', color: '#b91c1c', fontSize: '0.78rem', cursor: 'pointer' }}
                  >
                    Xóa ảnh
                  </button>
                </div>
              </div>
              <LaserEngravingImageCropper
                imageSrc={img.imageUrl}
                contrast={img.contrast}
                sharpness={img.sharpness}
                onChange={({ contrast, sharpness, cropX, cropY, previewDataUrl }) =>
                  updateImageField(img.id, {
                    contrast: contrast ?? img.contrast,
                    sharpness: sharpness ?? img.sharpness,
                    cropX: cropX ?? img.cropX,
                    cropY: cropY ?? img.cropY,
                    previewDataUrl: previewDataUrl || img.previewDataUrl,
                    processedPreviewReference: previewDataUrl || img.processedPreviewReference,
                  })
                }
              />
              {renderTransformControls(img, true)}
            </div>
          ))}
        </div>
      </div>

      <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
        💡 Để có thể khắc lazer vân tay, các bạn hãy đến cửa hàng lấy vân tay trực tiếp nhé.
      </div>
    </div>
  );
}
