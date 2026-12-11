import React from 'react';
import { useLanguage, useT } from '../../../../shared/i18n/I18nProvider';
import { messages } from '../../messages';
import { localizeBilingualName } from '../../domain/designFormat';

export default function AttachmentControls3D({
  attachmentOptions = [],
  selectedAttachments = [],
  onToggleAttachment,
}) {
  const { language } = useLanguage();
  const lang = language === 'en' ? 'en' : 'vi';
  const t = useT(messages);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }} data-testid="attachment-controls-3d">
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
              padding: '0.7rem 0.8rem',
              borderRadius: '10px',
              border: '1px solid #e2e8f0',
              background: !att.selectable ? '#f8fafc' : selected ? '#eff6ff' : '#ffffff',
              opacity: att.selectable ? 1 : 0.65,
              cursor: att.selectable ? 'pointer' : 'not-allowed',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.25rem',
            }}
          >
            <div style={{ fontWeight: 700, fontSize: '0.88rem', color: '#0f172a' }}>
              {localizeBilingualName(att.name, lang)}
            </div>
            {lang === 'vi' && att.description && (
              <div style={{ fontSize: '0.78rem', color: '#64748b', lineHeight: 1.4 }}>{att.description}</div>
            )}
            {!att.selectable && (
              <div style={{ fontSize: '0.74rem', color: '#b45309' }}>{t('threed.pendingDifficulty')}</div>
            )}
          </button>
        );
      })}
    </div>
  );
}
