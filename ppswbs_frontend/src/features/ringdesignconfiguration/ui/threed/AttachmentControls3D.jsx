import React from 'react';
import { useT } from '../../../../shared/i18n/I18nProvider';
import { messages } from '../../messages';
import { wholeMoney } from '../../domain/designFormat';

export default function AttachmentControls3D({
  attachmentOptions = [],
  selectedAttachments = [],
  onToggleAttachment,
  fmt,
}) {
  const t = useT(messages);
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '0.75rem' }} data-testid="attachment-controls-3d">
      {attachmentOptions.map((att) => {
        const selected = selectedAttachments.some((a) => a.reference === att.reference);
        return (
          <button
            key={att.reference}
            type="button"
            disabled={!att.selectable}
            onClick={() => onToggleAttachment(att.reference)}
            data-testid={`att-3d-${att.reference}`}
            style={{
              textAlign: 'left',
              padding: '0.8rem',
              borderRadius: '10px',
              border: selected ? '2px solid #b45309' : '1px solid #e2e8f0',
              background: !att.selectable ? '#f8fafc' : selected ? '#fffbeb' : '#ffffff',
              opacity: att.selectable ? 1 : 0.65,
              cursor: att.selectable ? 'pointer' : 'not-allowed',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.35rem',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem' }}>
              <span style={{ fontWeight: 700, fontSize: '0.9rem', color: '#0f172a' }}>{att.name}</span>
              {selected && (
                <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#92400e', background: '#fde68a', padding: '0.1rem 0.45rem', borderRadius: '999px' }}>
                  {t('threed.attActive')}
                </span>
              )}
            </div>
            <div style={{ fontSize: '0.78rem', color: '#64748b', lineHeight: 1.4 }}>{att.description}</div>
            <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#b45309', marginTop: '0.15rem' }}>
              +{wholeMoney(fmt, att.unitPrice)}
            </div>
            {!att.selectable && (
              <div style={{ fontSize: '0.74rem', color: '#b45309' }}>{t('threed.pendingDifficulty')}</div>
            )}
          </button>
        );
      })}
    </div>
  );
}
