# Quickstart: Feature-08 Verification Walkthrough

This guide is a validation inventory for the planned feature. It does not claim
that FE-08 is implemented or that production GHTK credentials are available.

## Prerequisites

- Java 21 and the backend Maven toolchain.
- Approved and pinned Node.js, React, Vite and TypeScript versions plus the
  frontend build/test tools selected by the frontend-foundation task.
- MySQL test database or the repository's approved integration-test setup.
- Firebase Auth emulator or an approved non-production Firebase project.
- Mock payment and mock GHTK adapters enabled for automated tests.
- No provider token or secret committed to the repository.
- Constitution v3 package relocation approved and Spring Modulith configured to
  detect `features.readyringsales` and `features.fulfilment` as separate modules.

## Scenarios

| ID | Scenario | Expected result |
| --- | --- | --- |
| QS-01 | Guest attempts retail checkout | Access denied; no cart/order/payment effect. |
| QS-02 | Member selects a branch and adds a valid published variant | Cart line records the selected branch; no order or stock-sale effect. |
| QS-03 | Member adds products from two branches and opens checkout | Lines are grouped as separate branch orders; each branch shows its own subtotal and its own delivery choice (store pickup, inner-city shop delivery at a flat fee, or a GHTK fee) (Session 2026-12-09). |
| QS-04 | Member pays a grouped checkout containing two branch orders | One verified VNPay payment applies to all branch orders exactly once. |
| QS-05 | Member submits stale cart or unavailable quantity | Complete grouped checkout rejected; no partial branch order or hold. |
| QS-06 | Member selects pickup for one branch order | That branch quote excludes GHTK charge; grouped checkout can continue to payment. |
| QS-07 | Member selects GHTK with valid recipient data for one branch order | The development/test mock or approved provider returns a server-issued quote ID; that branch's delivery fee and approved mandatory surcharge are shown before payment. |
| QS-08 | GHTK recipient data is unsupported | GHTK option is blocked for that branch with correction/pickup guidance; no payment attempt is created. |
| QS-09 | Full VNPay payment is verified for a grouped checkout | All branch orders become paid once; duplicate callback is a no-op. |
| QS-10 | Payment is absent after the 10-minute hold | Quantities and benefits are released for the grouped checkout; late evidence does not reopen the hold. |
| QS-11 | Staff press "Đã chuẩn bị xong" on a paid GHTK branch order and GHTK accepts the order | One GHTK order is created with the partner id of the round; its label is stored and the order waits for GHTK to collect it (Session 2026-12-11: created at packing, not at payment). |
| QS-12 | GHTK create response times out after provider accepted the partner ID | The branch order remains paid/shipment-pending; retry uses the same partner ID and does not duplicate shipment. |
| QS-13 | GHTK webhook is duplicated or out of order | Duplicate is acknowledged safely; stale event does not regress that branch order's current status. |
| QS-14 | Webhook is missing or stale | Status retrieval reconciles the branch shipment using the stored provider identifier. |
| QS-15 | Member opens another Member's order | Safe not-found/forbidden result; no protected data is disclosed. |
| QS-16 | Staff attempts wrong-branch handoff | Operation rejected and audited; no custody milestone is recorded. |
| QS-17 | GHTK collects a packed order | Custody moves from GHTK's own status (picked up) read back from GHTK, not from a Staff handoff record; Staff only pack (Sessions 2026-11-20 and 2026-12-11). |
| QS-18 | Recipient data reaches 30 days after handoff | **Not built in V1** (owner decision 2026-11-25, FR-08-023 stays a target): recipient/contact/address fields are kept. |
| QS-19 | Member opens FE-08 while cart/order data is loading, empty, rejected, stale or unavailable | React displays the approved distinct UI state, preserves safe editable input where applicable, and never fabricates success or authorization. |
| QS-20 | Browser displays a successful VNPay return but backend verification is pending or rejected | React shows pending/error from the Mland API; no branch order is presented as paid from browser state alone. |
| QS-21 | Frontend attempts to request GHTK directly or expose provider configuration | Verification fails; all provider calls and credentials remain server-side. |
| QS-22 | Production GHTK access is absent or disabled | GHTK is disabled with contact-Staff guidance; pickup remains available and no mock/provider call occurs. |
| QS-23 | GHTK is unavailable for one branch in a mixed-branch checkout | Only that branch requires explicit pickup; unaffected branches retain eligible GHTK choices and the recalculated grouped total requires reconfirmation. |
| QS-24 | A referenced GHTK quote expires or changes before payment | Checkout rejects the stale quote ID and creates no payment attempt; the replacement quote, difference and new grouped total are displayed for explicit reconfirmation. |
| QS-25 | Fee quotation times out | Cart and in-memory recipient draft remain available; no order/payment is created and the Member can retry or select pickup for the affected branch. |
| QS-26 | Member cancels an `ACCEPTED_UNPAID` checkout, or a VNPay checkout in `PAYMENT_INITIATED` that was opened but not paid (FR-08-039) | The complete inventory/benefit hold is released and the cart is restored; a payment that still arrives afterwards goes to the Manager reconciliation queue and does not settle the order. |
| QS-27 | A valid grouped checkout has a payable total of zero | No VNPay request is made; one internal acceptance settles benefits, grants eligible points, and enables fulfilment exactly once. |

## Live GHTK shipments on staging (Session 2026-12-11, T122)

Uses the GHTK staging shop. Never put a token in the repository; set the
variables in `ppswbs_backend/.env` (see `.env.example`).

1. Tokens: fee quotes use `GHTK_BASE_URL`/`GHTK_TOKEN`/`GHTK_CLIENT_SOURCE`
   (production token with only "Tính phí" gives real prices). Orders use their own
   staging account when both `GHTK_SHIPMENT_BASE_URL=https://services-staging.ghtklab.com`
   and `GHTK_SHIPMENT_TOKEN` are set (staging web, Cấu hình API → "Thêm token" with
   order permission), plus `GHTK_SHIPMENT_CLIENT_SOURCE` (staging shop code). Without
   them, orders use the fee account. Also set `GHTK_PICKUP_*`, `GHTK_PICKUP_NAME`,
   `GHTK_PICKUP_TEL` and `GHTK_SHIPMENT_ENABLED=true`. A Windows user variable
   `GHTK_TOKEN`/`GHTK_BASE_URL` overrides `.env`; remove it.
   An old district next to a post-merger ward is refused by GHTK; the app then
   resends with the two-level address, but leaving `GHTK_PICKUP_DISTRICT`
   empty avoids the extra call.
2. Gateway smoke test (creates one staging order, reads it by label and by
   partner id, checks the duplicate answer, cancels it and confirms -1), from
   `ppswbs_backend` in PowerShell:

   ```text
   $env:GHTK_STAGING_SMOKE='true'; .\mvnw.cmd -q test '-Dtest=GhtkStagingSmokeTest'
   ```

   It refuses to run unless `GHTK_BASE_URL` contains "staging".
3. App flow: pay a GHTK order, Staff presses "Đã chuẩn bị xong". The Staff
   card shows the GHTK label and "Chưa tiếp nhận"; the Member sees the label.
   `/carrier/orders` shows the order read-only.
4. Status without a tunnel: on the GHTK web press **Test** next to the webhook,
   enter the label and pick a status. The status job reads it within
   `GHTK_SHIPMENT_SYNC_DELAY_MS` (set e.g. 60000 for the demo).
5. Status with the webhook: expose port 8080 through a public tunnel and
   register `https://<tunnel host>/api/v1/integrations/ghtk/shipment-updates?hash=<GHTK_WEBHOOK_SECRET>`
   in Cấu hình API → Webhook. The Test button then updates the order at once.
   A wrong or missing `hash` answers 401.
6. Clean up: cancel every staging order that is not delivered (GHTK web or
   switch the order to pickup, which cancels it at GHTK first).

## Required validation commands after implementation

Run from `ppswbs_backend` after the backend feature tasks are implemented:

```text
mvn.cmd test
mvn.cmd verify
```

Also run the approved MySQL fresh/upgrade migration checks, OpenAPI validation
for the feature contract, Spring Modulith `ApplicationModules.verify()`, and
the mock-provider contract suite. Record actual command results; do not claim
runtime evidence from this plan alone.

Run the approved frontend build, type, UI-state and API-integration commands
from `ppswbs_frontend` after its package, lockfile and test tools have been
approved and created. This guide intentionally does not invent command names
before that foundation decision exists.

