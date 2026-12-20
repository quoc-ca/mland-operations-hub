import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { getBookingSettings, getWorkshopPackage, listWorkshopLocations, listWorkshopSessions } from '../api/workshops';
import { getEffectiveParticipantMax } from './bookingCapacity';
import { buildCheckoutPath, foundryGapTooShort, parseSelection, sameDaySlotsTooClose, selectionProblem } from './bookingSelection';
import { useFormat, useLanguage, useT } from '../shared/i18n/I18nProvider';
import { messages } from './messages';
import { PackageImage } from './PackageImage';
import { VoucherUseHint } from './VoucherUseHint';
import { TicketCountInput } from './TicketCountInput';
import { offerValueText } from './offerValue';
import { addCartLine, cartTicketsBySession, readCart } from './cartStorage';
import { formatSessionWindow } from './groupDisplay';
import { offersForPackage, usePublicWorkshopPrograms, WorkshopOfferPrice } from '../features/loyalty-promotion/publicOffers';
import { needsSaving } from '../features/loyalty-promotion/domain/productOffers';
import { useLoyaltyApi } from '../features/loyalty-promotion/application/useLoyaltyApi';
import { useSavedVoucherIds } from '../features/loyalty-promotion/application/useSavedVoucherIds';
import { SaveVoucherButton } from '../features/loyalty-promotion/ui/public/SaveVoucherButton';
import { useReviewManagementApi } from '../features/reviewmanagement/api/useReviewManagementApi';
import { formatDateTime, formatStars } from '../features/reviewmanagement/rules';
import './figmaPublicShell.css';
import './workshopDetail.css';

const BRANCH_UNAVAILABLE_MESSAGE = 'detail.branchUnavailable';
const REVIEWS_PAGE_LIMIT = 10;
const DEFAULT_MAX_FILTER_DAYS = 30;

function formatDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDays(date, days) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function parseYmd(ymd) {
  if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return null;
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function enumerateDates(fromStr, toStr, maxDays = DEFAULT_MAX_FILTER_DAYS) {
  const start = parseYmd(fromStr);
  const end = parseYmd(toStr);
  if (!start || !end || end < start) return [];
  const list = [];
  for (let i = 0; i <= maxDays; i += 1) {
    const cur = addDays(start, i);
    if (cur > end) break;
    list.push(formatDate(cur));
  }
  return list;
}

function formatDayColHeader(ymd) {
  const [, m, d] = ymd.split('-');
  return `${d}/${m}`;
}

function formatDisplayDate(ymd) {
  if (!ymd) return '';
  const [, m, d] = ymd.split('-');
  return `${d}/${m}`;
}

function formatDisplayFullDate(ymd) {
  if (!ymd) return '';
  const [y, m, d] = ymd.split('-');
  return `${d}/${m}/${y}`;
}

function buildMonthGrid(year, monthIndex) {
  const firstDay = new Date(year, monthIndex, 1);
  const startOffset = (firstDay.getDay() + 6) % 7; // Monday = 0 .. Sunday = 6
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < startOffset; i += 1) cells.push(null);
  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push(formatDate(new Date(year, monthIndex, day)));
  }
  return cells;
}

function localDateKey(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return formatDate(d);
}

function localTimeKey(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

/** "2,5" or "2,5–3": the length in hours of the sessions read; '' until there are any. */
function sessionHours(sessions, locale) {
  const hours = sessions
    .map(session => (new Date(session.scheduledEnd) - new Date(session.scheduledStart)) / 3600000)
    .filter(value => Number.isFinite(value) && value > 0);
  if (hours.length === 0) return '';
  const text = value => value.toLocaleString(locale, { maximumFractionDigits: 1 });
  return [...new Set([text(Math.min(...hours)), text(Math.max(...hours))])].join('–');
}

export function WorkshopDetailPage({ packageId }) {
  const t = useT(messages);
  const { language } = useLanguage();
  const format = useFormat();
  const locale = language === 'en' ? 'en-US' : 'vi-VN';
  const errText = error => (error?.key ? t(error.key) : error?.text || '');

  const programs = usePublicWorkshopPrograms();
  const loyaltyApi = useLoyaltyApi();
  const { isSaved, markSaved } = useSavedVoucherIds(loyaltyApi);
  const reviewApi = useReviewManagementApi();

  const [pkg, setPkg] = useState(null);
  const [loadingPkg, setLoadingPkg] = useState(true);
  const [pkgError, setPkgError] = useState(null);
  const [pkgReload, setPkgReload] = useState(0);

  const [furthestBookingDays, setFurthestBookingDays] = useState(DEFAULT_MAX_FILTER_DAYS);

  const today = useMemo(() => new Date(), []);
  const todayStr = formatDate(today);
  const maxToStr = formatDate(addDays(today, furthestBookingDays));
  const defaultToStr = formatDate(addDays(today, 4));

  const [searchParams, setSearchParams] = useSearchParams();
  const initial = useRef(parseSelection(searchParams)).current;
  const navigate = useNavigate();

  const [locationId, setLocationId] = useState(initial.locationId);
  const [locations, setLocations] = useState([]);
  const [loadingLocations, setLoadingLocations] = useState(false);
  const [locationsError, setLocationsError] = useState(null);
  const [branchNotice, setBranchNotice] = useState(null);
  const [locationsLoaded, setLocationsLoaded] = useState(false);
  const [locationsReload, setLocationsReload] = useState(0);
  const skipAutoSelect = useRef(false);

  const [from, setFrom] = useState(initial.from || todayStr);
  const [to, setTo] = useState(initial.to || defaultToStr);
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [draftFrom, setDraftFrom] = useState(initial.from || todayStr);
  const [draftTo, setDraftTo] = useState(initial.to || defaultToStr);
  const [pickingEnd, setPickingEnd] = useState(false);
  const [calMonth, setCalMonth] = useState(() => {
    const base = parseYmd(initial.from || todayStr) || today;
    return { year: base.getFullYear(), month: base.getMonth() };
  });
  const datePickerRef = useRef(null);

  const [selectedRefs, setSelectedRefs] = useState(initial.sessionReferences);
  const [participantCount, setParticipantCount] = useState(initial.participantCount);
  const [hasRevealedQty, setHasRevealedQty] = useState(false);
  const [selectionError, setSelectionError] = useState(null);
  const [cartMessage, setCartMessage] = useState(null);
  const [offerModalOpen, setOfferModalOpen] = useState(false);

  const [sessions, setSessions] = useState([]);
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [sessionsError, setSessionsError] = useState(null);

  // 003.1 FR-069: no number is shown until the deposit in force has been read.
  const [depositVnd, setDepositVnd] = useState(null);
  useEffect(() => {
    let active = true;
    getBookingSettings()
      .then(settings => {
        if (!active) return;
        setDepositVnd(settings?.depositPerTicketVnd ?? null);
        if (Number.isInteger(settings?.furthestBookingDays) && settings.furthestBookingDays >= 1) {
          setFurthestBookingDays(settings.furthestBookingDays);
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const [reviewsState, setReviewsState] = useState({
    items: [],
    aggregate: { count: 0, averageRating: 0 },
    nextCursor: null,
    loading: true,
    loadingMore: false,
    error: null,
  });

  useEffect(() => {
    if (!cartMessage) return undefined;
    const timer = setTimeout(() => setCartMessage(null), 1000);
    return () => clearTimeout(timer);
  }, [cartMessage]);

  useEffect(() => {
    if (!datePickerOpen) return undefined;
    const onPointerDown = event => {
      if (datePickerRef.current && !datePickerRef.current.contains(event.target)) {
        setDatePickerOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [datePickerOpen]);

  useEffect(() => {
    if (!offerModalOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = event => {
      if (event.key === 'Escape') setOfferModalOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [offerModalOpen]);

  useEffect(() => {
    const next = new URLSearchParams(searchParams);
    ['locationId', 'session', 'participants', 'from', 'to'].forEach(key => next.delete(key));
    if (locationId) next.set('locationId', String(locationId));
    selectedRefs.forEach(ref => next.append('session', ref));
    if (participantCount > 1) next.set('participants', String(participantCount));
    if (from) next.set('from', from);
    if (to) next.set('to', to);
    if (next.toString() !== searchParams.toString()) {
      setSearchParams(next, { replace: true, preventScrollReset: true });
    }
  }, [locationId, selectedRefs, participantCount, from, to]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!packageId) return undefined;
    let active = true;
    setLoadingPkg(true);
    setPkgError(null);
    getWorkshopPackage(packageId)
      .then(data => {
        if (active) setPkg(data);
      })
      .catch(err => {
        if (active) {
          setPkgError(err?.detail || err?.message ? { text: err?.detail || err?.message } : { key: 'detail.pkgNotFound' });
        }
      })
      .finally(() => {
        if (active) setLoadingPkg(false);
      });
    return () => { active = false; };
  }, [packageId, pkgReload]);

  useEffect(() => {
    if (!packageId || !pkg) return undefined;
    let active = true;
    setLoadingLocations(true);
    setLocationsError(null);
    listWorkshopLocations(packageId, { from, to })
      .then(data => {
        if (!active) return;
        const next = Array.isArray(data) ? data : [];
        setLocations(next);
        setLocationsLoaded(true);
        setLocationId(current => {
          if (current && next.some(item => Number(item.id) === Number(current))) return current;
          if (current) {
            setBranchNotice(BRANCH_UNAVAILABLE_MESSAGE);
            setSelectedRefs([]);
            return null;
          }
          if (skipAutoSelect.current) return null;
          return next[0]?.id ?? null;
        });
      })
      .catch(err => {
        if (!active) return;
        setLocations([]);
        setLocationsLoaded(false);
        setLocationId(null);
        setLocationsError(err?.detail || err?.message ? { text: err?.detail || err?.message } : { key: 'detail.locationsError' });
      })
      .finally(() => {
        if (active) setLoadingLocations(false);
      });
    return () => { active = false; };
  }, [packageId, pkg, from, to, locationsReload]);

  // Only the answer of the last branch and dates asked for is shown.
  const sessionsRun = useRef(0);
  const fetchSessions = () => {
    if (!packageId || !locationId) return;
    const run = ++sessionsRun.current;
    const current = () => run === sessionsRun.current;
    setLoadingSessions(true);
    setSessionsError(null);
    listWorkshopSessions(packageId, { locationId, from, to })
      .then(data => {
        if (current()) setSessions(Array.isArray(data) ? data : []);
      })
      .catch(err => {
        if (!current()) return;
        if (err?.code === 'PACKAGE_NOT_AVAILABLE_AT_LOCATION') {
          skipAutoSelect.current = true;
          setSessions([]);
          setSelectedRefs([]);
          setLocationId(null);
          setBranchNotice(BRANCH_UNAVAILABLE_MESSAGE);
          setLocationsReload(count => count + 1);
          return;
        }
        setSessionsError(err?.detail || err?.message ? { text: err?.detail || err?.message } : { key: 'detail.sessionsError' });
      })
      .finally(() => {
        if (current()) setLoadingSessions(false);
      });
  };

  useEffect(() => {
    if (pkg && locationId && locationsLoaded) {
      fetchSessions();
    } else {
      sessionsRun.current += 1;
      setLoadingSessions(false);
      setSessions([]);
    }
  }, [pkg, locationId, from, to, locationsLoaded]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadReviews = async (cursor = null) => {
    const targetPkgId = pkg?.packageId ?? packageId;
    if (!targetPkgId) return;
    setReviewsState(prev => ({
      ...prev,
      loading: cursor === null,
      loadingMore: cursor !== null,
      error: null,
    }));
    try {
      const page = await reviewApi.listPublicReviews({
        packageId: targetPkgId,
        limit: REVIEWS_PAGE_LIMIT,
        cursor: cursor || undefined,
      });
      const items = Array.isArray(page?.items) ? page.items : [];
      setReviewsState(prev => ({
        items: cursor ? [...prev.items, ...items] : items,
        aggregate: page?.aggregate || { count: items.length, averageRating: 0 },
        nextCursor: page?.nextCursor || null,
        loading: false,
        loadingMore: false,
        error: null,
      }));
    } catch (err) {
      setReviewsState(prev => ({
        ...prev,
        loading: false,
        loadingMore: false,
        error: err?.detail || err?.message || t('detail.reviewsLoadError'),
      }));
    }
  };

  useEffect(() => {
    if (!pkg) return;
    loadReviews(null);
  }, [pkg?.packageId, packageId]); // eslint-disable-line react-hooks/exhaustive-deps

  const sessionsKnown = sessions.length > 0 && !loadingSessions;
  const chosenRefs = sessionsKnown ? selectedRefs.filter(ref => sessions.some(item => item.sessionReference === ref)) : [];
  const requiredSessions = Math.max(1, Number(pkg?.requiredSessionCount) || 1);
  const sessionSelectionComplete = Boolean(pkg) && chosenRefs.length >= requiredSessions;

  useEffect(() => {
    if (sessionSelectionComplete) {
      setHasRevealedQty(true);
    }
  }, [sessionSelectionComplete]);

  // "Đặt chỗ" on the list and "Đặt lại" on an expired booking open this page at its schedule (?focus=schedule).
  const scheduleRef = useRef(null);
  const focusSchedule = useRef(searchParams.get('focus') === 'schedule');
  useEffect(() => {
    if (!focusSchedule.current || !sessionsKnown) return;
    focusSchedule.current = false;
    scheduleRef.current?.scrollIntoView?.({ block: 'start' });
  }, [sessionsKnown]);

  if (loadingPkg) {
    return (
      <main className="wkd-page">
        <div className="wkd-state-wrap">
          <div className="wkd-state-box" role="status" aria-live="polite">
            <div className="wkd-spinner" aria-hidden="true" />
            <p>{t('detail.loading')}</p>
          </div>
        </div>
      </main>
    );
  }

  if (pkgError || !pkg) {
    return (
      <main className="wkd-page">
        <div className="wkd-state-wrap">
          <div className="wkd-state-box" role="alert">
            <p className="wkd-error-text">{pkgError ? errText(pkgError) : t('detail.pkgMissing')}</p>
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'center' }}>
              <button type="button" className="wkd-btn-dark" onClick={() => setPkgReload(c => c + 1)}>
                {t('detail.retry')}
              </button>
              <Link to="/workshops" className="wkd-btn-outline">
                {t('detail.back')}
              </Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  const offers = offersForPackage(
    locationsLoaded && locations.length > 0 ? { ...pkg, branchIds: locations.map(location => location.id) } : pkg,
    programs,
  );

  const offerEntries = [
    ...(offers?.auto ? [{ kind: 'auto', program: offers.auto }] : []),
    ...(offers?.autoForBiggerOrder || []).map(program => ({ kind: 'auto', program })),
    ...(offers?.vouchers || []).map(program => ({ kind: 'voucher', program })),
  ];

  // The page has room for two labels: offers the customer still has to act on come before the discount already in the price.
  const offerLabels = [...offerEntries.filter(entry => entry.program !== offers?.auto), ...offerEntries.filter(entry => entry.program === offers?.auto)];

  const minParticipants = Math.max(1, Number(pkg.minParticipants) || 1);
  const effectiveMax = getEffectiveParticipantMax(pkg, sessions, chosenRefs);
  const foundryDays = Number(pkg.requiredFoundryWorkingDaysBetweenSessions) || 0;
  const chosenSessions = chosenRefs.map(ref => sessions.find(item => item.sessionReference === ref)).filter(Boolean);
  const slotGap = Number(pkg.minimumSameDaySlotGap) || 0;
  const foundryGapShort = sessionSelectionComplete && foundryGapTooShort(chosenSessions, foundryDays);
  const gapTooShort = foundryGapShort || (sessionSelectionComplete && sameDaySlotsTooClose(chosenSessions, slotGap, sessions));
  const canChooseCount = sessionSelectionComplete && !gapTooShort && effectiveMax >= minParticipants;
  const ticketCount = canChooseCount ? Math.min(Math.max(minParticipants, participantCount), effectiveMax) : minParticipants;
  const problem = selectionProblem({
    requiredSessions,
    selectedCount: chosenRefs.length,
    effectiveMax,
    minParticipants,
    participantCount: ticketCount,
  }, language);

  const durationHours = sessionHours(sessions, locale);
  const soldNowhere = locationsLoaded && !loadingLocations && !locationsError && locations.length === 0;

  const dateCols = enumerateDates(from, to, furthestBookingDays);
  const matrixMap = new Map();
  const timeRowSet = new Set();
  sessions.forEach(s => {
    const dk = localDateKey(s.scheduledStart);
    const tk = localTimeKey(s.scheduledStart);
    if (!dk || !tk) return;
    timeRowSet.add(tk);
    const cellKey = `${dk}|${tk}`;
    const list = matrixMap.get(cellKey) || [];
    list.push(s);
    matrixMap.set(cellKey, list);
  });
  const timeRows = Array.from(timeRowSet).sort();

  const toggleSession = reference => {
    setSelectionError(null);
    setCartMessage(null);
    setSelectedRefs(previous => {
      const current = previous.filter(ref => sessions.some(item => item.sessionReference === ref));
      if (current.includes(reference)) return current.filter(ref => ref !== reference);
      if (requiredSessions === 1) return [reference];
      if (current.length >= requiredSessions) return [...current.slice(1), reference];
      return [...current, reference];
    });
  };

  const changeCount = next => {
    setSelectionError(null);
    setCartMessage(null);
    setParticipantCount(Math.min(Math.max(minParticipants, next), effectiveMax));
  };

  const resetSelection = () => {
    setSelectedRefs([]);
    setSelectionError(null);
    setCartMessage(null);
    setBranchNotice(null);
  };

  const openDatePicker = () => {
    if (!datePickerOpen) {
      setDraftFrom(from);
      setDraftTo(to);
      setPickingEnd(false);
      const base = parseYmd(from) || today;
      setCalMonth({ year: base.getFullYear(), month: base.getMonth() });
    }
    setDatePickerOpen(open => !open);
  };

  const handleDayClick = ymd => {
    if (ymd < todayStr || ymd > maxToStr) return;
    if (!pickingEnd) {
      setDraftFrom(ymd);
      setDraftTo(ymd);
      setPickingEnd(true);
    } else {
      if (ymd < draftFrom) {
        setDraftTo(draftFrom);
        setDraftFrom(ymd);
      } else {
        setDraftTo(ymd);
      }
      setPickingEnd(false);
    }
  };

  const applyDateRange = () => {
    setFrom(draftFrom);
    setTo(draftTo);
    resetSelection();
    setDatePickerOpen(false);
  };

  const minMonthDate = new Date(today.getFullYear(), today.getMonth(), 1);
  const maxDateObj = addDays(today, furthestBookingDays);
  const maxMonthDate = new Date(maxDateObj.getFullYear(), maxDateObj.getMonth(), 1);
  const currentCalDate = new Date(calMonth.year, calMonth.month, 1);
  const canPrevMonth = currentCalDate > minMonthDate;
  const canNextMonth = currentCalDate < maxMonthDate;
  const calendarCells = buildMonthGrid(calMonth.year, calMonth.month);
  const weekdays = t('detail.calWeekdays').split(',');

  const buyNow = () => {
    if (problem) {
      setSelectionError(problem);
      return;
    }
    navigate(buildCheckoutPath(pkg.packageId ?? packageId, {
      locationId,
      sessionReferences: chosenRefs,
      participantCount: ticketCount,
      from,
      to,
    }));
  };

  const addToCart = () => {
    if (problem) {
      setSelectionError(problem);
      return;
    }
    const inCart = cartTicketsBySession(readCart());
    const heldInCart = Math.max(0, ...chosenRefs.map(ref => inCart[ref] || 0));
    if (heldInCart > 0) {
      const roomForCart = Math.min(...chosenRefs.map(ref => {
        const found = sessions.find(item => item.sessionReference === ref);
        return Number(found?.remainingCapacity ?? 0) - (inCart[ref] || 0);
      }));
      if (ticketCount > roomForCart) {
        setCartMessage(null);
        setSelectionError(roomForCart >= minParticipants
          ? t('detail.cartRoomLeft', { inCart: heldInCart, left: roomForCart })
          : t('detail.cartNoRoom', { inCart: heldInCart }));
        return;
      }
    }
    setSelectionError(null);
    addCartLine({
      packageId: Number(pkg.packageId ?? packageId),
      sessionReferences: chosenRefs,
      participantCount: ticketCount,
      packageName: pkg.name || '',
      pricePerParticipantVnd: Number(pkg.publicPrice || 0),
      locationId,
      sessionLabels: chosenRefs.map(ref => {
        const found = sessions.find(item => item.sessionReference === ref);
        return found ? formatSessionWindow(found.scheduledStart, found.scheduledEnd, language) : ref;
      }),
      minParticipants,
      maxParticipants: effectiveMax,
    });
    setCartMessage('detail.cartAdded');
  };

  const formatOfferCardLabel = entry => {
    const val = offerValueText(entry.program.discount, format, t);
    if (entry.kind === 'auto') return t('detail.offerAutoBadge', { value: val, name: entry.program.name });
    if (needsSaving(entry.program)) return t('detail.offerClaimBadge', { value: val, name: entry.program.name });
    return t('detail.offerVoucherBadge', { value: val, name: entry.program.name });
  };

  const selectedSessionObjects = chosenRefs
    .map(ref => sessions.find(item => item.sessionReference === ref))
    .filter(Boolean);

  const avgRating = Number(reviewsState.aggregate?.averageRating || 0);
  const totalReviews = Number(reviewsState.aggregate?.count || 0);

  return (
    <main className="wkd-page">
      {/* DIV 1: Back link + H1 + Description (col 1 -> col 12) */}
      <header className="wkd-div1">
        <Link to="/workshops" className="wkd-back-link">{t('detail.back')}</Link>
        <h1 className="wkd-title">{pkg.name}</h1>
        {pkg.description && <p className="wkd-description">{pkg.description}</p>}
      </header>

      {/* DIV 2: Left Sticky Column (col 1 -> col 6) */}
      <aside className="wkd-div2">
        <div className="wkd-media">
          <PackageImage
            packageId={pkg.packageId}
            imageMediaId={pkg.imageMediaId}
            alt={pkg.name}
            className="wkd-media-img"
            fallback={<div className="wkd-media-fallback" aria-label={t('detail.visualAria')}>{pkg.name}</div>}
          />
        </div>

        <div className="wkd-info-box">
          <div className="wkd-price-row">
            <span className="wkd-info-label">{t('detail.priceLabel')}</span>
            <span className="wkd-price-value">
              {pkg.publicPrice != null ? (
                <>
                  <WorkshopOfferPrice
                    offers={offers}
                    fallback={<span className="wkd-price-plain">{format.money(String(Math.round(Number(pkg.publicPrice))))}</span>}
                  />
                  <span className="wkd-price-unit">{t('detail.perTicket')}</span>
                </>
              ) : (
                <span className="wkd-price-plain">{t('detail.pricePending')}</span>
              )}
            </span>
          </div>
          <p className="wkd-price-note">{t('detail.priceNote')}</p>

          <p className="wkd-info-line">
            <strong>{t('detail.durationLabel')}</strong>{' '}
            {durationHours
              ? t('detail.durationValue', { count: requiredSessions, hours: durationHours })
              : t('detail.rules.sessionsValue', { count: requiredSessions })}
          </p>

          {(minParticipants > 1 || requiredSessions > 1 || pkg.minimumSameDaySlotGap > 0 || foundryDays > 0) && (
            <div className="wkd-rule-chips">
              {minParticipants > 1 && (
                <span className="wkd-rule-chip">{t('detail.rules.ticketsValue', { min: minParticipants })}</span>
              )}
              {requiredSessions > 1 && (
                <span className="wkd-rule-chip">
                  {pkg.sameLocationRequired ? t('detail.rules.locationSame') : t('detail.rules.locationFlexible')}
                </span>
              )}
              {pkg.minimumSameDaySlotGap > 0 && (
                <span className="wkd-rule-chip">{t('detail.rules.gapValue', { count: pkg.minimumSameDaySlotGap })}</span>
              )}
              {foundryDays > 0 && (
                <span className="wkd-rule-chip">{t('detail.rules.foundryValue', { count: foundryDays })}</span>
              )}
            </div>
          )}

          <p className="wkd-info-line">
            <strong>{t('detail.paymentLabel')}</strong>{' '}
            {depositVnd === null
              ? t('detail.paymentTextNoAmount')
              : t('detail.paymentText', { amount: format.money(depositVnd) })}
          </p>
        </div>
      </aside>

      {/* DIV 3: Right Column (col 7 -> col 12) */}
      <div className="wkd-div3" aria-label={t('detail.buyAria')}>
        {/* Sub div 1: Vouchers & Discounts available (hidden when empty) */}
        {offerEntries.length > 0 && (
          <section className="wkd-section-card" aria-label={t('detail.offersHeading')}>
            <h3 className="wkd-h3">{t('detail.offersHeading')}</h3>
            <div className="wkd-offer-row">
              <div className="wkd-offer-cards">
                {offerLabels.slice(0, 2).map(entry => (
                  <button
                    key={`${entry.kind}-${entry.program.id}`}
                    type="button"
                    className={`wkd-offer-card-btn ${entry.kind === 'auto' ? 'is-auto' : ''}`}
                    onClick={() => setOfferModalOpen(true)}
                  >
                    {formatOfferCardLabel(entry)}
                  </button>
                ))}
              </div>
              {offerEntries.length > 2 && (
                <button
                  type="button"
                  className="wkd-offer-more-btn"
                  aria-label={t('detail.offerMoreAria')}
                  onClick={() => setOfferModalOpen(true)}
                >
                  &gt;
                </button>
              )}
            </div>
          </section>
        )}

        {/* Sub div 2: Branch & Date Range */}
        <section className="wkd-section-card">
          <div className="wkd-filter-grid">
            <div className="wkd-filter-block">
              <label className="wkd-h3" htmlFor="wkd-branch-select">{t('detail.branch')}</label>
              <select
                id="wkd-branch-select"
                className="wkd-select"
                value={locationId ?? ''}
                disabled={loadingLocations || locations.length === 0}
                onChange={e => { setLocationId(Number(e.target.value)); resetSelection(); }}
              >
                <option value="" disabled>{loadingLocations ? t('detail.branchLoading') : t('detail.branchChoose')}</option>
                {locations.map(loc => (
                  <option key={loc.id} value={loc.id}>{loc.name}</option>
                ))}
              </select>
            </div>

            <div className="wkd-filter-block" ref={datePickerRef}>
              <h3 className="wkd-h3">{t('detail.dateFilterTitle')}</h3>
              <button
                type="button"
                className="wkd-date-trigger"
                aria-expanded={datePickerOpen}
                aria-label={t('detail.datePickerAria')}
                onClick={openDatePicker}
              >
                <span>{formatDisplayDate(from)} – {formatDisplayDate(to)}</span>
                <span className="material-symbols-outlined wkd-date-icon" aria-hidden="true">calendar_month</span>
              </button>

              {datePickerOpen && (
                <div className="wkd-date-popover" role="dialog" aria-label={t('detail.datePickerAria')}>
                  <div className="wkd-cal-header">
                    <button
                      type="button"
                      className="wkd-cal-nav"
                      aria-label={t('detail.calPrevMonth')}
                      disabled={!canPrevMonth}
                      onClick={() => setCalMonth(m => {
                        const d = new Date(m.year, m.month - 1, 1);
                        return { year: d.getFullYear(), month: d.getMonth() };
                      })}
                    >
                      ‹
                    </button>
                    <span className="wkd-cal-month">
                      {t('detail.calMonthLabel', { month: String(calMonth.month + 1).padStart(2, '0'), year: calMonth.year })}
                    </span>
                    <button
                      type="button"
                      className="wkd-cal-nav"
                      aria-label={t('detail.calNextMonth')}
                      disabled={!canNextMonth}
                      onClick={() => setCalMonth(m => {
                        const d = new Date(m.year, m.month + 1, 1);
                        return { year: d.getFullYear(), month: d.getMonth() };
                      })}
                    >
                      ›
                    </button>
                  </div>

                  <div className="wkd-cal-grid">
                    {weekdays.map(dayName => (
                      <div key={dayName} className="wkd-cal-weekday">{dayName}</div>
                    ))}
                    {calendarCells.map((ymd, idx) => {
                      if (!ymd) return <div key={`empty-${idx}`} />;
                      const outOfBounds = ymd < todayStr || ymd > maxToStr;
                      const isStart = ymd === draftFrom;
                      const isEnd = ymd === draftTo;
                      const isEndpoint = isStart || isEnd;
                      const isInRange = !isEndpoint && ymd > draftFrom && ymd < draftTo;
                      const cls = [
                        'wkd-cal-day',
                        isEndpoint ? 'is-endpoint' : '',
                        isStart ? 'is-range-start' : '',
                        isEnd ? 'is-range-end' : '',
                        isInRange ? 'is-in-range' : '',
                      ].filter(Boolean).join(' ');
                      return (
                        <button
                          key={ymd}
                          type="button"
                          className={cls}
                          disabled={outOfBounds}
                          aria-pressed={isEndpoint}
                          aria-label={formatDisplayFullDate(ymd)}
                          onClick={() => handleDayClick(ymd)}
                        >
                          {Number(ymd.slice(8))}
                        </button>
                      );
                    })}
                  </div>

                  <p className="wkd-cal-range-preview">
                    {formatDisplayFullDate(draftFrom)} – {formatDisplayFullDate(draftTo)}
                  </p>
                  <p className="wkd-date-hint">{t('detail.dateLimitHint', { days: furthestBookingDays })}</p>
                  <button type="button" className="wkd-btn-dark" onClick={applyDateRange}>
                    {t('detail.dateApply')}
                  </button>
                </div>
              )}
            </div>
          </div>

          {locationsError && (
            <div className="wkd-state-box" role="alert">
              <p className="wkd-error-text">{errText(locationsError)}</p>
              <button type="button" className="wkd-btn-dark" onClick={() => setLocationsReload(c => c + 1)}>
                {t('detail.retry')}
              </button>
            </div>
          )}
          {branchNotice && <p role="status" className="wkd-notice">{t(branchNotice)}</p>}
          {soldNowhere && <p role="status" className="wkd-notice">{t('detail.soldNowhere')}</p>}
        </section>

        {/* Sub div 3: Available Schedule Matrix (only when branch & date filter active) */}
        {!soldNowhere && locationId && from && to && (
          <section className="wkd-section-card" ref={scheduleRef}>
            <div className="wkd-schedule-head">
              <h3 className="wkd-h3" id="session-choice-label">{t('detail.scheduleTitle')}</h3>
              <span className="wkd-picked-badge">{t('detail.picked', { chosen: chosenRefs.length, count: requiredSessions })}</span>
            </div>

            <div className="wkd-legend">
              <span className="wkd-legend-item"><span className="wkd-dot-sample is-available" /> {t('detail.legendAvailable')}</span>
              <span className="wkd-legend-item"><span className="wkd-dot-sample is-selected" /> {t('detail.legendSelected')}</span>
              <span className="wkd-legend-item"><span className="wkd-dot-sample is-full" /> {t('detail.legendFull')}</span>
              <span className="wkd-legend-item">{t('detail.legendSeats')}</span>
            </div>

            {loadingSessions && (
              <div className="wkd-state-box" role="status" aria-live="polite">
                <div className="wkd-spinner" aria-hidden="true" />
                <p>{t('detail.sessionsLoading')}</p>
              </div>
            )}

            {sessionsError && !loadingSessions && (
              <div className="wkd-state-box" role="alert">
                <p className="wkd-error-text">{errText(sessionsError)}</p>
                <button type="button" className="wkd-btn-dark" onClick={fetchSessions}>
                  {t('detail.retry')}
                </button>
              </div>
            )}

            {!loadingSessions && !sessionsError && sessions.length === 0 && (
              <div className="wkd-state-box">
                <p>{t('detail.noSessions')}</p>
              </div>
            )}

            {!loadingSessions && !sessionsError && sessions.length > 0 && (
              <div className="wkd-table-scroll" role="group" aria-labelledby="session-choice-label">
                <table className="wkd-matrix">
                  <thead>
                    <tr>
                      <th className="wkd-matrix-time">{t('detail.slotTimeCol')}</th>
                      {dateCols.map(dk => (
                        <th key={dk}>{formatDayColHeader(dk)}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {timeRows.map(tk => (
                      <tr key={tk}>
                        <td className="wkd-matrix-time">{tk}</td>
                        {dateCols.map(dk => {
                          const cellSessions = matrixMap.get(`${dk}|${tk}`) || [];
                          if (cellSessions.length === 0) return <td key={dk} />;
                          return (
                            <td key={dk}>
                              <div style={{ display: 'inline-flex', gap: '4px', alignItems: 'center' }}>
                                {cellSessions.map(s => {
                                  const isSelected = chosenRefs.includes(s.sessionReference);
                                  const open = s.customerSelectable && s.remainingCapacity > 0;
                                  const selectable = open && (isSelected || s.remainingCapacity >= minParticipants);
                                  const windowLabel = formatSessionWindow(s.scheduledStart, s.scheduledEnd, language);
                                  const seatLabel = open ? t('detail.seatsLeft', { count: s.remainingCapacity }) : t('detail.full');
                                  const ariaText = `${s.locationName ? `${s.locationName} · ` : ''}${windowLabel} · ${seatLabel}`;
                                  return (
                                    <button
                                      key={s.sessionReference}
                                      type="button"
                                      className={`wkd-slot-btn ${isSelected ? 'is-selected' : ''}`}
                                      aria-pressed={isSelected}
                                      aria-label={ariaText}
                                      title={ariaText}
                                      disabled={!selectable}
                                      onClick={() => toggleSession(s.sessionReference)}
                                    >
                                      {s.locationName && <small className="wkd-sr-only">{s.locationName}</small>}
                                      <span className="wkd-sr-only">{ariaText}</span>
                                      {open && <span className="wkd-slot-seats" aria-hidden="true">{s.remainingCapacity}</span>}
                                    </button>
                                  );
                                })}
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {selectedSessionObjects.length > 0 && (
              <div className="wkd-selected-summary" aria-live="polite">
                <strong>{t('detail.selectedSummary')}</strong>
                {selectedSessionObjects.map(s => (
                  <span key={s.sessionReference}>
                    {formatSessionWindow(s.scheduledStart, s.scheduledEnd, language)}
                    {s.locationName ? ` · ${s.locationName}` : ''} — {t('detail.seatsLeft', { count: s.remainingCapacity })}
                  </span>
                ))}
              </div>
            )}
            {gapTooShort && (
              <p role="alert" className="wkd-error-text" style={{ margin: 0, fontSize: '14px' }}>{foundryGapShort ? t('detail.foundryGapShort', { count: foundryDays }) : t('detail.slotGapShort', { count: slotGap })}</p>
            )}
          </section>
        )}

        {/* Sub div 4: Ticket Qty & CTA (hidden initially; revealed once slot picked; gray disabled if unselected) */}
        {!soldNowhere && (hasRevealedQty || sessionSelectionComplete) && (
          <section className={`wkd-section-card wkd-qty-card ${!canChooseCount ? 'is-disabled' : ''}`}>
            <h3 className="wkd-h3" id="participant-label">{t('detail.ticketQty')}</h3>

            <div className="wkd-stepper-row">
              <div className="wkd-stepper" role="group" aria-labelledby="participant-label">
                <button
                  type="button"
                  aria-label={t('detail.decrease')}
                  disabled={!canChooseCount || ticketCount <= minParticipants}
                  onClick={() => changeCount(ticketCount - 1)}
                >
                  −
                </button>
                <TicketCountInput
                  min={minParticipants}
                  max={canChooseCount ? effectiveMax : minParticipants}
                  value={ticketCount}
                  disabled={!canChooseCount}
                  aria-labelledby="participant-label"
                  onCommit={changeCount}
                />
                <button
                  type="button"
                  aria-label={t('detail.increase')}
                  disabled={!canChooseCount || ticketCount >= effectiveMax}
                  onClick={() => changeCount(ticketCount + 1)}
                >
                  +
                </button>
              </div>
              {canChooseCount && (
                <span className="wkd-qty-hint">{t('detail.qtyMaxHint', { max: effectiveMax })}</span>
              )}
            </div>

            {!sessionSelectionComplete && (
              <p className="wkd-qty-hint" style={{ margin: 0 }}>{t('detail.hint.pickFirst', { count: requiredSessions })}</p>
            )}
            {sessionSelectionComplete && !gapTooShort && !canChooseCount && (
              <p className="wkd-qty-hint" style={{ margin: 0 }}>{t('detail.hint.notEnough')}</p>
            )}
            {selectionError && (
              <p role="alert" className="wkd-error-text" style={{ margin: 0, fontSize: '14px' }}>{selectionError}</p>
            )}

            <div className="wkd-cta-row">
              <button type="button" className="wkd-btn-outline" disabled={!canChooseCount} onClick={addToCart}>
                {t('detail.addToCart')}
              </button>
              <button type="button" className="wkd-btn-dark" disabled={!canChooseCount} onClick={buyNow}>
                {t('detail.buyNow')}
              </button>
            </div>
          </section>
        )}
      </div>

      {/* DIV 4: Reviews (col 1 -> col 12) */}
      <section className="wkd-div4" aria-labelledby="wkd-reviews-heading">
        <h2 id="wkd-reviews-heading" className="wkd-h2">{t('detail.reviewsTitle')}</h2>

        {totalReviews > 0 && <div className="wkd-reviews-summary">
          <div className="wkd-reviews-score">
            <h2 className="wkd-reviews-avg">{avgRating.toFixed(1)} /</h2>
            <p className="wkd-reviews-scale">5</p>
          </div>
          <p className="wkd-reviews-total">{t('detail.reviewsCount', { count: totalReviews })}</p>
        </div>}

        {reviewsState.loading && (
          <div className="wkd-state-box" role="status" aria-live="polite">
            <div className="wkd-spinner" aria-hidden="true" />
            <p>{t('detail.reviewsLoading')}</p>
          </div>
        )}

        {reviewsState.error && !reviewsState.loading && (
          <div className="wkd-state-box" role="alert">
            <p className="wkd-error-text">{reviewsState.error}</p>
            <button type="button" className="wkd-btn-dark" onClick={() => loadReviews(null)}>
              {t('detail.retry')}
            </button>
          </div>
        )}

        {!reviewsState.loading && !reviewsState.error && reviewsState.items.length === 0 && (
          <div className="wkd-state-box">
            <p>{t('detail.reviewsEmpty')}</p>
          </div>
        )}

        {!reviewsState.loading && reviewsState.items.length > 0 && (
          <div className="wkd-reviews-list">
            {reviewsState.items.map(review => (
              <article className="wkd-review-item" key={review.id}>
                <div className="wkd-review-top">
                  <div className="wkd-review-author">
                    <span className="wkd-review-name">{review.maskedDisplayName || 'MLAND Member'}</span>
                    <span className="wkd-review-date">{formatDateTime(review.createdAt, locale)}</span>
                  </div>
                  <div className="wkd-review-stars" aria-label={`${review.rating}/5`}>
                    {formatStars(review.rating)}
                  </div>
                </div>
                {review.bodyText && <p className="wkd-review-body">{review.bodyText}</p>}
              </article>
            ))}
          </div>
        )}

        {reviewsState.nextCursor && (
          <div className="wkd-reviews-more-wrap">
            <button
              type="button"
              className="wkd-btn-outline"
              disabled={reviewsState.loadingMore}
              onClick={() => loadReviews(reviewsState.nextCursor)}
            >
              {reviewsState.loadingMore ? t('detail.reviewsLoading') : t('detail.reviewsMore')}
            </button>
          </div>
        )}
      </section>

      {cartMessage && (
        <div className="toast-center" role="status" aria-live="polite">
          <span aria-hidden="true">✓</span> {t(cartMessage)}
        </div>
      )}

      {/* Offer / Voucher Popup */}
      {offerModalOpen && (
        <div
          className="wkd-modal-backdrop"
          role="presentation"
          onClick={event => {
            if (event.target === event.currentTarget) setOfferModalOpen(false);
          }}
        >
          <div className="wkd-modal-card" role="dialog" aria-modal="true" aria-labelledby="wkd-offer-modal-title">
            <div className="wkd-modal-head">
              <h3 id="wkd-offer-modal-title">{t('list.popupTitle', { name: pkg.name })}</h3>
              <button
                type="button"
                className="wkd-modal-close"
                aria-label={t('list.popupClose')}
                onClick={() => setOfferModalOpen(false)}
              >
                ×
              </button>
            </div>
            <div className="wkd-modal-body">
              {offerEntries.map(entry => {
                const program = entry.program;
                const isClaim = entry.kind === 'voucher' && needsSaving(program);
                return (
                  <div className="wkd-modal-item" key={`modal-${entry.kind}-${program.id}`}>
                    <div className="wkd-modal-item-top">
                      <span className="wkd-modal-tag">
                        {entry.kind === 'auto' ? t('list.popupAuto') : t('list.popupVoucher')}
                      </span>
                      <strong>{offerValueText(program.discount, format, t)}</strong>
                    </div>
                    <strong>{program.name}</strong>
                    {program.code && (
                      <span style={{ fontSize: '13px', color: '#4b5563' }}>
                        {t('list.popupCode', { code: program.code })}
                      </span>
                    )}
                    <span style={{ fontSize: '13px', color: '#6b7280' }}>
                      {Number(program.minimumEligibleAmount || 0) > 0
                        ? t('list.popupMinSpend', { amount: format.money(program.minimumEligibleAmount) })
                        : t('list.popupNoMin')}
                    </span>
                    {entry.kind === 'voucher' && (
                      <VoucherUseHint program={program} saved={isSaved(program.id)} style={{ fontSize: '13px', color: '#374151' }} />
                    )}
                    {isClaim && (
                      <div style={{ marginTop: '6px' }}>
                        <SaveVoucherButton promotion={program} saved={isSaved(program.id)} onSaved={markSaved} />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="wkd-modal-foot">
              <Link to="/promotions" className="wkd-btn-dark" onClick={() => setOfferModalOpen(false)}>
                {t('list.popupViewAll')}
              </Link>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
