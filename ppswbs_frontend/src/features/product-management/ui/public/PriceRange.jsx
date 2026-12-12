import React from 'react';
import { useT } from '../../../../shared/i18n/I18nProvider';
import { messages } from '../messages';

/** One price, or "minimum – maximum" when the sizes differ. */
export function PriceRange({ range, format }) {
  const t = useT(messages);
  if (!range?.minimum) return <span className="price">{t('public.pricePending')}</span>;
  if (!range.maximum || range.maximum === range.minimum) return <span className="price">{format.money(range.minimum)}</span>;
  return <span className="price">{format.money(range.minimum)} – {format.money(range.maximum)}</span>;
}
