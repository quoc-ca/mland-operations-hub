import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import {
  createBookingGroup,
  getWorkshopPackage,
  listWorkshopLocations,
  listWorkshopSessions,
  quoteWorkshopCart,
  WorkshopApiError,
} from '../api/workshops';
import { CartBenefitPicker, usableOffers, voucherNameOf } from './CartBenefitPicker';
import { contactForRequest, EMPTY_CONTACT, splitPhone, validateBookingContact } from './contactValidation';
import { CartQuotePanel } from './CartQuotePanel';
import { GroupDetailCard } from './GroupDetailCard';
import { useGroupCardIdentity } from './useGroupCardIdentity';
import { refreshBookingGroup } from './refreshGroup';
import { GroupAutoRefresh } from './GroupAutoRefresh';
import { invalidatePendingPayments } from './pendingPayments';
import { parseSelection, selectionProblem } from './bookingSelection';
import { failingLinesOf, formatSessionWindow } from './groupDisplay';
import { GroupResultHeading } from './GroupResultHeading';
import { useBookingIdentity } from './useBookingIdentity';
import {
  isEmailNotVerifiedError,
  useEmailVerificationGate,
} from '../features/accountmanagement';
import { useHttp } from '../shared/api/useHttp';
import { useFormat, useLanguage, useT } from '../shared/i18n/I18nProvider';
import { messages } from './messages';
import { getEffectiveParticipantMax } from './bookingCapacity';
import { SignInLink } from '../shared/auth/SignInLink';
import { offersForPackage, usePublicWorkshopPrograms } from '../features/loyalty-promotion/publicOffers';
import { quotedAutoDiscountLabel } from './autoDiscount';
import { requoteAfterChange } from './requoteAfterChange';
import './figmaPublicShell.css';
import './workshopCheckout.css';

function formatDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

const BOOKING_ERROR_CODES = new Set(["INSUFFICIENT_CAPACITY","CART_LINE_UNAVAILABLE","CART_HOLD_REJECTED","PACKAGE_SELECTION_INVALID","PACKAGE_NOT_PUBLISHED","PACKAGE_NOT_AVAILABLE_AT_LOCATION","QUOTE_EXPIRED","QUOTE_CHANGED","DEPENDENCY_UNAVAILABLE","CART_BENEFITS_NEED_A_MEMBER","SALES_PAUSED","IDEMPOTENCY_CONFLICT","QUOTE_ALREADY_ACCEPTED","NETWORK_ERROR"]);

// The message is a dictionary key (translated when shown) unless the server sent its own text.
const describeBookingError = error => {
  const known = BOOKING_ERROR_CODES.has(error?.code);
  const text = known ? null : (error?.detail || error?.message || null);
  return {
    code: error?.code || 'CLIENT_ERROR',
    messageKey: known ? `booking.err.${error.code}` : (text ? null : 'booking.err.default'),
    // A known refusal says what to do; the support code only helps with an unexpected one.
    known,
    message: text,
    correlationId: error?.correlationId || null,
  };
};

/**
 * Checkout of "Đặt ngay" for one package (003.1 FR-045, decision 2026-11-13; screens split 2026-11-16). The package
 * detail page picks the sessions and ticket count and sends them here in the URL; this screen only reviews that
 * choice. A direct booking is only a booking group: the single line is quoted with `POST /workshop-cart-quotes` as soon as
 * the account is known, shown on this screen, then confirmed with `POST /workshop-booking-groups`. "Thêm vào giỏ"
 * lives on the detail page and the cart page confirms with the same two calls. There is no server cart and no second
 * booking path.
 */
export function WorkshopBookingPage({ packageId }) {
  const t = useT(messages);
  const { language } = useLanguage();
  const format = useFormat();
  const vnd = value => format.money(String(Math.round(Number(value || 0))));
  // Problems and load errors are kept as { key } (a dictionary key) or { text } (server text) and translated when shown.
  const showProblem = problem => (problem?.key ? t(problem.key) : problem?.text);
  const { authStatus, mode: bookingMode, profile, profileLoading, profileError, memberAuthorization } = useBookingIdentity();
  const { ensureVerifiedEmail, openVerificationRequiredNotice } = useEmailVerificationGate();
  const http = useHttp();

  const [pkg, setPkg] = useState(null);
  const [loadingPkg, setLoadingPkg] = useState(true);
  const [pkgError, setPkgError] = useState(null);

  const [contact, setContact] = useState(EMPTY_CONTACT);
  const cardIdentity = useGroupCardIdentity({ mode: bookingMode, memberAuthorization, contact });
  const [benefitSelection, setBenefitSelection] = useState({ choice: 'NONE', voucherCode: '', requestedPoints: '0' });

  // The choice made on the package detail page; this screen never edits it.
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const selection = useRef(parseSelection(searchParams)).current;
  const { locationId, from: selectedFrom, to: selectedTo, sessionReferences: selectedSessionRefs } = selection;
  const participantCount = selection.participantCount;
  const today = new Date();
  const defaultEndDate = new Date();
  defaultEndDate.setDate(today.getDate() + 4);
  const from = selectedFrom || formatDate(today);
  const to = selectedTo || formatDate(defaultEndDate);
  const [locations, setLocations] = useState([]);
  // FR-056: the branch list the server answered (only branches where the Package is sold); the URL branch is checked against it.
  const [locationsReady, setLocationsReady] = useState(false);
  const [branchConflict, setBranchConflict] = useState(false);

  const [sessions, setSessions] = useState([]);
  // False until the sessions of the choice were read (or there is nothing to read): the quote waits for it.
  const [sessionsReady, setSessionsReady] = useState(false);
  const loadingSessions = !sessionsReady;
  const [sessionsError, setSessionsError] = useState(null);
  const autoQuoted = useRef(false);
  const userPicked = useRef(false);
  const quoteRun = useRef(0);

  // Quote ("Đặt ngay"), confirmation and the created group
  const [quote, setQuote] = useState(null);
  const [quoting, setQuoting] = useState(false);
  const [quoteError, setQuoteError] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [confirmError, setConfirmError] = useState(null);
  const [failingLines, setFailingLines] = useState([]);
  const [failingCode, setFailingCode] = useState(null);
  const [group, setGroup] = useState(null);
  const [validationErrors, setValidationErrors] = useState({});
  const confirmKey = useRef(null);

  useEffect(() => {
    if (authStatus !== 'signed-in') {
      // Authenticated contact data is not kept after sign-out.
      setContact(EMPTY_CONTACT);
      return;
    }
    if (profile) {
      setContact({ contactEmail: profile.email || '', ...splitPhone(profile.phone) });
    }
  }, [authStatus, profile]);

  // Kho Voucher and the running workshop vouchers for the picker; a failed load just leaves it empty.
  // `vouchersLoaded` tells the auto pick that both lists were answered (or failed), so it does not run on half a list.
  const [vouchersLoaded, setVouchersLoaded] = useState({ saved: false, offers: false });
  const [savedVouchers, setSavedVouchers] = useState([]);
  useEffect(() => {
    if (bookingMode !== 'MEMBER') { setSavedVouchers([]); return undefined; }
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
      .catch(() => { if (active) setSavedVouchers([]); })
      .finally(() => { if (active) setVouchersLoaded(current => ({ ...current, saved: true })); });
    return () => { active = false; };
  }, [bookingMode, http]);

  const [workshopOffers, setWorkshopOffers] = useState([]);
  useEffect(() => {
    if (bookingMode !== 'MEMBER') { setWorkshopOffers([]); return undefined; }
    let active = true;
    http('/api/v1/promotions?scope=WORKSHOP&limit=50')
      .then(result => {
        if (!active) return;
        const items = result?.items || [];
        setWorkshopOffers(items
          .filter(item => item.kind === 'VOUCHER' && item.code)
          .filter(item => !(item.targets?.packageIds?.length)
            || item.targets.packageIds.map(String).includes(String(packageId)))
          .map(item => ({ code: item.code, name: item.name || item.code, discount: item.discount, availability: item.availability })));
      })
      .catch(() => { if (active) setWorkshopOffers([]); })
      .finally(() => { if (active) setVouchersLoaded(current => ({ ...current, offers: true })); });
    return () => { active = false; };
  }, [bookingMode, http, packageId]);

  const [loyaltyAccount, setLoyaltyAccount] = useState(null);
  useEffect(() => {
    if (bookingMode !== 'MEMBER') { setLoyaltyAccount(null); return undefined; }
    let active = true;
    http('/api/v1/members/me/loyalty-accounts/current')
      .then(result => { if (active) setLoyaltyAccount(result || null); })
      .catch(() => { if (active) setLoyaltyAccount(null); });
    return () => { active = false; };
  }, [bookingMode, http]);

  // Display only (FR-052): the amount to pay is always the server quote.
  const publicPrograms = usePublicWorkshopPrograms();

  const requiredSessions = Math.max(1, Number(pkg?.requiredSessionCount) || 1);
  const packageMinParticipants = Math.max(1, Number(pkg?.minParticipants) || 1);
  const sessionsOfChoice = selectedSessionRefs.map(reference => sessions.find(item => item.sessionReference === reference));
  const effectiveMaxParticipants = getEffectiveParticipantMax(pkg, sessions, selectedSessionRefs);

  // A quote stops matching the choices as soon as anything in the cart line changes.
  const invalidateQuote = () => {
    quoteRun.current += 1; // a quote still on its way answers for the old choice
    setQuote(null);
    setQuoteError(null);
    setConfirmError(null);
    setFailingLines([]);
    confirmKey.current = null;
  };

  useEffect(() => {
    if (!packageId) return;
    setLoadingPkg(true);
    setPkgError(null);
    getWorkshopPackage(packageId)
      .then(data => { setPkg(data); })
      .catch(error => setPkgError(error?.detail || error?.message ? { text: error?.detail || error?.message } : { key: 'booking.pkgNotFound' }))
      .finally(() => setLoadingPkg(false));
  }, [packageId]);

  // Branch name and the sessions' times for the review below; the references in the URL are not trusted for display.
  useEffect(() => {
    if (!packageId || !pkg) return undefined;
    let active = true;
    listWorkshopLocations(packageId, { from, to })
      .then(data => { if (active) { setLocations(Array.isArray(data) ? data : []); setLocationsReady(true); } })
      .catch(() => { if (active) { setLocations([]); setLocationsReady(false); } });
    return () => { active = false; };
  }, [packageId, pkg, from, to]);

  useEffect(() => {
    if (!locationId) { setSessions([]); setSessionsReady(true); return undefined; }
    if (!pkg) return undefined;
    let active = true;
    setSessionsError(null);
    listWorkshopSessions(packageId, { locationId, from, to })
      .then(data => { if (active) setSessions(Array.isArray(data) ? data : []); })
      .catch(error => {
        if (!active) return;
        // FR-056: a stale or typed URL for a branch that no longer sells this Package; no technical error, no retry.
        if (error?.code === 'PACKAGE_NOT_AVAILABLE_AT_LOCATION') { setSessions([]); setBranchConflict(true); return; }
        setSessionsError(error?.detail || error?.message ? { text: error?.detail || error?.message } : { key: 'booking.sessionsLoadError' });
      })
      .finally(() => { if (active) setSessionsReady(true); });
    return () => { active = false; };
  }, [pkg, packageId, locationId, from, to]);

  const lineForCart = () => ({
    packageId: Number(packageId),
    sessionReferences: selectedSessionRefs,
    participantCount: Number(participantCount),
  });

  const choiceProblem = () => {
    if (selectedSessionRefs.length < requiredSessions) return { key: 'booking.problem.noSession' };
    if (sessionsOfChoice.some(item => !item || !item.customerSelectable || Number(item.remainingCapacity) < 1)) {
      return { key: 'booking.problem.unavailable' };
    }
    const other = selectionProblem({
      requiredSessions,
      selectedCount: selectedSessionRefs.length,
      effectiveMax: effectiveMaxParticipants,
      minParticipants: packageMinParticipants,
      participantCount,
    }, language);
    return other ? { text: other } : other;
  };

  /** FR-045 "Đặt ngay": the cart is this one line, quoted and shown here; no cart page is involved. */
  const bookNow = async (selectionOverride) => {
    if (bookingMode === 'MEMBER') {
      const verified = await ensureVerifiedEmail({
        knownEmailVerified: profile?.emailVerified,
        accountId: profile?.id,
        role: profile?.role,
      });
      if (!verified) return;
    }
    const problem = choiceProblem();
    if (problem) {
      setValidationErrors({ sessions: problem });
      return;
    }
    setValidationErrors({});
    const run = ++quoteRun.current;
    const current = () => run === quoteRun.current;
    setQuoting(true);
    setQuoteError(null);
    setConfirmError(null);
    setFailingLines([]);
    try {
      const authorization = await memberAuthorization();
      const result = await quoteWorkshopCart({
        lines: [lineForCart()],
        benefitSelection: bookingMode === 'MEMBER' ? (selectionOverride || benefitSelection) : undefined,
        authorization: authorization || undefined,
      });
      if (current()) setQuote(result);
    } catch (error) {
      if (!current()) return;
      setQuote(null);
      if (isEmailNotVerifiedError(error)) {
        openVerificationRequiredNotice({ accountId: profile?.id });
        return;
      }
      setQuoteError(describeBookingError(error));
    } finally {
      if (current()) setQuoting(false);
    }
  };

  /**
   * A new voucher or point choice changes every amount, so the quote on screen is replaced at once by a new one
   * (FR-033, FR-034). Before the first quote there is nothing to replace: the quote comes with "Đặt ngay".
   */
  const changeBenefitSelection = next => {
    const hadQuote = Boolean(quote);
    userPicked.current = true; // a Member's own choice always wins over the automatic pick
    setBenefitSelection(next);
    invalidateQuote();
    // A pick made while the automatic one is still running quotes too: the automatic run stands down on `userPicked`.
    if (hadQuote || quoting) bookNow(next);
  };

  // Arriving from "Đặt ngay": quote the one line as soon as the account is known (a Member's benefits need the token).
  const identityKnown = authStatus !== 'loading' && !profileLoading && bookingMode !== null;

  /**
   * Auto pick (Shopee-style, as on the cart page): quote the line with no voucher, then with each candidate voucher
   * (the Member's saved ones that fit this package, then the running workshop vouchers), and keep the one with the
   * largest `voucherDiscountVnd`. Every figure is 006's quote; nothing is computed here. A voucher the quote refuses
   * is simply not a candidate. Points stay off until the Member turns them on.
   */
  const autoPickAndQuote = async () => {
    const problem = choiceProblem();
    if (problem) {
      setValidationErrors({ sessions: problem });
      return;
    }
    setValidationErrors({});
    const run = ++quoteRun.current;
    const current = () => run === quoteRun.current;
    setQuoting(true);
    setQuoteError(null);
    setConfirmError(null);
    setFailingLines([]);
    try {
      const authorization = await memberAuthorization();
      const ask = benefits => quoteWorkshopCart({
        lines: [lineForCart()],
        benefitSelection: benefits,
        authorization: authorization || undefined,
      });
      const wholeBig = value => (/^\d+$/.test(String(value ?? '')) ? BigInt(value) : 0n);
      // A Guest sends no benefits at all; a Member starts from "no voucher" and tries the candidates.
      const base = bookingMode === 'MEMBER' ? benefitSelection : undefined;
      let best = { selection: base, result: await ask(base), discount: 0n };
      if (bookingMode === 'MEMBER') {
        const fits = item => item.availability === 'ACTIVE'
          && (!item.scope || item.scope === 'WORKSHOP')
          && ((item.packageIds || []).length === 0 || item.packageIds.map(String).includes(String(packageId)));
        const codes = [...new Set([
          ...savedVouchers.filter(fits).map(item => item.code),
          ...usableOffers(workshopOffers, savedVouchers).map(item => item.code),
        ])].slice(0, 5);
        for (const code of codes) {
          if (userPicked.current) return;
          try {
            const candidate = { choice: 'VOUCHER', voucherCode: code, requestedPoints: '0' };
            const result = await ask(candidate);
            const discount = wholeBig(result.voucherDiscountVnd);
            if (discount > best.discount) best = { selection: candidate, result, discount };
          } catch { /* refused by the quote: not a candidate */ }
        }
      }
      if (userPicked.current || !current()) return;
      if (bookingMode === 'MEMBER') setBenefitSelection(best.selection);
      setQuote(best.result);
    } catch (error) {
      if (!current()) return;
      setQuote(null);
      if (isEmailNotVerifiedError(error)) {
        openVerificationRequiredNotice({ accountId: profile?.id });
        return;
      }
      setQuoteError(describeBookingError(error));
    } finally {
      if (current()) setQuoting(false);
    }
  };

  const vouchersReady = bookingMode !== 'MEMBER' || (vouchersLoaded.saved && vouchersLoaded.offers);
  const memberUnverified = bookingMode === 'MEMBER' && profile?.emailVerified === false;
  useEffect(() => {
    if (memberUnverified) return;
    if (autoQuoted.current || !pkg || !identityKnown || loadingSessions || !vouchersReady) return;
    autoQuoted.current = true;
    autoPickAndQuote();
  }, [pkg, identityKnown, loadingSessions, vouchersReady, memberUnverified]);

  /** FR-031: shows the new amounts in place of the changed quote; the customer reviews them and confirms again. */
  const replaceChangedQuote = async () => {
    try {
      const authorization = await memberAuthorization();
      const next = await requoteAfterChange(selection => quoteWorkshopCart({
        lines: [lineForCart()],
        benefitSelection: selection,
        authorization: authorization || undefined,
      }), bookingMode === 'MEMBER' ? benefitSelection : undefined);
      userPicked.current = true;
      if (next.selection) setBenefitSelection(next.selection);
      setQuote(next.result);
    } catch (error) {
      setQuote(null);
      setQuoteError(describeBookingError(error));
    }
  };

  const confirmQuote = async () => {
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
      if (!confirmKey.current) {
        confirmKey.current = globalThis.crypto?.randomUUID?.()
          || `group-create-${Date.now()}-${Math.random().toString(16).slice(2)}`;
      }
      const authorization = await memberAuthorization();
      const created = await createBookingGroup({
        quoteRef: quote.quoteRef,
        ...contactForRequest(contact),
        idempotencyKey: confirmKey.current,
        authorization: authorization || undefined,
      });
      setGroup(created);
      invalidatePendingPayments();
      setQuote(null);
      // "Đặt ngay" books its one line without the cart (FR-045), so whatever is in the cart stays there.
    } catch (error) {
      const lines = failingLinesOf(error);
      if (lines.length > 0) { setFailingLines(lines); setFailingCode(error?.code || null); }
      // No answer came back, so the booking may exist: trying again with the same key returns it instead of a second one.
      if (Number(error?.status) !== 0) confirmKey.current = null;
      if (isEmailNotVerifiedError(error)) {
        openVerificationRequiredNotice({ accountId: profile?.id });
        return;
      }
      setConfirmError(describeBookingError(error));
      if (error?.code === 'QUOTE_CHANGED') await replaceChangedQuote();
    } finally {
      setConfirming(false);
    }
  };

  // "← Quay lại chọn lịch và số vé" goes back to the detail page with the same choice so nothing has to be picked again.
  const changeChoiceHref = `/workshops/${packageId}?${searchParams.toString()}`;
  // FR-031: a refused hold held nothing; the one line is fixed on the package page (another session or fewer tickets).
  const refusedLabel = () => [
    quote?.lines?.[0]?.packageName,
    ...sessionsOfChoice.map(session => (session ? formatSessionWindow(session.scheduledStart, session.scheduledEnd, language) : '')),
  ].filter(Boolean).join(', ');

  if (loadingPkg) {
    return (
      <main className="wkc-page">
        <div className="wkc-col-full">
          <div className="wkc-state-box" role="status" aria-live="polite">
            <div className="wkc-spinner" aria-hidden="true" />
            <p>{t('booking.loading')}</p>
          </div>
        </div>
      </main>
    );
  }

  if (pkgError || !pkg) {
    return (
      <main className="wkc-page">
        <div className="wkc-col-full">
          <div className="wkc-state-box" role="alert">
            <p className="wkc-error-text">
              {pkgError ? showProblem(pkgError) : t('booking.pkgGone')}
            </p>
            <Link to="/workshops" className="wkc-btn-outline">{t('booking.backToList')}</Link>
          </div>
        </div>
      </main>
    );
  }

  // FR-056: no booking control when the Package is sold nowhere, or the branch of the URL is not sold any more.
  const soldNowhere = locationsReady && locations.length === 0;
  const branchNotSold = branchConflict
    || (locationsReady && locations.length > 0 && locationId && !locations.some(item => Number(item.id) === Number(locationId)));
  if (!group && (soldNowhere || branchNotSold)) {
    return (
      <main className="wkc-page">
        <div className="wkc-col-full">
          <h1 className="wkc-title">{pkg.name}</h1>
          <div className="wkc-state-box" style={{ marginTop: '16px' }}>
            <p role="status">
              {soldNowhere
                ? t('booking.soldNowhere')
                : t('booking.branchNotSold')}
            </p>
            {!soldNowhere && (
              <Link className="wkc-btn-dark" to={`/workshops/${pkg.packageId ?? packageId}`}>{t('booking.otherBranch')}</Link>
            )}
          </div>
        </div>
      </main>
    );
  }

  const refreshGroup = async () => {
    const next = await refreshBookingGroup({ groupCode: group?.groupCode, mode: bookingMode, memberAuthorization, contact });
    if (next) { setGroup(next); invalidatePendingPayments(); }
  };

  if (group) {
    return (
      <main className="wkc-page">
        <div className="wkc-col-full">
          <GroupResultHeading group={group} />
          <GroupDetailCard group={group} authorization={cardIdentity.authorization} proof={cardIdentity.proof} allowRecipientChange={false} onRefresh={refreshGroup} allowManualRefresh={false} />
          <GroupAutoRefresh onRefresh={refreshGroup} groupStatus={group.groupStatus} />
        </div>
      </main>
    );
  }

  const branchName = locations.find(item => Number(item.id) === Number(locationId))?.name || '';

  return (
    <main className="wkc-page">
      {/* DIV 1: Back link + H1 Checkout */}
      <header className="wkc-div1">
        <Link to={changeChoiceHref} className="wkc-back-link">{t('booking.back')}</Link>
        <h1 className="wkc-title">{t('booking.checkoutTitle')}</h1>
      </header>

      {authStatus === 'signed-in' && bookingMode === null && !profileLoading && (
        <div className="wkc-card" style={{ borderColor: '#b91c1c', background: '#fff5f5' }}>
          <strong className="wkc-error-text">{t('booking.cannotVerifyTitle')}</strong>
          <p style={{ margin: 0 }}>{t('booking.cannotVerifyBody')}</p>
        </div>
      )}

      <fieldset
        disabled={authStatus === 'loading' || profileLoading || bookingMode === null}
        className="wkc-col-full"
        style={{ border: 0, padding: 0, margin: 0, minInlineSize: 0, display: 'grid', gridTemplateColumns: 'repeat(12, minmax(0, 1fr))', rowGap: '24px' }}
      >
        {/* DIV 2: Confirmed sessions (read-only) */}
        <section id="workshop-sessions-section" className="wkc-card">
          <h2 className="wkc-h2">{t('booking.sec1')}</h2>

          <div className="wkc-session-meta">
            {branchName && (
              <span><strong>{t('booking.branchLabel')}</strong> {branchName}</span>
            )}
            <span><strong>{t('booking.qtyLabel')}</strong> {participantCount}</span>
          </div>

          {loadingSessions && <p className="muted" style={{ margin: 0 }}>{t('booking.loadingSessions')}</p>}
          {sessionsError && !loadingSessions && <p role="alert" className="wkc-error-text" style={{ margin: 0 }}>{showProblem(sessionsError)}</p>}

          {selectedSessionRefs.length === 0 && (
            <div className="wkc-state-box">
              <p>{t('booking.noSession')}</p>
              <Link className="wkc-btn-dark" to={`/workshops/${pkg.packageId}`}>{t('booking.pick')}</Link>
            </div>
          )}

          {selectedSessionRefs.length > 0 && (
            <ul className="wkc-session-list">
              {selectedSessionRefs.map((reference, index) => {
                const session = sessionsOfChoice[index];
                return (
                  <li key={reference} className="wkc-session-item">
                    {session?.locationName && <small className="wkc-session-branch">{session.locationName}</small>}
                    <strong>{session ? formatSessionWindow(session.scheduledStart, session.scheduledEnd, language) : reference}</strong>
                  </li>
                );
              })}
            </ul>
          )}

          {validationErrors.sessions && (
            <p role="alert" className="wkc-error-text" style={{ margin: 0, fontSize: '14px' }}>
              {showProblem(validationErrors.sessions)} <Link className="text-link" to={changeChoiceHref}>{t('booking.back')}</Link>
            </p>
          )}
        </section>

        {/* DIV 3: Offers & Reward Points (shown for both Guest & Member) */}
        <section id="member-benefits-section" className="wkc-card">
          <h2 className="wkc-h2">{t('booking.sec2')}</h2>
          {bookingMode === 'MEMBER' ? (
            <div className="wkc-benefits-wrap">
              <CartBenefitPicker
                selection={benefitSelection}
                onChange={changeBenefitSelection}
                savedVouchers={savedVouchers}
                offers={workshopOffers}
                packageIds={[packageId]}
                account={loyaltyAccount}
                quote={quote}
                autoDiscountName={quotedAutoDiscountLabel(quote, publicPrograms, format)}
                pending={quoting || confirming}
                breakdown="savings"
              />
            </div>
          ) : (
            <div className="wkc-guest-box">
              <span>{t('booking.guestBenefitsPrompt')}</span>
              <SignInLink className="wkc-btn-dark">{t('booking.signInBenefits')}</SignInLink>
            </div>
          )}
        </section>

        {(quoteError || quoting) && (
          <section className="wkc-card">
            {quoting && <p role="status" className="muted" style={{ margin: 0 }}>{t('booking.quoting')}</p>}
            {quoteError && !quoting && (
              <>
                <div role="alert" className="wkc-error-text">
                  <strong>{t('quote.cannotQuote')}</strong>
                  <p style={{ margin: '4px 0 0' }}>{quoteError.messageKey ? t(quoteError.messageKey) : quoteError.message}</p>
                  {quoteError.correlationId && (
                    <p className="muted" style={{ fontSize: '12px', margin: 0 }}>{t('quote.correlation', { id: quoteError.correlationId })}</p>
                  )}
                </div>
                <div>
                  <button type="button" className="wkc-btn-outline" onClick={() => bookNow()} disabled={confirming}>
                    {t('booking.requote')}
                  </button>
                </div>
              </>
            )}
          </section>
        )}

        {(!quote && !quoting && !quoteError && memberUnverified) && (
          <section className="wkc-card">
            <div>
              <button type="button" className="wkc-btn-dark" onClick={() => bookNow()} disabled={confirming}>
                {t('booking.requote')}
              </button>
            </div>
          </section>
        )}

        {/* DIV 4: Confirm tickets, Totals & Contact */}
        <CartQuotePanel
          quote={quote}
          autoDiscountName={quotedAutoDiscountLabel(quote, publicPrograms, format)}
          voucherName={benefitSelection.choice === 'VOUCHER' ? voucherNameOf(benefitSelection.voucherCode, savedVouchers, workshopOffers) : ''}
          contact={contact}
          onContactChange={setContact}
          onConfirm={confirmQuote}
          confirming={confirming}
          confirmError={confirmError}
          validationErrors={validationErrors}
          failingLines={failingLines}
          failingCode={failingCode}
          failingLabelOf={refusedLabel}
          onCancel={failingLines.length > 0 ? () => navigate(changeChoiceHref) : undefined}
          packageHrefOf={() => `/workshops/${pkg.packageId ?? packageId}`}
          title={t('booking.quoteTitle')}
        />
      </fieldset>
    </main>
  );
}
