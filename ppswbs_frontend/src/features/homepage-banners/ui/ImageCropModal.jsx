import React, { useEffect, useRef, useState } from 'react';

export function ImageCropModal({ file, slot = 'primary', onCancel, onConfirm }) {
  const isPhone = slot === 'phone';
  const targetWidth = isPhone ? 640 : 1024;
  const targetHeight = isPhone ? 960 : 576;
  const aspectRatio = targetWidth / targetHeight;

  const [objectUrl, setObjectUrl] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [offsetX, setOffsetX] = useState(50);
  const [offsetY, setOffsetY] = useState(50);
  const [processing, setProcessing] = useState(false);
  const imgRef = useRef(null);
  const dragRef = useRef(null);

  useEffect(() => {
    if (!file) return undefined;
    const url = URL.createObjectURL(file);
    setObjectUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const handlePointerDown = (e) => {
    dragRef.current = { x: e.clientX, y: e.clientY, startX: offsetX, startY: offsetY };
  };

  const handlePointerMove = (e) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.x;
    const dy = e.clientY - dragRef.current.y;
    setOffsetX(Math.min(100, Math.max(0, Math.round(dragRef.current.startX - dx * 0.2))));
    setOffsetY(Math.min(100, Math.max(0, Math.round(dragRef.current.startY - dy * 0.2))));
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const handleCropAndUpload = () => {
    const img = imgRef.current;
    if (!img || !img.naturalWidth || !img.naturalHeight) {
      onConfirm(file);
      return;
    }
    setProcessing(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        onConfirm(file);
        return;
      }

      const natW = img.naturalWidth;
      const natH = img.naturalHeight;
      const natAspect = natW / natH;

      let baseCropW;
      let baseCropH;
      if (natAspect > aspectRatio) {
        baseCropH = natH;
        baseCropW = natH * aspectRatio;
      } else {
        baseCropW = natW;
        baseCropH = natW / aspectRatio;
      }

      const cropW = baseCropW / zoom;
      const cropH = baseCropH / zoom;
      const maxX = Math.max(0, natW - cropW);
      const maxY = Math.max(0, natH - cropH);
      const sx = (maxX * offsetX) / 100;
      const sy = (maxY * offsetY) / 100;

      ctx.drawImage(img, sx, sy, cropW, cropH, 0, 0, targetWidth, targetHeight);

      canvas.toBlob(
        (blob) => {
          setProcessing(false);
          if (!blob) {
            onConfirm(file);
            return;
          }
          const baseName = (file.name || 'banner').replace(/\.[^.]+$/, '');
          const croppedFile = new File([blob], `${baseName}-cropped.jpg`, {
            type: 'image/jpeg',
          });
          onConfirm(croppedFile);
        },
        'image/jpeg',
        0.92,
      );
    } catch {
      setProcessing(false);
      onConfirm(file);
    }
  };

  return (
    <div className="hbs-modal-backdrop" role="dialog" aria-modal="true" aria-label="Chọn vùng ảnh banner">
      <div className="hbs-modal-card" style={{ maxWidth: 640 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <h2 style={{ margin: 0, fontSize: 18 }}>
            Chọn vùng ảnh ({isPhone ? 'Phone 320×480' : 'Laptop / Tablet 1024×576'})
          </h2>
          <button type="button" onClick={onCancel}>
            Đóng
          </button>
        </div>
        <p style={{ margin: '0 0 10px', fontSize: 13, color: '#5b636e' }}>
          Kéo ảnh hoặc chỉnh thanh trượt để chọn đúng vùng hiển thị vừa với tỷ lệ banner.
        </p>

        <div
          style={{
            width: isPhone ? 240 : '100%',
            aspectRatio: `${targetWidth} / ${targetHeight}`,
            margin: '0 auto 12px',
            overflow: 'hidden',
            borderRadius: 8,
            border: '2px solid #eedc35',
            background: '#1a1a1a',
            cursor: 'grab',
            touchAction: 'none',
            position: 'relative',
          }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
        >
          {objectUrl && (
            <img
              ref={imgRef}
              src={objectUrl}
              alt="Crop preview"
              draggable={false}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                objectPosition: `${offsetX}% ${offsetY}%`,
                transform: `scale(${zoom})`,
                transformOrigin: `${offsetX}% ${offsetY}%`,
                userSelect: 'none',
              }}
            />
          )}
        </div>

        <div style={{ display: 'grid', gap: 8, marginBottom: 14, fontSize: 13 }}>
          <label>
            Thu phóng ({zoom.toFixed(1)}x)
            <input
              type="range"
              min="1"
              max="2.5"
              step="0.1"
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              style={{ width: '100%' }}
            />
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <label>
              Vị trí ngang ({offsetX}%)
              <input
                type="range"
                min="0"
                max="100"
                value={offsetX}
                onChange={(e) => setOffsetX(Number(e.target.value))}
                style={{ width: '100%' }}
              />
            </label>
            <label>
              Vị trí dọc ({offsetY}%)
              <input
                type="range"
                min="0"
                max="100"
                value={offsetY}
                onChange={(e) => setOffsetY(Number(e.target.value))}
                style={{ width: '100%' }}
              />
            </label>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <button type="button" disabled={processing} onClick={() => onConfirm(file)}>
            Dùng ảnh gốc
          </button>
          <button type="button" className="hbs-cta-primary" disabled={processing} onClick={handleCropAndUpload}>
            {processing ? 'Đang xử lý...' : 'Cắt & Tải lên'}
          </button>
        </div>
      </div>
    </div>
  );
}
