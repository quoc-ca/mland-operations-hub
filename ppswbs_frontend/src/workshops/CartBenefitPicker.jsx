import React, { useEffect, useState } from 'react';
import { useFormat, useT } from '../shared/i18n/I18nProvider';
import { messages } from '../features/loyalty-promotion/ui/messages';
import { messages as workshopMessages } from './messages';
import { reasonTexts } from '../features/loyalty-promotion/ui/checkout/BenefitSelector';
import '../features/retail-order/ui/readyringsales.css';

const isWhole = value => /^(0|[1-9][0-9]*)$/.test(String(value ?? ''));
const wholeOf = value => (isWhole(value) ? String(value) : null);

export const usableOffers = (offers, savedVouchers) => offers.filter(offer => offer.availability !== 'NO_USES_LEFT'
  && !savedVouchers.some(item => item.code === offer.code && item.availability && item.availability !== 'ACTIVE'));

/**
 * Voucher and points for a cart quote (003.1 FR-033, FR-034).
 */
export function CartBenefitPicker({ selection, onChange, savedVouchers = [], offers = [], packageIds = [], account, quote, pending }) {
  const format = useFormat();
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
  const benefitText = offer => {
    const discount = offer?.discount;
    if (!discount) return '';
    const cap = discount.maxDiscountAmount ? tw('benefit.discount.cap', { amount: format.money(discount.maxDiscountAmount) }) : '';
    return discount.kind === 'PERCENT' ? tw('benefit.discount.percent', { percent: discount.percentage, cap }) : tw('benefit.discount.amount', { amount: format.money(discount.amount) });
  };
  const offerByCode = Object.fromEntries(offers.map(offer => [offer.code, offer]));
  const suggestions = [
    ...usable.map(item => ({ code: item.code, name: item.name, benefit: benefitText(offerByCode[item.code]), saved: true })),
    ...usableOffers(offers, savedVouchers).filter(offer => !usable.some(item => item.code === offer.code))
      .map(offer => ({ code: offer.code, name: offer.name, benefit: benefitText(offer), saved: false })),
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
      setSearchNotice({ ok: false, text: tw('benefit.codeNotFound') });
    }
  };

  const toggleDraftCard = code => {
    setDraftCode(current => (current === code ? '' : code));
  };

  const commitVoucher = () => {
    const clean = String(draftCode || '').trim();
    onChange({
      ...selection,
      choice: clean ? 'VOUCHER' : 'NONE',
      voucherCode: clean,
      requestedPoints: '0',
    });
    setPickerOpen(false);
  };

  // Put matched code on top when found
  const orderedSuggestions = [...suggestions].sort((a, b) => {
    if (searchNotice?.ok && a.code === draftCode && b.code !== draftCode) return -1;
    if (searchNotice?.ok && b.code === draftCode && a.code !== draftCode) return 1;
    return 0;
  });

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
            <div className="wkc-bd-auto"><dt>{tw('benefit.auto')}</dt><dd>−{format.money(quote.autoDiscountVnd ?? 0)}</dd></div>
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
          className="wkc-vp-backdrop"
          role="presentation"
          onClick={event => {
            if (event.target === event.currentTarget) setPickerOpen(false);
          }}
        >
          <section className="wkc-vp-modal" role="dialog" aria-modal="true" aria-label={tw('benefit.dialogAria')}>
            {/* Div 1: h1 + close icon right-aligned */}
            <div className="wkc-vp-div1">
              <h1 className="wkc-vp-h1">{tw('benefit.pickerTitle')}</h1>
              <button type="button" className="wkc-vp-close" aria-label={tw('benefit.close')} onClick={() => setPickerOpen(false)}>
                ×
              </button>
            </div>

            {/* Div 2: Input code + Find button on next line */}
            <div className="wkc-vp-div2">
              <input
                type="text"
                className="wkc-vp-input"
                value={typedCode}
                maxLength={128}
                placeholder={tw('benefit.codePlaceholder')}
                onChange={event => { setTypedCode(event.target.value); setSearchNotice(null); }}
                onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); handleFindCode(); } }}
              />
              <button type="button" className="wkc-btn-outline wkc-vp-find-btn" onClick={handleFindCode}>
                {tw('benefit.findCode')}
              </button>
              {searchNotice && (
                <p role="status" className={`wkc-vp-search-msg ${searchNotice.ok ? 'is-ok' : 'is-err'}`}>
                  {searchNotice.text}
                </p>
              )}
            </div>

            {/* Div 3: Voucher cards (2-col MLAND stamp + info, light green when selected) */}
            <div className="wkc-vp-div3">
              <h3 className="wkc-vp-sub">{tw('benefit.suggested')}</h3>
              {orderedSuggestions.length === 0 && (
                <p className="muted" style={{ margin: 0 }}>{tw('benefit.noneSuggested')}</p>
              )}
              <div className="wkc-vp-list">
                {orderedSuggestions.map(item => {
                  const isSelected = draftCode === item.code;
                  return (
                    <button
                      type="button"
                      key={item.code}
                      className={`wkc-vp-card${isSelected ? ' is-selected' : ''}`}
                      aria-pressed={isSelected}
                      onClick={() => toggleDraftCard(item.code)}
                    >
                      <span className="wkc-vp-stamp">MLAND</span>
                      <span className="wkc-vp-info">
                        <strong>{item.name}</strong>
                        <small>{item.code}{item.benefit ? ` · ${item.benefit}` : ''}{item.saved ? ` · ${tw('benefit.savedTag')}` : ''}</small>
                      </span>
                      <span className="wkc-vp-check" aria-hidden="true">{isSelected ? '✓' : '○'}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Footer: Apply button */}
            <div className="wkc-vp-foot">
              <button type="button" className="wkc-btn-dark wkc-vp-apply-btn" onClick={commitVoucher}>
                {tw('benefit.apply')}
              </button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
