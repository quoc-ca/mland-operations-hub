/**
 * The unquoted workshop cart (003.1 FR-045, decided 2026-11-13): it lives in this browser, per device, and is cleared
 * once a booking group is created. There is no server cart resource, so nothing here is authoritative: a line only
 * records what the customer picked, and every price, discount and collection comes from
 * `POST /api/v1/workshop-cart-quotes` when the cart is quoted.
 *
 * The browser copy is kept per signed-in account (key suffixed with the Firebase uid; a visitor who is not signed in
 * uses `guest`), so two accounts on one browser never see each other's cart. The guest cart moves into the account's
 * cart on sign-in (2026-12-20): the cart itself invites a Guest to sign in for vouchers and points, so its lines must
 * still be there afterwards.
 */
import { getFirebaseAuth, watchSession } from '../shared/auth/firebaseSession';

const STORAGE_KEY_PREFIX = 'mland.workshop.cart.v1';
const GUEST_KEY = `${STORAGE_KEY_PREFIX}.guest`;

function storageKey() {
  let uid = null;
  try {
    uid = (typeof getFirebaseAuth === 'function' ? getFirebaseAuth() : null)?.currentUser?.uid || null;
  } catch {
    uid = null;
  }
  return `${STORAGE_KEY_PREFIX}.${uid || 'guest'}`;
}

function read(key = storageKey()) {
  try {
    const raw = window.localStorage.getItem(key);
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
    watchSession(() => { adoptGuestCart(); notify(read()); });
  } catch {
    watchingSession = false;
  }
}

/** Moves the guest lines into the signed-in account's cart; lines of one selection are added up, as in "Thêm vào giỏ". */
function adoptGuestCart() {
  if (storageKey() === GUEST_KEY) return;
  const guestLines = read(GUEST_KEY);
  if (guestLines.length === 0) return;
  const merged = guestLines.reduce(mergeLine, read());
  try {
    window.localStorage.setItem(storageKey(), JSON.stringify(merged));
    window.localStorage.removeItem(GUEST_KEY);
  } catch { /* the guest cart stays where it is */ }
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
  const next = mergeLine(read(), line);
  write(next);
  return next;
}

function mergeLine(lines, line) {
  const existing = lines.find(item => sameSelection(item, line));
  if (existing) {
    const max = Number(line.maxParticipants || 0) || cartLineMax(existing);
    const wanted = Number(existing.participantCount) + Number(line.participantCount);
    return lines.map(item => item.lineId !== existing.lineId ? item : {
      ...item,
      participantCount: max ? Math.min(wanted, max) : wanted,
      maxParticipants: max || null,
      pricePerParticipantVnd: Number(line.pricePerParticipantVnd || item.pricePerParticipantVnd || 0),
    });
  }
  return [...lines, {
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
}

/**
 * The most tickets one cart line may hold: the seats left when the line was added. Owner decision 2026-12-01: the
 * package has no per-booking maximum; the quote re-checks live capacity.
 */
export function cartLineMax(line) {
  return Number(line?.maxParticipants || 0) || null;
}

/**
 * Changes the ticket count of one line. `seatsLeft` is the live number of free seats when the screen has read it; it
 * replaces the number stored when the line was added, so a session that gained seats can be raised again.
 */
export function updateCartLineParticipants(lineId, participantCount, seatsLeft = null) {
  const next = read().map(line => {
    if (line.lineId !== lineId) return line;
    const live = Number(seatsLeft) > 0 ? Number(seatsLeft) : null;
    const max = live || cartLineMax(line);
    const wanted = Math.max(1, Number(participantCount) || 1);
    return { ...line, participantCount: max ? Math.min(wanted, max) : wanted, maxParticipants: max };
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
