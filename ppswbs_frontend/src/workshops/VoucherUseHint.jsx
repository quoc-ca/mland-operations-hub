import React from 'react';
import { useAuth } from '../shared/auth/AuthProvider';
import { useT } from '../shared/i18n/I18nProvider';
import { needsSaving } from '../features/loyalty-promotion/domain/productOffers';
import { messages } from './messages';

/**
 * One line saying how a voucher of the offer dialogs is used: it must be saved first, or it is picked while booking.
 * Workshop vouchers are Member-only (003.1 FR-052a), so a Guest is told to sign in.
 */
export function VoucherUseHint({ program, saved = false, className, style }) {
  const t = useT(messages);
  const { status } = useAuth();
  if (status === 'loading') return null;
  let key = 'list.popupUsePublic';
  if (saved || program.saved) key = 'list.popupUseSaved';
  else if (needsSaving(program)) key = 'list.popupUseClaim';
  else if (status !== 'signed-in') key = 'list.popupUseSignIn';
  return <span className={className} style={style}>{t(key)}</span>;
}
