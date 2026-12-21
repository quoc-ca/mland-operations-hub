import React, { useEffect, useState } from 'react';
import { useFormat, useLanguage, useT } from '../shared/i18n/I18nProvider';
import { messages } from '../features/loyalty-promotion/ui/messages';
import { messages as workshopMessages } from './messages';
import { reasonTexts } from '../features/loyalty-promotion/ui/checkout/BenefitSelector';
import { VoucherTicketCard } from '../shared/ui/VoucherTicketCard';
import { big, unitDiscount } from '../features/loyalty-promotion/domain/productOffers';
import '../features/retail-order/ui/readyringsales.css';

// No quote yet: rank by the voucher's own ceiling (its cap, or its fixed amount).
const UNKNOWN_BASE = 10n ** 15n;

const isWhole = value => /^(0|[1-9][0-9]*)$/.test(String(value ?? ''));
const wholeOf = value => (isWhole(value) ? String(value) : null);

export const usableOffers = (offers, savedVouchers) => offers.filter(offer => offer.availability !== 'NO_USES_LEFT'
  && !savedVouchers.some(item => item.code === offer.code && item.availability && item.availability !== 'ACTIVE'));

/**
 * Voucher and points for a cart quote (003.1 FR-033, FR-034).
 */
export function CartBenefitPicker({ selection, onChange, savedVouchers = [], offers = [], packageIds = [], account, quote, autoDiscountName = '', pending }) {
  const format = useFormat();
  const { language } = useLanguage();
  const isEn = language === 'en';
  const t = useT(messages);
  const tw = useT(workshopMessages);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [typedCode, setTypedCode] = useState('');
  const [draftCode, setDraftCode] = useState('');
  const [searchNotice, setSearchNotice] = useState(null);

  const cartPackages = packageIds.map(String);
  const appliesHere = item => {
    if (item.scope && item.scope !== 'WORKSHOP') return false;
    const limited = (item.packageIds || []).map(String);
    return limited.length === 0 || cartPackages.length === 0 || limited.some(id => cartPackages.includes(id));
  };
  const usable = savedVouchers.filter(item => item.availability === 'ACTIVE' && appliesHere(item));
  const openOffers = usableOffers(offers, savedVouchers).filter(appliesHere);
  const benefitParts = offer => {
    const discount = offer?.discount;
    if (!discount) return { headline: '', capText: '' };
    if (discount.kind === 'PERCENT') {
      const percent = Number(discount.percentage);
      const label = Number.isFinite(percent) ? `${Number(percent.toFixed(2))}%` : `${discount.percentage}%`;
      const headline = isEn ? `${label} off` : `Giảm ${label}`;
      const capText = discount.maxDiscountAmount
        ? (isEn ? `Max ${format.money(discount.maxDiscountAmount)}` : `Tối đa ${format.money(discount.maxDiscountAmount)}`)
        : '';
      return { headline, capText };
    }
    return {
      headline: isEn ? `${format.money(discount.amount)} off` : `Giảm ${format.money(discount.amount)}`,
      capText: '',
    };
  };
  const offerByCode = Object.fromEntries(offers.map(offer => [offer.code, offer]));
  const suggestions = [
    ...usable.map(item => {
      const parts = benefitParts(offerByCode[item.code]);
      return { code: item.code, name: item.name, ...parts, saved: true };
    }),
    ...openOffers.filter(offer => !usable.some(item => item.code === offer.code))
      .map(offer => {
        const parts = benefitParts(offer);
        return { code: offer.code, name: offer.name, ...parts, saved: false };
      }),
  ];

  const voucherChosen = selection.choice === 'VOUCHER' && Boolean(selection.voucherCode);
  const selectedVoucher = savedVouchers.find(item => item.code === selection.voucherCode);
  const voucherRefused = voucherChosen && Boolean(quote) && wholeOf(quote.voucherDiscountVnd) === '0';

  const available = wholeOf(account?.availablePoints);
  const held = wholeOf(account?.heldPoints) && account.heldPoints !== '0' ? String(account.heldPoints) : null;

  const maxPoints = quote ? wholeOf(quote.maxPoints) : null;
  const minRedeem = quote ? wholeOf(account?.policy?.minRedeemPoints) || wholeOf(quote.minRedeemPoints) : wholeOf(account?.policy?.minRedeemPoints);
  const pointValue = (quote ? wholeOf(quote.pointValueVnd) : null) || wholeOf(account?.policy?.redeemPointValue);
  const limitKnown = maxPoints !== null;
  const belowMinimum = limitKnown && minRedeem !== null && BigInt(maxPoints) > 0n && BigInt(maxPoints) < BigInt(minRedeem);
  const canUsePoints = limitKnown && BigInt(maxPoints) > 0n && !belowMinimum;

  const requested = String(selection.requestedPoints ?? '0');
  const pointsOn = requested !== '0';
  const reasons = reasonTexts(quote, t, format).filter(Boolean);

  useEffect(() => {
    if (!pickerOpen) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = event => {
      if (event.key === 'Escape') setPickerOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [pickerOpen]);

  const openPicker = () => {
    setDraftCode(voucherChosen ? selection.voucherCode : '');
    setTypedCode('');
    setSearchNotice(null);
    setPickerOpen(true);
  };

  const handleFindCode = () => {
    const clean = String(typedCode || '').trim().toUpperCase();
    if (!clean) {
      setSearchNotice(null);
      return;
    }
    const found = suggestions.find(item => String(item.code || '').trim().toUpperCase() === clean);
    if (found) {
      setDraftCode(found.code);
      setSearchNotice({ ok: true, text: tw('benefit.codeFound', { name: found.name }) });
    } else {
      // Not one of the suggestions: the server decides when it is applied (FR-033), never this list.
      setDraftCode(clean);
      setSearchNotice({ ok: false, text: tw('benefit.codeNotListed', { code: clean }) });
    }
  };

  const toggleDraftCard = code => {
    setTypedCode('');
    setSearchNotice(null);
    setDraftCode(current => (current === code ? '' : code));
  };

  const commitVoucher = () => {
    // A code typed without pressing "Tìm mã" counts too.
    const typed = searchNotice ? '' : String(typedCode || '').trim().toUpperCase();
    const clean = typed || String(draftCode || '').trim();
    if (clean === (voucherChosen ? selection.voucherCode : '')) {
      setPickerOpen(false); // nothing changed: the points stay as they are
      return;
    }
    onChange({
      ...selection,
      choice: clean ? 'VOUCHER' : 'NONE',
      voucherCode: clean,
      requestedPoints: '0',
    });
    setPickerOpen(false);
  };

  // Order: a code just found, then the applied voucher, then the largest estimated discount on this quote.
  // The estimate only sorts the list; the server quote still decides what a voucher takes off (FR-033).
  const quoteBase = quote ? (big(quote.grossVnd) ?? 0n) - (big(quote.autoDiscountVnd) ?? 0n) : null;
  const estimateBase = quoteBase !== null && quoteBase > 0n ? quoteBase : UNKNOWN_BASE;
  const estimateOf = code => (offerByCode[code] ? unitDiscount(offerByCode[code], estimateBase) : 0n);
  const appliedCode = voucherChosen ? selection.voucherCode : '';
  const rankOf = code => {
    if (searchNotice?.ok && code === draftCode) return 0;
    if (code === appliedCode) return 1;
    return 2;
  };
  const orderedSuggestions = suggestions
    .map((item, index) => ({ item, index, rank: rankOf(item.code), estimate: estimateOf(item.code) }))
    .sort((a, b) => (a.rank - b.rank)
      || (a.estimate === b.estimate ? 0 : (a.estimate > b.estimate ? -1 : 1))
      || (a.index - b.index))
    .map(entry => entry.item);

  return (
    <section className="retail-benefits wkc-benefits" aria-label={tw('benefit.aria')}>
      <button type="button" className="wkc-benefit-card" onClick={openPicker}>
        <div className="wkc-benefit-line1">
          <span className="wkc-benefit-icon" aria-hidden="true">▣</span>
          <strong>{tw('benefit.voucher')}</strong>
        </div>
        <div className="wkc-benefit-line2">
          <span className={voucherChosen && !voucherRefused ? 'benefit-applied' : 'muted'}>
            {voucherChosen
              ? (selectedVoucher?.name || suggestions.find(item => item.code === selection.voucherCode)?.name || selection.voucherCode)
              : tw('benefit.chooseOrEnter')}
            {voucherRefused ? ` · ${tw('benefit.notApplied')}` : ''}
          </span>
          <span className="wkc-benefit-arrow" aria-hidden="true">›</span>
        </div>
      </button>

      <div className="wkc-benefit-card" aria-label={tw('benefit.pointsLabel')}>
        <div className="wkc-benefit-line1">
          <span className="wkc-benefit-icon" aria-hidden="true">Ⓟ</span>
          <strong>{tw('benefit.pointsLabel')}</strong>
        </div>
        <div className="wkc-benefit-line2">
          {available === null ? (
            <span className="muted">{tw('benefit.pointsNotLoaded')}</span>
          ) : (
            <span className="point-balance-value">
              <b>{tw('benefit.pointsCount', { count: format.number(available) })}</b> {tw('benefit.available')}
              <small>
                {[
                  held ? tw('benefit.held', { count: format.number(held) }) : null,
                  pointValue ? tw('benefit.pointValue', { amount: format.money(pointValue) }) : null,
                  minRedeem && minRedeem !== '0' ? tw('benefit.minUse', { count: format.number(minRedeem) }) : null,
                ].filter(Boolean).join(' · ')}
              </small>
            </span>
          )}
        </div>
      </div>

      <label className="wkc-benefit-card point-row">
        <div className="wkc-benefit-line1">
          <span className="wkc-benefit-icon" aria-hidden="true">★</span>
          <strong>{tw('benefit.useForCart', { count: format.number(limitKnown ? maxPoints : '0') })}</strong>
        </div>
        <div className="wkc-benefit-line2">
          <span className="muted">
            {!limitKnown ? tw('benefit.hint.unknown')
              : belowMinimum ? tw('benefit.hint.belowMin', { count: format.number(minRedeem) })
                : canUsePoints ? tw('benefit.hint.max') : tw('benefit.hint.none')}
          </span>
          <input
            className="switch"
            type="checkbox"
            role="switch"
            aria-label={tw('benefit.switchAria')}
            checked={pointsOn}
            disabled={pending || ((!canUsePoints) && !pointsOn)}
            onChange={event => onChange({ ...selection, requestedPoints: event.target.checked ? maxPoints : '0' })}
          />
        </div>
      </label>

      {quote && (
        <div className="retail-benefit-quote breakdown wkc-benefit-breakdown" aria-live="polite">
          <dl>
            <div className="wkc-bd-base"><dt>{tw('benefit.fee')}</dt><dd>{format.money(quote.grossVnd)}</dd></div>
            <div className="wkc-bd-auto"><dt>{autoDiscountName ? tw('quote.autoNamed', { name: autoDiscountName }) : tw('benefit.auto')}</dt><dd>−{format.money(quote.autoDiscountVnd ?? 0)}</dd></div>
            <div className="wkc-bd-voucher"><dt>{tw('benefit.voucherRow')}</dt><dd>−{format.money(quote.voucherDiscountVnd)}</dd></div>
            <div className="wkc-bd-points"><dt>{tw('benefit.byPoints', { count: format.number(quote.pointsUsed ?? '0') })}</dt><dd>−{format.money(quote.pointDiscountVnd)}</dd></div>
            <div className="wkc-bd-after"><dt>{tw('benefit.afterOffers')}</dt><dd>{format.money(quote.finalTotalVnd)}</dd></div>
            <div className="total wkc-bd-paynow"><dt>{tw('benefit.payNow')}</dt><dd>{format.money(quote.groupCollectionVnd)}</dd></div>
            <div className="wkc-bd-remaining"><dt>{tw('benefit.remaining')}</dt><dd>{format.money(quote.remainingAtCheckoutVnd)}</dd></div>
          </dl>
          {reasons.length > 0 && <p className="notice error" role="status">{reasons.join(' ')}</p>}
        </div>
      )}

      {pickerOpen && (
        <div
          className="vtm-backdrop"
          role="presentation"
          onClick={event => {
            if (event.target === event.currentTarget) setPickerOpen(false);
          }}
        >
          <section className="vtm-modal" role="dialog" aria-modal="true" aria-label={tw('benefit.dialogAria')}>
            <div className="vtm-head">
              <h1 className="vtm-title">{tw('benefit.pickerTitle')}</h1>
              <button type="button" className="vtm-close" aria-label={tw('benefit.close')} onClick={() => setPickerOpen(false)}>
                <span className="material-symbols-outlined" aria-hidden="true" style={{ fontSize: '20px' }}>close</span>
              </button>
            </div>

            <div className="vtm-entry">
              <input
                type="text"
                className="vtm-input"
                value={typedCode}
                maxLength={128}
                placeholder={tw('benefit.codePlaceholder')}
                onChange={event => { setTypedCode(event.target.value); setSearchNotice(null); }}
                onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); handleFindCode(); } }}
              />
              <button type="button" className="vtm-find-btn" onClick={handleFindCode}>
                {tw('benefit.findCode')}
              </button>
              {searchNotice && (
                <p role="status" className={`vtm-search-msg ${searchNotice.ok ? 'is-ok' : 'is-err'}`}>
                  {searchNotice.text}
                </p>
              )}
            </div>

            <div className="vtm-list-wrap">
              <h3 className="vtm-subhead">{tw('benefit.suggested')}</h3>
              {orderedSuggestions.length === 0 && (
                <p className="muted" style={{ margin: 0 }}>{tw('benefit.noneSuggested')}</p>
              )}
              <div className="vtm-list">
                {orderedSuggestions.map(item => (
                  <VoucherTicketCard
                    key={item.code}
                    stampTitle="MLAND"
                    stampSubtitle={item.saved ? tw('benefit.savedTag') : ''}
                    headline={item.headline}
                    capText={item.capText}
                    name={item.name}
                    code={item.code}
                    selected={draftCode === item.code}
                    role="button"
                    onClick={() => toggleDraftCard(item.code)}
                  />
                ))}
              </div>
            </div>

            <div className="vtm-foot">
              <button type="button" className="vtm-apply-btn" onClick={commitVoucher}>
                {tw('benefit.apply')}
              </button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
