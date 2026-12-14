import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../../../shared/auth/AuthProvider';
import { useRole } from '../../../shared/auth/useRole';
import { useT } from '../../../shared/i18n/I18nProvider';
import { usePersonalizationApi } from '../application/usePersonalizationApi';
import { consumeInteractiveSignIn, hasInteractiveSignIn, INTERACTIVE_SIGN_IN } from '../application/signInMarker';
import { messages } from '../messages';
import './personalization-prompt.css';

/**
 * Post-sign-in personalization prompt (015 WF-07, FR-020a–b). Shown only right after an interactive sign-in
 * (marker), for a MEMBER whose state is NOT_ANSWERED. "Turn on" saves ON, "No, thanks" saves OFF; closing (×, Esc)
 * saves nothing, so the prompt comes back at the next sign-in. It never navigates. A save failure keeps the dialog
 * open with a message. Reloading the page does not show it again: the marker is read once.
 */
export function PersonalizationPrompt() {
  const t = useT(messages);
  const { status } = useAuth();
  const role = useRole();
  const api = usePersonalizationApi();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const [signals, setSignals] = useState(0);
  const dialog = useRef(null);
  const firstButton = useRef(null);
  const returnFocus = useRef(null);
  const mounted = useRef(false);

  useEffect(() => {
    const onMarked = () => setSignals(count => count + 1);
    window.addEventListener(INTERACTIVE_SIGN_IN, onMarked);
    return () => window.removeEventListener(INTERACTIVE_SIGN_IN, onMarked);
  }, []);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  // The marker is removed only by a still-mounted prompt once the answer is known, so a layout that is replaced while
  // the request runs (or the double effects of StrictMode in development) does not lose it. A non-Member drops it.
  useEffect(() => {
    if (status !== 'signed-in') {
      setOpen(false);
      return;
    }
    if (!hasInteractiveSignIn()) return;
    // The role can stay unknown right after a registration (it is read before the account exists), so an unknown
    // role still asks; the server answers 403 for a non-Member and that drops the marker below.
    if (role && role !== 'MEMBER') {
      consumeInteractiveSignIn();
      return;
    }
    api.getSetting()
      .then(setting => {
        if (mounted.current && consumeInteractiveSignIn() && setting?.state === 'NOT_ANSWERED') {
          returnFocus.current = document.activeElement;
          setFailed(false);
          setOpen(true);
        }
      })
      .catch(() => { if (mounted.current) consumeInteractiveSignIn(); });
  }, [status, role, api, signals]);

  const close = useCallback(() => {
    setOpen(false);
    const target = returnFocus.current;
    returnFocus.current = null;
    if (target && typeof target.focus === 'function' && document.contains(target)) target.focus();
  }, []);

  const choose = state => {
    setSaving(true);
    setFailed(false);
    api.updateSetting(state)
      .then(() => { if (mounted.current) close(); })
      .catch(() => { if (mounted.current) setFailed(true); })
      .finally(() => { if (mounted.current) setSaving(false); });
  };

  useEffect(() => {
    if (open) firstButton.current?.focus();
  }, [open]);

  if (!open) return null;

  const onKeyDown = event => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      if (!saving) close();
      return;
    }
    if (event.key !== 'Tab') return;
    const focusable = [...dialog.current.querySelectorAll('button:not([disabled])')];
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return (
    <div className="personalization-prompt-backdrop">
      <div ref={dialog} className="personalization-prompt" role="dialog" aria-modal="true"
        aria-labelledby="personalization-prompt-title" aria-describedby="personalization-prompt-body"
        onKeyDown={onKeyDown}>
        <button type="button" className="personalization-prompt-close" aria-label={t('prompt.close')}
          disabled={saving} onClick={close}>×</button>
        <h2 id="personalization-prompt-title">{t('prompt.title')}</h2>
        <p id="personalization-prompt-body">{t('prompt.body')}</p>
        {failed && <p className="personalization-prompt-error" role="alert">{t('prompt.error')}</p>}
        {saving && <p className="personalization-prompt-saving" role="status">{t('prompt.saving')}</p>}
        <div className="personalization-prompt-actions">
          <button ref={firstButton} type="button" className="personalization-prompt-primary" disabled={saving}
            onClick={() => choose('ON')}>
            {t('prompt.turnOn')}
          </button>
          <button type="button" className="personalization-prompt-secondary" disabled={saving}
            onClick={() => choose('OFF')}>
            {t('prompt.noThanks')}
          </button>
        </div>
      </div>
    </div>
  );
}
