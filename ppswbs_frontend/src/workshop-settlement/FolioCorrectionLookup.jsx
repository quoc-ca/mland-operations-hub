import React, { useEffect, useState } from 'react';
import { useCommand } from '../shared/ui/components';
import { useEnumLabel, useFormat, useT } from '../shared/i18n/I18nProvider';
import { statusTone } from '../shared/ui/statusTone';
import { messages } from './messages';
import { ProblemNotice } from './ui';

function CorrectionDetails({ correction }) {
  const t = useT(messages);
  const fmt = useFormat();
  const statusLabel = useEnumLabel(messages, 'correctionStatus');
  const refundLabel = useEnumLabel(messages, 'refundStatus');
  return (
    <dl className="ops-facts" aria-label={t('correction.details')}>
      <div><dt>{t('correction.reference')}</dt><dd>{correction.correctionReference}</dd></div>
      <div><dt>{t('correction.ticket')}</dt><dd>{correction.ticketCode}</dd></div>
      <div><dt>{t('correction.overcharge')}</dt><dd>{fmt.money(correction.overchargeAmount)}</dd></div>
      <div><dt>{t('correction.status')}</dt><dd><span className={`ops-status ${statusTone(correction.status)}`}>{statusLabel(correction.status)}</span></dd></div>
      {correction.refundId && <div><dt>{t('correction.refundId')}</dt><dd>{correction.refundId}</dd></div>}
      {correction.refundStatus && <div><dt>{t('correction.refundStatus')}</dt><dd><span className={`ops-status ${statusTone(correction.refundStatus)}`}>{refundLabel(correction.refundStatus)}</span></dd></div>}
    </dl>
  );
}

/**
 * 003.3 T127 (FR-050, FR-048): read-only view of one posted post-FINALIZED correction of a ticket folio, through
 * GET /workshop-tickets/{ticketCode}/folio/corrections/{ref} with the bearer. The backend decides who may read it; a
 * wrong reference and a hidden one both answer "not found". Owner decision 2026-12-01: there is no free-text lookup
 * by reference any more (nobody is ever sent one); the view only opens for the correction the Manager just posted.
 * Nothing on this view changes the correction.
 */
export default function FolioCorrectionLookup({ api, ticketCode, initialReference }) {
  const t = useT(messages);
  const [correction, setCorrection] = useState(null);
  const command = useCommand();

  useEffect(() => {
    if (!initialReference || !ticketCode) return;
    setCorrection(null);
    command.run(() => api.getFolioCorrection(ticketCode, initialReference))
      .then(out => { if (out.ok) setCorrection(out.result); });
    // Read once for the reference handed over.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialReference, ticketCode]);

  const notFound = command.error && (command.error.status === 404 || command.error.status === 403);
  return (
    <section className="folio-correction-view" aria-label={t('correction.lookupAria')}>
      {command.pending && <p role="status" className="muted small">{t('correction.loading')}</p>}
      {notFound
        ? <div className="notice error" role="alert"><p>{t('correction.notFound')}</p></div>
        : <ProblemNotice error={command.error} onRetry={command.retry} />}
      {correction && <CorrectionDetails correction={correction} />}
    </section>
  );
}
