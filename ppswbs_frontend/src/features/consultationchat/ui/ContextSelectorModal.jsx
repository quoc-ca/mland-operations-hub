import React, { useState, useEffect } from 'react';
import { useConsultationChatApi } from '../api/useConsultationChatApi';
import { consultationMessages } from '../messages';
import { useT } from '../../../shared/i18n/I18nProvider';
import { newCommandId } from '../../../shared/api/http';
import {
  isEmailNotVerifiedError,
  useEmailVerificationGate,
} from '../../accountmanagement';
import { useWorkshopRingDesignApi } from '../../ringdesignconfiguration/api/useWorkshopRingDesignApi';
import { RingDesignThumbnail } from '../../ringdesignconfiguration/ui/RingDesignThumbnail';
import { materialLabel, shapeLabel as resolveShapeLabel } from '../../ringdesignconfiguration/domain/designPreview';
import { messages as ringMessages } from '../../ringdesignconfiguration/messages';

function formatDayMonth(isoOrDate) {
  if (!isoOrDate) return '';
  const date = new Date(isoOrDate);
  if (Number.isNaN(date.getTime())) return '';
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}`;
}

export function ContextSelectorModal({ isOpen, onClose, onCreated }) {
  if (!isOpen) return null;
  return <ContextSelectorModalContent onClose={onClose} onCreated={onCreated} />;
}

function ContextSelectorModalContent({ onClose, onCreated }) {
  const isOpen = true;
  const t = useT(consultationMessages);
  const tRing = useT(ringMessages);
  const api = useConsultationChatApi();
  const designApi = useWorkshopRingDesignApi();
  const { ensureVerifiedEmail, openVerificationRequiredNotice } = useEmailVerificationGate();

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [options, setOptions] = useState([]);
  const [designMap, setDesignMap] = useState({});
  const [selectedContext, setSelectedContext] = useState(null);
  const [useGeneralConsultation, setUseGeneralConsultation] = useState(false);
  const [error, setError] = useState(null);

  // Lock background scroll and allow Escape to close while open.
  useEffect(() => {
    if (!isOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) {
      setSelectedContext(null);
      setUseGeneralConsultation(false);
      setError(null);
      setDesignMap({});
      return;
    }

    let active = true;
    setLoading(true);
    setError(null);

    Promise.all([
      api.getContextOptions(),
      designApi.listMyDesigns(null, true, false).catch(() => null),
    ])
      .then(([res, designsRes]) => {
        if (!active) return;
        const items = res?.items || [];
        const designs = Array.isArray(designsRes?.items)
          ? designsRes.items
          : (Array.isArray(designsRes) ? designsRes : []);
        const map = {};
        designs.forEach((d) => {
          if (d?.designId) map[d.designId] = d;
        });
        setDesignMap(map);
        setOptions(items);
        if (items.length > 0) {
          setSelectedContext(items[0]);
        }
      })
      .catch((err) => {
        if (active) setError(err.message || t('errorGeneral'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedContext && !useGeneralConsultation) {
      setError(t('selectContext'));
      return;
    }

    const verified = await ensureVerifiedEmail({ role: 'MEMBER' });
    if (!verified) return;

    setSubmitting(true);
    setError(null);

    try {
      const key = newCommandId();
      const body = {
        contextType: useGeneralConsultation ? null : selectedContext.contextType,
        contextReference: useGeneralConsultation ? null : selectedContext.contextReference,
        contextVersion: useGeneralConsultation ? null : selectedContext.designVersion,
      };

      const created = await api.createConversation(key, body);
      if (onCreated) {
        onCreated(created);
      }
      onClose();
    } catch (err) {
      if (isEmailNotVerifiedError(err)) {
        openVerificationRequiredNotice();
        return;
      }
      setError(err.message || t('errorGeneral'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="consultation-modal-overlay" onClick={onClose}>
      <div className="consultation-modal" onClick={(e) => e.stopPropagation()}>
        <div className="consultation-modal-header">
          <h3 className="consultation-modal-title">{t('selectContext')}</h3>
          <button
            type="button"
            className="btn-secondary-consultation"
            aria-label={t('cancel')}
            onClick={onClose}
          >
            <span className="material-symbols-outlined" aria-hidden="true" style={{ fontSize: '18px' }}>close</span>
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="consultation-modal-body">
            {error && <div className="consultation-alert error">{error}</div>}

            <p style={{ margin: 0, color: '#555' }}>{t('selectContextPrompt')}</p>

            <button
              type="button"
              className={`consultation-context-card ${useGeneralConsultation ? 'selected' : ''}`}
              onClick={() => { setUseGeneralConsultation(true); setSelectedContext(null); }}
            >
              {t('generalConsultation')}
            </button>

            {loading ? (
              <div style={{ textAlign: 'center', padding: '2rem', color: '#888' }}>
                {t('loadingContexts')}
              </div>
            ) : options.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '2rem', color: '#888' }}>
                {t('noContextAvailable')}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', maxHeight: '360px', overflowY: 'auto' }}>
                {options.map((opt) => {
                  const isSelected = !useGeneralConsultation
                    && selectedContext?.contextReference === opt.contextReference
                    && selectedContext?.designVersion === opt.designVersion;
                  const isWorkshop = opt.contextType === 'WORKSHOP_RING_DESIGN';
                  const fullDesign = isWorkshop ? designMap[opt.contextReference] : null;
                  const snapshot = fullDesign?.componentSnapshot || null;
                  const is3d = snapshot?.renderMode === '3D' || (!snapshot && String(opt.preview?.summary || '').includes('3D'));

                  const dateStr = formatDayMonth(fullDesign?.createdAt);
                  const title = isWorkshop
                    ? `${is3d ? 'Mẫu nhẫn 3D' : 'Mẫu nhẫn 2D'}${dateStr ? ` - ${dateStr}` : ''}`
                    : (opt.displayName || opt.displayCode);

                  let summaryLine = '';
                  if (snapshot) {
                    const matLabel = materialLabel(snapshot.materialReference, tRing) || '';
                    const shapeText = is3d
                      ? tRing('history.shape3d', { count: snapshot.sectorCount || snapshot.sectors?.length || 1 })
                      : (resolveShapeLabel(snapshot.shapeReference, tRing) || '');
                    const sizeVal = snapshot.ringSize || '';
                    const gemCount = (snapshot.components || []).reduce((sum, c) => sum + (Number(c.quantity) || 1), 0);
                    summaryLine = [
                      matLabel,
                      shapeText,
                      sizeVal ? `Size ${sizeVal}` : '',
                      gemCount > 0 ? tRing('stoneCount', { count: gemCount }) : '',
                    ].filter(Boolean).join(' · ');
                  } else if (opt.preview?.summary) {
                    summaryLine = opt.preview.summary;
                  }

                  return (
                    <div
                      key={`${opt.contextType}-${opt.contextReference}-v${opt.designVersion}`}
                      className={`consultation-context-card ${isSelected ? 'selected' : ''}`}
                      onClick={() => { setUseGeneralConsultation(false); setSelectedContext(opt); }}
                      style={{ alignItems: 'center' }}
                    >
                      <RingDesignThumbnail
                        snapshot={snapshot}
                        previewImageUrl={snapshot?.previewImageUrl || opt.preview?.imageUrl}
                        is3d={is3d}
                        width={64}
                        height={48}
                        alt={title}
                        fallbackIcon={isWorkshop ? 'diamond' : 'design_services'}
                      />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                          <span style={{ fontWeight: 700, fontSize: '0.95rem', color: '#0f172a' }}>
                            {title}
                          </span>
                          <span className="consultation-context-tag">
                            {is3d ? '3D' : isWorkshop ? '2D' : t('contextTypeIndependent')} · v{opt.designVersion}
                          </span>
                        </div>
                        {summaryLine && (
                          <div style={{ fontSize: '0.82rem', color: '#64748b', marginTop: '0.2rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {summaryLine}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="consultation-modal-footer">
            <button
              type="button"
              className="btn-secondary-consultation"
              onClick={onClose}
              disabled={submitting}
            >
              {t('cancel')}
            </button>
            <button
              type="submit"
              className="btn-primary-consultation"
              disabled={submitting || loading || (!useGeneralConsultation && options.length === 0)}
            >
              {submitting ? t('creating') : t('confirm')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
