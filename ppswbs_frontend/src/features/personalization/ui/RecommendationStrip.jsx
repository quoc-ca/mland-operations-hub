import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useT } from '../../../shared/i18n/I18nProvider';
import { PublicProductGrid } from '../../product-management';
import { RETAIL_CART_CHANGED } from '../../retail-order/infrastructure/retailApi';
import { usePersonalizationApi } from '../application/usePersonalizationApi';
import { messages } from '../messages';
import './recommendation-strip.css';

const SKELETON_CARDS = 4;

/**
 * "For you" strip of 015 (WF-05, FR-001–006), placed under the main content of the Member cart page (not on the order page, thinh 2026-12-01).
 * Loading shows four skeleton cards; an empty list or any failure hides the strip without a message (FR-006).
 * Reloads when the cart changes (RETAIL_CART_CHANGED); never retries on its own. A 403 does not leave the page
 * (the API call suppresses the shared access-denied routing).
 */
export function RecommendationStrip() {
  const t = useT(messages);
  const api = usePersonalizationApi();
  const [state, setState] = useState({ status: 'loading', items: [] });
  const latest = useRef(0);

  const load = useCallback(() => {
    const call = latest.current + 1;
    latest.current = call;
    api.listRecommendations()
      .then(list => {
        if (latest.current !== call) return;
        const items = Array.isArray(list?.items) ? list.items.filter(item => item?.product?.id) : [];
        setState({ status: items.length ? 'ready' : 'hidden', items });
      })
      .catch(() => {
        if (latest.current === call) setState({ status: 'hidden', items: [] });
      });
  }, [api]);

  useEffect(() => {
    load();
    window.addEventListener(RETAIL_CART_CHANGED, load);
    return () => {
      latest.current += 1;
      window.removeEventListener(RETAIL_CART_CHANGED, load);
    };
  }, [load]);

  if (state.status === 'hidden') return null;

  if (state.status === 'loading') {
    return (
      <section className="recommendation-strip" aria-busy="true" aria-label={t('strip.title')}>
        <h2 className="recommendation-strip-title">{t('strip.title')}</h2>
        <p className="sr-only" role="status">{t('strip.loading')}</p>
        <div className="recommendation-skeleton" aria-hidden="true">
          {Array.from({ length: SKELETON_CARDS }, (_, index) => <div key={index} className="recommendation-skeleton-card" />)}
        </div>
      </section>
    );
  }

  const reasons = new Map(state.items.map(item => [String(item.product.id), reasonText(t, item.reason)]));
  return (
    <section className="recommendation-strip" aria-labelledby="recommendation-strip-title">
      <h2 id="recommendation-strip-title" className="recommendation-strip-title">{t('strip.title')}</h2>
      <PublicProductGrid
        standalone
        products={state.items.map(item => item.product)}
        caption={product => reasons.get(String(product.id))}
      />
    </section>
  );
}

/** One reason line per product (FR-004); text, not colour only. */
export function reasonText(t, reason) {
  const code = reason?.code;
  if (code === 'PURCHASED' || code === 'IN_CART' || code === 'VIEWED') {
    return reason.sourceProductName ? t(`reason.${code}`, { name: reason.sourceProductName }) : null;
  }
  if (code === 'BEST_SELLER' || code === 'NEW_ARRIVAL') return t(`reason.${code}`);
  return null;
}
