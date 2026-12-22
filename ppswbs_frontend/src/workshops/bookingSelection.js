/**
 * The choice a customer makes on the package detail page (branch, the required sessions, number of tickets) and carries
 * to the checkout screen of "Đặt ngay" (003.1 FR-045). It travels in the URL so a refresh or the back button keeps it;
 * it is only a selection, never a price or a quote: the checkout asks the server for the quote.
 */

import { translate } from '../shared/i18n/I18nProvider';
import { messages } from './messages';

export function buildCheckoutPath(packageId, { locationId, sessionReferences, participantCount, from, to }) {
  const params = new URLSearchParams();
  if (locationId) params.set('locationId', String(locationId));
  (sessionReferences || []).forEach(reference => params.append('session', reference));
  if (participantCount) params.set('participants', String(participantCount));
  if (from) params.set('from', from);
  if (to) params.set('to', to);
  return `/workshops/${packageId}/book?${params.toString()}`;
}

export function parseSelection(searchParams) {
  const locationId = Number(searchParams.get('locationId')) || null;
  const participants = Number(searchParams.get('participants'));
  return {
    locationId,
    sessionReferences: searchParams.getAll('session').filter(Boolean),
    participantCount: Number.isFinite(participants) && participants >= 1 ? Math.floor(participants) : 1,
    from: searchParams.get('from') || null,
    to: searchParams.get('to') || null,
  };
}

const SHOP_DATE = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' });

/** Monday–Friday dates strictly between two session starts, on the shop's calendar (003.1 FR-003b). */
export function workingDaysBetween(firstStart, secondStart) {
  const [from, to] = [firstStart, secondStart].map(value => Date.parse(SHOP_DATE.format(new Date(value)))).sort((a, b) => a - b);
  const DAY = 24 * 60 * 60 * 1000;
  let count = 0;
  for (let day = from + DAY; day < to; day += DAY) {
    const weekday = new Date(day).getUTCDay();
    if (weekday !== 0 && weekday !== 6) count += 1;
  }
  return count;
}

/** True when two neighbouring sessions leave the workshop too few working days; the server refuses such a booking. */
export function foundryGapTooShort(sessions, requiredDays) {
  if (!(Number(requiredDays) > 0)) return false;
  const starts = (sessions || []).map(session => session.scheduledStart).sort((a, b) => new Date(a) - new Date(b));
  return starts.some((start, index) => index > 0 && workingDaysBetween(starts[index - 1], start) < Number(requiredDays));
}

/**
 * True when two chosen sessions of one day and branch cannot have `requiredSlots` time slots between them (003.1 FR-003b).
 * The public list holds only sessions still open, not the branch's slot table, so a pair is refused only when neither
 * the slots seen in `known` nor the free time between the two could hold that many; the server has the final word.
 */
export function sameDaySlotsTooClose(sessions, requiredSlots, known = sessions) {
  const required = Number(requiredSlots);
  if (!(required > 0)) return false;
  const time = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit' });
  const length = session => new Date(session.scheduledEnd) - new Date(session.scheduledStart);
  const ordered = [...(sessions || [])].sort((a, b) => new Date(a.scheduledStart) - new Date(b.scheduledStart));
  return ordered.some((first, index) => ordered.slice(index + 1).some(second => {
    if (SHOP_DATE.format(new Date(first.scheduledStart)) !== SHOP_DATE.format(new Date(second.scheduledStart))) return false;
    if (String(first.locationId ?? '') !== String(second.locationId ?? '')) return false;
    const branch = known.filter(session => String(session.locationId ?? '') === String(first.locationId ?? ''));
    const [from, to] = [first, second].map(session => time.format(new Date(session.scheduledStart)));
    const between = new Set(branch.map(session => time.format(new Date(session.scheduledStart))).filter(start => start > from && start < to));
    if (between.size >= required) return false;
    const shortest = Math.min(...[first, second, ...branch].map(length).filter(value => value > 0));
    return new Date(second.scheduledStart) - new Date(first.scheduledEnd) < required * shortest;
  }));
}

/** The first reason the current choice cannot be booked, or null. The server still decides when it is quoted. */
export function selectionProblem({ requiredSessions, selectedCount, effectiveMax, minParticipants, participantCount }, lang = 'en') {
  const L = (key, params) => translate(messages, lang || 'en', key, params);
  if (selectedCount < requiredSessions) return L('helper.sel.needSessions', { count: requiredSessions });
  if (effectiveMax < minParticipants) return L('helper.sel.noCapacity');
  if (participantCount < minParticipants) return L('helper.sel.minTickets', { count: minParticipants });
  if (participantCount > effectiveMax) return L('helper.sel.maxTickets', { count: effectiveMax });
  return null;
}
