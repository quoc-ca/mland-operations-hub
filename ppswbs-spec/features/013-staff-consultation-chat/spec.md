# Feature Specification: Staff Consultation Chat

**Date created**: 2026-11-18  
**Date updated**: 2026-12-11
**Author**: Ngô Tiến Đạt  
**Last updated by**: Ngô Tiến Đạt  
**Feature**: `013-staff-consultation-chat`  
**Status**: MEMBER-ONLY REBASELINE — 2026-11-25

## 1. Objective and boundary

Feature-013 provides a bilingual text conversation between an authenticated active
Member and Mland Staff or Manager for design consultation. It preserves customer context
and staff responses in one auditable conversation without making business decisions.

It does not approve/reject a design, publish a price, create a booking, mutate a
payment/order, replace Feature-004 AI Support, or replace Feature-004 human review.

## 2. Actors and permissions

| Actor | Permission |
|---|---|
| Member | Create a conversation from an owned valid context (or general consultation), send/read own messages, close/reopen own conversation. Creating a conversation or sending messages requires `emailVerified == true` (`403 EMAIL_NOT_VERIFIED` on the server; FE keeps the page viewable and blocks action initiation with a verification-required notification). |
| Staff | Read/claim/release/send/close/reopen conversations within current active Workshop Location scope. |
| Manager | Global read/claim/release/assign/send/close/reopen authority; may route an unassigned context to a branch. |
| Admin | No business chat access. Technical/audit access only if a separate audit facade authorizes it. |
| Account facade | Supplies current role/status and Staff location scope; it does not own chat data. |
| Context facades | Validate ownership, version, status and safe preview for Feature-004/012 contexts. |

The backend is authoritative for role, status, ownership, branch scope and context
validity. Client-supplied role, owner, branch, display code or preview is ignored.

## 3. Context attachment

### 2026-11-22 saved-design entry point

The saved-design page may open a consultation directly with a
`WORKSHOP_RING_DESIGN` context. The backend validates the Member identity and
design ownership before creating the conversation. Only a
safe display projection is exposed to Staff/Manager; raw database IDs, private
customer data and full design payloads are not returned. A Member may also start
a contextless consultation. The conversation remains independent of booking,
payment and custom-order approval.

#### Rich Contextual Ring Design Hover Preview (2026-11-28)

When a staff member, manager, or customer hovers over the ring design context badge
or icon in the consultation chat header, a rich design recap popover MUST display
detailed technical specifications matching the Member's saved design detail view:
- 2D Interactive SVG dual visual preview (top circular ring band view showing inner diameter,
  wall profile, and mounted stones; side profile view showing band width, thickness, and textures).
- Full technical parameters: Material name, Shape/profile, Finger size (Size, diameter in mm, circumference in mm),
  Wall thickness (mm), Band width (mm), Mounted gemstones count and arrangement, Laser engraving text & placement (inner/outer band),
  Surface attachments/finishes (Milgrain, Satin finish, Heart emboss), and Estimated valuation where present.
- Safe read-only presentation guaranteeing that hovering never mutates design parameters or conversation state.

Allowed context types are:

- `WORKSHOP_RING_DESIGN` — Feature-012 configured design version.
- `INDEPENDENT_DESIGN_REQUEST` — Feature-004 request/version.

`GET /context-options` returns safe options owned by the current Member. Each option
contains `contextReference`, `displayCode`, `displayName`, `designVersion` and a safe
preview projection. The UI must display code, name, version and preview together.

On create, the backend revalidates the reference and version, then stores an immutable
context snapshot. A later design change cannot silently change an existing conversation.
Unknown, foreign, withdrawn, archived or stale contexts are rejected without revealing
another Member's data.

## 4. Message rules

- Message content is plain text only; HTML, script and markup are not interpreted.
- Normalize Unicode to NFC before validation and persistence.
- Empty/whitespace messages are invalid unless at least 1 valid uploaded image attachment is present.
- Maximum text length is 2,000 Unicode code points, not bytes.
- **Image attachments (2026-12-11 — Cloudinary Policy Sync):**
  - Participants (`MEMBER` owner, claimed `STAFF`/`MANAGER` in branch scope) may attach up to **3 images** per message (JPEG, PNG, WebP, max 10 MB total).
  - Images must be uploaded beforehand via `POST /api/v1/consultations/{conversationReference}/media` (`multipart/form-data`, `Idempotency-Key` UUID) to Cloudinary (`type=authenticated` via Feature-002 `SharedMediaFacade`).
  - `POST /api/v1/consultations/{conversationReference}/messages` accepts canonical `/api/v1/consultations/{conversationReference}/media/{mediaId}` references in `imageUrls` and rejects any `data:image/...` base64 payload (`400 CHAT_IMAGE_BASE64_NOT_ALLOWED`).
  - `GET /api/v1/consultations/{conversationReference}/media/{mediaId}` streams the image (`Cache-Control: no-store`, `X-Content-Type-Options: nosniff`) only to authorized participants of that conversation (`401` Guest, `403` `ADMIN` or unauthorized user).
  - Storage dependency failures fail closed with HTTP `503` (`CHAT_IMAGE_STORAGE_UNAVAILABLE`).
- A Member may send 30 messages per rolling minute.
- A rejected rate-limited message is not persisted.
- A duplicate command with the same `Idempotency-Key` returns the original message result.
- A command key reused with a different payload returns `409 IDEMPOTENCY_KEY_REUSED`.
- Messages are immutable and cannot be edited or deleted in V1.

## 5. Conversation lifecycle

```text
OPEN → CLOSED
CLOSED → OPEN
```

Only an authorized participant may close/reopen. Sending while `CLOSED` is rejected.
Claim, release and assignment do not change message history. A conversation has at
most one current claimant; concurrent claims use optimistic version checking.

## 6. Branch and claim policy

- Staff inbox results are filtered by current active Workshop Location scope.
- Manager inbox is global.
- Default Staff/Manager inbox listing surfaces all active `OPEN` conversations (both unclaimed and claimed).
- **Claim Visibility & Read-Only Access for Other Staff (2026-11-28)**:
  - When a staff member claims an open conversation, that conversation remains visible in the inbox list of other staff members within scope, clearly marked with a status indicator ("Đã tiếp nhận" / "Đã có người phụ trách").
  - Other staff members can select the claimed conversation and view the full conversation history and attached design details in read-only mode.
  - Non-claimant staff members CANNOT send messages to a claimed conversation (`403 CHAT_NOT_CLAIMED_BY_YOU`). The UI displays an alert banner: *"Cuộc trò chuyện đang được phụ trách bởi nhân viên khác. Bạn đang ở chế độ xem."* and disables/hides the message composer.
  - Only the assigned claimant (or a Manager) may respond to the customer.
  - Managers retain authority to release any claimed conversation ("Gỡ tiếp nhận") directly from the conversation header to return it to `UNCLAIMED` status.
- A context without a resolved branch is Manager-visible only.
- Manager may assign such a conversation to a valid active branch.
- Staff may claim only after assignment is within their scope.
- A client cannot widen scope through query parameters or guessed references.

## 7. Logging, privacy and retention

Transcript data is retained for three years under the approved business-history
policy. Audit events retain actor, action, outcome, target reference, timestamp,
correlation ID, context type, message length/hash and safe reason code. Raw message,
email, phone, Firebase token, authorization header and private preview URL are not
written to application logs or audit metadata.

Storage uses UTF-8/`utf8mb4`; API responses use UTF-8 JSON. Retention cleanup must
not remove audit evidence before its approved retention deadline or cascade-delete
conversation history accidentally.

## 8. Error contract

| Code | HTTP | Meaning |
|---|---:|---|
| `CHAT_CONTEXT_INVALID` | 400 | Context type/reference/version is malformed or unavailable. |
| `CHAT_MESSAGE_INVALID` | 400 | Empty or invalid text. |
| `CHAT_MESSAGE_TOO_LONG` | 400 | More than 2,000 Unicode code points. |
| `CHAT_AUTHENTICATION_REQUIRED` | 401 | Firebase identity is absent/invalid. |
| `CHAT_ACCESS_DENIED` | 403 | Ownership, Staff scope, status or role denied. |
| `CHAT_NOT_FOUND` | 404 | Resource is not visible to the caller. |
| `CHAT_CONTEXT_STALE` | 409 | Context version is no longer current. |
| `CHAT_STATE_CONFLICT` | 409 | Stale conversation version or concurrent claim/action. |
| `CHAT_IDEMPOTENCY_CONFLICT` | 409 | Same command key was reused with a different payload. |
| `CHAT_CONVERSATION_CLOSED` | 409 | Message command targets a closed conversation. |
| `CHAT_RATE_LIMITED` | 429 | Member exceeded 30 messages in one rolling minute. |
| `CHAT_UNAVAILABLE` | 503 | Temporary database/context-facade failure. |

## 9. Acceptance criteria

1. Member can select an owned context and sees matching code/name/version/preview.
2. A foreign, nonexistent or stale context cannot create a conversation.
3. Staff sees only assigned conversations in the current branch.
4. Manager can see and claim global conversations and assign unscoped context to a branch.
5. Member, Staff and Manager can exchange Vietnamese text without encoding corruption.
6. Duplicate send retry creates one message only.
7. Rate limit returns `429` and does not persist the rejected message.
8. Closed conversations reject new messages and preserve history.
9. Audit proves send/claim/assign/close/deny actions without raw message text.
10. Feature-013 never mutates booking, payment, design approval, catalogue price or order state.

## 10. Explicit non-goals

- Guest chat.
- AI participation or AI-generated staff replies.
- Arbitrary file attachments (beyond the Cloudinary reference-image flow in `§4`), generic external links, or rich text.
- Email notifications, notification center, or push notifications (SSE `/stream`, polling fallback, audio chime, and in-screen alert banners are used for in-app message delivery).
- Threaded messages, reactions, read receipts visible to customers beyond unread state.
- Booking/order/payment support actions or final quote approval.

## 11. Sidebar, contextless conversations and Member-side hiding

The sidebar lists only `OPEN` and `CLOSED` conversations. Member-hidden
conversations are excluded from Member list/detail responses but remain visible
to Staff and Manager. Listing uses opaque cursor pagination with default limit
20 and maximum limit 50; polling must merge by conversation reference without
duplicating items or losing the selected conversation.

Member may create a conversation without a design. In that case
`contextType`, `contextReference`, `contextVersion`, and `contextSnapshot` are
all null. Partial context is invalid. An unassigned contextless conversation is
Manager-visible until assigned to a valid Workshop Location.

Member may soft-hide only an owned `CLOSED` conversation. The command requires
confirmation in the UI, `Idempotency-Key`, and `If-Match-Version`. An `OPEN`
conversation returns `CHAT_DELETE_REQUIRES_CLOSED`. Soft hiding never deletes
messages, claims, read states, or audit history and has no Member restore action
in V1.

Staff may close conversations within active Workshop Location scope. Manager
may close any authorized conversation. Both actions remain protected by
optimistic locking and audit evidence.

# Route masking synchronization (2026-11-20)

`/operations/consultations` has browser allowlist `STAFF` and `MANAGER`; direct navigation by `MEMBER` or `ADMIN` is replaced to `/404` before inbox data is requested. The `STAFF` location-scope and `MANAGER` global authority checks remain server-side; this route rule does not authorize access to an individual consultation.

## 12. Frontend consistency and Smart Auto-Scroll contract — updated 2026-11-30

The general consultation and Feature-004 design-context consultation use the
same chat surface geometry. Contextual headers may show a safe design
projection, but they must not create a narrower or wider chatbox. The shared
contract includes the same desktop maximum width, mobile behavior, header
height, message padding, composer spacing and sidebar width reservation.

All chat scrolling stays strictly inside the message-thread scroll container
(never scrolling the outer document `window` unexpectedly). **Smart Auto-Scroll**
applies across Member, Staff, and Manager screens:
1. **Conversation open / switch:** scrolls the inner message thread to the latest message.
2. **Explicit user send:** scrolls the inner message thread to the sent message and restores keyboard focus to the message composer (`textarea.focus()`) so the user can chat continuously.
3. **Inbound message via SSE or polling:** if the reader is already at or near the bottom of the inner message thread, automatically scrolls to the latest message; if the reader has scrolled up to inspect older messages, preserves the current scroll position and presents a visible icon-only jump button using the Google Icons (Material Symbols) `arrow_downward` (↓) icon with accessible `aria-label`/`title`.
4. **Background/tab refocus/empty/loading/error:** does not hijack scroll position while reading history.

The implementation must preserve UTF-8 Vietnamese text, shared i18n behavior,
and equal sidebar width for loading, empty, error and loaded states.

## 13. HTTP Cache-Control & Real-time message polling (2026-11-27)

Consultation message endpoints strictly emit `Cache-Control: no-cache, no-store, max-age=0, must-revalidate` and `Pragma: no-cache`. Frontend API requests attach a unique `_t` timestamp parameter to circumvent stale intermediate or proxy caching. The chat interface performs real-time polling every 3 seconds while in foreground and 6 seconds while in background. Incoming customer messages trigger a synthesized Web Audio API chime and display an in-app toast notification banner on the staff consultant screen.

