import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useT } from '../../../../shared/i18n/I18nProvider';
import { ErrorNotice, Loading, useResource } from '../../../../shared/ui/components';
import { useCatalogueApi } from '../../application/useCatalogueApi';
import { messages } from '../messages';
import { serverFieldErrors } from '../../domain/productRules';
import { PublicProductGrid } from './PublicProductGrid';
import { usePreferredCategories } from '../../../personalization';

const FILTERS = ['q', 'categoryId', 'minimumPrice', 'maximumPrice', 'canBuy', 'sort'];
const SORTS = ['', 'name-asc', 'price-asc', 'price-desc', 'newest'];
const PRICES = ['minimumPrice', 'maximumPrice'];

/**
 * T184 (US8 scenario 8, FR-032): a price filter is a whole number of 0 or more, below 1 billion VND (thinh
 * 2026-12-01), and the minimum is not above the maximum. Returns the fields to mark; empty when the filter can be sent.
 */
export const PRICE_FILTER_LIMIT = 1_000_000_000n;

export function invalidPriceFields(minimum, maximum) {
  const value = text => String(text ?? '').trim();
  const wrong = PRICES.filter((name, index) => {
    const text = value(index ? maximum : minimum);
    return text && (!/^\d+$/.test(text) || BigInt(text) >= PRICE_FILTER_LIMIT);
  });
  if (wrong.length) return wrong;
  const low = value(minimum); const high = value(maximum);
  return low && high && BigInt(low) > BigInt(high) ? [...PRICES] : [];
}

/** T071: public list. Search, filter, sort and page live in the URL so a link or Back keeps them. */
export default function PublicProductListPage() {
  const t = useT(messages);
  const api = useCatalogueApi();
  const [params, setParams] = useSearchParams();
  const criteria = Object.fromEntries(FILTERS.map(name => [name, params.get(name) || '']));
  const page = Number(params.get('page') || 0);
  const [draft, setDraft] = useState(criteria);
  // Back/Forward or a shared link changes the URL: show its criteria in the form again.
  useEffect(() => { setDraft(criteria); }, [params.toString()]); // eslint-disable-line react-hooks/exhaustive-deps

  // 015 (thinh 2026-12-01): with the default sort and no category filter, a Member's categories of interest come
  // first (no note on the page). The list waits for that answer so it does not load twice; failures keep the normal order.
  const preference = usePreferredCategories();
  const forYou = !criteria.sort && !criteria.categoryId && !criteria.q; // a search is never reordered
  const preferredCategoryIds = forYou ? preference.ids.join(',') : '';
  const preferredProductIds = preferredCategoryIds ? preference.productIds.join(',') : '';
  const waiting = forYou && !preference.ready;
  const products = useResource(() => (waiting ? new Promise(() => {}) : api.listPublicProducts({
    ...criteria, page: page || undefined, preferredCategoryIds: preferredCategoryIds || undefined,
    preferredProductIds: preferredProductIds || undefined,
  })), [params.toString(), waiting, preferredCategoryIds, preferredProductIds]);
  const categories = useResource(() => api.listAllPublicCategories(), []);

  const apply = event => {
    event.preventDefault();
    if (invalidPriceFields(draft.minimumPrice, draft.maximumPrice).length) return;
    const next = new URLSearchParams();
    FILTERS.forEach(name => { if (draft[name]) next.set(name, draft[name].trim ? draft[name].trim() : draft[name]); });
    setParams(next);
  };
  const goTo = target => {
    const next = new URLSearchParams(params);
    if (target > 0) next.set('page', String(target)); else next.delete('page');
    setParams(next);
  };
  const set = name => event => setDraft(current => ({ ...current, [name]: event.target.type === 'checkbox' ? (event.target.checked ? 'true' : '') : event.target.value }));

  const data = products.data;
  // The backend checks again; its field errors mark the same price boxes (a shared link may carry a wrong filter).
  const serverFields = serverFieldErrors(products.error);
  // Checked while typing (thinh 2026-12-01), not only on "Apply"; while the boxes still hold the values that were
  // sent, the backend's field errors decide which boxes are marked.
  const priceHint = invalidPriceFields(draft.minimumPrice, draft.maximumPrice);
  const sentPrices = PRICES.every(name => (draft[name] || '').trim() === (criteria[name] || '').trim());
  // Values that were already sent (a shared link) are judged by the backend only; edited values right away.
  const markedPrices = sentPrices ? PRICES.filter(name => serverFields[name]) : priceHint;
  const priceError = markedPrices.length > 0;
  const total = Number(data?.totalElements || 0);
  const lastPage = data ? Math.max(0, Math.ceil(total / (data.pageSize || 20)) - 1) : 0;

  return (
    <main className="public-page pm-theme pm-public pm-public-list">
      <p className="eyebrow">{t('public.eyebrow')}</p>
      <h1>{t('public.title')}</h1>
      <form className="filter-bar" onSubmit={apply} role="search">
        <label>{t('public.search')}<input value={draft.q} onChange={set('q')} maxLength={200} placeholder={t('public.searchPlaceholder')} /></label>
        <label>{t('public.category')}
          <select value={draft.categoryId} onChange={set('categoryId')}>
            <option value="">{t('public.allCategories')}</option>
            {(categories.data?.items || []).map(category => <option key={category.id} value={category.id}>{category.name}</option>)}
          </select>
        </label>
        <label>{t('public.sort')}
          <select value={draft.sort} onChange={set('sort')}>
            {SORTS.map(sort => <option key={sort || 'default'} value={sort}>{t(`public.sort.${sort || 'default'}`)}</option>)}
          </select>
        </label>
        <label>{t('public.minimumPrice')}<input inputMode="numeric" value={draft.minimumPrice} onChange={set('minimumPrice')}
          aria-invalid={markedPrices.includes('minimumPrice') || undefined} aria-describedby={priceError ? 'price-filter-error' : undefined} /></label>
        <label>{t('public.maximumPrice')}<input inputMode="numeric" value={draft.maximumPrice} onChange={set('maximumPrice')}
          aria-invalid={markedPrices.includes('maximumPrice') || undefined} aria-describedby={priceError ? 'price-filter-error' : undefined} /></label>
        <label className="check"><input type="checkbox" checked={draft.canBuy === 'true'} onChange={set('canBuy')} /> {t('public.onlyBuyable')}</label>
        <button className="button primary" type="submit">{t('public.apply')}</button>
        {priceError && <p id="price-filter-error" className="field-error" role="alert">{t('public.priceInvalid')}</p>}
      </form>

      {categories.error && !products.error && <ErrorNotice error={categories.error} messages={messages} onRetry={categories.reload} />}
      {products.loading && <Loading />}
      {!products.loading && products.error && (
        <div className="empty-state">
          <ErrorNotice error={products.error} messages={messages} onRetry={() => { products.reload(); if (categories.error) categories.reload(); }} />
        </div>
      )}
      {!products.loading && !products.error && data && (data.items.length === 0
        ? <div className="empty-state">{t('public.empty')}</div>
        : <>
          <p className="muted">{t('public.count', { count: total })}</p>
          <PublicProductGrid products={data.items} />
          <nav className="pager" aria-label={t('pager.label')}>
            <button type="button" className="button outline" disabled={page <= 0} onClick={() => goTo(page - 1)}>{t('pager.previous')}</button>
            <span>{t('pager.page', { page: page + 1, pages: lastPage + 1 })}</span>
            <button type="button" className="button outline" disabled={page >= lastPage} onClick={() => goTo(page + 1)}>{t('pager.next')}</button>
          </nav>
        </>)}
    </main>
  );
}

