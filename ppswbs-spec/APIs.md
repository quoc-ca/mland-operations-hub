# Mland V1 API Contract Catalog

**Date created**: 2026-09-30
**Date updated**: 2026-11-26
**Author**: Ngô Tiến Đạt
**Last updated by**: Phan Sơn

**Version**: 0.4

**2026-11-26 note**: The Feature-012 Admin difficulty endpoints listed below
are proposed additions, not an approved or implemented API baseline.

## 1. Purpose and scope

This document is the cross-system API catalog for the Personalized Product
Sales and Workshop Booking System (PPSWBS). It gives frontend, backend, and
integration work a shared index of V1 boundaries, ownership, access rules, and
contract maturity.

It is **not** a substitute for a feature-level OpenAPI contract. A detailed
feature contract is authoritative for its request/response schemas, validation,
and status codes. The FE-001 Account Management contract is at
[`features/001-account-management/contracts/account-management.openapi.yaml`](./features/001-account-management/contracts/account-management.openapi.yaml).

### Contract maturity

| Label | Meaning |
| --- | --- |
| **Confirmed** | The route and behaviour are described by an existing approved source or detailed feature contract. This label does not promote a draft contract to a released public API. |
| **Draft** | A proposed REST contract derived from an approved V1 use case. It must receive its own feature specification and OpenAPI contract before implementation. |
| **TBD dependency** | A system boundary is required, but its provider, payload, security, retry, governance, or other material detail is not approved. It must not be implemented as though it were final. |

### Boundary classes

| Boundary | Meaning |
| --- | --- |
| **Public client REST** | Browser/client API usable without a Mland Member entitlement. Public does not mean it may disclose protected data. |
| **Protected client REST** | Browser/client API requiring a verified Firebase ID token and the stated Mland role/status. |
| **Inbound integration** | A provider calls Mland, such as a payment confirmation webhook. It uses provider authentication, not a Firebase bearer token. |
| **Outbound integration port** | A Mland module invokes an external provider through an internal adapter/port. It is not a browser REST endpoint. |
| **Internal facade/event** | In-process Spring Modulith boundary. It is not exposed over HTTP and must not use another module's controller, DTO, entity, repository, or adapter. |

## 2. Minimum client-contract profile

- Client REST routes use the `/api/v1` prefix, plural kebab-case resources, and
  `application/json`. Server-rendered pages and Thymeleaf/htmx fragments are
  outside this REST catalog.
- `Authorization: Bearer <Firebase ID token>` proves identity only. Spring
  verifies the token; Mland MySQL is authoritative for account status and logical
  roles. V1 uses a closed four-code vocabulary: `MEMBER`, `STAFF`, `MANAGER`, and
  `ADMIN`. The codes `OWNER` and `ADMIN_TECHNICAL` are retired and must not be
  introduced or inferred from client input.
- Protected requests with a missing, malformed, expired, revoked, wrong-project,
  or unverifiable token receive `401`. A valid identity without the required
  Mland authority or current entitlement receives `403`.
- Controllers use Bean Validation and typed exceptions. Error contracts expose a
  stable safe code, bilingual message key, correlation ID, and applicable field
  errors; they never expose stack traces, tokens, secrets, or unnecessary PII.
- Request/response envelopes, pagination, idempotency headers, upload transport,
  cache directives, and exact resource schemas are **not** standardised here.
  Each feature-level OpenAPI contract must define them where needed.
- A Firebase provider claim, email, display name, or client-supplied role never
  grants an internal Mland role. Different Firebase UIDs are never merged by
  matching email.

## 3. Client REST catalog

All entries below are client-facing HTTP contracts. A route labelled Draft is a
design target, not an implementation instruction or final wire contract.

### 3.1 Account management (`accountmanagement`)

> The legacy `/api/v1/members/...` account-profile routes from the superseded Member Profile
> feature are retired. The canonical contract for account management is `/api/v1/accounts`.
> The FE-001 OpenAPI is authoritative for exact schemas, field types, enum values, and error payloads.

| Boundary | Method and route | Access | Purpose | Maturity |
| --- | --- | --- | --- | --- |
| Protected client REST | `PUT /api/v1/accounts/me` | Verified Firebase identity | Bootstrap or return the Account for the verified Firebase UID (idempotent upsert). | Draft |
| Protected client REST | `GET /api/v1/accounts/me` | Verified Firebase identity | Return the caller's own account summary (role, status, location assignments). | Draft |
| Protected client REST | `PUT /api/v1/accounts/me/profile` | Active `MEMBER` or `PENDING_SETUP` internal account | Update own profile fields (full name, phone); last-successful-commit wins. | Draft |
| Protected client REST | `POST /api/v1/accounts/me/email-sync` | Verified-email Firebase identity | Synchronize email from the verified Firebase ID token into the Account record; never accepts browser-supplied email. | Draft |
| Protected client REST | `DELETE /api/v1/accounts/me/session` | Verified Firebase identity | Sign out: revoke Firebase refresh tokens and clear session state. | Draft |
| Protected client REST | `GET /api/v1/admin/accounts` | `ADMIN` | List accounts; search by email/full name; filter by role/status; paginated; newest changed first. Does not expose Firebase UID, tokens, passwords, or unrelated booking/order data. | Draft |
| Protected client REST | `GET /api/v1/admin/accounts/{id}` | `ADMIN` | Read permitted account detail for a single account. | Draft |
| Protected client REST | `POST /api/v1/admin/accounts/internal` | `ADMIN` | Create a `STAFF` or `MANAGER` internal account and queue an invitation. `Idempotency-Key` header required; identical retries return the original provisioning result; a reused key with a changed payload returns `409`. | Draft |
| Protected client REST | `POST /api/v1/admin/accounts/{id}/invitation/resend` | `ADMIN` | Resend the setup invitation for a `PENDING_SETUP` internal account; regenerates the Firebase action link (never stores the link in audit/log). | Draft |
| Protected client REST | `PUT /api/v1/admin/accounts/{id}/profile` | `ADMIN` | Edit an internal account's profile; requires `version` for optimistic locking; stale version returns `409`. | Draft |
| Protected client REST | `PUT /api/v1/admin/accounts/{id}/role-location` | `ADMIN` | Change role and/or location assignment for a `STAFF` or `MANAGER` account; requires `version`; stale version returns `409`. Location must be active via workshop-location facade. | Draft |
| Protected client REST | `POST /api/v1/admin/accounts/{id}/suspend` | `ADMIN` | Lock an account to `SUSPENDED`; queues Firebase session revocation. Unlock is unavailable until `session_revocation_confirmed_at` is set. | Draft |
| Protected client REST | `POST /api/v1/admin/accounts/{id}/restore` | `ADMIN` | Restore a `SUSPENDED` account to its pre-suspension state; only available after Firebase session revocation is confirmed. | Draft |
| Protected client REST | `GET /api/v1/admin/roles` | `ADMIN` | Return the fixed role catalog (`MEMBER`, `STAFF`, `MANAGER`, `ADMIN`); no dynamic RBAC. | Draft |

All Admin account-management writes are audited (actor, target, action, outcome,
timestamp, correlation ID, before/after role/status/location). Firebase token
revocation for suspension is queued post-commit; FE-07 notification delivery is
post-commit and does not block account mutations.

### 3.2 Public catalogue, availability, and booking

| Owner | Boundary | Method and route | Access | UC | Purpose | Maturity |
| --- | --- | --- | --- | --- | --- | --- |
| `catalogue` | Public client REST | `GET /api/v1/workshop-locations` | Public | UC-01 | Discover bookable locations. | Draft |
| `catalogue` | Public client REST | `GET /api/v1/workshop-packages` | Public | UC-01 | Discover workshop packages and published prices. | Draft |
| `workshopbooking` | Public client REST | `GET /api/v1/workshop-sessions` | Public | UC-01 | Discover customer-selectable sessions for one selected package, one branch, and a requested time range. | Draft |
| `workshopbooking` | Public client REST | `POST /api/v1/workshop-bookings` | Guest or Member | UC-01 | Submit a booking after capacity and selected design-path checks. | Draft |
| `workshopbooking` | Public client REST | `POST /api/v1/booking-lookups` | Guest or Member with booking-contact proof | UC-05 | Return the minimum permitted booking status, invoice/deposit state, and QR only when lookup proof matches. | Draft |
| `workshopbooking` | Public or protected client REST | `POST /api/v1/workshop-bookings/{bookingCode}/confirmation-deliveries` | Guest with stored-contact proof; owning Member; authorized in-branch Staff/Manager | UC-05 | Resend confirmation only to the existing booking contact; no booking, payment, ticket, or Magic-Link state changes. | Draft |
| `workshopbooking` | Protected client REST | `POST /api/v1/workshop-bookings/{bookingCode}/magic-link-incidents` | Manager responsible for booking branch | UC-05 | Revoke or rotate a booking Magic Link with reason and safe audit evidence. | Draft |
| `workshopbooking` | Protected client REST | `POST /api/v1/workshop-bookings/{bookingCode}/late-payment-follow-ups` | Manager responsible for booking branch | UC-05 | Record or escalate late signed-payment follow-up without confirming/reviving booking state. | Draft |

`POST /booking-lookups` deliberately keeps booking contact proof out of a URL.
Capacity values, expiry behaviour, booking schema, and payment-provider handoff
remain feature-contract decisions.

### 3.3 Design Request and Human Review (`designreview`)

| Boundary | Method and route | Access | UC | Purpose | Maturity |
| --- | --- | --- | --- | --- | --- |
| Public client REST | `GET /api/v1/ring-models` | Public | UC-03 | List published ring-model design paths approved through the catalogue authority. | Draft |
| Public client REST | `GET /api/v1/ring-components` | Public | UC-03 | List published components usable by the configurator. | Draft |
| Protected client REST | `POST /api/v1/design-requests` | Member | UC-03 | Create an independent human-reviewed Design Request with description and/or up to five images. No booking, location, payment or ticket context is accepted. | Implementation baseline |
| Protected client REST | `GET /api/v1/design-requests/{designRequestId}` | Member owner/authorized Staff/Manager | UC-03 | Read a safe human-review projection without exposing raw image, private owner data or internal identifiers. | Implementation baseline |
| Protected client REST | `GET /api/v1/design-review-requests` | Staff or Manager within approved scope | UC-03, UC-08 | List independent Design Requests requiring human review. | Draft |
| Protected client REST | `POST /api/v1/design-review-requests/{reviewRequestId}/decisions` | Staff or Manager, according to the approved review policy and authority scope | UC-03, UC-08 | Record Accepted, Rejected, or Clarification Required with actor, reason, current design version and decision context. AI cannot create this decision. | Draft |
| Historical client REST | `POST /api/v1/ai-support/messages` | Historical Feature-004 AI baseline | Historical UC-26 | Retired. No current Feature-004 design-request flow calls an AI provider. | Historical only |
| Historical client REST | `POST /api/v1/price-proposals/{proposalId}/ai-suggestions` | Historical Feature-004 AI baseline | Historical UC-28 | Retired from Feature-004; no AI price suggestion is part of the current design-request flow. | Historical only |

The current Design Request flow has no AI output. It has no booking prerequisite
or booking side effect. Member ownership, human-review policy and image retention
remain explicit implementation gates from the independent handoff.

#### Feature-04 endpoint detail

The current Feature-004 API does not expose an AI-support or AI-price command.
Member authentication and ownership are enforced before request creation; image
quality validation occurs before persistence.

The following is the API catalog-level contract for Feature-04. The feature
OpenAPI contract remains authoritative for exact schemas, field types, enum values,
headers and error payloads.

| Method and route | Input | Successful output | Allowed actors and conditions | Important errors / side effects |
| --- | --- | --- | --- | --- |
| `POST /api/v1/design-requests` | Multipart optional `description`, optional opaque `catalogueReference`, optional `designReference`, up to five images and `Idempotency-Key`; no booking/payment fields. | `201` independent human-review projection. | Authenticated Member only. Image quality is checked before persistence and image consent is mandatory. | `400/401/403/409/422`; invalid requests do not create a request or persist invalid images. No AI provider call or automated decision. |
| `GET /api/v1/design-requests/{designRequestId}` | Path identifier with Firebase identity. | Owner-safe or reviewer-scoped human-review projection. | Member owner or authorized Staff/Manager. | `401/403/404`; never returns raw image payload, private owner data or internal audit data. |
| `GET /api/v1/design-review-requests` | Optional scope/filter and pagination query parameters defined by the feature contract. | Reviewer-scoped queue of requests requiring human action. | Staff or Manager with active status, branch/delegation scope and applicable authority. | `401/403`; read-only and must not broaden reviewer scope through client parameters. |
| `POST /api/v1/design-review-requests/{reviewRequestId}/decisions` | JSON `{ decision, designVersion, reason }`; decision is `ACCEPTED`, `REJECTED` or `CLARIFICATION_REQUIRED`. | Updated review projection with reviewer, decision time, reason and next action. | In-scope Staff/Manager under the approved review policy; exact tier/threshold remains an implementation gate until resolved. | `401/403/409/422`; stale/concurrent decisions return conflict. Reviewer cannot review own/conflicted request. AI cannot create the decision. |

For all protected routes, Firebase identity is verified first and Mland role,
status, ownership and authority are checked server-side. Client-supplied role,
reviewer, estimate, price, status or decision is not trusted. Validation or
security failure prevents provider calls and business-state mutation. Feature-04
has no dependency on Workshop Booking or its facade.

### 3.4 Ready-ring retail, invoices, and payments

| Owner | Boundary | Method and route | Access | UC | Purpose | Maturity |
| --- | --- | --- | --- | --- | --- | --- |
| `catalogue` | Public client REST | `GET /api/v1/ready-rings` | Public | UC-04 | Browse published ready-ring products. | Draft |
| `catalogue` | Public client REST | `GET /api/v1/ready-rings/{readyRingId}` | Public | UC-04 | Read a selected ready-ring's permitted published detail. | Draft |
| `readyringsales` | Protected client REST | `GET /api/v1/members/me/ready-ring-cart`; `POST /api/v1/members/me/ready-ring-cart/lines`; `PATCH`/`DELETE /api/v1/members/me/ready-ring-cart/lines/{lineId}` | Active Member | UC-04 | Read and maintain only the Member's cart; each line retains its selected `locationId`. Cart edits create no order, payment, hold, or stock deduction. | Draft; local adapter permitted for development |
| `readyringsales` | Protected client REST | `POST /api/v1/ready-ring-benefit-previews` | Active Member | UC-04 | Obtain a server-priced FE-06 benefit preview for the current cart; shipping remains outside the discount/earn base. | Draft; local adapter permitted for development |
| `readyringsales` | Protected client REST | `POST /api/v1/ready-ring-shipping-quotes` | Active Member | UC-04 | Per branch order, the server decides the delivery method from the branch's inner-city wards: flat-fee shop delivery, a server-issued GHTK quote, or pickup only. Client shipping amounts are never trusted. | Implemented (FE-08); GHTK fee API live on staging |
| `readyringsales` | Protected client REST | `POST /api/v1/ready-ring-orders`; `POST /api/v1/ready-ring-checkouts/{checkoutId}/payment`; `POST /api/v1/ready-ring-checkouts/{checkoutId}/cancellations`; `POST /api/v1/ready-ring-orders/{orderId}/cancellations`; `POST /api/v1/ready-ring-orders/{orderId}/pickup-switches` | Active, email-verified Member owning the checkout or order | UC-04 | Accept grouped branch orders paid once by VNPay or per branch in cash at the counter; cancel an unpaid checkout or one unpaid cash branch order; switch a delivery order to store pickup. A browser payment return never confirms payment. | Implemented (FE-08) |
| `readyringsales` | Protected client REST | `GET /api/v1/members/me/ready-ring-orders`; `GET /api/v1/members/me/ready-ring-orders/{orderId}` | Order-owning Member | UC-04 | Read only the Member's frozen retail-order facts, delivery lines and after-sale facts (cancellation cause, refund). | Implemented (FE-08) |
| `billing` | Protected client REST | `GET /api/v1/invoices/{invoiceId}` | Authorised customer or Staff | UC-01, UC-06 | Read permitted invoice, deposit, adjustment, and settlement facts. | Draft |
| `payments` | Protected client REST | `POST /api/v1/payment-attempts` | Authorised booking/order customer | UC-01 | Start a non-retail payment attempt; it does not confirm payment. FE-08 starts its grouped payment through its checkout endpoint and consumes verified payment evidence through the payment boundary. | Draft |
| `payments` | Protected client REST | `GET /api/v1/payment-attempts/{paymentAttemptId}` | Authorised customer or Staff | UC-01, UC-04 | Read the customer-safe status of a payment attempt. | Draft |

The browser redirect or client response from a payment provider never confirms a
booking or retail order. A verified inbound provider event is required. Stock
reservation, expiration, reconciliation, refund, and gateway payloads are
unresolved dependencies.

### 3.5 Staff operations and fulfilment

| Owner | Boundary | Method and route | Access | UC | Purpose | Maturity |
| --- | --- | --- | --- | --- | --- | --- |
| `operations` | Protected client REST | `POST /api/v1/workshop-bookings/{bookingCode}/check-ins` | Staff | UC-06 | Check in a confirmed customer and actual participating people. | Draft |
| `billing` | Protected client REST | `POST /api/v1/invoices/{invoiceId}/adjustments` | Staff; Manager approval when required | UC-06 | Record an auditable adjustment with required reason, actor, time, and customer consent. | Draft |
| `billing` | Protected client REST | `POST /api/v1/invoices/{invoiceId}/settlements` | Staff | UC-06 | Record in-shop cash or bank-transfer settlement and resulting fulfilment state. | Draft |
| `fulfilment` | Protected client REST | `POST /api/v1/continuation-bookings` | Staff | UC-07 | Create a capacity-checked, linked continuation booking; customers cannot create it themselves. | Draft |
| `fulfilment` | Protected client REST | `POST /api/v1/custody-records` | Staff | UC-07 | Record custody intake for a work-in-progress item. | Draft |
| `fulfilment` | Protected client REST | `POST /api/v1/custody-records/{custodyRecordId}/releases` | Staff | UC-07 | Record auditable custody release or customer handover. | Draft |
| `fulfilment` | Protected client REST | `POST /api/v1/ready-ring-orders/{orderId}/preparation`; `POST /api/v1/ready-ring-orders/{orderId}/counter-cash-handovers` | Preparation: Staff/Manager; cash handover: Staff; within assigned location | UC-04 | Record preparation of a paid pickup order and the cash-at-counter payment with handover. GHTK custody comes from GHTK's own status, not from a Staff handoff. | Implemented (FE-08) |
| `fulfilment` | Protected client REST | `POST /api/v1/ready-ring-orders/{orderId}/pickup-confirmations` | Staff within assigned location | UC-04 | Record the Member's pickup of a prepared pickup order exactly once. | Implemented (FE-08) |
| `readyringsales` | Protected client REST | `GET /api/v1/staff/retail-shipments`; `GET /api/v1/staff/retail-shipments/{shipmentId}`; `POST /api/v1/staff/retail-shipments/{shipmentId}/transitions`; `GET /api/v1/staff/retail-pickups`; `POST /api/v1/ready-ring-orders/{orderId}/cash-collections` | Staff/Manager within assigned location | UC-04 | Staff order desk: pack, create the GHTK order, run inner-city shop delivery, receive returns, collect counter cash. | Implemented (FE-08) |
| `readyringsales` | Protected client REST | `GET`/`PUT /api/v1/manager/retail-delivery-zones/{locationId}`; `GET /api/v1/manager/retail-refunds`; `POST /api/v1/manager/retail-refunds/{refundId}/refunded`; `GET /api/v1/manager/retail-cash-collections`; `GET /api/v1/manager/retail-payment-reconciliations` | Manager within assigned location | UC-04 | Inner-city wards per branch, manual VNPay refunds of orders cancelled after payment, daily counter cash, late VNPay payments. | Implemented (FE-08) |
| `readyringsales` | Protected client REST | `GET /api/v1/carrier/shipments`; `POST /api/v1/carrier/shipments/{shipmentId}/transitions` | Active CARRIER account | UC-04 | Simulated carrier portal for the custom-order GHTK shipments created before 2026-12-12 only (spec 004 v2.3); retail GHTK orders are created at GHTK and never appear here (Session 2026-12-12). | Implemented (FE-08); demo only |
| `readyringsales` | Inbound integration | `POST /api/v1/integrations/ghtk/shipment-updates?hash=…` | GHTK shared secret in `hash` (constant-time compare), not Firebase | UC-04 | Receive GHTK status changes; the status is read back from GHTK by label, never trusted from the body, and stale statuses cannot move an order back. A status job covers missed callbacks. | Implemented (FE-08); public route since FE-01 commit 36a28fe8 (T126) |

### 3.6 Staff consultation chat (Feature-013)

Feature-013 owns Member-to-Staff/Manager consultation conversations. It uses the
Account actor/location facade and safe context projections from Feature-004 and
Feature-012; it never accesses another feature's repository or entity. Only Member,
active Staff within location scope and active Manager are business actors. Admin has
no business chat mutation authority.

| Method and route | Access | Purpose | Maturity |
|---|---|---|---|
| `GET /api/v1/consultations/context-options` | Member | List owned Feature-004/012 contexts with atomic code/name/version/preview projection. | Draft |
| `POST /api/v1/consultations` | Member | Create a context-bound conversation and optional initial message. | Draft |
| `GET /api/v1/consultations` | Member/Staff/Manager | Return owner- or scope-filtered inbox. | Draft |
| `GET /api/v1/consultations/{conversationReference}` | Authorized participant | Read safe conversation and messages. | Draft |
| `POST /api/v1/consultations/{conversationReference}/messages` | Member/Staff/Manager | Append immutable normalized UTF-8 text. | Draft |
| `POST /api/v1/consultations/{conversationReference}/claim` | Staff/Manager | Claim with optimistic version and scope checks. | Draft |
| `POST /api/v1/consultations/{conversationReference}/release` | Staff/Manager | Release current claim. | Draft |
| `POST /api/v1/consultations/{conversationReference}/assign` | Manager | Assign an unscoped conversation to an active Workshop Location. | Draft |
| `POST /api/v1/consultations/{conversationReference}/read` | Authorized participant | Update unread projection. | Draft |
| `POST /api/v1/consultations/{conversationReference}/close` / `reopen` | Authorized participant | Change `OPEN`/`CLOSED` state. | Draft |
| `DELETE /api/v1/consultations/{conversationReference}` | Member | Soft-hide closed conversation from Member list; operational history retained. | Draft |

All write commands use `Idempotency-Key`; state commands also use
`If-Match-Version`. Message length is 2,000 Unicode code points and Member sends
are limited to 30 per rolling minute. The API returns safe projections only and
does not expose raw database IDs, private context data, tokens or raw log payloads.
The conversation list uses opaque cursor pagination (`limit` default 20, maximum
50). Member-hidden conversations are excluded only from Member reads. Member may
create a conversation with all context fields null, and may soft-hide only a
closed conversation through `DELETE /api/v1/consultations/{conversationReference}`.
Staff may close conversations within active location scope; Manager may close
globally.

| Owner | Boundary | Route family | Access | UC | Purpose | Maturity |
| --- | --- | --- | --- | --- | --- | --- |
| `catalogue` | Protected client REST | `GET/POST/PATCH /api/v1/workshop-packages`, `/workshop-locations`, `/workshop-sessions`, `/ready-rings`, `/ring-models`, `/ring-components` | Staff/Manager according to resource authority | UC-08 | Maintain publishable catalogue data and operational availability inputs; Manager owns business pricing decisions. | Draft |
| `designreview` | Protected client REST | `GET/POST/PATCH /api/v1/feasibility-rules` | Manager for business rules; Admin for approved technical configuration only | UC-08 | Maintain approved feasibility constraints without allowing technical administration to make business decisions. | Draft |
| Domain owner | Protected client REST | `GET /api/v1/{domain-resources}/{id}/audit-events` | Manager for business evidence; Admin for approved technical evidence | UC-06, UC-08 | Read audit evidence held by the owning domain within the caller's authority. | Draft |

There is no central audit event store or aggregate Admin Technical audit screen in
V1. The final audit-resource paths, write rules, retention, and visibility must
be owned by each feature contract.

### 3.7 Technical administration (`technicaladmin`)

| Boundary | Method and route | Access | UC | Purpose | Maturity |
| --- | --- | --- | --- | --- | --- |
| Protected client REST | `GET /api/v1/technical-configurations` | Admin Technical | UC-09 | List permitted non-secret technical configuration metadata. | Draft |
| Protected client REST | `PATCH /api/v1/technical-configurations/{configurationId}` | Admin Technical | UC-09 | Apply an approved, permitted technical configuration change and audit it. | TBD dependency |
| Protected client REST | `GET /api/v1/technical-integrations/{integrationKey}/health` | Admin Technical | UC-09 | Inspect approved integration health and safe diagnostic state. | TBD dependency |
| Protected client REST | `GET /api/v1/technical-audit-events` | Admin Technical | UC-09 | Read technical-administration audit evidence only. | TBD dependency |

Admin Technical cannot mutate invoices, payments, orders, bookings, custody, or
other business records. Secrets are never returned through these APIs. The
configuration model, integration-monitoring data, and technical-auth mechanism
remain unapproved.

### 3.8 Business catalogue, rules, and audit review

### 3.9 Executive reporting (`reporting`)

| Owner | Boundary | Method and route | Access | UC | Purpose | Maturity |
| --- | --- | --- | --- | --- | --- | --- |
| `reporting` | Protected client REST | `GET /api/v1/executive-reports`; `GET /api/v1/executive-reports/trends`; `GET /api/v1/executive-reports/top-sellers` | Active Manager with at least one branch assignment; requested branches must be within that assignment | UC-10 | Read-only, aggregated executive KPIs (with FE-08 refunds next to retail revenue), revenue trends against the previous period, and best sellers for an authorized period and branch scope. Not the FE-09 Admin parameter-impact view; Admin gets 403. | Implemented (FE-10) |

The authoritative schema, period validation, source-quality semantics, and error
contract are in
[`features/010-manager-dashboard/contracts/manager-dashboard.openapi.yaml`](./features/010-manager-dashboard/contracts/manager-dashboard.openapi.yaml).
The capability and branch-assignment checks are deny-by-default; a Firebase
identity or Admin technical-configuration permission alone is insufficient.

## 4. External integration contracts

These rows are deliberately separate from client REST. They require their own
provider-specific contract, security review, and feature approval.

| Owner | Boundary | Contract / route | Counterparty | Trace | Required invariant | Maturity |
| --- | --- | --- | --- | --- | --- | --- |
| `paymentintegration` | Inbound integration | `GET /api/v1/integrations/payments/vnpay/events` | VNPay | UC-01, UC-04 | One HTTPS ingress verifies the signed VNPay callback once, deduplicates delivery, resolves immutable owner-qualified merchant reference, and dispatches redacted evidence to exactly one owner facade. It never confirms business state itself. Canonical contract: `features/003-workshop-management/contracts/vnpay-payment-ingress.openapi.yaml`. | Confirmed 003 boundary; provider configuration TBD |
| `designreview` | Historical outbound integration port | `ImageFeatureAnalysisPort.analyse(...)` | AI Vision API | Historical UC-03 | Retired from the current Feature-004 contract. No current Feature-004 request sends an image to an AI provider or treats an AI response as a business decision. | Historical only |
| `workshopbooking`, `readyringsales` | Outbound integration port | `NotificationDeliveryPort.send(...)` | Email Sender | UC-01, UC-04 | Send requested booking/order notifications without leaking tokens or unnecessary PII. | TBD dependency |
| Google Maps/Places (Retired) | None | Google Maps Embed and Places display | Google Maps/Places | Not used; removed from V1 (confirmed 2026-11-25). Feature-011 reviews are Mland reviews, not Google reviews. | Retired |

Provider selection, signing/authentication scheme, payload schema, retry and
reconciliation policy, dead-letter handling, rate limits, operational ownership,
and data-retention rules are not implied by the route or port names above.

## 5. Internal Spring Modulith contracts

These are ownership and dependency boundaries, not public APIs. Each business
module exposes only its `facade/` named interface; web, application, domain, and
infrastructure internals remain private to the module.

| Source | Contract type | Target | Trace | Responsibility | Maturity |
| --- | --- | --- | --- | --- | --- |
| `members.facade` | Synchronous facade | Other business modules | UC-01, UC-02, UC-04 | Supply permitted Member entitlement or summary data without exposing Member internals. | Confirmed architecture boundary |
| `workshopbooking.facade` | Synchronous facade | `members` | UC-02, UC-05 | Provide Guest-booking eligibility/linking operations; `members` must not access booking persistence directly. | Confirmed feature boundary |
| `billing` | Post-commit domain event | `payments` | UC-01, UC-04 | Publish a payment request without creating a billing/payments dependency cycle. | Confirmed architecture pattern |
| `payments` | Post-commit domain event | `billing` | UC-01, UC-04 | Publish verified payment confirmation; consumers must be idempotent. | Confirmed architecture pattern |
| `readyringsales` | Post-commit domain event | `fulfilment` | UC-04 | Start fulfilment without a sales-to-fulfilment-to-sales call cycle. | Confirmed architecture pattern |

Internal events carry only the minimum identifiers/version data, publish after
the producer transaction commits, and have idempotent consumers. Kafka or
microservices are not implied for V1.

## 6. Contract-delivery rule

Before implementing any Draft or TBD dependency row, its owning feature must
ratify a SpecKit feature specification and publish/update a feature-level
OpenAPI contract (or an integration contract for a non-HTTP boundary). That
contract must define exact schemas, validation, authorization, success/error
statuses, audit impact, and relevant idempotency/concurrency behaviour.

## 7. Review Management (`reviewmanagement`) — approved Feature-011 contract

Feature-011 owns review content and audit. It verifies source eligibility through
`workshopbooking` and `readyringsales` facades; it must not access their
repositories directly. The draft contract is
`features/011-review-management/contracts/review-management.openapi.yaml`. The
contract is version `1.0.0`; `Idempotency-Key` is required on every write
command, and `If-Match-Version` is required on review edit, visibility change
and reply edit.

| Boundary | Method and route | Access | Purpose | Maturity |
| --- | --- | --- | --- | --- |
| `reviewmanagement` | `POST /api/v1/review-eligibility/lookup` | Retired | Guest email/phone lookup is retired; Member eligibility is resolved through the authenticated Member endpoint. | Retired 2026-11-25 |
| `reviewmanagement` | `GET /api/v1/reviews/eligible-sources` | Authenticated Member | Return the Member’s own eligible sources. | Approved |
| `reviewmanagement` | `POST /api/v1/reviews` | Owning Member with Firebase identity | Revalidate source/target ownership, then create one `PUBLIC` review with idempotency and source uniqueness. | Approved |
| `reviewmanagement` | `GET /api/v1/reviews`, `GET /api/v1/reviews/{id}` | Public/authorized Member owner | Read safe public projection; an authenticated owner may receive the owner projection. | Approved |
| `reviewmanagement` | `PATCH /api/v1/reviews/{id}` | Review owner | Edit rating/text while retaining `PUBLIC`; append revision/audit. | Approved |
| `reviewmanagement` | `PATCH /api/v1/reviews/{id}/visibility` | Staff/Manager | Staff may only hide; Manager may hide, restore or remove according to transition and audit rules. | Approved |
| `reviewmanagement` | `GET /api/v1/review-moderation` | Staff/Manager | Read moderation projection within the feature’s permission boundary. | Approved |
| `reviewmanagement` | `POST/PATCH /api/v1/reviews/{id}/reply` | Manager | Create/edit the single current reply; audit edits. | Approved |

Admin has technical/audit access only and no business moderation authority. No
endpoint integrates with Google Maps/Places or imports/writes Google reviews.
Guest create is not supported; a raw source identifier is insufficient ownership
proof and Member authentication is required.
Public responses exclude source identifiers, owner references, contact data and
transaction data. Admin has no business moderation or reply endpoint; technical
audit access is provided only through the platform audit boundary when enabled.
Business eligibility failures use `422`, authorization failures use `401/403`,
duplicate or stale commands use `409`, and field/schema failures use `400`.

### 7.1 Internal dependency contracts

`ReviewEligibilityPort` consumes approved Workshop attendance and Retail
fulfilment facades. Each facade must prove source ownership, target mapping and
the required state (`CHECKED_IN`, `PICKED_UP` or `DELIVERED`). Feature-011
receives opaque references and sanitized evidence, not foreign repositories or
full transaction records.

## Feature-004 — Design Request and Human Review (supersedes AI contract)

Owner: `designrequesthumanreview` (logical); the legacy directory/module name is
retained temporarily for migration history.

| Method | Endpoint | Actor | Contract boundary |
| --- | --- | --- | --- |
| POST | `/api/v1/design-requests` | Member | Create an independent request with description and up to five images. |
| GET | `/api/v1/design-requests/{id}` | Member owner | Safe status, quality and decision-explanation projection. |
| GET | `/api/v1/design-requests` | Member | Own request history only. |
| GET | `/api/v1/design-review-requests` | Staff/Manager | Pending review queue. |
| GET | `/api/v1/design-review-requests/{id}` | Staff/Manager | Safe review detail. |
| POST | `/api/v1/design-review-requests/{id}/decisions` | Staff/Manager | `CLARIFICATION_REQUIRED`, `ACCEPTED` or `REJECTED` with mandatory explanation. |

All writes use `Idempotency-Key`; review decisions and revisions use
`If-Match-Version`. The custom-order intake contract is defined in
`contracts/custom-design-order-intake.openapi.yaml`. Feature-004 receives
immutable Feature-012 snapshots through a facade, then hands accepted requests
to Custom Manufacturing for quote, payment and fulfilment. No direct repository
access is permitted.

### Feature-004 custom-order intake routes

| Method | Endpoint | Actor | Contract boundary |
| --- | --- | --- | --- |
| POST | `/api/v1/custom-design-requests` | Member | Create request from description, images and/or Feature-012 snapshot. |
| GET | `/api/v1/custom-design-requests/{requestId}` | Member owner | Read safe request, revision, decision and quote projection. |
| POST | `/api/v1/custom-design-requests/{requestId}` | Member owner | Submit a revision after `CLARIFICATION_REQUIRED`. |
| POST | `/api/v1/custom-design-requests/{requestId}/decisions` | Staff/Manager | Record clarification, acceptance or rejection with explanation. |
| POST | `/api/v1/custom-design-requests/{requestId}/quote` | Authorized quote actor | Create a Manager-policy-bound full-payment quote handoff; no payment is confirmed by this call and no retail cart line is created. |
| GET | `/api/v1/members/me/custom-design-requests` | Member owner | List the Member's own requests and quote summaries for the Requests view. |
| GET | `/api/v1/members/me/custom-orders` | Member owner | List the Member's own custom orders for the Orders view, including quote/payment/production/fulfilment status. |
| GET | `/api/v1/members/me/custom-orders/{customOrderId}` | Member owner | Read the safe custom-order detail and the current complete-payment quote. |
| POST | `/api/v1/members/me/custom-orders/{customOrderId}/payment` | Member owner | Create one payment attempt for the complete active quote; no cart line, deposit or balance payment is created. |
| POST | `/api/v1/members/me/custom-orders/{customOrderId}/request-new-quote` | Member owner | Request a new quote generation after expiry where business policy permits it; the previous quote remains immutable history. |

The detailed draft is `features/004-ai-chatbox-analysis-and-suggestion/contracts/custom-design-order-intake.openapi.yaml`.

## Feature-012 — Workshop Ring Design Configuration

Owner: `ringdesignconfiguration`.

| Method | Endpoint | Actor | Contract boundary |
| --- | --- | --- | --- |
| GET | `/api/v1/workshop-design-options` | Public read / Member command context | General active options and fully scored published models; optional package filter returns only compatible models. |
| GET | `/api/v1/workshop-designs` | Member owner | Own design summaries and history only. |
| POST | `/api/v1/workshop-designs` | Member | Creates a server-validated design using Firebase identity. |
| GET | `/api/v1/workshop-designs/{designId}` | Member owner | Safe projection scoped to Member ownership. |
| POST | `/api/v1/workshop-designs/{designId}/versions` | Member | Creates a new immutable version using `Idempotency-Key` and `If-Match-Version`. |
| POST | `/api/v1/workshop-designs/{designId}/evaluate` | Member | Server/rule-facade evaluation; estimate is advisory. |
| GET | `/api/v1/workshop-designs/{designId}/recommendation` | Member owner | Stored material-compatible advisory recommendation or consultation-only outcome. |
| POST | `/api/v1/workshop-designs/{designId}/archive` | Member | Soft archive only; versioned and idempotent. |
| POST | `/api/v1/workshop-designs/{designId}/restore` | Member | Restore an archived own design with version and idempotency checks. |
| GET | `/api/v1/admin/workshop-ring-difficulty/active` | Active Admin only | Proposed complete effective difficulty policy; Feature-012 owner. |
| GET | `/api/v1/admin/workshop-ring-difficulty/versions` | Active Admin only | Proposed immutable publication history and minimized Admin audit metadata. |
| POST | `/api/v1/admin/workshop-ring-difficulty/preview` | Active Admin only | Proposed standard/optional non-personal comparisons and exhaustive active-model impact; stores 15-minute proof only when all published model defaults remain eligible. |
| POST | `/api/v1/admin/workshop-ring-difficulty/versions` | Active Admin only | Proposed atomic publication of complete policy with matching proof, unchanged policy/catalogue revision, full-model revalidation and idempotency key. |
| POST | `/api/v1/workshop-designs/{designId}/attach-to-booking` | Booking facade | Retired Feature-012 endpoint. It must not be called by the current frontend or implemented as part of the saved-design recommendation baseline. |

All write commands use `Idempotency-Key`; versioned commands use
`If-Match-Version`. Public/safe DTOs do not expose database IDs, audit data or
private Member data. Feature-012 no longer exposes a current booking-attachment
facade or endpoint.

The four proposed Admin policy endpoints are specified in
`features/012-workshop-ring-design-configuration/contracts/admin-ring-difficulty.openapi.yaml`.
They grant no Manager difficulty authority; FE-09 supplies the Admin UI but
does not own policy storage. The customer OpenAPI now proposes the synchronized
Member-only and general-catalogue contract; both contracts remain unapproved.

## Feature-002 — Product Management: tồn kho theo chi nhánh (US10, 2026-11-09)

Nguồn chi tiết: `features/002-product-management/contracts/product-management.openapi.json` và `contracts/interfaces.md` (mục "FR-053"). Chi nhánh là `workshop_locations` của 003.2; 002 không tạo/sửa chi nhánh.

| Owner | Boundary | Method and route | Access | Purpose | Maturity |
| --- | --- | --- | --- | --- | --- |
| `productmanagement` | Protected client REST | `POST /api/v1/catalogue-management/products` (thêm `branches[]`) | Staff (chi nhánh được gán) / Manager | Tạo sản phẩm kèm số lượng từng size tại từng chi nhánh. | Implemented 2026-11-08 |
| `productmanagement` | Protected client REST | `POST /api/v1/catalogue-management/products/{productId}/branches` | Staff (chi nhánh được gán) / Manager | Bán sản phẩm ở thêm một chi nhánh. | Implemented |
| `productmanagement` | Protected client REST | `PUT /api/v1/catalogue-management/variants/{variantId}/branches/{locationId}/quantity` | Staff (chi nhánh được gán) / Manager | Sửa số lượng một size tại một chi nhánh. | Implemented |
| `productmanagement` | Protected client REST | `PUT /api/v1/catalogue-management/products/{productId}/branches/{locationId}/sale-status` | Staff (chi nhánh được gán) / Manager | Ngừng/mở bán tại một chi nhánh. | Implemented |
| `productmanagement` | Protected client REST | `GET /api/v1/catalogue-management/products?locationId=` | Staff / Manager | Lọc danh sách theo chi nhánh. | Implemented |
| `productmanagement` | Protected client REST | `GET /product-imports/template?locationIds=`, `POST /product-imports` (`locationIds`) | Staff (chi nhánh được gán) / Manager | Import Excel với một cột số lượng mỗi chi nhánh. | Implemented |
| `productmanagement` | Public client REST | `GET /api/v1/products/{productId}` (mỗi size thêm `assignedToBranches`, `branches[{locationId, canBuy, availableQuantity}]`, `availableQuantity` — số khả dụng từ 2026-11-14, FR-052) | Public | Trang sản phẩm cho chọn size còn hàng tại chi nhánh đang chọn, hiện "N sản phẩm có sẵn"; không lộ phần đang giữ. | Implemented 2026-11-09; sửa 2026-11-14 |
| `productmanagement.facade` | Synchronous facade | `readyringsales` | `CatalogueSalesFacade.readBranchSaleFacts`, `withLockedBranchSaleContext`, `withLockedHistoricalBranchContext`, `recordAcceptedSale(op, variantId, locationId, qty)`; SPI `AvailabilityGuardPort.tracksHoldsPerBranch/readBranchSnapshots/withBranchGuard` (có cài đặt mặc định theo size). | Contract implemented by 002; FE-08 adoption pending (T124) |
# 2026-11-22 cross-feature superseding notes

- Feature-012 no longer exposes a current booking-attachment API. Its saved
  design recommendation is an owner-safe read projection resolved through the
  catalogue boundary.
- Feature-004 accepts an owner-visible Feature-012 design reference in any
  readable state and captures an immutable snapshot at request creation.
- Feature-013 supports authenticated Member contextless or saved-design
  consultation only. Guest sees the entry point but must sign in before a
  conversation is created. Staff and Manager remain chat participants under
  their existing operational scopes.
- Customer labels are `Yêu cầu chế tác`, `Đơn hàng cá nhân`, and `Phiên bản báo giá`.
