// 003.1 Clarifications 2026-12-01: the contact a Guest used to start a payment is kept in this tab's sessionStorage
// (never in the URL, FR-048) so the payment return page can read the group without asking again. It goes away
// when the tab closes. The bill link of a ticket keeps it too (2026-12-20), so the bill opens without asking again. Storage may be unavailable (private mode, blocked); every access is guarded.

const KEY = 'mland.workshop.guestContact.v1';

function readAll() {
  try {
    const raw = globalThis.sessionStorage?.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

/** Keeps the one proof ({ contactEmail } or { contactPhone }) the Guest paid with, per group code. */
export function saveGuestContact(groupCode, proof) {
  if (!groupCode || !proof) return;
  const email = proof.contactEmail ? String(proof.contactEmail) : '';
  const phone = !email && proof.contactPhone ? String(proof.contactPhone) : '';
  if (!email && !phone) return;
  try {
    const all = readAll();
    all[groupCode] = email ? { contactEmail: email } : { contactPhone: phone };
    globalThis.sessionStorage?.setItem(KEY, JSON.stringify(all));
  } catch {
    // Nothing kept: the Guest types the contact on the return page as before.
  }
}

/** The group code a ticket code starts with (GRP-…-L0-T1 → GRP-…), or null when it has no such shape. */
export function groupCodeOfTicket(ticketCode) {
  return /^(.+)-L\d+-T\d+$/.exec(String(ticketCode || '').trim())?.[1] || null;
}

/** The proof kept for this group in this tab, or null. */
export function readGuestContact(groupCode) {
  if (!groupCode) return null;
  const entry = readAll()[groupCode];
  if (entry?.contactEmail) return { contactEmail: String(entry.contactEmail) };
  if (entry?.contactPhone) return { contactPhone: String(entry.contactPhone) };
  return null;
}
