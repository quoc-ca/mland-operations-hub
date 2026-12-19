import React, { useEffect, useMemo, useState } from 'react';
import { useFormat, useLanguage, useT } from '../../../../shared/i18n/I18nProvider';
import { messages as retailMessages } from '../../messages';
import { sharedMessages } from '../../../../shared/ui/messages';
import { VoucherTicketCard } from '../../../../shared/ui/VoucherTicketCard';
import { reasonText } from './voucherOptions';

const toBig = value => (/^[0-9]+$/.test(String(value ?? '')) ? BigInt(value) : null);
/** Marketplace-style short money: 50000 -> "50k", 1000000 -> "1 triệu" ("1M" in English), otherwise the full amount. */
export function shortMoney(value, format, t) {
  const amount = toBig(value);
  if (amount == null) return '—';
  if (amount >= 1_000_000n && amount % 1_000_000n === 0n) return t('voucher.millions', { count: String(amount / 1_000_000n) });
  if (amount >= 1_000n && amount % 1_000n === 0n) return `${amount / 1_000n}k`;
  return format.money(amount.toString());
}

/** Estimated saving of a voucher on a subtotal, or null when its terms are unknown. */
export function voucherSaving(voucher, subtotal) {
  const base = toBig(subtotal);
  const discount = voucher.discount;
  if (base == null || !discount) return null;
  if (discount.kind === 'FIXED') {
    const fixed = toBig(discount.amount);
    return fixed == null ? null : (fixed < base ? fixed : base);
  }
  const percent = Number(discount.percentage);
  if (!Number.isFinite(percent)) return null;
  const raw = (base * BigInt(Math.round(percent * 1_000_000))) / 100_000_000n;
  const cap = toBig(discount.maxDiscountAmount);
  return cap != null && raw > cap ? cap : raw;
}

function voucherHeadlineParts(voucher, format, t, language) {
  const isEn = language === 'en';
  const discount = voucher.discount;
  if (!discount) return { headline: voucher.name || voucher.code, capText: '' };
  if (discount.kind === 'FIXED') {
    return {
      headline: t('voucher.fixedOff', { amount: shortMoney(discount.amount, format, t) }),
      capText: '',
    };
  }
  const percent = Number(discount.percentage);
  const label = Number.isFinite(percent) ? `${Number(percent.toFixed(2))}%` : discount.percentage;
  const cap = discount.maxDiscountAmount ? shortMoney(discount.maxDiscountAmount, format, t) : null;
  return {
    headline: t('voucher.percentOff', { label }),
    capText: cap ? (isEn ? `Max ${cap}` : `Tối đa ${cap}`) : '',
  };
}

const EXPIRY_LOCALES = { vi: 'vi-VN', en: 'en-GB' };
const expiryLabel = (value, t, language) => value
  ? `${t('voucher.expires')}: ${new Date(value).toLocaleDateString(EXPIRY_LOCALES[language] || EXPIRY_LOCALES.vi, { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric' }).replace(/\//g, '.')}`
  : '';

/** FE-06 Kho Voucher availability in words (2026-11-23), instead of one "cannot be used now" for every case. */
const AVAILABILITY_CODES = ['SCHEDULED', 'PAUSED', 'EXPIRED', 'NO_PUBLIC_TARGET', 'NO_USES_LEFT', 'MEMBER_LIMIT_REACHED'];

/**
 * Unified Atelier Light voucher modal for Retail Checkout (matching Workshop Booking layout):
 * - Left black MLAND stamp separated from right content by dashed divider + semicircular notches
 * - Line 1 (H3): Giảm X% + smaller Tối đa ...
 * - Line 2 (H4): Tên Voucher - Mã ID
 * - Line 3 (optional): Đơn tối thiểu / HSD or ineligible reason
 */
export function VoucherPicker({ vouchers, selectedCode, subtotal, rejectedCodes, options = null, onConfirm, onClose }) {
  const format = useFormat();
  const t = useT(retailMessages);
  const ts = useT(sharedMessages);
  const { language } = useLanguage();
  const [draft, setDraft] = useState(selectedCode || null);
  const [typedCode, setTypedCode] = useState('');
  const [typedError, setTypedError] = useState('');
  const base = toBig(subtotal);

  // Lock background scroll and allow Escape to close.
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = event => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  const rows = useMemo(() => {
    const list = vouchers.map(voucher => {
      const minimum = toBig(voucher.minimumEligibleAmount) ?? 0n;
      let reason = null;
      if (voucher.availability && voucher.availability !== 'ACTIVE') reason = AVAILABILITY_CODES.includes(voucher.availability) ? t(`voucher.availability.${voucher.availability}`) : t('voucher.unavailable');
      else if (base != null && base < minimum) reason = t('voucher.spendMoreToUseIt', { amount: format.money((minimum - base).toString()) });
      else if (options?.has(voucher.code) ? !options.get(voucher.code).eligible : rejectedCodes?.has(voucher.code)) reason = (options?.get(voucher.code)?.reason ? reasonText(options.get(voucher.code).reason, t) : null) || t('voucher.doesNotApplyToThe');
      // The saving FE-06 computed for these lines; an estimate only while that answer is not back yet.
      const real = options?.get(voucher.code);
      return { ...voucher, minimum, reason, saving: reason ? null : real ? real.saving : voucherSaving(voucher, subtotal) };
    });
    const usable = list.filter(item => !item.reason).sort((a, b) => (b.saving ?? 0n) > (a.saving ?? 0n) ? 1 : (b.saving ?? 0n) < (a.saving ?? 0n) ? -1 : 0);
    const blocked = list.filter(item => item.reason);
    return { usable, blocked, bestCode: usable[0]?.saving ? usable[0].code : null };
  }, [vouchers, rejectedCodes, subtotal, options, t]); // eslint-disable-line react-hooks/exhaustive-deps

  const typedIsNew = draft && !vouchers.some(item => item.code === draft);
  const toggle = code => setDraft(current => (current === code ? null : code));
  const applyTyped = () => {
    const code = typedCode.trim().toUpperCase();
    if (!code) { setTypedError(t('voucher.enterAVoucherCodeFirst')); return; }
    // Same rule as FE-06 promotion codes: 1-128 characters after trimming, no control characters.
    if ([...code].length > 128) { setTypedError(t('voucher.aVoucherCodeHasAt')); return; }
    if (/[\u0000-\u001F\u007F-\u009F]/.test(code)) { setTypedError(t('voucher.theVoucherCodeHasInvalid')); return; }
    const known = vouchers.find(item => item.code.toUpperCase() === code);
    setTypedError('');
    setDraft(known ? known.code : code);
    setTypedCode('');
  };
  const chosen = vouchers.find(item => item.code === draft);
  const chosenSaving = chosen ? voucherSaving(chosen, subtotal) : null;

  const renderCard = (voucher, disabled) => {
    const { headline, capText } = voucherHeadlineParts(voucher, format, t, language);
    const meta = [
      `${t('voucher.minSpend')} ${shortMoney(voucher.minimumEligibleAmount || '0', format, t)}`,
      expiryLabel(voucher.endAt, t, language),
    ].filter(Boolean).join(' · ');
    return (
      <VoucherTicketCard
        key={voucher.code}
        stampTitle="MLAND"
        stampSubtitle={t('voucher.productVoucher')}
        headline={headline}
        capText={capText}
        name={voucher.name || ''}
        code={voucher.code}
        metaText={meta}
        reasonText={voucher.reason || ''}
        bestLabel={voucher.code === rows.bestCode ? t('voucher.bestChoice') : ''}
        selected={draft === voucher.code}
        disabled={disabled}
        role="radio"
        onClick={() => toggle(voucher.code)}
      />
    );
  };

  return (
    <div
      className="vtm-backdrop"
      role="presentation"
      onClick={event => { if (event.target === event.currentTarget) onClose(); }}
    >
      <section className="vtm-modal" role="dialog" aria-modal="true" aria-label={t('common.chooseAnMlandVoucher')}>
        <div className="vtm-head">
          <h2 className="vtm-title">{t('common.chooseAnMlandVoucher')}</h2>
          <button type="button" className="vtm-close" aria-label={ts('close')} onClick={onClose}>
            <span className="material-symbols-outlined" aria-hidden="true" style={{ fontSize: '20px' }}>close</span>
          </button>
        </div>

        <div className="vtm-entry">
          <input
            className="vtm-input"
            value={typedCode}
            maxLength="128"
            placeholder={t('common.enterAVoucherCode')}
            onChange={event => { setTypedCode(event.target.value); setTypedError(''); }}
            onKeyDown={event => { if (event.key === 'Enter') applyTyped(); }}
          />
          <button type="button" className="vtm-find-btn" disabled={!typedCode.trim()} onClick={applyTyped}>
            {t('common.apply')}
          </button>
          {typedError && <p className="vtm-search-msg is-err">{typedError}</p>}
        </div>

        <div className="vtm-list-wrap" role="radiogroup" aria-label={t('voucher.yourVouchers')}>
          <h3 className="vtm-subhead">{t('voucher.productVouchers')}</h3>
          <div className="vtm-list">
            {typedIsNew && (
              <VoucherTicketCard
                stampTitle="MLAND"
                stampSubtitle={t('voucher.enteredCode')}
                headline={draft}
                code={draft}
                metaText={t('voucher.conditionsAreCheckedWhenApplied')}
                selected
                role="radio"
                onClick={() => toggle(draft)}
              />
            )}
            {rows.usable.length === 0 && rows.blocked.length === 0 && !typedIsNew && (
              <p className="muted" style={{ margin: 0 }}>{t('voucher.youHaveNoVouchersEnter')}</p>
            )}
            {rows.usable.map(voucher => renderCard(voucher, false))}
          </div>

          {rows.blocked.length > 0 && (
            <>
              <h3 className="vtm-subhead is-spaced">{t('voucher.notEligibleForThisOrder')}</h3>
              <div className="vtm-list">
                {rows.blocked.map(voucher => renderCard(voucher, true))}
              </div>
            </>
          )}
        </div>

        <div className="vtm-foot">
          <span className="vtm-foot-summary">
            {draft ? (
              <>
                {t('voucher.1VoucherSelected')}
                {chosenSaving ? <>{t('voucher.saves')} <b>{format.money(chosenSaving.toString())}</b></> : null}
              </>
            ) : t('voucher.noVoucherSelected')}
          </span>
          <button type="button" className="vtm-apply-btn is-compact" onClick={() => onConfirm(draft)}>
            {t('voucher.ok')}
          </button>
        </div>
      </section>
    </div>
  );
}
