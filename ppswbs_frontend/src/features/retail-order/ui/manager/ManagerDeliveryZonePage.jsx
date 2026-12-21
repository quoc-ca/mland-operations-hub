import React, { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { RequireSession } from '../../../../shared/auth/RequireSession';
import { useFormat, useT } from '../../../../shared/i18n/I18nProvider';
import { ErrorNotice, Loading, SuccessNotice, useCommand, useResource } from '../../../../shared/ui/components';
import { useRetailApi } from '../../application/useRetailApi';
import { messages as retailMessages } from '../../messages';

/** Name search that ignores case and Vietnamese marks ("cua nam" finds "Phường Cửa Nam"). */
const fold = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().trim();

/**
 * "Vùng giao nội thành" (FR-08-054, FR-08-078): a Manager of the branch picks its inner-city wards among the
 * wards (phường) of the branch's province. The server decides who may save and which codes are accepted.
 * FR-08-096 (Session 2026-12-21): the branch's inner-city fee is set on the same screen and saved with the wards.
 */
export default function ManagerDeliveryZonePage() {
  const t = useT(retailMessages);
  return <div className="wsp-workspace">
    <main className="wsp-main payment-reconciliation delivery-zone-page">
      <div className="wsp-topline"><span className="retail-staff-crumb"><Link to="/home">{t('common.home')}</Link> {t('zone.title')}</span><span>● {t('common.backendAuthorized')}</span></div>
      <div className="wsp-page-heading"><div><h1>{t('zone.title')}</h1><p>{t('zone.intro')}</p></div></div>
      <RequireSession requiredText={t('zone.signIn')}><DeliveryZoneEditor /></RequireSession>
    </main>
  </div>;
}

function DeliveryZoneEditor() {
  const api = useRetailApi();
  const t = useT(retailMessages);
  const format = useFormat();
  const branches = useResource(() => api.listBranches(), []);
  const branchList = branches.data?.items || branches.data || [];
  const [locationId, setLocationId] = useState('');
  const selectedLocation = locationId || (branchList[0] ? String(branchList[0].id) : '');
  const zone = useResource(() => (selectedLocation ? api.getDeliveryZone(selectedLocation) : Promise.resolve(null)), [selectedLocation]);
  const saveCommand = useCommand();
  const [edit, setEdit] = useState({ zone: null, codes: [], fee: '' });
  const [search, setSearch] = useState('');
  const [saved, setSaved] = useState(false);
  const data = zone.data;
  const loadedCodes = useMemo(() => (data?.selected || []).map(ward => ward.code), [data]);
  // The unsaved choice belongs to the zone it was made on; a freshly loaded zone (other branch, after a save or a
  // reload) starts again from its saved wards.
  const draft = edit.zone === data ? edit.codes : loadedCodes;
  // FR-08-096: the fee as typed; 0 or more in steps of 1,000 VND, as the server checks (no upper limit).
  const loadedFee = data?.shopDeliveryFee ?? data?.defaultShopDeliveryFee ?? 30000;
  const feeText = edit.zone === data ? edit.fee : String(loadedFee);
  const fee = /^\d+$/.test(feeText.trim()) ? Number(feeText.trim()) : NaN;
  const feeValid = Number.isSafeInteger(fee) && fee >= 0 && fee % 1000 === 0;
  const names = useMemo(() => new Map([...(data?.suggestions || []), ...(data?.selected || [])]
    .filter(ward => ward.name).map(ward => [ward.code, ward.name])), [data]);
  const draftSet = new Set(draft);
  const matches = (data?.suggestions || []).filter(ward => !search.trim() || fold(ward.name).includes(fold(search)));
  const changed = draft.length !== loadedCodes.length || draft.some(code => !loadedCodes.includes(code))
    || (feeValid ? fee !== loadedFee : feeText !== String(loadedFee));
  const stale = saveCommand.error?.status === 409 && saveCommand.error?.code === 'RETAIL_ZONE_STALE';

  const toggle = code => {
    setSaved(false);
    setEdit({ zone: data, codes: draft.includes(code) ? draft.filter(item => item !== code) : [...draft, code], fee: feeText });
  };
  const changeFee = value => { setSaved(false); setEdit({ zone: data, codes: draft, fee: value }); };
  const changeBranch = value => { setSaved(false); setSearch(''); saveCommand.reset(); setLocationId(value); };
  const reload = async () => { saveCommand.reset(); setSaved(false); await zone.reload(); };
  const save = async () => {
    setSaved(false);
    const result = await saveCommand.run(() => api.saveDeliveryZone(selectedLocation, { expectedVersion: data.version, communeCodes: draft, shopDeliveryFee: fee }));
    if (result.ok) { setSaved(true); await zone.reload(); }
  };

  return <section className="workspace-card reconciliation-panel" aria-label={t('zone.title')}>
    <div className="reconciliation-filters">
      <label>{t('common.branch')}<select value={selectedLocation} onChange={event => changeBranch(event.target.value)}>{branchList.map(item => <option key={item.id} value={String(item.id)}>{item.name}</option>)}</select></label>
    </div>
    {(zone.loading || branches.loading) && <Loading />}
    {branches.error && <ErrorNotice error={branches.error} onRetry={branches.reload} />}
    {zone.error && <ErrorNotice error={zone.error} onRetry={zone.reload} />}
    {data && !zone.loading && (!data.provinceCode ? <p className="notice">{t('zone.noProvince')}</p> : <>
      <p>{t('zone.province')}: <strong>{data.provinceName || data.provinceCode}</strong></p>
      {!data.provinceName && <p className="notice" role="status">{t('zone.provinceMissing', { code: data.provinceCode })}</p>}
      <div className="zone-fee"><label htmlFor="zone-fee">{t('zone.fee')}</label>
        <span><input id="zone-fee" type="number" inputMode="numeric" min="0" step="1000" value={feeText}
          aria-invalid={!feeValid} aria-describedby="zone-fee-hint" onChange={event => changeFee(event.target.value)} /> đ</span>
      </div>
      <p id="zone-fee-hint" className={feeValid ? 'muted' : 'notice'} role={feeValid ? undefined : 'alert'}>
        {feeValid ? t('zone.feeHint', { fallback: format.money(data.defaultShopDeliveryFee ?? 30000) })
          : t('zone.feeInvalid')}
      </p>
      {data.outdatedWardCount > 0 && <p className="notice" role="status">{t('zone.outdated', { count: data.outdatedWardCount })}</p>}
      <h2>{t('zone.selected', { count: draft.length })}</h2>
      {draft.length === 0 ? <p className="muted">{t('zone.noneSelected')}</p>
        : <ul className="zone-chips" aria-label={t('zone.selected', { count: draft.length })}>{draft.map(code => <li key={code}><span>{names.get(code) || code}</span><button type="button" className="text-link" aria-label={t('zone.remove', { name: names.get(code) || code })} onClick={() => toggle(code)}>×</button></li>)}</ul>}
      <label className="zone-search">{t('zone.search')}<input type="search" value={search} placeholder={t('zone.searchPlaceholder')} onChange={event => setSearch(event.target.value)} /></label>
      <fieldset className="zone-suggestions"><legend>{t('zone.suggestions', { province: data.provinceName || data.provinceCode })}</legend>
        {matches.length === 0 ? <p className="muted">{t('zone.noMatch')}</p>
          : matches.map(ward => <label key={ward.code}><input type="checkbox" checked={draftSet.has(ward.code)} onChange={() => toggle(ward.code)} /> {ward.name}</label>)}
      </fieldset>
      {stale ? <div className="retail-conflict-notice" role="alert"><p>{t('error.RETAIL_ZONE_STALE')}</p><button type="button" className="button small outline" onClick={reload}>{t('zone.reload')}</button></div>
        : saveCommand.error && <ErrorNotice error={saveCommand.error} />}
      {saved && !changed && <SuccessNotice>{t('zone.saved')}</SuccessNotice>}
      <div className="retail-payment-actions"><button type="button" className="button primary" disabled={!changed || !feeValid || saveCommand.pending || stale} onClick={save}>{saveCommand.pending ? t('zone.saving') : t('zone.save')}</button></div>
    </>)}
  </section>;
}
