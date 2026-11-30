# Feature-004 Research — Custom Design, Human Review & Custom Manufacturing

Date created: 2026-11-20
Date updated: 2026-11-30
Author: Ngô Tiến Đạt
Last updated by: Phan Sơn

## Rebaseline & Technical Decisions (2026-11-29 v2)

This research record consolidates the active architecture and product decisions through Brainstorm & Clarification Sessions on 2026-11-29 (incl. v2). Historical 2026-11-20/2026-11-25 notes regarding Guest quotas, Guest tracking tokens, Basic AI Support inside Feature 004, free shipping, premature `ACCEPTED` on Staff submit, Manager self-approval, or `request-new-quote` are superseded.

### D-01: Member-Only Intake, Atomic Staff Quoting, Manager Return Loop & DR→CO Creation on Approval
- **Decision**: Only authenticated, active `MEMBER` accounts may submit/revise design requests (Guest sees entry + sign-in prompt only). Review & quoting enforces **four-eyes control**: only `STAFF` executes the 3 options (`ACCEPTED + price + quoteValidityHours` 24–72h atomically → `DesignRequest.reviewStatus = QUOTE_PENDING` with `CustomOrderQuote` bound to `design_request_id`, `REJECTED + reason`, `CLARIFICATION_REQUIRED + reason`), while `MANAGER` exclusively **Approves** (`POST /api/v1/custom-design-requests/{id}/quote/approve`) or **Rejects** (`.../quote/reject` with mandatory reason). No `CustomOrder` (`CO-`) row is created prior to Manager approval. Manager rejection (`REJECTED_BY_MANAGER`) keeps everything as `DR` and **loops `DesignRequest` back to `NEED_REVIEW`** for Staff's 3 options. Only when Manager approves does the system **create `CustomOrder` (`FULL_PAYMENT_PENDING`)**, set `expiresAt = approvedAt + quoteValidityHours`, bind `quote.customOrderId`, and lock the quote loop permanently (no `request-new-quote`).
- **Rationale**: Eliminates non-atomic `ACCEPTED`-without-quote failures, eliminates orphan `CustomOrder(QUOTE_PENDING)` rows if Staff switches to Clarify/Reject in round 2, prevents Manager self-approval bypass, and gives Members the full 24–72h countdown upon approval.

### D-01b: Unified Member View (`DR` + `CO` Merged, `"Đang xử lý"`) & Feature-012 Advisory Formula Estimate
- **Decision**: Consolidate `/account/my-custom-orders` into one unified view fetching both `DR` and `CO` lists and suppressing any `DR` that has converted into a `CO` (masking `NEED_REVIEW`, `QUOTE_PENDING`, and `REJECTED_BY_MANAGER` loops on `DR` as `"Đang xử lý"`/`PROCESSING` with no leaked draft prices). Propagate `estimatedPrice` & `difficultyScore` from Feature-012 (`BookingDesignSnapshotDto`) so both Staff & Manager see the advisory formula estimate (fixing `Design3dDetailModal`'s `totalCost` bug); text/image-only requests explicitly show `"Chưa có giá công thức (không đính kèm mẫu 3D)"`.
- **Rationale**: Eliminates split-tab UX without introducing orphan `CO` records or mutating pre-V210 intake boundaries.

### D-02: Dedicated CO Checkout (GHTK-Only Delivery + VNPay-Only Online Payment)
- **Decision**: Approved custom orders transition from `/account/my-custom-orders/:id` to a dedicated checkout page (`/account/my-custom-orders/:id/checkout`), kept separate from Feature 008's `/member/checkout`. Delivery is **GHTK-only** (no store pickup) and payment is **100% VNPay online** (no cash at counter, no deposit).
- **Rationale**: Custom rings are crafted to order rather than held in branch stock; disallowing counter-cash avoids uncollected bespoke production loss, while separating checkout preserves Feature 008 stability.
- **Alternatives considered**: Merging CO into `/member/checkout` or allowing store pickup/counter cash — rejected to avoid coupling custom manufacturing to retail cart/branch-stock/cash workflows.

### D-03: Unidirectional GHTK Fee Port (`custommanufacturing → readyringsales.facade`) & Frozen Snapshot
- **Decision**: Expose a stateless `GhtkFeeQuotePort` in `features/readyringsales/facade/` backed by existing `GhtkFeeTransport` and `GhtkQuoteProperties` (origin: central workshop `ghtk.quote.*`, default weight 50g/ring, declared value = `quotedAmount`, fail-closed). `custommanufacturing` stores its own short-lived quote (`custom_order_shipping_quotes`, 15-min TTL + address digest) and freezes the `MemberAddressSnapshot` (from `AccountFacade`) + `shippingFee` on `custom_order_payment_context`, copying them into `custom_orders` upon verified VNPay settlement (`quotedAmount + shippingFee`).
- **Rationale**: `custommanufacturing` already depends unidirectionally on `readyringsales.facade` via `CustomShipmentCarrierPort`. Adding `GhtkFeeQuotePort` in `readyringsales.facade` preserves Spring Modulith acyclic boundaries and leaves Feature 008's `retail_*` tables/cart untouched.
- **Alternatives considered**: Reusing `retail_shipping_quotes` (which requires `RetailCart`) or moving `GhtkFeeTransport` to `common/` — rejected because `common/` cannot own business/integration workflows (`AGENT.md` §6) and `retail_shipping_quotes` is tied to retail carts.

### D-04: Explicit Cancellation & Hybrid Auto-Expiry (Scheduled + Lazy)
- **Decision**: Within `quote.expiresAt` (24–72h), an unpaid Member may explicitly cancel (`POST /api/v1/members/me/custom-orders/{id}/cancel` → `CANCELLED`). Upon `now >= quote.expiresAt`, both a periodic `@Scheduled` expiration sweep and lazy checks on read/checkout/payment/cancel atomically transition the order & quote to terminal `CANCELLED`.
- **Rationale**: Lazy-only expiry leaves stale `FULL_PAYMENT_PENDING` rows visible on Staff/Manager/Member lists if the Member never clicks Pay again; combining scheduled + lazy guarantees both immediate correctness on action and timely queue accuracy.

### D-05: Staff Lifecycle Separation, `readyAt` Accuracy & Shipment Audit History
- **Decision**: Keep `/staff/custom-orders` separate from `/staff/retail-orders`, while unifying GHTK courier operations on `/carrier/orders` (`CustomShipmentCarrierPort`). GHTK continues seeing `PREPARING` shipments in tab `"Đã tiếp nhận"` right when `READY_FOR_FULFILMENT` creates the shipment, **but** `readyAt` MUST remain `null` until Staff advances to `READY_FOR_CARRIER` (fixing the hardcoded `createdAt` bug). On `/staff/custom-orders`, `READY_FOR_CARRIER` ("Chờ GHTK lấy hàng") and `DELIVERING` ("Đã giao GHTK") are distinct stages/tabs separate from `READY_FOR_FULFILMENT` ("Sẵn sàng giao hàng"). Add append-only `custom_order_shipment_status_history` and backfill legacy pre-V206 orders via `V211`.
- **Rationale**: Prevents Staff orders from appearing "stuck" at `"Sẵn sàng giao hàng"` after handoff and prevents GHTK from prematurely displaying `"Shop chuẩn bị xong"` before packing is confirmed.

### D-06: Canonical `/api/v1/staff/custom-orders/*` Contract Alignment
- **Decision**: Enforce the Spec 004 §5 canonical `/api/v1/staff/custom-orders/*` paths (`GET /api/v1/staff/custom-orders`, `GET /api/v1/staff/custom-orders/{id}`, `PATCH /api/v1/staff/custom-orders/{id}/status`, `POST /api/v1/staff/custom-orders/{id}/shipment/transitions`) and update backend controllers, frontend API client, and tests to match spec.

### D-07: Three Member Decision-Result Emails (`approved 2026-11-30`)
- **Decision**: FE-004 submits structured FE-007 notification intents for Manager quote approval after DR→CO creation and for each Staff `REJECTED` or `CLARIFICATION_REQUIRED` decision. Use the owning Member account email, approved manufacturing price/deadline and authenticated CO link for approval, or the Member-visible reason and authenticated DR link for Staff decisions. The later 2026-11-30 clarification removes the proposed five-hour payment reminder entirely.
- **Rationale**: The Member learns an actionable review outcome without polling the order page, while FE-007 continues to own durable delivery, versioned templates, definite-failure retries and operational diagnostics. No FE-004 scheduler, reminder claim or new DR/CO state is justified.
- **Alternatives considered**: Direct SMTP in FE-004 duplicates FE-007 delivery controls; a payment-deadline reminder was initially proposed but explicitly removed by the requester.

## Retired Context

- Gemini AI image analysis, Basic AI Support inside Feature 004, AI price suggestions, Guest quotas/tracking tokens, `request-new-quote`, free CO shipping (`"0"`), and hardcoded `readyAt = createdAt` are retired and MUST NOT be used as acceptance evidence.
