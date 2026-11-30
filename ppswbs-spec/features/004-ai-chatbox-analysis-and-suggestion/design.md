# Feature-004 Frontend Design — Design Request and Human Review

> **[SUPERSEDED ON 2026-11-29]** Tài liệu đơn lẻ này thuộc baseline cũ (2026-11-24). Thiết kế đầy đủ hiện hành (gồm CO Checkout riêng, địa chỉ & phí GHTK, hủy đơn/tự hủy 24–72h, tách tab Staff và lịch sử GHTK) đã được chuẩn hóa tại [design/architecture.md](design/architecture.md), [design/workflows.md](design/workflows.md) và [design/ui-flow.md](design/ui-flow.md).

Date created: 2026-11-20
Date updated: 2026-11-30
Author: Ngô Tiến Đạt
Last updated by: Phan Sơn

## Baseline

React/Vite, shared auth, HTTP, i18n and UI primitives remain the frontend baseline.
The existing `designreview` slice may be reused, but AI pages, AI messages, AI
result cards and price-suggestion screens are retired from Feature-004.

## Routes

```text
/design-requests/new
/design-requests/:designRequestId
/my/designs?tab=custom
/account/my-custom-orders
/account/my-custom-orders/{customOrderId}
/design-review-requests
/design-review-requests/:reviewRequestId
```

`/design-requests/new` is Member-only. A Guest may see the entry point, but the
frontend must show a sign-in prompt before form, upload or tracking access. The backend remains authoritative for Member ownership. Review routes are Staff/Manager-only; Admin receives only the
approved technical projection.

## Screens and states

Customer screens: entry/form, five-image gallery, per-image quality feedback,
submission confirmation, Member history, request detail and
accepted/rejected result. The Member custom-order area has separate Requests and
Orders views. A valid quote is paid in full from custom-order detail; there is
no Add to Cart, deposit or balance-payment screen.

Operational screens: review queue, review detail, image gallery, mandatory
explanation form, decision confirmation, terminal conflict and access denied.

Every screen covers loading, empty, invalid input, image processing, blurry image,
five-image limit, pending review, accepted, rejected,
conflict, retry and service failure. Custom-order screens also cover quote ready,
full-payment pending, payment success, quote expiry/cancellation and request-new-
quote states.

## UI behavior

- Show image quality feedback immediately after upload.
- Disable submit while any image is processing or too blurry.
- Preserve description and selected images during recoverable errors.
- Use one locale consistently per session and valid UTF-8 text/font rendering.
- Never display raw token, database ID, storage key, private contact or AI data.
- Use stable test IDs for image slots, quality states, quota messages, decision form,
  explanation field and status/result projections.

## Existing-style-first visual rule

Feature-004 must follow the closest approved existing customer and operations
patterns before introducing new components. The in-place Figma frames are the
visual reference for this feature; reuse their layout, typography, tokens,
spacing, controls, responsive behavior and bilingual interaction states. Any
new pattern must be the smallest reusable extension required by the human-review
and custom-order requirements. Visual approval does not change the Feature-004
business rules, API contract, permission boundary or state lifecycle.

## Figma gate

Use the approved existing in-place frames and current application page patterns
as the Feature-004 visual baseline. Do not create a duplicate Figma page when an
existing frame can be updated. Record node IDs and revision in `version.md`.
Visual approval is complete for the current baseline; implementation remains
subject to the specification, API contract, permission and engineering gates.

## Draft redesign for user review — 2026-11-24

The current React implementation was reviewed before preparing a new draft.
The request page keeps its existing fields and validation but replaces the
basic visual treatment with the existing Mland shell, card hierarchy and
responsive patterns.

Draft frames in file mland-operation-hub, page 498:2:

| Screen | Desktop | Mobile |
|---|---:|---:|
| Custom design request | 588:43 | 590:43 |

The draft gives the selected Feature-012 snapshot a clear reference card,
makes the five-image limit visible and makes image-quality feedback a first-
class state beside the upload area. It does not add a field or change the
Member-only request boundary.

## Consultation geometry and Smart Auto-Scroll contract (updated 2026-11-30)

The contextual and general consultation chats share one outer width token,
header/message/composer spacing scale, desktop maximum width and mobile
full-width behavior. Loading, empty, error and loaded sidebar states reserve
the same horizontal width. For AI Support (`/ai-support`), the input `.field`
container fills the available composer width, `Enter` (without `Shift`) submits,
and keyboard focus returns to the `textarea` after sending.

All chat scrolling stays strictly inside the inner message-thread container
(never scrolling the outer document `window` unexpectedly):
1. Opening or switching a thread scrolls the inner container to the latest message.
2. An explicit user send scrolls to the sent message and restores focus to the composer.
3. Inbound messages (AI reply, SSE, or polling) auto-scroll to the bottom only when the reader is already near the bottom; if the reader has scrolled up to read older history, the viewport stays at its position and shows a visible icon-only jump button using the Google Icons (Material Symbols) `arrow_downward` (↓) icon (with accessible `aria-label`/`title`).

## Frontend and E2E handoff

The next implementation agent must recompose the request page from existing
shared patterns, fix the `common.loading` i18n fallback bug on the design
request submit button, enforce the FE verification-required notification on
unverified Member action initiation (while keeping pages viewable and keeping
`/ai-support` open), implement Smart Auto-Scroll + full-width/Enter/focus-retaining
composer behavior, preserve Vietnamese UTF-8 rendering, and add E2E coverage.

No production code is changed by this update. The Figma draft remains pending
user approval.
