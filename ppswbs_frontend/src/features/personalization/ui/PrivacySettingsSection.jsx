import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useT } from '../../../shared/i18n/I18nProvider';
import { usePersonalizationApi } from '../application/usePersonalizationApi';
import { messages } from '../messages';
import './privacy-settings.css';

/**
 * "Privacy" section of the Member profile (015 FR-018, FR-021, WF-01, WF-02, WF-04). The switch shows ON only when
 * the stored state is ON (NOT_ANSWERED and OFF both read as off). A failed change puts the switch back with a
 * message; deletion asks for confirmation first and keeps the button after a failure. Mounted only for Members.
 */
export function PrivacySettingsSection() {
  const t = useT(messages);
  const api = usePersonalizationApi();
  const [load, setLoad] = useState({ status: 'loading', on: false });
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const alive = useRef(false);

  // Set again on every mount: StrictMode mounts, unmounts and mounts again in development.
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  const read = useCallback(() => {
    setLoad(current => ({ ...current, status: 'loading' }));
    api.getSetting()
      .then(setting => { if (alive.current) setLoad({ status: 'ready', on: setting?.state === 'ON' }); })
      .catch(() => { if (alive.current) setLoad(current => ({ ...current, status: 'error' })); });
  }, [api]);

  useEffect(() => { read(); }, [read]);

  const toggle = () => {
    if (saving) return;
    const previous = load.on;
    const next = !previous;
    setSaving(true);
    setNotice(null);
    setLoad(current => ({ ...current, on: next }));
    api.updateSetting(next ? 'ON' : 'OFF')
      .then(setting => {
        if (!alive.current) return;
        setLoad({ status: 'ready', on: setting?.state === 'ON' });
        setNotice({ kind: 'success', text: t('privacy.saved') });
      })
      .catch(() => {
        if (!alive.current) return;
        setLoad(current => ({ ...current, on: previous }));
        setNotice({ kind: 'error', text: t('privacy.saveError') });
      })
      .finally(() => { if (alive.current) setSaving(false); });
  };

  const remove = () => {
    setDeleting(true);
    setNotice(null);
    api.deleteViews()
      .then(() => {
        if (!alive.current) return;
        setConfirming(false);
        setNotice({ kind: 'success', text: t('privacy.deleted') });
      })
      .catch(() => {
        if (!alive.current) return;
        setConfirming(false);
        setNotice({ kind: 'error', text: t('privacy.deleteError') });
      })
      .finally(() => { if (alive.current) setDeleting(false); });
  };

  return (
    <section className="account-card privacy-settings" aria-labelledby="privacy-settings-heading">
      <h2 id="privacy-settings-heading" className="account-card-title">{t('privacy.title')}</h2>

      {notice && (
        <div className={`account-alert ${notice.kind === 'success' ? 'account-alert-success' : 'account-alert-error'}`}
          role={notice.kind === 'success' ? 'status' : 'alert'}>
          {notice.text}
        </div>
      )}

      {load.status === 'loading' && (
        <div className="privacy-skeleton" aria-busy="true">
          <span className="sr-only" role="status">{t('privacy.loading')}</span>
          <div className="privacy-skeleton-line" aria-hidden="true" />
          <div className="privacy-skeleton-line short" aria-hidden="true" />
        </div>
      )}

      {load.status === 'error' && (
        <div className="account-alert account-alert-error" role="alert">
          {t('privacy.loadError')}{' '}
          <button type="button" className="account-btn account-btn-secondary" onClick={read}>{t('privacy.retry')}</button>
        </div>
      )}

      {load.status === 'ready' && (
        <>
          <div className="privacy-row">
            <div>
              <span id="privacy-switch-label" className="privacy-label">{t('privacy.switch')}</span>
              <p id="privacy-switch-help" className="privacy-help">{t('privacy.switchHelp')}</p>
            </div>
            <button type="button" role="switch" aria-checked={load.on} aria-labelledby="privacy-switch-label"
              aria-describedby="privacy-switch-help" className={`privacy-switch${load.on ? ' on' : ''}`}
              disabled={saving} onClick={toggle}>
              <span className="privacy-switch-knob" aria-hidden="true" />
            </button>
          </div>

          <div className="privacy-row">
            <div>
              <span className="privacy-label">{t('privacy.delete')}</span>
              <p id="privacy-delete-help" className="privacy-help">{t('privacy.deleteHelp')}</p>
            </div>
            {!confirming && (
              <button type="button" className="account-btn account-btn-danger" aria-describedby="privacy-delete-help"
                onClick={() => { setNotice(null); setConfirming(true); }}>
                {t('privacy.delete')}
              </button>
            )}
          </div>

          {confirming && (
            <div className="privacy-confirm" role="alertdialog" aria-labelledby="privacy-confirm-title"
              aria-describedby="privacy-confirm-scope privacy-confirm-body">
              <strong id="privacy-confirm-title">{t('privacy.confirmTitle')}</strong>
              {/* US3 scenario 4: the confirmation says only viewing history goes, orders and cart stay. */}
              <p id="privacy-confirm-scope">{t('privacy.deleteHelp')}</p>
              <p id="privacy-confirm-body">{t('privacy.confirmBody')}</p>
              <div className="privacy-confirm-actions">
                <button type="button" className="account-btn account-btn-danger" disabled={deleting} onClick={remove}>
                  {deleting ? t('privacy.deleting') : t('privacy.confirmDelete')}
                </button>
                <button type="button" className="account-btn account-btn-secondary" disabled={deleting}
                  onClick={() => setConfirming(false)}>
                  {t('privacy.cancel')}
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
