import React from 'react';
import { useT } from '../../../shared/i18n/I18nProvider';
import { bannerMessages } from './messages';
import './homepage-banners.css';

export function HomepageSplashGate({ phase }) {
  const t = useT(bannerMessages);
  if (!phase || phase === 'hidden') return null;

  return (
    <div
      className={`hbs-splash-gate${phase === 'checkmark' ? ' hbs-splash-gate--checkmark' : ''}`}
      role="status"
      aria-live="polite"
      data-testid="homepage-splash-gate"
    >
      {phase === 'checkmark' ? (
        <>
          <div className="hbs-splash-check" aria-hidden="true">
            ✓
          </div>
          <span>{t('splash.ready')}</span>
        </>
      ) : (
        <>
          <div className="hbs-splash-spinner" aria-hidden="true" />
          <span>{t('splash.loading')}</span>
        </>
      )}
    </div>
  );
}
