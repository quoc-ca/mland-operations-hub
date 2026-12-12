import React, { useMemo } from 'react';
import RingPreview from './RingPreview';
import { derivePreviewModel } from '../domain/designPreview';

/**
 * Dedicated copy of the 2D Blank Configurator UI for Manager suggested models.
 * Locks size = 8, thickness = 1.8mm, bandWidth = 3.5mm, and hides engraving.
 */
export function ManagerModel2dConfigurator({
  options,
  materialReference,
  shapeReference,
  defaultComponents = { components: [], attachments: [] },
  onChange,
  lang = 'vi',
}) {
  const materials = options?.materials || [];
  const shapes = options?.shapes || [];
  const gemstones = options?.components || [];
  const attachments = options?.attachments || [];

  const componentsList = defaultComponents?.components || [];
  const attachmentsList = defaultComponents?.attachments || [];

  const previewModel = useMemo(
    () =>
      derivePreviewModel(
        {
          materialReference,
          shapeReference,
          ringSize: '8',
          thicknessMm: 1.8,
          bandWidthMm: 3.5,
          components: componentsList,
          attachments: attachmentsList,
          engraving: { enabled: false },
        },
        (k) => k
      ),
    [materialReference, shapeReference, componentsList, attachmentsList]
  );

  const totalGemQty = componentsList.reduce((sum, c) => sum + (Number(c.quantity) || 1), 0);

  const toggleGemstone = (ref) => {
    const existing = componentsList.find((c) => c.reference === ref);
    if (existing) {
      onChange({
        defaultComponents: {
          components: componentsList.filter((c) => c.reference !== ref),
          attachments: attachmentsList,
        },
      });
    } else if (totalGemQty < 10) {
      onChange({
        defaultComponents: {
          components: [...componentsList, { reference: ref, quantity: 1, placement: 'TOP_CENTER' }],
          attachments: attachmentsList,
        },
      });
    }
  };

  const toggleAttachment = (ref) => {
    const existing = attachmentsList.find((a) => a.reference === ref);
    if (existing) {
      onChange({
        defaultComponents: {
          components: componentsList,
          attachments: attachmentsList.filter((a) => a.reference !== ref),
        },
      });
    } else {
      onChange({
        defaultComponents: {
          components: componentsList,
          attachments: [...attachmentsList, { reference: ref, quantity: 1, placement: 'OUTER_SURFACE' }],
        },
      });
    }
  };

  return (
    <div
      data-testid="manager-2d-configurator"
      style={{
        border: '1px solid #cbd5e1',
        borderRadius: 10,
        padding: 12,
        background: '#f8fafc',
        display: 'grid',
        gridTemplateColumns: 'minmax(220px, 280px) 1fr',
        gap: 16,
        alignItems: 'start',
      }}
    >
      <div>
        <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 6, color: '#475569' }}>
          {lang === 'en' ? '2D Live Preview (Size 8 · 1.8mm × 3.5mm locked)' : 'Xem trước 2D (Khóa Size 8 · 1.8mm × 3.5mm)'}
        </div>
        <RingPreview previewModel={previewModel} readOnly={true} viewMode="side" />
      </div>

      <div style={{ display: 'grid', gap: 10 }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <label>
            {lang === 'en' ? 'Material' : 'Chất liệu'}
            {materials.length > 0 ? (
              <select
                value={materialReference || ''}
                onChange={(e) => onChange({ materialReference: e.target.value })}
                style={{ width: '100%' }}
              >
                {materials.map((m) => (
                  <option key={m.reference} value={m.reference}>
                    {m.name} ({m.reference})
                  </option>
                ))}
              </select>
            ) : (
              <input
                value={materialReference || ''}
                onChange={(e) => onChange({ materialReference: e.target.value })}
                style={{ width: '100%' }}
              />
            )}
          </label>

          <label>
            {lang === 'en' ? 'Shape' : 'Phom dáng'}
            {shapes.length > 0 ? (
              <select
                value={shapeReference || ''}
                onChange={(e) => onChange({ shapeReference: e.target.value })}
                style={{ width: '100%' }}
              >
                {shapes.map((s) => (
                  <option key={s.reference} value={s.reference}>
                    {s.name} ({s.reference})
                  </option>
                ))}
              </select>
            ) : (
              <input
                value={shapeReference || ''}
                onChange={(e) => onChange({ shapeReference: e.target.value })}
                style={{ width: '100%' }}
              />
            )}
          </label>
        </div>

        {gemstones.length > 0 && (
          <div>
            <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 4 }}>
              {lang === 'en' ? `Default Gemstones (${totalGemQty}/10)` : `Đá đính mặc định (${totalGemQty}/10)`}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {gemstones.map((g) => {
                const selected = componentsList.some((c) => c.reference === g.reference);
                return (
                  <button
                    key={g.reference}
                    type="button"
                    onClick={() => toggleGemstone(g.reference)}
                    style={{
                      padding: '4px 8px',
                      fontSize: 12,
                      borderRadius: 6,
                      border: selected ? '2px solid #0284c7' : '1px solid #cbd5e1',
                      background: selected ? '#e0f2fe' : '#ffffff',
                      cursor: 'pointer',
                    }}
                  >
                    {g.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {attachments.length > 0 && (
          <div>
            <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 4 }}>
              {lang === 'en' ? 'Default Attachments' : 'Chi tiết trang trí mặc định'}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {attachments.map((a) => {
                const selected = attachmentsList.some((att) => att.reference === a.reference);
                return (
                  <button
                    key={a.reference}
                    type="button"
                    onClick={() => toggleAttachment(a.reference)}
                    style={{
                      padding: '4px 8px',
                      fontSize: 12,
                      borderRadius: 6,
                      border: selected ? '2px solid #0284c7' : '1px solid #cbd5e1',
                      background: selected ? '#e0f2fe' : '#ffffff',
                      cursor: 'pointer',
                    }}
                  >
                    {a.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
