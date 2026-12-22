# Implementation Plan: Feature-004 Design Request, Custom Manufacturing & GHTK Fulfillment

**Date created**: 2026-10-21
**Date updated**: 2026-12-14
**Author**: Ngô Tiến Đạt
**Last updated by**: Ngô Tiến Đạt

**Status**: `2026-11-29 v2 baseline approved for T001–T035; 2026-11-30 email extension approved for T036–T038 (approval.md)`
**Spec**: [spec.md](spec.md) | **Data Model**: [data-model.md](data-model.md) | **OpenAPI**: [contracts/custom-design-order-intake.openapi.yaml](contracts/custom-design-order-intake.openapi.yaml) | **Design Pack**: [design/architecture.md](design/architecture.md), [design/workflows.md](design/workflows.md), [design/ui-flow.md](design/ui-flow.md) | **Approval**: [approval.md](approval.md)

---

## Summary

**Approved email extension (2026-11-30):** FE-004 will request transactional Member emails for Manager quote approval, Staff rejection, and Staff clarification. FE-007 will register/deliver the three types through its existing durable notification infrastructure. Payment-deadline reminders were removed by the later 2026-11-30 clarification. This scoped approval does not claim delivery is implemented.

Feature-004 covers the Member-only custom ring design request intake, **atomic Staff human review & quoting loop** (`NEED_REVIEW` / `CLARIFICATION_REQUIRED` / `REJECTED` or `ACCEPTED` + price + `quoteValidityHours` 24–72h → `QUOTE_PENDING`; Manager exclusively `Approves` → `FULL_PAYMENT_PENDING` with `expiresAt = approvedAt + validityHours` or `Rejects + mandatory reason` → returns to Staff's 3 options), **unified Member single-order view** (`"Đang xử lý"` masking internal loops + Feature-012 advisory formula estimate `estimatedPrice` visible to Staff & Manager), dedicated Custom Order checkout with Member Address Book selection (`SHOP_DELIVERY` inner-city `30,000đ` or free indefinite `PICKUP`), 100% VNPay online payment (10-minute payment attempt within the 24–72h quote validity), explicit Member cancellation and automatic expiry (`CANCELLED`), Workshop Staff production/packing/shop delivery & counter pickup (`V236`), and Manager manual refund confirmation (`V237` retired `CARRIER` & `CustomShipmentCarrierPort`).

This **2026-11-29 (v2) Revision** resolves production defects and spec-code gaps identified in live review and subsequent workflow brainstorm:
1. **Atomic Staff Review+Quote, Manager Loop & Role Separation**: Merge Staff `ACCEPTED + quotedAmount + quoteValidityHours` into a single atomic command (`DesignRequest` stays `QUOTE_PENDING`, never prematurely `ACCEPTED`), disallow `MANAGER` self-approval bypass (`isManager` auto-approve removed), and change Manager quote reject (`REJECTED_BY_MANAGER` + mandatory reason) to return the request to Staff's 3 options without cancelling the Member order.
2. **Member Unified Order Projection (`"Đang xử lý"`) & Formula Estimate**: Unify `/account/my-custom-orders` into one single order lifecycle view (eliminating split `Đơn hàng`/`Yêu cầu thiết kế` tabs), masking internal review/quoting/Manager-reject loops as `"Đang xử lý"`, propagating Feature-012 `estimatedPrice` & `difficultyScore` through `BookingDesignSnapshotDto` (plus fixing `Design3dDetailModal` `0 đ` bug), and anchoring `expiresAt = approvedAt + quoteValidityHours` strictly at Manager approval time.
3. Dedicated CO checkout page (`/account/my-custom-orders/:customOrderId/checkout`) separate from Feature 008 retail checkout, supporting **GHTK-only** delivery and **VNPay-only** payment (`quotedAmount + shippingFee` using Address Book `AccountFacade` + unidirectional `GhtkFeeQuotePort`).
4. Removal of `request-new-quote`, addition of Member direct/checkout cancellation (`POST /api/v1/members/me/custom-orders/{id}/cancel`), and automatic expiry to `CANCELLED` via scheduled + lazy checks.
5. Separation of Staff stages (`PAID` `"Chuẩn bị gia công"` → `IN_PRODUCTION` → `READY_FOR_FULFILMENT` `PREPARING` → `READY_FOR_CARRIER` `"Chờ GHTK lấy hàng"` → `DELIVERING` `"Đã giao GHTK"` → `CLOSED` `"Hoàn thành"`), fixing `readyAt = null` while `PREPARING`, adding append-only `custom_order_shipment_status_history`, backfilling legacy pre-V206 orders via Flyway (`V211`), and aligning `/api/v1/staff/custom-orders/*` routes.

---

## Technical Context

- **Language / Version**: Java 21 (Spring Boot 3 + Spring Modulith) backend; JavaScript/JSX + React 19 + Vite 7 + React Router 7 frontend.
- **Storage**: MySQL with Flyway append-only migrations (`V192`, `V193`, `V206`, plus proposed `V211` — highest current migration in repo is `V210`), `spring.jpa.hibernate.ddl-auto=validate`, timezone `Asia/Ho_Chi_Minh` (UTC+7).
- **Identity & Access**: Firebase Bearer ID tokens verified by `IdentityGateFilter` (`001-account-management`); MySQL `Account` role/status authoritative (`MEMBER`, `STAFF`, `MANAGER`, `ADMIN` after `V237`).
- **External Integrations**:
  - **VNPay** via shared `PaymentGatewayCheckoutPort` & `PaymentOwnerRegistry` (`CUSTOM_ORDER_FULL_PAYMENT`).
  - **GHTK Fee API** via unidirectional `readyringsales.facade.GhtkFeeQuotePort` (wraps `GhtkFeeTransport` + `GhtkQuoteProperties`; fail-closed).
  - **FE-007 Notification** via `NotificationIntentPort`.
- **Testing**: JUnit 5 / Spring Boot Test / `ApplicationModules.verify()` (backend); Vitest + React Testing Library (frontend); Playwright/Browser MCP E2E verification (`ppswbs-testing/`).

---

## Constitution Check

| Principle | Status | Notes & Evidence |
|---|---|---|
| **I — Module Integrity** | ✅ MET | `custommanufacturing` owns `custom_orders`, `custom_order_quotes`, `custom_order_payment_context`, `custom_order_shipping_quotes` (proposed), `custom_order_shipments`, `custom_order_shipment_status_history` (proposed). Cross-module dependencies remain strictly unidirectional via facades (`custommanufacturing → accountmanagement.facade`, `custommanufacturing → readyringsales.facade` for `CustomShipmentCarrierPort` and proposed `GhtkFeeQuotePort`). No raw SQL in Java; Flyway append-only (`V211` proposed). |
| **II — Identity & Sensitive Data** | ✅ MET | No guest custom-order access; recipient snapshots copied server-side from `AccountFacade.findShippingAddressById` (never trusting browser-supplied names/addresses/fees); no raw tokens/secrets logged. |
| **III — Contract & Separate Frontend** | ✅ MET | `contracts/custom-design-order-intake.openapi.yaml` updated as transport authority (`/api/v1/staff/custom-orders/*`, `/members/me/custom-orders/*/shipping-quote`, `/payment`, `/cancel`; `request-new-quote` removed). React SPA stays separate under `src/features/designreview/`. |
| **IV — Evidence-Based Verification** | ⚠️ PENDING | Spec/design updated (2026-11-29); delta implementation, `V211` fresh+upgrade MySQL migration check, `ApplicationModules.verify()`, and updated unit/E2E evidence are required after Tech Lead approval. |
| **V — Simplicity & Explicit Decisions** | ✅ MET | DR stays DR until Manager approval creates CO (no orphan pre-approval orders), GHTK-only delivery, VNPay-only payment, stateless `GhtkFeeQuotePort` (zero schema impact on Feature 008 `retail_*` tables), explicit `CANCELLED` terminal state. |

---

## Project Structure

### Documentation (`ppswbs-spec/features/004-ai-chatbox-analysis-and-suggestion/`)

- `spec.md` — Member-only intake, atomic Staff 3-option review & Manager loop, DR→CO conversion on approval, unified Member view, CO checkout, GHTK fee, cancel/auto-expiry, Staff/Carrier fulfillment (updated 2026-11-29)
- `plan.md` — This file (updated 2026-11-29)
- `research.md` — Phase 0 architectural & product decisions (updated 2026-11-29)
- `data-model.md` — Logical entities, snapshot columns, history table, invariants (updated 2026-11-29)
- `contracts/custom-design-order-intake.openapi.yaml` — REST API contract (updated 2026-11-29)
- `quickstart.md` — End-to-end validation scenarios (updated 2026-11-29)
- `design/architecture.md` — Implementation tree, production-unit blueprint, libraries, data flows (created 2026-11-29)
- `design/workflows.md` — Numbered workflows `WF-01`..`WF-10` with failure/concurrency handling (created 2026-11-29)
- `design/ui-flow.md` — Routes, screen states, CO checkout UI flow, Staff tab model (created 2026-11-29)

### Source Code Boundaries (see `design/architecture.md` for full blueprint & `existing`/`approved` status)

- **Frontend**: `ppswbs_frontend/src/features/designreview/` (adds `CustomOrderCheckoutPage.jsx` and updates `CustomOrderDetailPage.jsx`, `MyCustomOrdersPage.jsx`, `ReviewDetailPage.jsx`, `Design3dDetailModal.jsx`, `StaffCustomOrdersPage.jsx`, `customOrderStatus.js`, `designReviewApi.js`, `routes.jsx`, `staffWork.js`).
- **Backend (`custommanufacturing` & `designreview`)**: `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/custommanufacturing/` (adds `CustomOrderShippingQuote`, `CustomOrderShipmentStatusHistory`, `CustomOrderExpiryScheduler`, updates `CustomManufacturingController` route to `/api/v1/staff/custom-orders`, `MemberCustomOrderController`, `CustomOrderService`, `CustomOrderShipmentService`, `CustomOrderQuote`; updates `HumanReviewService`, `DesignAnalysisService`, `DesignRequestController`, and Feature-012 `BookingDesignSnapshotDto`).
- **Backend (`readyringsales` facade extension — minimal, non-invasive)**: `features/readyringsales/facade/GhtkFeeQuotePort.java` + adapter in `features/readyringsales/service/` wrapping existing `GhtkFeeTransport` & `GhtkQuoteProperties`.
- **Database Migration**: `V211__custom_order_checkout_and_shipment_history.sql` (`approved` — adds `design_request_id`, nullable `custom_order_id`, `quote_validity_hours` on `custom_order_quotes`, `difficulty_score` on `design_requests`, recipient/fee/cancel columns on `custom_orders` & `custom_order_payment_context`, `custom_order_shipping_quotes`, `ready_at` & `shipping_fee_vnd` on `custom_order_shipments`, `custom_order_shipment_status_history`, and backfills pre-V206 `READY_FOR_FULFILMENT`/`CLOSED` orders).

---

## Gate Review Status (D01–D20)

| Gate | Status | Evidence / Gap |
|---|---|---|
| D01–D02 | MET | `spec.md` §1–§9 + Clarifications 2026-11-29 (v2); provenance & approval in `approval.md` |
| D03 | APPROVED | `design/architecture.md` defines unidirectional `custommanufacturing → readyringsales.facade` & `designreview → ringdesignconfiguration.facade`; run `ApplicationModules.verify()` during implementation |
| D04 | APPROVED | `design/workflows.md` defines `WF-01`–`WF-10` incl. atomic decision+quote, Manager reject loop, `DR`→`CO` on approve, scheduler + lazy expiry |
| D05 | MET | Server-side role & ownership matrix in `spec.md` §2 (`STAFF` vs `MANAGER` separation); no client trust |
| D06 | APPROVED | `contracts/custom-design-order-intake.openapi.yaml` updated; BE/FE alignment approved for `T001`–`T035` |
| D07 | APPROVED | `data-model.md` updated; `V211` Flyway schema extension approved |
| D08–D11 | APPROVED | State machines, VNPay idempotency, 15-min shipping-quote digest, pessimistic shipment locking, scheduled+lazy expiry defined |
| D12 | APPROVED | VNPay & GHTK Fee API (`GhtkFeeQuotePort`, fail-closed) + `CustomShipmentCarrierPort` boundaries defined |
| D13 | MET | Recipient PII snapshot isolated to `custom_orders` / `custom_order_shipments` / `CARRIER` DTO; internal quotes masked for Member |
| D14 | APPROVED | `design/ui-flow.md` covers unified Member `DR`+`CO` view, CO checkout, address book modal reuse, cancel confirm, Staff tabs, loading/empty/error states |
| D15 | APPROVED | Append-only `V211` migration + legacy backfill approved; fresh & upgrade MySQL verification required in `T034` |
| D16–D17 | MET / N/A | Uses existing Bearer transport, CORS/CSRF, and `ghtk.quote.*` configuration; no new env secret contract |
| D18–D19 | MET | `tasks.md` (`T001`–`T035`) & `quickstart.md` (`QS-01`–`QS-13`) approved for execution & `ppswbs-testing/` handoff |
| D20 | **APPROVED (`T001`–`T035`)** | Tech Lead approval recorded in `approval.md` (Phan Sơn, `2026-11-29`) per `AGENT.md` §5 |

## Approved FE-004/FE-007 email extension (2026-11-30; implementation pending)

- **Source and boundary:** `HumanReviewService` owns Staff rejection/clarification event identities; `CustomOrderService` owns Manager approval/CO event identity and Member account email. After T011 migrates operational routes, T037 removes the legacy CO approval routes and aligns the canonical DR approval intent. FE-004 builds authenticated DR/CO links from `app.frontend-base-url` and encoded route identifiers. Submit structured intents through `NotificationIntentPort` to FE-007. FE-007 owns active templates, pinned snapshots, deduplication, SMTP attempts and operations. No new public REST API, DR/CO state or FE-004 schema is required.
- **Delivery semantics:** Create the intent in the successful business transaction so rollback leaves no deliverable request. FE-007 sends after commit, with one initial attempt and at most two retries after definite failures; `UNKNOWN_OUTCOME` does not retry. Missing recipient/template records operational failure without changing the accepted decision. No deadline-driven email job is added.
- **Compatibility and gate:** Register three templates through an append-only FE-007 migration, define safe placeholder allowlists and authenticated DR/CO links, and verify no internal note, token, draft price or other Member data leaks. FE-004 T036–T038 and FE-007 T046–T047 are approved for implementation in the 2026-11-30 approval records; the existing T001–T035 approval remains scoped to its recorded version.

## Email Verification Gate & Frontend UX Delta (2026-11-30 — APPROVED FOR IMPLEMENTATION `T039`–`T042`, Tech Lead: Phan Sơn)

- **Scope & Backend (`T039`):** Enforce `CurrentAccountActor.emailVerified() == true` (`403 EMAIL_NOT_VERIFIED`) on `DesignRequestController` (requiring active `MEMBER` + `emailVerified == true`) and `MemberCustomOrderController` (`shipping-quote`, `payment`, `cancel`), while keeping `/ai-support` (`AiSupportController`) open to Guest and unverified Members.
- **Frontend (`T040`–`T042`):** Keep `/design-requests/new` and `/account/my-custom-orders/**` viewable for unverified Members and trigger `001` reusable `useVerifiedEmailGate` auto-recheck + verification-required notification on action initiation; fix `DesignWorkspacePage.jsx:689` (`common.loading` 3-arg `useT` bug) with a proper `vi`/`en` key in `messages.js`; update `AiSupportPage.jsx` + `designreview.css` for full-width `.field`, `Enter`-to-send, post-send `.focus()` restoration, and Smart Auto-Scroll with Google Icons `arrow_downward` (`↓`) jump button (`Material Symbols Outlined` in `index.html` or Google Material SVG).

## Persistent Reference Image Storage & Clarification Validation Delta (2026-12-10 — APPROVED FOR IMPLEMENTATION `T043`–`T046`, Tech Lead: Phan Sơn)

- **Storage boundary (`designreview` only; zero cross-module coupling; `002`/`003.3` pattern):** Keep `productmanagement` (`CloudinaryMediaStorageAdapter`) and `workshopsettlement` (`CloudinaryReceiptStorageAdapter`) untouched. Implement persistent storage behind `ReferenceImageStoragePort` within `designreview.infrastructure` with explicit mode selection `app.design-review.image-storage=cloudinary|local` (default `cloudinary`):
  - `CloudinaryReferenceImageStorageAdapter`: active writer when `app.design-review.image-storage=cloudinary` (default). Uses `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, folder `${DESIGN_REVIEW_CLOUDINARY_FOLDER:ppswbs/design-requests}`, UUID `public_id` (`<folder>/<uuid>`), `type=authenticated`, `resource_type=image`, `overwrite=false`, MD5 `etag` verification, and backend-only signed URL via `HttpClient`. Missing credentials or runtime failures fail closed (`503 IMAGE_STORAGE_UNAVAILABLE`) with zero silent fallback to local disk.
  - `LocalStorageAdapter`: active writer only when `app.design-review.image-storage=local` (dev/test), persisting/reading/deleting UUID-named files on local disk (`app.storage.local-dir`, default `./data/design-images`) via `java.nio.file.Files` with path-traversal canonicalization.
  - `RoutingReferenceImageStorageAdapter` (or configuration router): holds both adapters so `load`/`deleteIfExists` always route deterministically by row `storage_provider` (`CLOUDINARY` | `LOCAL_DISK`).
- **Transaction & Lifecycle (`003.3` pattern):** Never call Cloudinary inside a DB transaction holding a lock: validate + blur check first, upload new images outside DB transaction, then open a short DB transaction (with mandatory `If-Match-Version` and `PESSIMISTIC_WRITE` / `@Version` lock on `DesignRequest` during `revise`) to enforce `<= 5` active images and persist/delete rows. On DB failure, run best-effort compensation `deleteIfExists` for newly uploaded objects; on DB commit, run `afterCommit` `deleteIfExists` for any old images removed during `clarify`. Stop writing fake `temporary_image_references` (`DELETED_AFTER_PROCESSING`) on submit and isolate `DataRetentionCleanupJob` from committed images.
- **Schema (`V225__design_request_images_persistent_storage.sql`, append-only) & Retention:** Add `storage_provider VARCHAR(32) NOT NULL DEFAULT 'LOCAL_DISK'`, `provider_asset_id VARCHAR(128) NULL`, `provider_version VARCHAR(64) NULL`, and `provider_format VARCHAR(32) NULL` to `design_request_images`. Policy is 5-year retention tied to `design_request` (no 5-year cron in this patch; consent wording updated in `spec.md §1`).
- **Clarification & FE cleanup (`T045`–`T046`):** Support removing/replacing prior images during `CLARIFICATION_REQUIRED` (`<= 5` active images, hard-deleted on commit) and enforce full MIME/size/`TOO_BLURRY`, `ImageRateLimiter`, and `consentVersion` checks on `reviseCustomDesignRequest`. Remove orphan `/api/v1/clarification-images/{requestId}` calls (`saveClarificationImages`, `getClarificationImages`), JSON fallback on multipart errors in `designReviewApi.js`, and `localStorage` `mland_clarify_images_*` caching in `DesignDetailPage.jsx`.

## Inner-City Shop Delivery & Store Pickup Policy Redesign (2026-12-12 — Ratified `T047`–`T052`)

- **Modulith Cross-Module Facade:** Expose read-only `RetailDeliveryZoneLookupPort` in `readyringsales :: facade` (`findFirstInnerCityBranchLocationId(provinceCode, communeCode)`, `shopDeliveryFeeVnd()`) alongside `WorkshopOperationsFacade.listActiveLocations()`. No GHTK calls for new Custom Orders.
- **Schema (`V236__custom_order_inner_city_delivery_and_pickup.sql`, append-only):** Extend `custom_orders` (`fulfilment_method`, `delivery_window`, `pickup_location_id`, `switched_to_pickup_at`), `custom_order_shipping_quotes` & `custom_order_payment_context` (`fulfilment_method`, `delivery_window`, `pickup_location_id`), `custom_order_shipments` (shipper snapshot, appointment date/slot, `failed_attempts`, `customer_reschedules`, failure reasons, `inspection_passed`, `receiver_name`, `pickup_location_id`, `delivery_window`), and create `custom_order_refund_requests`.
- **Checkout & Creation Disclaimer:** Always render inner-city delivery / store pickup disclaimer + mandatory acknowledgement on `/design-requests/new`. Custom Order checkout offers `SHOP_DELIVERY` (`30,000 VND`, `ANY_TIME`/`OFFICE_HOURS`, union of FE-008 branch inner-city wards, out-of-zone blocked `422 CUSTOM_DELIVERY_OUT_OF_ZONE`) or `PICKUP` (`0 VND`, Member picks branch), both 100% VNPay.
- **Fulfillment & Indefinite Pickup Hold:** Implement full `SHOP_DELIVERY` lifecycle (`PREPARING` -> `AWAITING_SHIPPER` -> `SCHEDULING` -> `SCHEDULED` -> `OUT_FOR_DELIVERY` -> `DELIVERED` / `RETURNING` -> `RETURNED` -> `READY_FOR_PICKUP`) and `PICKUP` lifecycle (`READY_FOR_PICKUP` -> `PICKED_UP`). On attempt 3 failure + `RETURNED`, convert to indefinite `PICKUP` with no refund. Member `SWITCHED_TO_PICKUP` refunds `30,000đ` if attempt 1 not started. `INSPECTION_FAILED` (workshop defect) cancels order + creates 100% (`quotedAmount + 30,000đ`) `PENDING` refund for Manager (`/manager/custom-refunds`).

## Scoped Staff & Manager Notification Delta (2026-12-14)

- **Scope:** Replace broadcast `listActiveStaffEmails()` / `listActiveManagerEmails()` calls in `CustomOrderService#applyVerifiedFullPayment` and `CustomOrderService#updateProductionOrFulfilmentStatus` (`IN_PRODUCTION`) with a single shared helper `resolveInvolvedStaffAndManagerEmails(CustomOrder order, CurrentAccountActor currentActor)`.
- **Recipient Resolution:**
  1. Collect `accountId`s from all `HumanReviewDecision` records (`humanReviewDecisionRepository.findByDesignRequestIdOrderByDecidedAtAsc(order.getDesignRequestId())` via `accountFacade.resolveAccount(reviewerUserId)`).
  2. Collect `managerAccountId`s from all `CustomOrderQuote` records (`quoteRepository.findByDesignRequestIdOrderByQuoteGenerationDesc` and `findByCustomOrderIdOrderByQuoteGenerationDesc`).
  3. Include `currentActor.accountId()` when transitioning to `IN_PRODUCTION` (if non-null).
  4. **Explicitly exclude** Feature-013 `consultation_chat` participants.
  5. Filter to `ActorStatus.ACTIVE` accounts with non-blank emails (`accountFacade.getAccountStatus` + `accountFacade.findAccountEmail`), deduplicating by normalized lowercase email.
  6. **Fallback:** If the filtered recipient set is empty, fall back to `accountFacade.listActiveManagerEmails()`.
- **Notification Delivery:** Submit `CUSTOM_ORDER_IN_PRODUCTION_ALERT` intents via `notificationIntentPort.submitIntent(...)` with event- and recipient-scoped idempotency keys (`ORDER_PAID_INVOLVED_<ref>_<email>` and `ORDER_IN_PROD_INVOLVED_<ref>_<email>`), wrapped in try/catch so email failures never roll back payment or order status transitions. No DB schema migration or new API contract is required.
