// Date rules the server applies to a new session (003.2 FR-005): the start must be in the future and no more than
// 365 days ahead (90 until 2026-12-22). The browser checks them first so a Manager sees the reason before the request is sent.
export const MAX_DAYS_AHEAD = 365;

// The server reads every session date and time in Asia/Ho_Chi_Minh (UTC+7, no daylight saving), so the browser does
// too, whatever its own time zone is.
export const SHOP_TIME_ZONE = 'Asia/Ho_Chi_Minh';
const SHOP_OFFSET = '+07:00';

const shopParts = instant => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: SHOP_TIME_ZONE, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit',
  }).formatToParts(instant);
  const get = type => parts.find(part => part.type === type)?.value ?? '';
  return { date: `${get('year')}-${get('month')}-${get('day')}`, time: `${get('hour')}:${get('minute')}` };
};

const todayLocal = () => shopParts(new Date()).date;

const addDays = (isoDate, days) => {
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
};

/** An instant as the shop-time value of a datetime-local input (yyyy-MM-ddTHH:mm), or '' when invalid. */
export function instantToShopLocal(instant) {
  if (!instant) return '';
  const date = new Date(instant);
  if (Number.isNaN(date.getTime())) return '';
  const { date: day, time } = shopParts(date);
  return `${day}T${time}`;
}

/** A datetime-local value read as shop time, as a Date (null when invalid). */
export function shopLocalToDate(local) {
  if (!local) return null;
  const date = new Date(`${String(local).slice(0, 16)}:00${SHOP_OFFSET}`);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Returns 'past', 'tooFar' or null for a yyyy-mm-dd date. */
export function dateWindowProblem(isoDate) {
  if (!isoDate) return null;
  const today = todayLocal();
  if (isoDate < today) return 'past';
  if (isoDate > addDays(today, MAX_DAYS_AHEAD)) return 'tooFar';
  return null;
}

/** The session start as a Date, from the date and the slot's local start time (HH:mm), or null when unknown. */
export function sessionStart(isoDate, startsAtLocal) {
  if (!isoDate || !startsAtLocal) return null;
  const start = new Date(`${isoDate}T${String(startsAtLocal).slice(0, 5)}:00${SHOP_OFFSET}`);
  return Number.isNaN(start.getTime()) ? null : start;
}

/**
 * The message key for the first date problem of a single new session, or null. `slots` is the location's slot list,
 * used for the slot's start time; when the slot is unknown only the date window is checked.
 */
export function sessionCreateProblem(form, slots) {
  const window = dateWindowProblem(form.workshopDate);
  if (window) return `date.${window}`;
  const slot = (slots || []).find(item => String(item.reference ?? item.id) === String(form.slotId));
  const start = sessionStart(form.workshopDate, slot?.startsAtLocal ?? slot?.startTime);
  if (start && start.getTime() <= Date.now()) return 'date.startPassed';
  if (start && form.checkInOpensAt) {
    const opening = shopLocalToDate(form.checkInOpensAt);
    if (opening && opening.getTime() > start.getTime()) return 'sessionEdit.openingAfterStart';
  }
  return null;
}
