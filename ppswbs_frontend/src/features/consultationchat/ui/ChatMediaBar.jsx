import React, { useState } from 'react';
import ProtectedMediaImg from '../../../shared/ui/ProtectedMediaImg';
import { newCommandId } from '../../../shared/api/http';

const MAX_IMAGES = 3;
const MAX_TOTAL_BYTES = 10 * 1024 * 1024;

export function ChatMediaPickerButton({
  api,
  conversationReference,
  images,
  onChange,
  onError,
  disabled,
  label,
  uploadingLabel,
  errMaxMsg,
  errTypeMsg,
  errSizeMsg,
  errUnavailableMsg,
  compactIconOnly = false,
}) {
  const [uploading, setUploading] = useState(false);

  async function handleFiles(e) {
    const files = Array.from(e.target.files || []);
    if (!files.length || !conversationReference) return;
    if (images.length + files.length > MAX_IMAGES) {
      onError?.(errMaxMsg);
      e.target.value = '';
      return;
    }
    if (files.some((f) => !['image/jpeg', 'image/png', 'image/webp'].includes(f.type))) {
      onError?.(errTypeMsg);
      e.target.value = '';
      return;
    }
    const existingBytes = images.reduce((sum, img) => sum + (img.byteCount || 0), 0);
    const newBytes = files.reduce((sum, f) => sum + f.size, 0);
    if (existingBytes + newBytes > MAX_TOTAL_BYTES) {
      onError?.(errSizeMsg);
      e.target.value = '';
      return;
    }

    onError?.(null);
    setUploading(true);
    try {
      const uploaded = [];
      for (const file of files) {
        // eslint-disable-next-line no-await-in-loop
        const res = await api.uploadChatMedia(newCommandId(), conversationReference, file);
        uploaded.push({
          mediaId: res.mediaId,
          previewUrl: res.previewUrl,
          byteCount: res.byteCount || file.size,
        });
      }
      onChange((prev) => [...prev, ...uploaded]);
    } catch (err) {
      onError?.(err?.message || errUnavailableMsg);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  if (compactIconOnly) {
    return (
      <label
        className={`consultation-media-icon-btn ${disabled || uploading || images.length >= MAX_IMAGES ? 'is-disabled' : ''}`}
        data-testid="chat-attach-image-btn"
        title={uploading ? uploadingLabel : `${label} (${images.length}/${MAX_IMAGES})`}
        aria-label={uploading ? uploadingLabel : `${label} (${images.length}/${MAX_IMAGES})`}
      >
        <span className="material-symbols-outlined" aria-hidden="true">
          {uploading ? 'hourglass_top' : 'image'}
        </span>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          style={{ display: 'none' }}
          onChange={handleFiles}
          disabled={disabled || uploading || images.length >= MAX_IMAGES}
          data-testid="chat-image-file-input"
        />
      </label>
    );
  }

  return (
    <label
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '0.3rem',
        padding: '0.35rem 0.65rem',
        borderRadius: '8px',
        border: '1px solid #cbd5e1',
        background: '#f8fafc',
        color: '#334155',
        fontSize: '0.8rem',
        fontWeight: 600,
        cursor: disabled || uploading || images.length >= MAX_IMAGES ? 'not-allowed' : 'pointer',
        opacity: disabled || uploading || images.length >= MAX_IMAGES ? 0.6 : 1,
      }}
      data-testid="chat-attach-image-btn"
    >
      <span>📷 {uploading ? uploadingLabel : `${label} (${images.length}/${MAX_IMAGES})`}</span>
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        style={{ display: 'none' }}
        onChange={handleFiles}
        disabled={disabled || uploading || images.length >= MAX_IMAGES}
        data-testid="chat-image-file-input"
      />
    </label>
  );
}

export function ChatPendingImageBar({ images, onRemove }) {
  if (!images || images.length === 0) return null;
  return (
    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.5rem' }} data-testid="chat-pending-images">
      {images.map((img, idx) => (
        <div key={img.mediaId || idx} style={{ position: 'relative', width: '64px', height: '64px' }}>
          <ProtectedMediaImg
            src={img.previewUrl}
            alt={`Attachment ${idx + 1}`}
            style={{ width: '64px', height: '64px', objectFit: 'cover', borderRadius: '6px', border: '1px solid #cbd5e1' }}
          />
          <button
            type="button"
            onClick={() => onRemove(idx)}
            aria-label="Remove image"
            style={{
              position: 'absolute',
              top: '-6px',
              right: '-6px',
              width: '20px',
              height: '20px',
              borderRadius: '999px',
              border: 'none',
              background: '#ef4444',
              color: '#fff',
              fontSize: '12px',
              cursor: 'pointer',
              lineHeight: 1,
            }}
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
}

export function ChatMessageBubbleContent({ msg }) {
  return (
    <>
      {msg.text ? <div>{msg.text}</div> : null}
      {Array.isArray(msg.imageUrls) && msg.imageUrls.length > 0 && (
        <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', marginTop: msg.text ? '0.4rem' : 0 }} data-testid="chat-message-images">
          {msg.imageUrls.map((url, idx) => (
            <ProtectedMediaImg
              key={`${url}-${idx}`}
              src={url}
              alt={`Chat image ${idx + 1}`}
              style={{ maxWidth: '180px', maxHeight: '180px', borderRadius: '8px', objectFit: 'cover', border: '1px solid rgba(0,0,0,0.12)' }}
            />
          ))}
        </div>
      )}
    </>
  );
}
