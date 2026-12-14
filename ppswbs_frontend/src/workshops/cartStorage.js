/**
 * The unquoted workshop cart (003.1 FR-045, decided 2026-11-13): it lives in this browser, per device, and is cleared
 * once a booking group is created. There is no server cart resource, so nothing here is authoritative: a line only
 * records what the customer picked, and every price, discount and collection comes from
 * `POST /api/v1/workshop-cart-quotes` when the cart is quoted.
 *
 * The browser copy is kept per signed-in account (key suffixed with the Firebase uid; a visitor who is not signed in
 * uses `guest`), so two accounts on one browser never see each other's cart. The guest cart is not merged on sign-in.
 */
import { getFirebaseAuth, watchSession } from '../shared/auth/firebaseSession';

const STORAGE_KEY_PREFIX = 'mland.workshop.cart.v1';

function storageKey() {
  let uid = null;
  try {
    uid = (typeof getFirebaseAuth === 'function' ? getFirebaseAuth() : null)?.currentUser?.uid || null;
  } catch {
    uid = null;
  }
  return `${STORAGE_KEY_PREFIX}.${uid || 'guest'}`;
}

function read() {
  try {
    const raw = window.localStorage.getItem(storageKey());
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isUsableLine) : [];
  } catch {
    // Private mode, blocked storage or damaged content: the cart is simply empty.
    return [];
  }
}

function write(lines) {
  try {
    window.localStorage.setItem(storageKey(), JSON.stringify(lines));
  } catch {
    // A cart that cannot be stored is kept only for this screen; booking still works through "Đặt ngay".
  }
  notify(lines);
}

function isUsableLine(line) {
  return Boolean(line)
    && line.packageId !== undefined && line.packageId !== null
    && Array.isArray(line.sessionReferences) && line.sessionReferences.length > 0
    && Number(line.participantCount) >= 1;
}

const listeners = new Set();

function notify(lines) {
  listeners.forEach(listener => {
    try { listener(lines); } catch { /* a broken listener must not stop the others */ }
  });
}

// The signed-in account changes which stored cart is current (also when Firebase restores the session after load),
// so listeners are told again with the cart of the new account.
let watchingSession = false;

function watchAccountChanges() {
  if (watchingSession || typeof watchSession !== 'function') return;
  watchingSession = true;
  try {
    watchSession(() => notify(read()));
  } catch {
    watchingSession = false;
  }
}

export function subscribeToCart(listener) {
  listeners.add(listener);
  watchAccountChanges();
  return () => listeners.delete(listener);
}

export function readCart() {
  return read();
}

export function cartLineCount() {
  return read().length;
}

const sameSelection = (a, b) => Number(a.packageId) === Number(b.packageId)
  && String(a.locationId ?? '') === String(b.locationId ?? '')
  && [...a.sessionReferences].sort().join('|') === [...b.sessionReferences].sort().join('|');

/**
 * Adds one line (a package with its complete required-session set and a participant count) and returns the new cart.
 * The same package with the same sessions is merged into the existing line (tickets added up, held at the seats left)
 * instead of becoming a second line.
 */
export function addCartLine(line) {
  if (!isUsableLine(line)) throw new Error('CART_LINE_INCOMPLETE');
  const lines = read();
  const existing = lines.find(item => sameSelection(item, line));
  if (existing) {
    const max = Number(line.maxParticipants || 0) || cartLineMax(existing);
    const wanted = Number(existing.participantCount) + Number(line.participantCount);
    const next = lines.map(item => item.lineId !== existing.lineId ? item : {
      ...item,
      participantCount: max ? Math.min(wanted, max) : wanted,
      maxParticipants: max || null,
      pricePerParticipantVnd: Number(line.pricePerParticipantVnd || item.pricePerParticipantVnd || 0),
    });
    write(next);
    return next;
  }
  const next = [...lines, {
    lineId: (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `line-${Date.now()}-${lines.length}`),
    packageId: Number(line.packageId),
    packageName: line.packageName || '',
    pricePerParticipantVnd: Number(line.pricePerParticipantVnd || 0),
    locationId: line.locationId ?? null,
    sessionReferences: [...line.sessionReferences],
    sessionLabels: Array.isArray(line.sessionLabels) ? [...line.sessionLabels] : [],
    participantCount: Number(line.participantCount),
    minParticipants: Number(line.minParticipants || 1),
    maxParticipants: Number(line.maxParticipants || 0) || null,
  }];
  write(next);
  return next;
}

/**
 * The most tickets one cart line may hold: the seats left when the line was added. Owner decision 2026-12-01: the
 * package has no per-booking maximum; the quote re-checks live capacity.
 */
export function cartLineMax(line) {
  return Number(line?.maxParticipants || 0) || null;
}

export function updateCartLineParticipants(lineId, participantCount) {
  const next = read().map(line => {
    if (line.lineId !== lineId) return line;
    const max = cartLineMax(line);
    const wanted = Math.max(1, Number(participantCount) || 1);
    return { ...line, participantCount: max ? Math.min(wanted, max) : wanted };
  });
  write(next);
  return next;
}

export function removeCartLine(lineId) {
  const next = read().filter(line => line.lineId !== lineId);
  write(next);
  return next;
}

/** Called once a booking group exists: the cart it came from is gone (FR-045). */
export function clearCart() {
  try {
    window.localStorage.removeItem(storageKey());
  } catch { /* nothing to clear */ }
  notify([]);
}

/** The quote request body of the stored cart; the server allocates benefits and prices it. */
export function cartQuoteLines(lines) {
  return (lines || []).map(line => ({
    packageId: line.packageId,
    sessionReferences: line.sessionReferences,
    participantCount: line.participantCount,
  }));
}

/**
 * Tickets per session reference over the given cart lines (Clarifications 2026-12-01): two lines of one session
 * share its free seats, so adding and quoting count them together. The server still decides at hold.
 */
export function cartTicketsBySession(lines) {
  const counts = {};
  (Array.isArray(lines) ? lines : []).forEach(line => {
    (line?.sessionReferences || []).forEach(reference => {
      counts[reference] = (counts[reference] || 0) + Number(line.participantCount || 0);
    });
  });
  return counts;
}
