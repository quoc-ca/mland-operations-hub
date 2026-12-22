# Quickstart: Feature-004 Custom Design, CO Checkout & GHTK Fulfillment Validation

*(Updated 2026-11-30 by Phan Sơn; legacy provenance missing creation date/original author — retained without fabrication per metadata policy. This is a validation plan, not executed test evidence.)*

## Prerequisites

1. Backend started with `spring.jpa.hibernate.ddl-auto=validate`, timezone `Asia/Ho_Chi_Minh`, Flyway migrations applied through proposed `V211`, VNPay test config, and `ghtk.quote.*` configured.
2. Frontend running (`http://localhost:5173` or supported Vercel staging) with Firebase configured.
3. Seeded/test accounts: active `MEMBER` (with at least 1 saved address in Address Book), `STAFF`, `MANAGER`, and `CARRIER` (`ghtk.test@mland.vn`).
4. For approved email scenarios QS-14–QS-16, activate the three FE-004 templates from FE-007 `V213` and route outbound mail to a captured test SMTP server. Do not send to real Member addresses.

## Validation Scenarios

| ID | Scenario | Expected result |
| --- | --- | --- |
| QS-01 | Guest opens `/design-requests/new` | Sign-in empty state shown; no design-request API call or row created. |
| QS-02 | Member submits request (text/images/Feature-012 snapshot) with consent | Request created in `NEED_REVIEW`; image quality validated; snapshot immutable. |
| QS-03 | Staff requests clarification (`CLARIFICATION_REQUIRED`), Member revises with `If-Match-Version` on the same unified order | Transitions `NEED_REVIEW` → `CLARIFICATION_REQUIRED` → `NEED_REVIEW`; Member sees `"Cần làm rõ hơn"`, replies on the same order, and loops back to `"Đang xử lý"`. |
| QS-04 | Staff (`STAFF` only) proposes quote + `quoteValidityHours` (24–72h); Manager sees formula estimate (`estimatedPrice`) and Rejects with mandatory reason | Atomic transition of `DR` to internal `QUOTE_PENDING` (`CustomOrderQuote` saved with `custom_order_id = null`; **no `CO` created yet**); Member **still sees `DR` as `"Đang xử lý"`** (no draft price leaked). Blank Manager reject reason returns `400`; valid reject marks quote `REJECTED_BY_MANAGER` and returns `DR` to Staff 3 options (`NEED_REVIEW`). `MANAGER` receives `403` on Staff options. |
| QS-04b | Staff re-submits quote after Manager reject (sees formula estimate & prior Manager reason) → Manager Approves | Loop locks permanently; `DR` becomes `ACCEPTED`, **new `CustomOrder` (`CO-xxxx`, `FULL_PAYMENT_PENDING`) is created**, and `expiresAt = approvedAt + quoteValidityHours` (full 24–72h). Member unified `/account/my-custom-orders` suppresses the converted `DR` and displays `CO-xxxx` with approved price + deadline + direct `"Hủy đơn"` & `"Thanh toán"` buttons. |
| QS-05 | Member opens `/account/my-custom-orders` or `:id` → clicks `"Thanh toán"` CTA → `/account/my-custom-orders/:id/checkout` | Separate CO checkout page opens; default address pre-selected; GHTK-only + VNPay-only shown (no pickup, no cash); `shipping-quote` calculates dynamic GHTK fee (`quotedAmount + shippingFee`). |
| QS-06 | Member selects/adds another address on CO checkout, or GHTK fails/unsupported | Fee recalculates dynamically; when GHTK unavailable/unsupported, payment CTA is blocked (fail-closed `503`/`422`). |
| QS-07 | Member initiates VNPay (`POST .../payment` with `addressId`, `shippingQuoteId`), abandons bank tab >10m, then retries with a new address within 24–72h | First attempt expires after 10m; order stays `FULL_PAYMENT_PENDING`; retry recomputes fee and freezes new snapshot; VNPay success marks order `PAID` (`"Chuẩn bị gia công"`), freezes address + `shippingFee`, and rejects edits. |
| QS-08 | Member explicitly clicks Cancel on unpaid order directly on list/detail/checkout (`POST .../cancel`) | Order & quote transition to terminal `CANCELLED`; payment attempts rejected. |
| QS-09 | Unpaid order passes 24–72h `expiresAt` | Scheduled job (and lazy check on read/checkout/payment/cancel) transitions order & quote to terminal `CANCELLED`. |
| QS-10 | Staff moves `PAID` (`"Chuẩn bị gia công"`) → `IN_PRODUCTION` (`"Đang gia công"`) → `READY_FOR_FULFILMENT` (`"Sẵn sàng giao hàng"`) via `/api/v1/staff/custom-orders/*` | `custom_order_shipments` created in `PREPARING` with Member recipient snapshot, actual `shippingFee`, and `readyAt = null`. GHTK sees it in `"Đã tiếp nhận"` with `"Shop chuẩn bị xong"` blank (`—`) and no pickup button. |
| QS-11 | Staff clicks `"Đóng gói xong & Bàn giao bưu tá GHTK"` (`POST /api/v1/staff/custom-orders/{id}/shipment/transitions`) | `readyAt` populated; `custom_order_shipment_status_history` appends `READY_FOR_CARRIER`; Staff order moves out of `"Sẵn sàng giao hàng"` into `"Chờ GHTK lấy hàng"` tab; GHTK sees it in `"Đang lấy hàng"`. Staff cannot advance past `READY_FOR_CARRIER`. |
| QS-12 | `CARRIER` marks `PICKED_UP` then `DELIVERED` on `/carrier/orders` | `PICKED_UP` moves Staff order to `"Đã giao GHTK"` (`DELIVERING`); `DELIVERED` sets `deliveredAt`, appends history, closes CO (`CLOSED`), and displays the order in GHTK `"Đã giao hàng"` history tab. |
| QS-13 | Legacy pre-V206 `READY_FOR_FULFILMENT`/`CLOSED` orders after `V211` migration | Backfilled `custom_order_shipments` and initial history rows appear cleanly in GHTK and Staff views. |
| QS-14 (approved design; not executed) | Staff rejects one DR, then requests clarification on another DR; repeat an already decided command and later submit a new clarification cycle | Captured SMTP has one `DESIGN_REQUEST_REJECTED` and one `DESIGN_REQUEST_CLARIFICATION_REQUIRED` per committed Staff decision, with owning Member email, visible reason and authenticated DR link. A replay creates no second original email; a new decision cycle may create a new one. |
| QS-15 (approved design; not executed) | Staff proposes a quote, Manager rejects it internally, then approves a later quote to create CO | Internal Manager rejection creates no Member email. Approval creates one `CUSTOM_ORDER_QUOTE_APPROVED` request and captured email with approved manufacturing price, fixed deadline and authenticated CO link; no draft price, internal note, GHTK fee or payment token appears. |
| QS-16 (approved design; not executed) | Roll back a Staff/Manager decision; repeat an accepted event; disable a template, remove Member email or misconfigure the frontend origin; simulate definite SMTP failures and uncertain delivery | Rollback creates no deliverable request, replay creates no second original, invalid template/recipient/link records safe operational failure without changing the valid DR/CO decision, definite failure makes at most three attempts, and `UNKNOWN_OUTCOME` does not auto-retry. No email is generated solely because a quote nears expiry. |
| QS-17 (approved design; not executed) | Member submits a request with 5 reference images, backend restarts, Staff requests clarification, Member removes 2 old images and uploads 2 new images (with `If-Match-Version` and `consentVersion`), and Staff/Member loads active images | Both retained and new images return `200` via `GET /api/v1/design-requests/images/{imageReference}` (`no-store`, `nosniff`, `CSP sandbox`) across restarts; removed images return `404`. No calls to `/api/v1/clarification-images/{requestId}` or `localStorage` image caching occur. |
| QS-18 (approved design; not executed) | In `cloudinary` mode (default), simulate missing credentials or runtime failure; submit a blurry image, >5 active images, missing `If-Match-Version`, or concurrent `revise` requests | Missing credentials or Cloudinary failure returns `503 IMAGE_STORAGE_UNAVAILABLE` (no silent local fallback) and leaves no orphan DB row/object. Blurry or >5th active image on `clarify` is rejected (`422`) and surfaced on FE (no JSON fallback) while preserving existing images; concurrent `revise` is serialized without exceeding 5 images. |

## Verification Commands (Implementation Phase)

```text
./mvnw test
./mvnw verify
npm test (in ppswbs_frontend)
```
Plus MySQL clean + upgrade Flyway verification (`V1`→`V211` and pre-V211→`V211`), `ApplicationModules.verify()`, OpenAPI validation, and Playwright E2E scenarios.
