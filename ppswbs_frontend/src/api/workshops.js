const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class WorkshopApiError extends Error {
  constructor(message, { status, code, correlationId, detail, data } = {}) {
    super(message || detail || 'Workshop API error');
    this.name = 'WorkshopApiError';
    this.status = status;
    this.code = code || (status ? `WORKSHOP_${status}` : 'WORKSHOP_ERROR');
    this.correlationId = correlationId || null;
    this.detail = detail || message;
    this.data = data || null;
    // A lost response has no server text; screens fall back to their own bilingual string for the code.
    if (status === 0) { this.message = ''; this.detail = ''; }
  }

  /** 503 and lost responses may be retried with the same Idempotency-Key (as ApiError). */
  get retryable() {
    return this.status === 503 || this.status === 0;
  }
}

export function isValidUuid(val) {
  return typeof val === 'string' && UUID_REGEX.test(val);
}

export function getApiBaseUrl() {
  return typeof window !== 'undefined' ? window.location.origin : 'http://localhost:8080';
}

async function request(path, { params = {}, method = 'GET', headers = {}, body = null } = {}) {
  const base = getApiBaseUrl();
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = new URL(`${base}${normalizedPath}`);
  Object.entries(params).forEach(([key, value]) => {
    if (Array.isArray(value)) {
      value.forEach(item => url.searchParams.append(key, String(item)));
    } else if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(key, String(value));
    }
  });

  const requestHeaders = {
    Accept: 'application/json, application/problem+json',
    // Skips ngrok's free-tier browser warning page, which has no CORS headers and breaks every call.
    'ngrok-skip-browser-warning': '1',
    ...headers,
  };
  if (body !== null && body !== undefined && !requestHeaders['Content-Type']) {
    requestHeaders['Content-Type'] = 'application/json';
  }

  let response;
  try {
    response = await fetch(url, {
      method,
      headers: requestHeaders,
      body: body !== null && body !== undefined ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined,
    });
  } catch (error) {
    throw new WorkshopApiError('', {
      status: 0,
      code: error?.name === 'AbortError' ? 'REQUEST_TIMEOUT' : 'NETWORK_ERROR',
    });
  }

  if (!response.ok) {
    let errorBody = null;
    try {
      errorBody = await response.json();
    } catch (_) {
      // not JSON
    }
    const code = errorBody?.code || `WORKSHOP_${response.status}`;
    const detail = errorBody?.detail || errorBody?.title || errorBody?.message || `HTTP ${response.status}`;
    const correlationId = errorBody?.correlationId || response.headers?.get?.('x-correlation-id') || null;
    throw new WorkshopApiError(detail, {
      status: response.status,
      code,
      correlationId,
      detail,
      data: errorBody,
    });
  }

  if (response.status === 204) return null;
  return response.json();
}

/** The booking window and deposit settings in force (003.2 FR-075). */
export async function getBookingSettings() {
  return request('/api/v1/workshop-booking-settings');
}

/** Public discovery owned by Workshop Operations (003.2); capacity is only a snapshot. */
export async function listWorkshopPackages() {
  return request('/api/v1/workshop-packages');
}

export async function getWorkshopPackage(packageId) {
  if (packageId === undefined || packageId === null || packageId === '') {
    throw new Error('WORKSHOP_PACKAGE_ID_REQUIRED');
  }
  return request(`/api/v1/workshop-packages/${encodeURIComponent(packageId)}`);
}

export async function listWorkshopLocations(packageId, { from, to } = {}) {
  if (packageId === undefined || packageId === null || packageId === '') {
    throw new Error('WORKSHOP_PACKAGE_ID_REQUIRED');
  }
  return request(`/api/v1/workshop-packages/${encodeURIComponent(packageId)}/locations`, {
    params: { from, to },
  });
}

export async function listWorkshopSessions(packageId, { locationId, from, to } = {}) {
  if (packageId === undefined || packageId === null || packageId === '') {
    throw new Error('WORKSHOP_PACKAGE_ID_REQUIRED');
  }
  if (locationId === undefined || locationId === null || locationId === '') {
    throw new Error('WORKSHOP_LOCATION_ID_REQUIRED');
  }
  return request(`/api/v1/workshop-packages/${encodeURIComponent(packageId)}/sessions`, {
    params: { locationId, from, to },
  });
}

/* ------------------------------------------------------------------------- *
 * Booking group routes (003.1 FR-044–FR-051, decision 2026-11-13).
 * A direct booking is only a booking group: the cart is quoted, then held as
 * one group with one ticket booking per person. The single-booking routes were
 * deleted (FR-046), so nothing here may call them.
 * Contract: contracts/workshop-booking-cart.openapi.yaml. Field names follow
 * the implemented responses (groupStatus, …Vnd), which T104 aligns the
 * contract to.
 * ------------------------------------------------------------------------- */

/** A command key of 16 to 128 characters, as the contract's Idempotency-Key requires. */
function commandKey(provided) {
  const key = provided
    || (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : null)
    || `cmd-${Date.now()}-${Math.random().toString(16).slice(2)}-${Math.random().toString(16).slice(2)}`;
  if (typeof key !== 'string' || key.length < 16 || key.length > 128) {
    throw new Error('IDEMPOTENCY_KEY_REQUIRED');
  }
  return key;
}

function commandHeaders({ idempotencyKey, correlationId, authorization } = {}) {
  const headers = { 'Idempotency-Key': commandKey(idempotencyKey) };
  if (correlationId) headers['X-Correlation-Id'] = correlationId;
  if (authorization) headers.Authorization = authorization;
  return headers;
}

/** One cart line: a package, its complete required-session set and the number of people (FR-030). */
function normalizeCartLine(line, index) {
  const packageId = line?.packageId;
  if (packageId === undefined || packageId === null || packageId === '') {
    throw new Error(`WORKSHOP_PACKAGE_ID_REQUIRED: line ${index}`);
  }
  const sessionReferences = line?.sessionReferences;
  if (!Array.isArray(sessionReferences) || sessionReferences.length === 0) {
    throw new Error(`SESSION_REFERENCES_REQUIRED: line ${index}`);
  }
  sessionReferences.forEach(ref => {
    if (!isValidUuid(ref)) throw new Error(`INVALID_SESSION_REFERENCE_UUID: ${ref}`);
  });
  const participantCount = Number(line?.participantCount);
  if (!Number.isInteger(participantCount) || participantCount < 1) {
    throw new Error(`PARTICIPANT_COUNT_INVALID: line ${index}`);
  }
  return { packageId: Number(packageId), sessionReferences, participantCount };
}

/**
 * Quotes a cart of one or more lines (FR-030, FR-033 to FR-037). Guest sends no Authorization; a Member sends the
 * bearer so the voucher and points of that account are allocated. Nothing is held and no capacity is reserved. The
 * server owns every amount: the screen shows the returned per-ticket facts and passes quoteRef to createBookingGroup.
 */
export async function quoteWorkshopCart({ lines, benefitSelection, authorization } = {}) {
  if (!Array.isArray(lines) || lines.length === 0) {
    throw new Error('CART_LINES_REQUIRED');
  }
  const body = { lines: lines.map(normalizeCartLine) };
  if (benefitSelection) {
    body.benefitSelection = {
      choice: benefitSelection.choice || 'NONE',
      voucherCode: benefitSelection.choice === 'VOUCHER' && benefitSelection.voucherCode?.trim()
        ? benefitSelection.voucherCode.trim()
        : null,
      requestedPoints: String(benefitSelection.requestedPoints ?? '0').trim() || '0',
    };
  }
  const headers = {};
  if (authorization) headers.Authorization = authorization;
  return request('/api/v1/workshop-cart-quotes', { method: 'POST', headers, body });
}

/**
 * Confirms a quoted cart into one booking group, holding every line all or nothing (FR-031). A capacity failure
 * answers 409 with failingLines and holds nothing, so the caller keeps the cart editable.
 */
export async function createBookingGroup({
  quoteRef,
  contactEmail,
  contactPhone,
  idempotencyKey,
  correlationId,
  authorization,
} = {}) {
  if (!quoteRef || typeof quoteRef !== 'string' || !quoteRef.trim()) {
    throw new Error('QUOTE_REF_REQUIRED');
  }
  if (!contactEmail || typeof contactEmail !== 'string' || !contactEmail.includes('@')) {
    throw new Error('CONTACT_EMAIL_INVALID');
  }
  if (!contactPhone || typeof contactPhone !== 'string' || contactPhone.trim().length < 7) {
    throw new Error('CONTACT_PHONE_INVALID');
  }
  return request('/api/v1/workshop-booking-groups', {
    method: 'POST',
    headers: commandHeaders({ idempotencyKey, correlationId, authorization }),
    body: {
      quoteRef: quoteRef.trim(),
      contactEmail: contactEmail.trim(),
      contactPhone: contactPhone.trim(),
    },
  });
}

/**
 * Starts or retries the single VNPay payment of the whole group (FR-032, FR-038). A retry never extends the hold; the
 * returned expiresAt is the customer-visible 10-minute deadline.
 */
export async function initiateGroupPayment(groupCode, { idempotencyKey, correlationId, authorization, contactEmail, contactPhone } = {}) {
  if (!groupCode || typeof groupCode !== 'string' || !groupCode.trim()) {
    throw new Error('GROUP_CODE_REQUIRED');
  }
  return request(`/api/v1/workshop-booking-groups/${encodeURIComponent(groupCode.trim())}/payment-attempts`, {
    method: 'POST',
    headers: commandHeaders({ idempotencyKey, correlationId, authorization }),
    // A Guest proves the group with exactly one stored contact value (FR-048); a Member sends none.
    ...(!authorization && (contactEmail || contactPhone)
      ? { body: contactEmail ? { contactEmail: contactEmail.trim() } : { contactPhone: contactPhone.trim() } }
      : {}),
  });
}

/** Reads the owning Member's group with its tickets (FR-048). A group the Member does not own answers 404. */
export async function getOwnedBookingGroup(groupCode, { authorization } = {}) {
  if (!groupCode || typeof groupCode !== 'string' || !groupCode.trim()) {
    throw new Error('GROUP_CODE_REQUIRED');
  }
  const headers = {};
  if (authorization) headers.Authorization = authorization;
  return request(`/api/v1/workshop-booking-groups/${encodeURIComponent(groupCode.trim())}`, {
    method: 'GET',
    headers,
  });
}

/** The signed-in Member's own groups, newest first (FR-046, FR-048); at most 30. */
export async function listMemberBookingGroups({ authorization } = {}) {
  const headers = {};
  if (authorization) headers.Authorization = authorization;
  const result = await request('/api/v1/members/me/workshop-booking-groups', { method: 'GET', headers });
  return Array.isArray(result) ? result : [];
}

/**
 * Guest lookup of a group by group code and exactly one stored contact value (FR-048). Contact proof travels in the
 * body, never in a URL, and the answer never says which part failed.
 */
export async function lookupGuestBookingGroup({ groupCode, contactEmail, contactPhone } = {}) {
  if (!groupCode || typeof groupCode !== 'string' || !groupCode.trim()) {
    throw new Error('GROUP_CODE_REQUIRED');
  }
  const hasEmail = Boolean(contactEmail && typeof contactEmail === 'string' && contactEmail.includes('@'));
  const hasPhone = Boolean(contactPhone && typeof contactPhone === 'string' && contactPhone.trim().length >= 7);
  if ((hasEmail && hasPhone) || (!hasEmail && !hasPhone)) {
    throw new Error('EXACTLY_ONE_CONTACT_PROOF_REQUIRED');
  }
  const body = { groupCode: groupCode.trim() };
  if (hasEmail) body.contactEmail = contactEmail.trim();
  if (hasPhone) body.contactPhone = contactPhone.trim();
  return request('/api/v1/workshop-booking-group-lookups', { method: 'POST', body });
}

/**
 * Exchanges the group Magic-Link token (read strictly from the URL fragment) for the read-only group projection
 * (FR-048). The token is never persisted or logged; expired, revoked and unknown tokens answer the same 404.
 */
export async function exchangeGroupMagicLinkToken(token) {
  if (!token || typeof token !== 'string' || !token.trim()) {
    throw new Error('MAGIC_LINK_TOKEN_REQUIRED');
  }
  return request('/api/v1/workshop-booking-group-magic-links/exchanges', {
    method: 'POST',
    body: { token: token.trim() },
  });
}

/**
 * Releases a PENDING_PAYMENT group's holds before payment (FR-048): a Guest sends exactly one stored contact proof and
 * no bearer, the owning Member sends the bearer and no proof; both give an audit reason. Refused with 409
 * PAYMENT_ATTEMPT_EXISTS only while a live (INITIATED/PENDING) payment attempt exists; a FAILED or EXPIRED attempt does
 * not block it (FR-032, FR-048)...
 */
export async function releaseGroupPendingHold(groupCode, {
  contactEmail,
  contactPhone,
  reason,
  authorization,
  idempotencyKey,
  correlationId,
} = {}) {
  if (!groupCode || typeof groupCode !== 'string' || !groupCode.trim()) {
    throw new Error('GROUP_CODE_REQUIRED');
  }
  if (!reason || typeof reason !== 'string' || !reason.trim()) {
    throw new Error('RELEASE_REASON_REQUIRED');
  }
  const body = { reason: reason.trim() };
  if (contactEmail) body.contactEmail = contactEmail.trim();
  if (contactPhone) body.contactPhone = contactPhone.trim();
  return request(`/api/v1/workshop-booking-groups/${encodeURIComponent(groupCode.trim())}/pending-hold-release`, {
    method: 'POST',
    headers: commandHeaders({ idempotencyKey, correlationId, authorization }),
    body,
  });
}

/** Resends the buyer confirmation (every ticket) of a CONFIRMED group to the stored contact email only (FR-048). */
export async function requestGroupConfirmationDelivery(groupCode, {
  contactEmail,
  contactPhone,
  authorization,
  idempotencyKey,
  correlationId,
} = {}) {
  if (!groupCode || typeof groupCode !== 'string' || !groupCode.trim()) {
    throw new Error('GROUP_CODE_REQUIRED');
  }
  const body = {};
  if (contactEmail) body.contactEmail = contactEmail.trim();
  if (contactPhone) body.contactPhone = contactPhone.trim();
  return request(`/api/v1/workshop-booking-groups/${encodeURIComponent(groupCode.trim())}/confirmation-deliveries`, {
    method: 'POST',
    headers: commandHeaders({ idempotencyKey, correlationId, authorization }),
    body: Object.keys(body).length > 0 ? body : undefined,
  });
}

/** Manager revokes or rotates the group Magic Link (FR-048). */
export async function submitGroupMagicLinkIncident(groupCode, {
  action,
  reason,
  authorization,
  idempotencyKey,
  correlationId,
} = {}) {
  if (!groupCode?.trim()) throw new Error('GROUP_CODE_REQUIRED');
  if (!['REVOKE', 'ROTATE'].includes(action)) throw new Error('MAGIC_LINK_INCIDENT_ACTION_INVALID');
  if (!reason?.trim()) throw new Error('INCIDENT_REASON_REQUIRED');
  return request(`/api/v1/workshop-booking-groups/${encodeURIComponent(groupCode.trim())}/magic-link-incidents`, {
    method: 'POST',
    headers: commandHeaders({ idempotencyKey, correlationId, authorization }),
    body: { action, reason: reason.trim() },
  });
}

/**
 * Sends a buyer-verification OTP to the group's original contact email (FR-041). The caller proves the booking with
 * exactly one stored contact value; the response never reveals whether the contact matched.
 */
export async function requestBuyerVerification(groupCode, { contactEmail, contactPhone, correlationId } = {}) {
  if (!groupCode?.trim()) throw new Error('GROUP_CODE_REQUIRED');
  const hasEmail = Boolean(contactEmail && contactEmail.includes('@'));
  const hasPhone = Boolean(contactPhone && contactPhone.trim().length >= 7);
  if ((hasEmail && hasPhone) || (!hasEmail && !hasPhone)) {
    throw new Error('EXACTLY_ONE_CONTACT_PROOF_REQUIRED');
  }
  const headers = {};
  if (correlationId) headers['X-Correlation-Id'] = correlationId;
  const body = {};
  if (hasEmail) body.contactEmail = contactEmail.trim();
  if (hasPhone) body.contactPhone = contactPhone.trim();
  return request(`/api/v1/workshop-booking-groups/${encodeURIComponent(groupCode.trim())}/buyer-verifications`, {
    method: 'POST',
    headers,
    body,
  });
}

/** Confirms the OTP and returns the single-use buyerVerificationReference of the group (FR-041). */
export async function confirmBuyerVerification(groupCode, verificationId, { otp } = {}) {
  if (!groupCode?.trim()) throw new Error('GROUP_CODE_REQUIRED');
  if (!verificationId || typeof verificationId !== 'string' || !verificationId.trim()) {
    throw new Error('VERIFICATION_ID_REQUIRED');
  }
  if (!/^[0-9]{6}$/.test(String(otp || '').trim())) throw new Error('OTP_INVALID');
  return request(
    `/api/v1/workshop-booking-groups/${encodeURIComponent(groupCode.trim())}`
      + `/buyer-verifications/${encodeURIComponent(verificationId.trim())}/confirmations`,
    { method: 'POST', body: { otp: String(otp).trim() } },
  );
}

/**
 * Sends one ticket to a recipient email, or changes its recipient (FR-041). A Member buyer sends the bearer; a Guest
 * buyer sends buyerVerificationReference; Staff or Manager sends a bearer plus reference and reason. Changing to a
 * different email counts as one of at most 3 online changes.
 */
export async function changeTicketRecipient(ticketCode, {
  recipientEmail,
  buyerVerificationReference,
  reason,
  authorization,
  idempotencyKey,
  correlationId,
} = {}) {
  if (!ticketCode || typeof ticketCode !== 'string' || !ticketCode.trim()) {
    throw new Error('TICKET_CODE_REQUIRED');
  }
  if (!recipientEmail || typeof recipientEmail !== 'string' || !recipientEmail.includes('@')) {
    throw new Error('RECIPIENT_EMAIL_INVALID');
  }
  const body = { recipientEmail: recipientEmail.trim() };
  if (buyerVerificationReference) body.buyerVerificationReference = buyerVerificationReference.trim();
  if (reason?.trim()) body.reason = reason.trim();
  return request(`/api/v1/workshop-tickets/${encodeURIComponent(ticketCode.trim())}/recipient`, {
    method: 'PUT',
    headers: commandHeaders({ idempotencyKey, correlationId, authorization }),
    body,
  });
}

/**
 * FR-041d (2026-11-30): whether a typed email is the ticket's current recipient or the buyer. Read only, no
 * Idempotency-Key. A Member sends the bearer; a Guest sends exactly one stored contact value (no OTP).
 * Resolves to { match: 'NONE' | 'CURRENT_RECIPIENT' | 'BUYER' }.
 */
export async function checkTicketRecipient(ticketCode, {
  recipientEmail,
  contactEmail,
  contactPhone,
  authorization,
  correlationId,
} = {}) {
  if (!ticketCode || typeof ticketCode !== 'string' || !ticketCode.trim()) throw new Error('TICKET_CODE_REQUIRED');
  if (!recipientEmail || typeof recipientEmail !== 'string' || !recipientEmail.includes('@')) {
    throw new Error('RECIPIENT_EMAIL_INVALID');
  }
  const headers = {};
  if (correlationId) headers['X-Correlation-Id'] = correlationId;
  if (authorization) headers.Authorization = authorization;
  const body = { recipientEmail: recipientEmail.trim() };
  if (contactEmail?.trim()) body.contactEmail = contactEmail.trim();
  if (contactPhone?.trim()) body.contactPhone = contactPhone.trim();
  return request(`/api/v1/workshop-tickets/${encodeURIComponent(ticketCode.trim())}/recipient/checks`, {
    method: 'POST',
    headers,
    body,
  });
}

/** Body and headers of resend and revoke: the proof of PUT without an email (FR-041e, FR-041f). */
function recipientCommand(ticketCode, route, { buyerVerificationReference, reason, authorization, idempotencyKey, correlationId } = {}) {
  if (!ticketCode || typeof ticketCode !== 'string' || !ticketCode.trim()) throw new Error('TICKET_CODE_REQUIRED');
  const body = {};
  if (buyerVerificationReference) body.buyerVerificationReference = buyerVerificationReference.trim();
  if (reason?.trim()) body.reason = reason.trim();
  return request(`/api/v1/workshop-tickets/${encodeURIComponent(ticketCode.trim())}/recipient/${route}`, {
    method: 'POST',
    headers: commandHeaders({ idempotencyKey, correlationId, authorization }),
    body,
  });
}

/**
 * FR-041e: sends the ticket again, with the same QR, to its current recipient (202). Not counted; at most once per
 * 60 seconds per ticket (409 RECIPIENT_RESEND_TOO_SOON). Keep the same idempotencyKey when retrying the same action.
 */
export async function resendTicketRecipient(ticketCode, options = {}) {
  return recipientCommand(ticketCode, 'resends', options);
}

/**
 * FR-041f: revokes the recipient's QR, issues a new one and gives the ticket back to the buyer (200). Not counted.
 * Keep the same idempotencyKey when retrying the same action.
 */
export async function revokeTicketRecipient(ticketCode, options = {}) {
  return recipientCommand(ticketCode, 'revocations', options);
}

/**
 * The buyer cancels one unused ticket (003.3 FR-041, FR-042; POST /workshop-tickets/{code}/cancellations). A Member
 * sends the bearer; a Guest sends the single-use buyerVerificationReference. The booking-time payment is not refunded;
 * the answer reports the 24-hour outcome, the points returned and the voucher restoration.
 */
export async function cancelTicket(ticketCode, { reason, buyerVerificationReference, authorization, idempotencyKey, correlationId } = {}) {
  if (!ticketCode || typeof ticketCode !== 'string' || !ticketCode.trim()) throw new Error('TICKET_CODE_REQUIRED');
  if (!reason || !reason.trim()) throw new Error('CANCELLATION_REASON_REQUIRED');
  const body = { reason: reason.trim() };
  if (buyerVerificationReference) body.buyerVerificationReference = buyerVerificationReference.trim();
  return request(`/api/v1/workshop-tickets/${encodeURIComponent(ticketCode.trim())}/cancellations`, {
    method: 'POST',
    headers: commandHeaders({ idempotencyKey, correlationId, authorization }),
    body,
  });
}

/**
 * 003.3 FR-042c (2026-11-30): what cancelling this ticket would give now (24-hour outcome, points). Member only: a
 * Guest booking carries no points, so a Guest screen computes the hint from the session times.
 */
export async function previewTicketCancellation(ticketCode, { authorization } = {}) {
  const headers = {};
  if (authorization) headers.Authorization = authorization;
  return request('/api/v1/workshop-ticket-cancellation-previews', {
    method: 'GET',
    headers,
    params: { ticketCodes: ticketCode },
  });
}

/** Manager queue of late-payment reviews (FR-040a); it carries no buyer contact data. */
export async function listLatePaymentReviews({ status, authorization } = {}) {
  const headers = {};
  if (authorization) headers.Authorization = authorization;
  const result = await request('/api/v1/late-payment-reviews', {
    method: 'GET',
    headers,
    params: { status },
  });
  return Array.isArray(result) ? result : [];
}

/**
 * Manager decision on a late group payment (FR-040, FR-040a): CONFIRM only while the review allows it, otherwise
 * REFUND, which opens a 100% bank refund in 003.3.
 */
export async function decideLatePaymentReview(groupCode, reviewId, {
  decision,
  reason,
  authorization,
  idempotencyKey,
  correlationId,
} = {}) {
  if (!groupCode?.trim()) throw new Error('GROUP_CODE_REQUIRED');
  if (!reviewId || typeof reviewId !== 'string' || !reviewId.trim()) throw new Error('REVIEW_ID_REQUIRED');
  if (!['CONFIRM', 'REFUND'].includes(decision)) throw new Error('LATE_PAYMENT_DECISION_INVALID');
  if (!reason?.trim()) throw new Error('DECISION_REASON_REQUIRED');
  return request(
    `/api/v1/workshop-booking-groups/${encodeURIComponent(groupCode.trim())}`
      + `/late-payment-reviews/${encodeURIComponent(reviewId.trim())}/decisions`,
    {
      method: 'POST',
      headers: commandHeaders({ idempotencyKey, correlationId, authorization }),
      body: { decision, reason: reason.trim() },
    },
  );
}

/**
 * The sessions a ticket may move to (003.3 FR-044a, GET /workshop-tickets/{code}/change-options): the owner Member sends the
 * bearer. `fromSessionReferences` empty lists every session of the ticket one by one; two ask for the valid pairs too.
 * The list is advisory: changeTicketSessions re-checks everything.
 */
export async function getTicketChangeOptions(ticketCode, { type, fromSessionReferences = [], authorization } = {}) {
  if (!ticketCode || typeof ticketCode !== 'string' || !ticketCode.trim()) throw new Error('TICKET_CODE_REQUIRED');
  return request(`/api/v1/workshop-tickets/${encodeURIComponent(ticketCode.trim())}/change-options`, {
    params: { type, from: fromSessionReferences },
    headers: authorization ? { Authorization: authorization } : {},
  });
}

/**
 * The latest schedule-change request of a ticket, for the Member who bought it: { requestReference, status
 * (PENDING | APPROVED | REJECTED | EXPIRED), decisionReason, decidedAt }, or null when it never had one (204).
 */
export async function getTicketChangeRequestStatus(ticketCode, { authorization } = {}) {
  if (!ticketCode || typeof ticketCode !== 'string' || !ticketCode.trim()) throw new Error('TICKET_CODE_REQUIRED');
  return request(`/api/v1/workshop-tickets/${encodeURIComponent(ticketCode.trim())}/change-request-status`, {
    headers: authorization ? { Authorization: authorization } : {},
  });
}

/** The same list for a Guest, proved with exactly one contact of the group (POST /change-option-lookups; no OTP). */
export async function lookupTicketChangeOptions(ticketCode, { contactEmail, contactPhone, type, fromSessionReferences = [] } = {}) {
  if (!ticketCode || typeof ticketCode !== 'string' || !ticketCode.trim()) throw new Error('TICKET_CODE_REQUIRED');
  const body = { type };
  if (contactEmail) body.contactEmail = contactEmail;
  else if (contactPhone) body.contactPhone = contactPhone;
  if (fromSessionReferences.length > 0) body.fromSessionReferences = fromSessionReferences;
  return request(`/api/v1/workshop-tickets/${encodeURIComponent(ticketCode.trim())}/change-option-lookups`, {
    method: 'POST',
    body,
  });
}

/**
 * Changes the sessions of one ticket (003.3 FR-044, FR-045; POST /workshop-tickets/{code}/changes). `fromSessionReferences`
 * names only the sessions that move, one per target in the same order. A Member sends the bearer; a Guest sends the
 * single-use buyerVerificationReference. 200 with confirmIncreaseRequired asks the buyer to confirm a price increase and the
 * call is repeated with confirmIncrease and a NEW idempotency key; 202 carries changeRequestReference (waits for a Manager).
 */
export async function changeTicketSessions(ticketCode, {
  type,
  fromSessionReferences,
  targetSessionReferences,
  confirmIncrease,
  buyerVerificationReference,
  reason,
  authorization,
  idempotencyKey,
  correlationId,
} = {}) {
  if (!ticketCode || typeof ticketCode !== 'string' || !ticketCode.trim()) throw new Error('TICKET_CODE_REQUIRED');
  const body = { type, fromSessionReferences, targetSessionReferences };
  if (confirmIncrease) body.confirmIncrease = true;
  if (buyerVerificationReference) body.buyerVerificationReference = buyerVerificationReference.trim();
  if (reason?.trim()) body.reason = reason.trim();
  return request(`/api/v1/workshop-tickets/${encodeURIComponent(ticketCode.trim())}/changes`, {
    method: 'POST',
    headers: commandHeaders({ idempotencyKey, correlationId, authorization }),
    body,
  });
}
