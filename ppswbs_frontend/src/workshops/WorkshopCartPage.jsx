import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import CartTabs from '../shared/ui/CartTabs';
import { createBookingGroup, listWorkshopLocations, quoteWorkshopCart } from '../api/workshops';
import { CartBenefitPicker, usableOffers } from './CartBenefitPicker';
import { contactForRequest, EMPTY_CONTACT, splitPhone, validateBookingContact } from './contactValidation';
import { CartQuotePanel } from './CartQuotePanel';
import { CartQuoteDialog } from './CartQuoteDialog';
import { GroupDetailCard } from './GroupDetailCard';
import { useGroupCardIdentity } from './useGroupCardIdentity';
import { refreshBookingGroup } from './refreshGroup';
import { GroupAutoRefresh } from './GroupAutoRefresh';
import { invalidatePendingPayments } from './pendingPayments';
import {
  cartQuoteLines,
  clearCart,
  readCart,
  removeCartLine,
  subscribeToCart,
  updateCartLineParticipants,
  cartLineMax,
  cartTicketsBySession,
} from './cartStorage';
import { failingLinesOf } from './groupDisplay';
import { useCartAvailabilityDetails } from './useCartAvailability';
import { ConfirmDialog } from '../shared/ui/components';
import { GroupResultHeading } from './GroupResultHeading';
import { useBookingIdentity } from './useBookingIdentity';
import {
  isEmailNotVerifiedError,
  useEmailVerificationGate,
} from '../features/accountmanagement';
import { useHttp } from '../shared/api/useHttp';
import { useFormat, useLanguage, useT } from '../shared/i18n/I18nProvider';
import { messages } from './messages';
import { offersForPackage, usePublicWorkshopPrograms } from '../features/loyalty-promotion/publicOffers';
import { autoDiscountLabel, quotedAutoDiscountLabel } from './autoDiscount';
import { SignInLink } from '../shared/auth/SignInLink';
import './figmaPublicShell.css';
import './cartShopee.css';
import './workshopCart.css';

const CART_ERROR_CODES = new Set(["PACKAGE_NOT_AVAILABLE_AT_LOCATION","CART_HOLD_REJECTED","CART_LINE_UNAVAILABLE","INSUFFICIENT_CAPACITY","QUOTE_EXPIRED","DEPENDENCY_UNAVAILABLE","CART_BENEFITS_NEED_A_MEMBER"]);

// The message is a dictionary key (translated when shown) unless the server sent its own text.
const describe = error => {
  const known = CART_ERROR_CODES.has(error?.code);
  const text = known ? null : (error?.detail || error?.message || null);
  return {
    code: error?.code || 'CLIENT_ERROR',
    messageKey: known ? `cart.err.${error.code}` : (text ? null : 'cart.err.default'),
    message: text,
    correlationId: error?.correlationId || null,
  };
};

/**
 * The workshop cart (003.1 FR-030, FR-031, FR-045). The unquoted cart lives in this browser; this page quotes it with
 * `POST /workshop-cart-quotes` and confirms it with `POST /workshop-booking-groups` — the same two calls as "Đặt ngay".
 * A capacity failure names the failing lines, holds nothing and leaves the cart editable.
 */
export function WorkshopCartPage() {
  const t = useT(messages);
  const { language } = useLanguage();
  const format = useFormat();
  const vnd = value => format.money(String(Math.round(Number(value || 0))));
  const { authStatus, mode: bookingMode, profile, profileLoading, profileError, memberAuthorization } = useBookingIdentity();
  const { ensureVerifiedEmail, openVerificationRequiredNotice } = useEmailVerificationGate();
  const http = useHttp();
  const [lines, setLines] = useState(() => readCart());
  // The stored cart belongs to the signed-in account, and Firebase restores the session after the first render (a reload):
  // follow the storage, or the page would keep the empty guest cart while the header shows the account's lines.
  useEffect(() => subscribeToCart(next => setLines(next)), []);
  // Shopee-style line selection: only ticked lines are quoted and booked; the rest stay in the cart.
  // Nothing is ticked when the cart opens: the customer picks the lines to book.
  const [selectedIds, setSelectedIds] = useState([]);
  const [availabilityReload, setAvailabilityReload] = useState(0);
  const { blocked, remaining: seatsLeft } = useCartAvailabilityDetails(lines, availabilityReload);
  const selectableLines = lines.filter(line => !blocked[line.lineId]);
  const selectedLines = selectableLines.filter(line => selectedIds.includes(line.lineId));
  const allSelected = selectableLines.length > 0 && selectedLines.length === selectableLines.length;
  // Clarifications 2026-12-01: ticked lines of one session share its free seats; warn before the quote when they add
  // up beyond them. Only a warning: the hold step stays the final check (FR-031).
  const selectedBySession = cartTicketsBySession(selectedLines);
  const sharedSeatWarnings = Object.entries(selectedBySession)
    .filter(([reference, total]) => Number.isFinite(seatsLeft[reference]) && total > seatsLeft[reference]
      && selectedLines.filter(line => line.sessionReferences.includes(reference)).length > 1)
    .map(([reference, total]) => {
      const owner = selectedLines.find(line => line.sessionReferences.includes(reference));
      const label = owner?.sessionLabels?.[owner.sessionReferences.indexOf(reference)] || reference;
      return { reference, label, total, left: seatsLeft[reference] };
    });
  const [clearOpen, setClearOpen] = useState(false);
  const [preview, setPreview] = useState(null);
  const [autoPicking, setAutoPicking] = useState(false);
  const previewRun = useRef(0);
  const userPicked = useRef(false);
  const [benefitSelection, setBenefitSelection] = useState({ choice: 'NONE', voucherCode: '', requestedPoints: '0' });
  const [contact, setContact] = useState(EMPTY_CONTACT);
  const cardIdentity = useGroupCardIdentity({ mode: bookingMode, memberAuthorization, contact });
  const [quote, setQuote] = useState(null);
  const [quoting, setQuoting] = useState(false);
  const [quoteError, setQuoteError] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [confirmError, setConfirmError] = useState(null);
  const [failingLines, setFailingLines] = useState([]);
  const [failingCode, setFailingCode] = useState(null);
  const barSentinelRef = useRef(null);
  const [barReached, setBarReached] = useState(false);

  useEffect(() => {
    const el = barSentinelRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver(
      entries => {
        if (entries[0]?.isIntersecting) setBarReached(true);
      },
      { threshold: 0.1 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [lines.length]);
  // FR-057: the cart stores only the branch id; the display name is re-read from the branch list of each Package.
  const [locationNames, setLocationNames] = useState({});
  const packageIdsKey = [...new Set(lines.map(line => line.packageId))].join(',');
  useEffect(() => {
    let active = true;
    packageIdsKey.split(',').filter(Boolean).forEach(packageId => {
      listWorkshopLocations(packageId)
        .then(data => {
          if (!active || !Array.isArray(data)) return;
          setLocationNames(previous => ({
            ...previous,
            ...Object.fromEntries(data.map(item => [`${packageId}:${item.id}`, item.name])),
          }));
        })
        .catch(() => { /* no name is shown when the read fails */ });
    });
    return () => { active = false; };
  }, [packageIdsKey]);
  const [validationErrors, setValidationErrors] = useState({});
  const [group, setGroup] = useState(null);
  const [confirmKey, setConfirmKey] = useState(null);

  useEffect(() => {
    if (authStatus !== 'signed-in') {
      setContact(EMPTY_CONTACT);
      return;
    }
    if (profile) setContact({ contactEmail: profile.email || '', ...splitPhone(profile.phone) });
  }, [authStatus, profile]);

  // Display only (FR-052): each line's per-ticket price after the automatic discount; the quote is the server's.
  const publicPrograms = usePublicWorkshopPrograms();
  const lineOffers = line => offersForPackage({ packageId: line.packageId, publicPrice: line.pricePerParticipantVnd }, publicPrograms);

  // Kho Voucher, the running workshop vouchers and the Member's points, for the picker. A failed load leaves it
  // empty: the code can still be typed, and Feature 006 decides what applies.
  const [savedVouchers, setSavedVouchers] = useState([]);
  const [workshopOffers, setWorkshopOffers] = useState([]);
  const [loyaltyAccount, setLoyaltyAccount] = useState(null);
  useEffect(() => {
    if (bookingMode !== 'MEMBER') {
      setSavedVouchers([]);
      setWorkshopOffers([]);
      setLoyaltyAccount(null);
      return undefined;
    }
    let active = true;
    http('/api/v1/members/me/saved-vouchers?limit=100')
      .then(result => {
        if (!active) return;
        const items = result?.items || result || [];
        setSavedVouchers(items.map(item => ({
          code: item.promotion?.code || item.code,
          name: item.promotion?.name || item.name || item.promotion?.code || item.code,
          availability: item.availability,
          scope: item.promotion?.scope,
          packageIds: item.promotion?.targets?.packageIds || [],
        })).filter(item => item.code));
      })
      .catch(() => { if (active) setSavedVouchers([]); });
    // The cart holds several packages, so the offers are not filtered by one package here.
    http('/api/v1/promotions?scope=WORKSHOP&limit=50')
      .then(result => {
        if (!active) return;
        setWorkshopOffers((result?.items || [])
          .filter(item => item.kind === 'VOUCHER' && item.code)
          .map(item => ({ code: item.code, name: item.name || item.code, discount: item.discount, availability: item.availability })));
      })
      .catch(() => { if (active) setWorkshopOffers([]); });
    http('/api/v1/members/me/loyalty-accounts/current')
      .then(result => { if (active) setLoyaltyAccount(result || null); })
      .catch(() => { if (active) setLoyaltyAccount(null); });
    return () => { active = false; };
  }, [bookingMode, http]);

  const invalidateQuote = () => {
    setQuote(null);
    setQuoteError(null);
    setConfirmError(null);
    setFailingLines([]);
    setConfirmKey(null);
  };

  const lineUnit = line => Number(lineOffers(line)?.finalPrice ?? line.pricePerParticipantVnd ?? 0);
  const totalTickets = selectedLines.reduce((sum, line) => sum + Number(line.participantCount || 0), 0);
  const estimatedTotal = selectedLines.reduce((sum, line) => sum + lineUnit(line) * Number(line.participantCount || 0), 0);

  const wholeBig = value => (/^\d+$/.test(String(value ?? '')) ? BigInt(value) : 0n);
  const quoteFor = (selection, authorization) => quoteWorkshopCart({
    lines: cartQuoteLines(selectedLines),
    benefitSelection: selection,
    authorization: authorization || undefined,
  });
  const noBenefit = { choice: 'NONE', voucherCode: '', requestedPoints: '0' };

  // Candidate vouchers for the auto pick: the Member's saved ones that fit this cart, then the running workshop vouchers.
  const selectionKey = selectedLines.map(line => `${line.lineId}:${line.participantCount}`).join('|');
  const candidateCodes = useMemo(() => {
    const cartPackages = selectedLines.map(line => String(line.packageId));
    const fits = item => {
      if (item.scope && item.scope !== 'WORKSHOP') return false;
      const limited = (item.packageIds || []).map(String);
      return limited.length === 0 || limited.some(id => cartPackages.includes(id));
    };
    const codes = [
      ...savedVouchers.filter(item => item.availability === 'ACTIVE' && fits(item)).map(item => item.code),
      ...usableOffers(workshopOffers, savedVouchers).map(item => item.code),
    ];
    return [...new Set(codes)].slice(0, 5);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedVouchers, workshopOffers, selectionKey]);
  const candidateKey = candidateCodes.join('|');

  const memberUnverified = bookingMode === 'MEMBER' && profile?.emailVerified === false;

  // Auto pick (Shopee-style): quote the cart with each candidate voucher, keep the one with the largest voucher
  // discount, then ask for the most points the quote allows. Every figure is 006's quote; nothing is computed here.
  useEffect(() => {
    if (bookingMode !== 'MEMBER' || memberUnverified || selectedLines.length === 0) {
      previewRun.current += 1;
      setPreview(null);
      setAutoPicking(false);
      return undefined;
    }
    if (userPicked.current) return undefined;
    const run = ++previewRun.current;
    const current = () => run === previewRun.current;
    setAutoPicking(true);
    (async () => {
      try {
        const authorization = await memberAuthorization();
        let best = { selection: noBenefit, result: await quoteFor(noBenefit, authorization), discount: 0n };
        for (const code of candidateCodes) {
          if (!current()) return;
          try {
            const selection = { choice: 'VOUCHER', voucherCode: code, requestedPoints: '0' };
            const result = await quoteFor(selection, authorization);
            const discount = wholeBig(result.voucherDiscountVnd);
            if (discount > best.discount) best = { selection, result, discount };
          } catch { /* a voucher the quote refuses is simply not a candidate */ }
        }
        const max = wholeBig(best.result.maxPoints);
        const min = wholeBig(best.result.minRedeemPoints);
        let final = best;
        if (max > 0n && max >= min) {
          try {
            const selection = { ...best.selection, requestedPoints: String(max) };
            final = { selection, result: await quoteFor(selection, authorization) };
          } catch { /* keep the voucher-only quote */ }
        }
        if (!current()) return;
        setBenefitSelection(final.selection);
        setPreview(final.result);
      } catch (error) {
        if (current()) {
          setPreview(null);
          if (failingLinesOf(error).length > 0) {
            markFailingLines(error);
            setQuoteError(describe(error));
          }
        }
      } finally {
        if (current()) setAutoPicking(false);
      }
    })();
    return () => { previewRun.current += 1; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookingMode, memberUnverified, selectionKey, candidateKey]);

  const runPreview = async selection => {
    if (bookingMode !== 'MEMBER' || selectedLines.length === 0) return;
    const run = ++previewRun.current;
    try {
      const authorization = await memberAuthorization();
      const result = await quoteFor(selection, authorization);
      if (run === previewRun.current) setPreview(result);
    } catch {
      if (run === previewRun.current) setPreview(null);
    }
  };

  // The auto-picked preview is already 006's quote for exactly these lines and benefits, so while it is still valid
  // the button opens the confirmation at once; otherwise (Guest, expired, refused) it quotes as before.
  const proceed = async () => {
    if (bookingMode === 'MEMBER') {
      const verified = await ensureVerifiedEmail({
        knownEmailVerified: profile?.emailVerified,
        accountId: profile?.id,
        role: profile?.role,
      });
      if (!verified) return;
    }
    const usable = preview?.quoteRef && Date.parse(preview.expiresAt) - Date.now() > 60 * 1000;
    if (usable && bookingMode === 'MEMBER') {
      setQuoteError(null);
      setConfirmError(null);
      setQuote(preview);
      return;
    }
    requestQuote();
  };

  const toggleLine = lineId => {
    setSelectedIds(ids => (ids.includes(lineId) ? ids.filter(id => id !== lineId) : [...ids, lineId]));
    userPicked.current = false;
    setPreview(null);
    invalidateQuote();
  };
  const toggleAll = () => {
    setSelectedIds(allSelected ? [] : selectableLines.map(line => line.lineId));
    userPicked.current = false;
    setPreview(null);
    invalidateQuote();
  };


  const changeParticipants = (lineId, participantCount) => {
    setLines(updateCartLineParticipants(lineId, participantCount));
    userPicked.current = false;
    setPreview(null);
    invalidateQuote();
  };

  const remove = lineId => {
    setLines(removeCartLine(lineId));
    userPicked.current = false;
    setPreview(null);
    invalidateQuote();
  };

  // Clarifications 2026-12-01: empties the whole cart after the customer confirms.
  const removeAll = () => {
    clearCart();
    setLines([]);
    setSelectedIds([]);
    setClearOpen(false);
    userPicked.current = false;
    setPreview(null);
    invalidateQuote();
  };

  /** Marks the cart rows a refusal named (FR-031) and re-reads their remaining seats. */
  const markFailingLines = error => {
    const failing = failingLinesOf(error)
      .map(position => lines.findIndex(line => line.lineId === selectedLines[position]?.lineId))
      .filter(position => position >= 0);
    if (failing.length === 0) return;
    setFailingLines(failing);
    setFailingCode(error?.code || null);
    setAvailabilityReload(count => count + 1);
  };

  const requestQuote = async (selectionOverride) => {
    if (selectedLines.length === 0) return;
    if (bookingMode === 'MEMBER') {
      const verified = await ensureVerifiedEmail({
        knownEmailVerified: profile?.emailVerified,
        accountId: profile?.id,
        role: profile?.role,
      });
      if (!verified) return;
    }
    setQuoting(true);
    setQuoteError(null);
    setConfirmError(null);
    setFailingLines([]);
    try {
      const authorization = await memberAuthorization();
      const result = await quoteWorkshopCart({
        lines: cartQuoteLines(selectedLines),
        benefitSelection: bookingMode === 'MEMBER' ? (selectionOverride || benefitSelection) : undefined,
        authorization: authorization || undefined,
      });
      setQuote(result);
    } catch (error) {
      setQuote(null);
      if (isEmailNotVerifiedError(error)) {
        openVerificationRequiredNotice({ accountId: profile?.id });
        return;
      }
      setQuoteError(describe(error));
      markFailingLines(error);
    } finally {
      setQuoting(false);
    }
  };

  /** A new voucher or point choice changes every amount, so the quote on screen is replaced at once (FR-033, FR-034). */
  const changeBenefitSelection = next => {
    const hadQuote = Boolean(quote);
    userPicked.current = true;
    // The preview answers for the previous voucher: drop it until the new one arrives.
    if (next.voucherCode !== benefitSelection.voucherCode) setPreview(null);
    setBenefitSelection(next);
    invalidateQuote();
    if (!memberUnverified) {
      runPreview(next);
    }
    if (hadQuote) requestQuote(next);
  };

  const confirm = async () => {
    if (bookingMode === 'MEMBER') {
      const verified = await ensureVerifiedEmail({
        knownEmailVerified: profile?.emailVerified,
        accountId: profile?.id,
        role: profile?.role,
      });
      if (!verified) return;
    }
    const errors = validateBookingContact(contact, language);
    setValidationErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setConfirming(true);
    setConfirmError(null);
    setFailingLines([]);
    try {
      const key = confirmKey
        || globalThis.crypto?.randomUUID?.()
        || `group-create-${Date.now()}-${Math.random().toString(16).slice(2)}`;
      setConfirmKey(key);
      const authorization = await memberAuthorization();
      const created = await createBookingGroup({
        quoteRef: quote.quoteRef,
        ...contactForRequest(contact),
        idempotencyKey: key,
        authorization: authorization || undefined,
      });
      setGroup(created);
      invalidatePendingPayments();
      setQuote(null);
      selectedLines.forEach(line => removeCartLine(line.lineId));
      setLines(readCart());
      setSelectedIds([]);
    } catch (error) {
      markFailingLines(error);
      setConfirmKey(null);
      if (isEmailNotVerifiedError(error)) {
        openVerificationRequiredNotice({ accountId: profile?.id });
        return;
      }
      setConfirmError(describe(error));
    } finally {
      setConfirming(false);
    }
  };

  const refreshGroup = async () => {
    const next = await refreshBookingGroup({ groupCode: group?.groupCode, mode: bookingMode, memberAuthorization, contact });
    if (next) { setGroup(next); invalidatePendingPayments(); }
  };

  if (group) {
    return (
      <main className="wkca-shell">
        <div className="wkc-col-full">
          <GroupResultHeading group={group} />
          <GroupDetailCard group={group} authorization={cardIdentity.authorization} proof={cardIdentity.proof} allowRecipientChange={false} onRefresh={refreshGroup} allowManualRefresh={false} />
          <GroupAutoRefresh onRefresh={refreshGroup} groupStatus={group.groupStatus} />
        </div>
      </main>
    );
  }

  const liveMaxForLine = line => {
    const known = (line.sessionReferences || [])
      .map(ref => seatsLeft[ref])
      .filter(val => Number.isFinite(val));
    if (known.length > 0) return Math.min(...known);
    return cartLineMax(line);
  };

  return (
    <main className="wkca-shell">
      <div className="wkca-tabs-wrap">
        <CartTabs active="workshop" />
      </div>

      {/* DIV 1: H1 Giỏ Workshops */}
      <header className="wkca-div1">
        <h1 className="wkca-title">{t('cart.title')}</h1>
      </header>

      {lines.length === 0 ? (
        <div className="wkca-state-box">
          <p>{t('cart.empty')}</p>
          <Link className="wkca-btn-dark" to="/workshops">{t('cart.viewPackages')}</Link>
        </div>
      ) : (
        <>
          {/* DIV 2: Ưu đãi & Điểm thưởng (above Div 3, shown for Guest & Member) */}
          <section className="wkca-card" aria-label={t('cart.benefitsAria')}>
            <h2 className="wkca-h2">{t('cart.benefitsTitle')}</h2>
            {bookingMode === 'MEMBER' ? (
              <div className="wkc-benefits-wrap">
                <CartBenefitPicker
                  selection={benefitSelection}
                  onChange={changeBenefitSelection}
                  savedVouchers={savedVouchers}
                  offers={workshopOffers}
                  packageIds={selectedLines.map(line => line.packageId)}
                  account={loyaltyAccount}
                  quote={quote || preview}
                  autoDiscountName={quotedAutoDiscountLabel(quote || preview, publicPrograms, format)}
                  pending={quoting || confirming || autoPicking}
                />
              </div>
            ) : (
              <div className="wkc-guest-box">
                <span>{t('booking.guestBenefitsPrompt')}</span>
                <SignInLink className="wkc-btn-dark">{t('booking.signInBenefits')}</SignInLink>
              </div>
            )}
          </section>

          {/* DIV 3: 5-column Table + Sticky Summary Bar */}
          <section className="wkca-card" aria-label={t('cart.linesAria')}>
            <div className="wkca-table-wrap">
              <table className="wkca-table">
                <thead>
                  <tr>
                    <th className="wkca-check-col">
                      <input
                        type="checkbox"
                        aria-label={t('cart.selectAllAria')}
                        checked={allSelected}
                        onChange={toggleAll}
                        disabled={selectableLines.length === 0 || quoting || confirming}
                      />
                    </th>
                    <th>{t('cart.th.package')}</th>
                    <th>{t('cart.th.qty')}</th>
                    <th>{t('cart.th.total')}</th>
                    <th className="wkca-action-col" aria-label={t('cart.th.actions')} />
                  </tr>
                </thead>
                <tbody>
                  {lines.map((line, index) => {
                    const problem = blocked[line.lineId];
                    const failed = failingLines.includes(index);
                    const offers = lineOffers(line);
                    const unit = Number(offers?.finalPrice ?? line.pricePerParticipantVnd ?? 0);
                    const shownQuote = quote || preview;
                    const quotedLine = shownQuote?.lines?.find(item => item.lineIndex === selectedLines.findIndex(picked => picked.lineId === line.lineId));
                    const sumOf = key => (quotedLine?.tickets || []).reduce((sum, ticket) => sum + Number(ticket[key] || 0), 0);
                    const lineQuoted = quotedLine && quotedLine.tickets?.length && !problem && selectedIds.includes(line.lineId)
                      ? { gross: sumOf('packagePriceVnd'), final: sumOf('finalPriceVnd'), auto: sumOf('autoDiscountVnd'), voucher: sumOf('voucherDiscountVnd'), points: sumOf('pointDiscountVnd') }
                      : null;
                    const liveMax = liveMaxForLine(line);
                    const branchName = locationNames[`${line.packageId}:${line.locationId}`];

                    return (
                      <tr key={line.lineId} className={failed || problem ? 'is-failed' : ''}>
                        <td className="wkca-check-col">
                          <input
                            type="checkbox"
                            aria-label={t('cart.selectLineAria', { n: index + 1 })}
                            checked={!problem && selectedIds.includes(line.lineId)}
                            onChange={() => toggleLine(line.lineId)}
                            disabled={Boolean(problem) || quoting || confirming}
                          />
                        </td>

                        <td className="wkca-pkg-col">
                          <p className="wkca-pkg-name">{line.packageName || t('quote.package', { id: line.packageId })}</p>
                          <p className="wkca-pkg-branch">
                            {branchName || t('cart.lineN', { n: index + 1 })}
                          </p>
                          {line.sessionLabels?.length > 0 && (
                            <ul className="wkca-pkg-sessions">
                              {line.sessionLabels.map((label, position) => (
                                <li key={`${line.lineId}-${position}`}>{label}</li>
                              ))}
                            </ul>
                          )}
                          {(failed || problem) && (
                            <p role="alert" className="wkca-row-alert">
                              {(problem?.code || failingCode) === 'PACKAGE_NOT_AVAILABLE_AT_LOCATION'
                                ? <>{t('cart.rowNotAvailable')} <a className="text-link" href={`/workshops/${line.packageId}`}>{t('booking.otherBranch')}</a></>
                                : problem?.code === 'NOT_ENOUGH'
                                  ? t('cart.rowNotEnough', { left: problem.left })
                                  : problem?.code === 'CLOSED' || failingCode === 'CART_LINE_UNAVAILABLE'
                                    ? <>{t('cart.rowClosed')} <a className="text-link" href={`/workshops/${line.packageId}`}>{t('cart.rowOtherSession')}</a></>
                                    : t('cart.rowNoCapacity')}
                            </p>
                          )}
                        </td>

                        <td className="wkca-qty-col">
                          <div className="participant-stepper" role="group" aria-label={t('cart.participantsAria', { n: index + 1 })}>
                            <button
                              type="button"
                              aria-label={t('cart.decreaseAria', { n: index + 1 })}
                              disabled={line.participantCount <= (line.minParticipants || 1) || quoting || confirming}
                              onClick={() => changeParticipants(line.lineId, line.participantCount - 1)}
                            >
                              −
                            </button>
                            <input
                              type="number"
                              min={line.minParticipants || 1}
                              max={liveMax || undefined}
                              value={line.participantCount}
                              aria-label={t('cart.qtyAria', { n: index + 1 })}
                              onChange={event => changeParticipants(line.lineId, Number(event.target.value))}
                              disabled={quoting || confirming}
                            />
                            <button
                              type="button"
                              aria-label={t('cart.increaseAria', { n: index + 1 })}
                              disabled={Boolean(liveMax) && line.participantCount >= liveMax}
                              onClick={() => changeParticipants(line.lineId, line.participantCount + 1)}
                            >
                              +
                            </button>
                          </div>
                          {liveMax && (
                            <small className="wkca-qty-hint">{t('cart.qtyMaxLive', { max: liveMax })}</small>
                          )}
                        </td>

                        <td className="wkca-total-col">
                          {lineQuoted ? (
                            <>
                              {lineQuoted.final < lineQuoted.gross && <s className="wkca-price-was">{vnd(lineQuoted.gross)}</s>}
                              <span className="wkca-price-now">{vnd(lineQuoted.final)}</span>
                              {(lineQuoted.auto > 0 || lineQuoted.voucher > 0 || lineQuoted.points > 0) && (
                                <div className="wkca-discount-lines">
                                  {lineQuoted.auto > 0 && (
                                    <span className="wkca-dl-auto">{quotedAutoDiscountLabel(shownQuote, publicPrograms, format)
                                      ? t('cart.saved.autoNamed', { name: quotedAutoDiscountLabel(shownQuote, publicPrograms, format), amount: vnd(lineQuoted.auto) })
                                      : t('cart.saved.auto', { amount: vnd(lineQuoted.auto) })}</span>
                                  )}
                                  {lineQuoted.voucher > 0 && (
                                    <span className="wkca-dl-voucher">{t('cart.saved.voucher', { amount: vnd(lineQuoted.voucher) })}</span>
                                  )}
                                  {lineQuoted.points > 0 && (
                                    <span className="wkca-dl-points">{t('cart.saved.points', { amount: vnd(lineQuoted.points) })}</span>
                                  )}
                                </div>
                              )}
                            </>
                          ) : (
                            <>
                              {offers?.discounted && line.pricePerParticipantVnd && (
                                <s className="wkca-price-was">{vnd(Number(line.pricePerParticipantVnd) * line.participantCount)}</s>
                              )}
                              <span className="wkca-price-now">{line.pricePerParticipantVnd ? vnd(unit * line.participantCount) : '—'}</span>
                              {offers?.discounted && line.pricePerParticipantVnd && (
                                <div className="wkca-discount-lines">
                                  <span className="wkca-dl-auto">{t('quote.autoNamed', { name: autoDiscountLabel(offers.auto, format) })}</span>
                                </div>
                              )}
                            </>
                          )}
                        </td>

                        <td className="wkca-action-col">
                          <button type="button" className="wkca-remove-btn" onClick={() => remove(line.lineId)} disabled={quoting || confirming}>
                            {t('cart.remove')}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="wkca-clear-row">
              <button type="button" className="wkca-btn-outline" onClick={() => setClearOpen(true)} disabled={quoting || confirming}>
                {t('cart.clearAll')}
              </button>
            </div>

            {sharedSeatWarnings.length > 0 && (
              <div role="alert" className="wkca-row-alert">
                {sharedSeatWarnings.map(item => (
                  <p key={item.reference} style={{ margin: '4px 0' }}>
                    {t('cart.sharedSeats', { label: item.label, total: item.total, left: item.left })}
                  </p>
                ))}
              </div>
            )}

            {quoteError && (
              <div role="alert" className="wkc-error-text">
                <strong>{quoteError.code}</strong>
                <p style={{ margin: '4px 0 0' }}>{quoteError.messageKey ? t(quoteError.messageKey) : quoteError.message}</p>
              </div>
            )}

            <div ref={barSentinelRef} aria-hidden="true" style={{ height: '1px' }} />
            <div className={`wkca-bar${barReached ? ' is-sticky' : ''}`}>
              <label className="wkca-bar-all">
                <input type="checkbox" checked={allSelected} onChange={toggleAll} disabled={selectableLines.length === 0 || quoting || confirming} />
                <span>{t('cart.selectAll', { count: selectableLines.length })}</span>
              </label>

              <div className="wkca-bar-total" aria-live="polite">
                {(quote || preview) ? (
                  <>
                    <span className="muted" style={{ fontSize: '13px' }}>{t('cart.totalAfter', { count: totalTickets })}</span>
                    <strong>{vnd((quote || preview).finalTotalVnd)}</strong>
                    <small className="wkca-bar-breakdown">
                      {Number((quote || preview).autoDiscountVnd || 0) > 0 ? `${t('cart.saved.auto', { amount: vnd((quote || preview).autoDiscountVnd) })} · ` : ''}
                      {Number((quote || preview).voucherDiscountVnd || 0) > 0 ? t('cart.saved.voucher', { amount: vnd((quote || preview).voucherDiscountVnd) }) : t('cart.noVoucher')}
                      {Number((quote || preview).pointDiscountVnd || 0) > 0 ? ` · ${t('cart.saved.pointsFull', { amount: vnd((quote || preview).pointDiscountVnd), points: format.number(String((quote || preview).pointsUsed || 0)) })}` : ''}
                    </small>
                  </>
                ) : (
                  <>
                    <span className="muted" style={{ fontSize: '13px' }}>{autoPicking ? t('cart.picking') : t('cart.estimate', { count: totalTickets })}</span>
                    <strong>{vnd(estimatedTotal)}</strong>
                    <small className="wkca-bar-breakdown">{t('cart.estimateNote')}</small>
                  </>
                )}
              </div>

              <button
                type="button"
                className="wkca-btn-dark wkca-proceed-btn"
                onClick={proceed}
                disabled={quoting || confirming || autoPicking || selectedLines.length === 0 || bookingMode === null || profileLoading}
              >
                {quoting ? t('booking.quoting') : t('cart.proceed')}
              </button>
            </div>
          </section>
        </>
      )}

      <CartQuoteDialog open={Boolean(quote)} title={t('cart.dialogTitle')} busy={confirming} onClose={invalidateQuote}>
        <CartQuotePanel
          quote={quote}
          autoDiscountName={quotedAutoDiscountLabel(quote, publicPrograms, format)}
          contact={contact}
          onContactChange={setContact}
          onConfirm={confirm}
          confirming={confirming}
          confirmError={confirmError}
          validationErrors={validationErrors}
          failingLines={failingLines}
          failingCode={failingCode}
          onCancel={invalidateQuote}
          packageHrefOf={index => `/workshops/${lines[index]?.packageId}`}
          title={t('cart.dialogTitle')}
        />
      </CartQuoteDialog>
      <ConfirmDialog
        open={clearOpen}
        title={t('cart.clearAllTitle')}
        confirmLabel={t('cart.clearAllConfirm')}
        onConfirm={removeAll}
        onCancel={() => setClearOpen(false)}
        danger
      >
        <p>{t('cart.clearAllBody', { count: lines.length })}</p>
      </ConfirmDialog>
    </main>
  );
}
