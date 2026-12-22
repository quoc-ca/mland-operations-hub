import React from 'react';
import { useRouteError } from 'react-router';
import { useT } from '../shared/i18n/I18nProvider';
import { sharedMessages } from '../shared/ui/messages';

const CHUNK_LOAD_ERROR_PATTERN = /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Loading chunk/i;

export function isChunkLoadError(error) {
  const message = error instanceof Error ? error.message : String(error ?? '');
  return CHUNK_LOAD_ERROR_PATTERN.test(message);
}

/**
 * Root route errorElement replacing React Router's default developer error screen.
 * Shows bilingual recovery copy with an explicit reload button (no auto-reload).
 */
export default function RouteErrorFallback({ onReload = () => window.location.reload() }) {
  const error = useRouteError();
  const t = useT(sharedMessages);
  const chunkError = isChunkLoadError(error);

  return (
    <main className="public-page route-error-page" role="alert">
      <div className="container empty-state" style={{ textAlign: 'center', padding: '4rem 1rem' }}>
        <h1 style={{ fontSize: '1.75rem', fontWeight: 600, color: '#111827', margin: '0 0 0.75rem' }}>
          {t('errorBoundary.title')}
        </h1>
        <p style={{ color: '#4b5563', maxWidth: '500px', margin: '0 auto 1.5rem', lineHeight: '1.5' }}>
          {t(chunkError ? 'errorBoundary.chunkBody' : 'errorBoundary.body')}
        </p>
        <button type="button" className="button primary" onClick={onReload}>
          {t('errorBoundary.reload')}
        </button>
      </div>
    </main>
  );
}
