import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import {
  getOwnedBookingGroup,
  listMemberBookingGroups,
  lookupGuestBookingGroup,
  WorkshopApiError,
} from '../api/workshops';
import { useLanguage, useT } from '../shared/i18n/I18nProvider';
import { messages } from './messages';
import { limitText } from './limitMessage';
import { GroupDetailCard } from './GroupDetailCard';
import { bookingDayMonth, MyBookingGroupsList, shortGroupCode } from './MyBookingGroupsList';
import { ReviewCta } from './ReviewCta';
import {
  buildContactProof, DEFAULT_PHONE_COUNTRY, emailError, isValidEmail, isValidPhone, phoneError,
} from './contactValidation';
import { PhoneInput } from './PhoneInput';
import { useBookingIdentity } from './useBookingIdentity';
import { useReviewManagementApi } from '../features/reviewmanagement/api/useReviewManagementApi';
import { groupStatusLabel } from './groupDisplay';
import './figmaPublicShell.css';
import './workshopLookup.css';

const GROUP_POLL_MS = 20000;
// BUG-E2E-0053: a Guest lookup counts against the backend limit (30 per group + client in 15 min, GroupRecoveryRateLimiter), so a Guest page
// polls at most 5 times per window, leaving room for the buyer's own lookups, and pauses for a window after a 429.
const GUEST_POLL_MS = 180000;
const GUEST_LIMIT_WINDOW_MS = 15 * 60 * 1000;

/**
 * Lookup and management of a booking group (003.1 FR-042, FR-048, FR-049). A signed-in Member reads their own groups
 * from `GET /members/me/workshop-booking-groups` and opens one through `GET /workshop-booking-groups/{groupCode}`; a
 * Guest proves the group with its code and exactly one stored contact value through
 * `POST /workshop-booking-group-lookups`, so contact proof never travels in a URL.
 */
export function WorkshopLookupPage() {
  const t = useT(messages);
  const { language } = useLanguage();
  // Error state is { key, params } (translated when shown, so it follows the language) or { text } (server text).
  const say = value => (value.key ? t(value.key, value.params) : value.text);
  const { authStatus, mode: lookupMode, profileLoading, profileError, memberAuthorization } = useBookingIdentity();
  const [searchParams] = useSearchParams();
  const requestedCode = searchParams.get('code');
  const [groupCode, setGroupCode] = useState((requestedCode || '').trim().toUpperCase());
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [phoneCountry, setPhoneCountry] = useState(DEFAULT_PHONE_COUNTRY);
  // Clarifications 2026-12-01: a typed contact is checked when its field loses focus (as CartQuotePanel).
  const [touched, setTouched] = useState({});
  const touch = field => () => setTouched(current => (current[field] ? current : { ...current, [field]: true }));
  const emailFieldError = touched.email && contactEmail.trim() && !isValidEmail(contactEmail)
    ? emailError(language) : null;
  const phoneFieldError = touched.phone && contactPhone.trim() && !isValidPhone(phoneCountry, contactPhone)
    ? phoneError(phoneCountry, language) : null;

  const [myGroups, setMyGroups] = useState(null);
  const [myGroupsLoading, setMyGroupsLoading] = useState(false);
  const [myGroupsError, setMyGroupsError] = useState(null);
  const loadMyGroups = useRef(null);
  loadMyGroups.current = async () => {
    setMyGroupsLoading(true);
    setMyGroupsError(null);
    try {
      const authorization = await memberAuthorization();
      if (!authorization) throw new Error('MEMBER_SESSION_EXPIRED');
      setMyGroups(await listMemberBookingGroups({ authorization }));
    } catch {
      setMyGroups(null);
      setMyGroupsError({ key: 'lookup.myGroupsError' });
    } finally {
      setMyGroupsLoading(false);
    }
  };
  useEffect(() => {
    if (lookupMode !== 'MEMBER') { setMyGroups(null); setMyGroupsError(null); return; }
    loadMyGroups.current();
  }, [lookupMode]);

  // Which of the Member's sessions can be reviewed comes only from Feature 011; nothing is inferred here.
  const reviewApi = useReviewManagementApi();
  const navigate = useNavigate();
  const [reviewSources, setReviewSources] = useState(null);
  useEffect(() => {
    if (lookupMode !== 'MEMBER') { setReviewSources(null); return undefined; }
    let active = true;
    reviewApi.listEligibleSources()
      .then(result => { if (active) setReviewSources(Array.isArray(result?.items) ? result.items : []); })
      .catch(() => { if (active) setReviewSources(null); });
    return () => { active = false; };
  }, [lookupMode, reviewApi]);
  const startReview = source => navigate('/reviews/new', { state: { source } });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [group, setGroup] = useState(null);
  const detailsRef = useRef(null);

  useEffect(() => {
    if (!group) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = event => {
      if (event.key === 'Escape') setGroup(null);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [group]);

  const openedRequestedCode = useRef(false);

  const openGroup = next => {
    setError(null);
    setGroupCode(next.groupCode);
    setGroup(next);
    setTimeout(() => detailsRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' }), 0);
  };

  useEffect(() => {
    if (!requestedCode || openedRequestedCode.current || !Array.isArray(myGroups)) return;
    const match = myGroups.find(item => item.groupCode === requestedCode);
    openedRequestedCode.current = true;
    if (match) openGroup(match);
  }, [requestedCode, myGroups]);

  /** Reads the group again through the route the current actor is allowed to use. */
  const refresh = async () => {
    const code = group?.groupCode;
    if (!code) return;
    try {
      let fresh;
      if (lookupMode === 'MEMBER') {
        const authorization = await memberAuthorization();
        fresh = await getOwnedBookingGroup(code, { authorization });
        loadMyGroups.current();
      } else {
        fresh = await lookupGuestBookingGroup({ groupCode: code, ...guestProof });
      }
      if (fresh) setGroup(fresh);
    } catch (err) {
      // The card keeps what it has; the actor can ask again. A Guest at the lookup limit stops polling for one window.
      if (err?.status === 429) guestPollPausedUntil.current = Date.now() + GUEST_LIMIT_WINDOW_MS;
    }
  };

  // Staff/Manager decisions (e.g. a schedule-change request) happen elsewhere, so the open group is read again every
  // GROUP_POLL_MS (Member) or GUEST_POLL_MS (Guest) while the tab is visible, and right away when it becomes visible.
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;
  const refreshing = useRef(false);
  const guestPollPausedUntil = useRef(0);
  const openCode = group?.groupCode;
  useEffect(() => {
    if (!openCode) return undefined;
    const guest = lookupMode !== 'MEMBER';
    const poll = async () => {
      if (document.visibilityState === 'hidden' || refreshing.current) return;
      if (guest && Date.now() < guestPollPausedUntil.current) return;
      refreshing.current = true;
      try { await refreshRef.current(); } finally { refreshing.current = false; }
    };
    const timer = setInterval(poll, guest ? GUEST_POLL_MS : GROUP_POLL_MS);
    document.addEventListener('visibilitychange', poll);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', poll); };
  }, [openCode, lookupMode]);

  const handleLookup = async event => {
    event.preventDefault();
    setError(null);
    if (!groupCode.trim()) {
      setError({ key: 'lookup.codeRequired' });
      return;
    }
    if (lookupMode === null) {
      setError({ key: 'lookup.roleUnknown' });
      return;
    }
    setLoading(true);
    try {
      let result;
      if (lookupMode === 'MEMBER') {
        const authorization = await memberAuthorization();
        if (!authorization) throw new Error('MEMBER_SESSION_EXPIRED');
        result = await getOwnedBookingGroup(groupCode.trim(), { authorization });
      } else {
        const { proof, error: proofError } = buildContactProof({ email: contactEmail, phone: contactPhone, phoneCountry }, language);
        if (!proof) {
          setError(proofError ? { text: proofError } : null);
          setLoading(false);
          return;
        }
        result = await lookupGuestBookingGroup({ groupCode: groupCode.trim(), ...proof });
      }
      setGroup(result);
    } catch (err) {
      setGroup(null);
      if (err instanceof WorkshopApiError) {
        if (err.status === 404 || err.code === 'BOOKING_NOT_FOUND') {
          setError({ key: 'lookup.notFound' });
        } else if (err.status === 401 || err.status === 403) {
          setError({ key: 'lookup.forbidden' });
        } else if (err.status === 429) {
          // BUG-E2E-0055: the lookup limit answer is shown in the page language, never the backend text.
          setError({ text: limitText(t, err, 'lookup.rateLimited') });
        } else {
          setError(err.detail ? { text: err.detail } : { key: 'lookup.error' });
        }
      } else {
        setError(err?.message === 'MEMBER_SESSION_EXPIRED' ? { key: 'lookup.sessionExpired' } : err?.message ? { text: err.message } : { key: 'lookup.errorGeneric' });
      }
    } finally {
      setLoading(false);
    }
  };

  // The proof the Guest typed, in the normalized form every call sends (empty until it is well formed).
  const guestProof = buildContactProof({ email: contactEmail, phone: contactPhone, phoneCountry }, language).proof || {};
  const [cardAuthorization, setCardAuthorization] = useState(null);
  useEffect(() => {
    let active = true;
    if (lookupMode !== 'MEMBER') { setCardAuthorization(null); return () => { active = false; }; }
    memberAuthorization().then(value => { if (active) setCardAuthorization(value); });
    return () => { active = false; };
  }, [lookupMode, group?.groupCode]);

  return (
    <main className="wkl-page">
      {/* DIV 1: H1 Tra cứu vé Workshop */}
      <header className="wkl-div1">
        <h1 className="wkl-title">{t('lookup.title')}</h1>
      </header>

      {lookupMode === null && authStatus === 'signed-in' && !profileLoading && (
        <div className="wkl-card" style={{ borderColor: '#b91c1c', background: '#fff5f5' }}>
          <p style={{ color: '#b91c1c', margin: 0, fontWeight: 600 }}>
            {profileError || t('lookup.noMemberRole')}
          </p>
        </div>
      )}

      {/* DIV 2: Member sees Vé của tôi; Guest sees Lookup form */}
      {lookupMode === 'MEMBER' && (
        <MyBookingGroupsList
          groups={myGroups}
          loading={myGroupsLoading}
          error={myGroupsError ? say(myGroupsError) : null}
          onRetry={() => loadMyGroups.current()}
          onOpen={openGroup}
          selectedCode={group?.groupCode}
        />
      )}

      {lookupMode !== 'MEMBER' && (
        <section className="wkl-card lookup-panel">
          <form onSubmit={handleLookup}>
            <fieldset disabled={authStatus === 'loading' || profileLoading || lookupMode === null} style={{ border: 0, padding: 0, margin: 0, minInlineSize: 0, display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <label className="wkl-form-field">
                {t('lookup.groupCode')}
                <input
                  type="text"
                  placeholder="GRP-…"
                  value={groupCode}
                  onChange={event => setGroupCode(event.target.value.toUpperCase())}
                  disabled={loading}
                  required
                />
              </label>

              {lookupMode === 'GUEST' && (
                <div className="wkl-verify-box">
                  <p style={{ margin: 0, fontSize: '13px', fontWeight: 700 }}>
                    {t('lookup.verifyHint')}
                  </p>
                  <div className="wkl-verify-grid">
                    <label className="wkl-form-field">
                      {t('lookup.email')}
                      <input
                        type="email"
                        value={contactEmail}
                        onChange={event => { setContactEmail(event.target.value); if (event.target.value) setContactPhone(''); }}
                        onBlur={touch('email')}
                        aria-invalid={emailFieldError ? 'true' : undefined}
                        disabled={loading}
                      />
                      {emailFieldError && <small style={{ color: '#b91c1c', fontWeight: 500 }}>{emailFieldError}</small>}
                    </label>
                    <div className="wkl-form-field">
                      <label htmlFor="lookup-contact-phone">{t('lookup.phone')}</label>
                      <PhoneInput
                        id="lookup-contact-phone"
                        country={phoneCountry}
                        value={contactPhone}
                        onCountryChange={setPhoneCountry}
                        onValueChange={value => { setContactPhone(value); if (value) setContactEmail(''); }}
                        onBlur={touch('phone')}
                        disabled={loading}
                      />
                      {phoneFieldError && <small style={{ color: '#b91c1c', fontWeight: 500 }}>{phoneFieldError}</small>}
                    </div>
                  </div>
                </div>
              )}

              <div>
                <button type="submit" className="wkl-btn-dark" disabled={loading} style={{ width: '100%' }}>
                  {loading ? t('lookup.searching') : t('lookup.search')}
                </button>
              </div>
            </fieldset>
          </form>

          {error && <p role="alert" style={{ color: '#b91c1c', margin: 0, fontSize: '14px', fontWeight: 600 }}>{say(error)}</p>}
        </section>
      )}

      {lookupMode === 'MEMBER' && error && (
        <div className="wkl-card">
          <p role="alert" style={{ color: '#b91c1c', margin: 0, fontSize: '14px', fontWeight: 600 }}>{say(error)}</p>
        </div>
      )}

      {group && (
        <div
          className="wkl-modal-backdrop"
          role="presentation"
          onClick={event => {
            if (event.target === event.currentTarget) setGroup(null);
          }}
        >
          <div
            ref={detailsRef}
            className="wkl-modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="wkl-modal-group-code"
          >
            <div className="wkl-modal-head">
              <div className="wkl-modal-head-stack">
                <div className="wkl-modal-head-left">
                  <h2 id="wkl-modal-group-code">
                    {(() => {
                      const shortCode = shortGroupCode(group.groupCode);
                      const dateLabel = bookingDayMonth(group.createdAt);
                      const ticketCount = (group.tickets || []).length;
                      return dateLabel
                        ? t('mybookings.groupHeading', { shortCode, date: dateLabel, count: ticketCount })
                        : t('mybookings.groupHeadingNoDate', { shortCode, count: ticketCount });
                    })()}
                  </h2>
                  <span className={`wkl-status-pill${group.groupStatus === 'CONFIRMED' ? ' ok' : ''}`}>
                    {groupStatusLabel(group.groupStatus, language) || group.groupStatus}
                  </span>
                </div>
                <h3 className="wkl-modal-group-id">{group.groupCode}</h3>
              </div>
              <button
                type="button"
                className="wkl-modal-close"
                aria-label={t('list.popupClose')}
                onClick={() => setGroup(null)}
              >
                ×
              </button>
            </div>
            <div className="wkl-modal-body">
              <GroupDetailCard
                group={group}
                hideHeader
                authorization={lookupMode === 'MEMBER' ? cardAuthorization : null}
                proof={lookupMode === 'GUEST' ? guestProof : undefined}
                onRefresh={refresh}
                allowManualRefresh={false}
                onTicketUpdated={refresh}
                renderTicketAction={ticket => (lookupMode === 'MEMBER' ? (
                  <ReviewCta ticket={ticket} sources={reviewSources} onReview={startReview} />
                ) : null)}
              />
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
