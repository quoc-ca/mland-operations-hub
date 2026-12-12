# FE-08 Verification Evidence

**Date created**: 2026-11-13
**Author**: Thinh
**Last updated by**: Thinh

This file records evidence that was actually run. A prototype, mock label or
browser return is not production evidence. Open items are listed in tasks.md
(T056–T058).

## 2026-11-13 — D-011 settlement parts and branch discount

Environment: Windows, Java 21, MySQL 8.4 in Docker (`fe08-vnpay-test-db`, port
33377), backend profile `local` for the browser run, `ppswbs_test` for the
MySQL suites. Code on `develop` at `a3187b73`.

| Check | Command or steps | Result |
| --- | --- | --- |
| Backend unit tests | `mvnw test -Dtest=RetailOrderQueryServiceTest,RetailBranchOrderStateTest,RetailPaymentMethodsTest,LocalCheckoutCancellationServiceTest,RetailDiscountAllocationTest` | 18 tests, 0 failures |
| MySQL integration | `mvnw test -Dtest=RetailCatalogueMySqlIntegrationTest,RetailBranchHoldIT` with `PM_TEST_JDBC_*` | BUILD SUCCESS |
| Migration | Backend start on `ppswbs_dev` | Schema v124, application started |
| Browser, multi-branch cash | Cart with one item at MLAND Hoan Kiem (890.000 đ) and one at MLAND Cau Giay (150.000 đ), voucher and points, store pickup, cash | Two branch orders; payable 761.634 đ and 128.366 đ, total discount 150.000 đ with no rounding drift |
| Browser, Staff collects one branch | Staff confirms 761.634 đ at Hoan Kiem | Order ML261113D0785C6F handed over, change 0 đ |
| Browser, Member cancels the other branch | Member cancels ML26111352406CFC | Order cancelled; the other branch order stays completed |

Mode: local profile with real FE-02 catalogue and real FE-06 preview; the
non-local acceptance path (FE-06 parts, `recordAcceptedSale`) is covered by the
MySQL suites. GHTK shipment creation is a mock carrier label.

## 2026-11-20 — Order stages, payment link and GHTK partner portal

Environment: Windows, Java 21, MySQL in Docker (`ppswbs_dev`, schema V188),
backend without the `retail-vnpay` profile and `VNPAY_ENABLED=true`, VNPay
sandbox through ngrok. Code on `develop` at `16e540e6` plus the Session 2026-11-20
carrier portal (T079); the role `CARRIER` was then added only locally for the
test. FE-01 has since provided it (V190, T080).

| Check | Command or steps | Result |
| --- | --- | --- |
| Backend unit tests | `mvnw test` on the FE-08 tests including CarrierShipmentServiceTest and StaffRetailShipmentServiceTest | 26 tests, 0 failures |
| Frontend tests | `npx vitest run` on the retail-order tests including carrier.test.jsx and orderStages.test.js | 22 tests passed |
| Migration | Backend start on `ppswbs_dev` | V188 applied, application started |

StaffRetailShipmentServiceTest.fullLifecycleReachesDelivered was failing on
`develop` because it skipped `READY_FOR_CARRIER`; it now walks PREPARING →
READY_FOR_CARRIER → HANDED_TO_CARRIER → DELIVERED.

The test runs above were made after T079 and before T078 (received time,
V189) and the cash-order redirect; those two still need a test run.

## 2026-11-20 — Real GHTK partner role, Staff simulation removed

After pulling FE-01 `CARRIER` (V190) and renumbering the duplicate V188
migrations (T080, T082). Run on the uncommitted changes on top of `1ac7a86f`.

| Check | Command or steps | Result |
| --- | --- | --- |
| Backend unit tests | `mvnw test -Dtest=CarrierShipmentServiceTest,StaffRetailShipmentServiceTest` | 15 tests, 0 failures |
| Frontend tests | `npx vitest run src/features/retail-order src/features/accountmanagement` | 125 of 126 passed; the failure is `sessionLifecycleRouter.test.tsx` expecting the old FE-004 guest notice on `/design-requests/new`, outside FE-08 |
| Migration | Backend start on `ppswbs_dev` after the renumbering | V190 applied; V191 failed with MySQL error 3780 (foreign key collation of `design_request_images`), fixed by dropping the explicit table collation, then applied; application started |

## 2026-11-20 — Cash at the counter in one step

| Check | Command or steps | Result |
| --- | --- | --- |
| Backend unit tests | `mvnw test -Dtest=PickupCounterCashTest,PickupOperationsControllerTest,CarrierShipmentServiceTest,StaffRetailShipmentServiceTest` | 20 tests, 0 failures |
| Module boundaries | `mvnw test -Dtest=ModulithArchitectureTests` (fulfilment now calls the readyringsales facade `RetailCounterCashFacade`) | 7 tests, 0 failures |

## 2026-11-26 — Carrier portal with the real CARRIER account (T080)

| Check | Evidence | Result |
| --- | --- | --- |
| `ghtk.test@mland.vn` is the system CARRIER account | `V190__carrier_role.sql` (FE-01, revision R-CAR) creates it with role `CARRIER`, status `ACTIVE` | Confirmed |
| Courier pickup and delivery in the browser | `ppswbs-testing/master-e2e/E2E-DEPLOY-001--retail-order-voucher-shipping.md`, executed 2026-11-25 19:20 (+07:00) on the Vercel develop build, PASSED: order `ML2611256F91090C`, shipment `S4724552384`; Staff `staff.test@mland.vn` pressed "Đã chuẩn bị xong", then `ghtk.test@mland.vn` on `/carrier/orders` pressed "Đã lấy hàng" and "Giao thành công" (19:15); the Member saw the order under "Đã giao" | Pass |
| Staff page without the courier simulation | Same run: on `/staff/retail-orders` Staff only prepared the order. `StaffRetailOrdersPage.jsx` shows only a waiting note (`staff.courierWaiting.*`) for `READY_FOR_CARRIER`, `HANDED_TO_CARRIER` and `IN_TRANSIT`; there is no Staff action for courier pickup or delivery | Pass |

## 2026-12-11 — Live GHTK shipments (T114–T123)

Run on the uncommitted changes on top of `48ce7776`, local MySQL 8.4
(`ppswbs_test`), GHTK staging shop S23174273.

| Check | Command or steps | Result |
| --- | --- | --- |
| Backend unit and module tests | `mvnw test` (unit suite without MySQL ITs), including `RestClientGhtkShipmentGatewayTest`, `GhtkShipmentServiceTest`, `GhtkWebhookControllerTest`, `CarrierShipmentServiceTest`, `StaffRetailShipmentServiceTest`, `ModulithArchitectureTests` | 287 of 287 before the district retry; after it `RestClientGhtkShipmentGatewayTest` 12 of 12 |
| MySQL integration tests | `RetailCatalogueMySqlIntegrationTest`, `RetailRefundMySqlIT`, `RetailShopDeliveryMySqlIT`, `RetailStockReturnMySqlIT` (V231 applied; live order created at packing, follows GHTK status; `chk_retail_shipments_ghtk_only` rejects GHTK fields on a simulated row) | 48 of 48 |
| Frontend tests | `npx vitest run src/features/retail-order src/shared src/features/operatorhome src/features/accountmanagement` (includes `liveGhtk.test.jsx`, `carrier.test.jsx`) | 414 of 414 |
| GHTK staging smoke | `GHTK_STAGING_SMOKE=true mvnw test -Dtest=GhtkStagingSmokeTest`: create, read by label and by partner id, same partner id again → existing label, cancel, read -1 | Pass (1 of 1). The first run was refused: the configured pickup district "Quận Hoàn Kiếm" with the post-merger ward "Phường Hoàn Kiếm" is invalid for order creation; fixed by the two-level resend |
| App flow on staging (job, no webhook) | 2026-12-11 22:16–22:27, local app + VNPay sandbox through ngrok, `GHTK_SHIPMENT_ENABLED=true`, `GHTK_SHIPMENT_SYNC_DELAY_MS=60000`. Order ML261211CBE71ABC (Đà Nẵng, Phường An Khê) paid; Staff "Đã chuẩn bị xong" → GHTK answered after the 5-second timeout, creation UNKNOWN; the job found partner id `cbe71abc-…-1` and adopted label `S23174273.BO.1150062163` (GHTK_CREATED, READY_FOR_CARRIER, no duplicate). GHTK Test button status 3 at 22:22:51 → job 22:23:49 HANDED_TO_CARRIER (history GHTK, "GHTK 3"); status 5 at 22:26:23 → job 22:26:52 DELIVERED, branch order DELIVERED ("GHTK 5"). Staff card showed label, GHTK status, read time and history | Pass |
| Old ward refused at creation | Order ML261211E564EFE9 ("Phường An Hải Bắc", pre-merger) → 422 "Đơn hàng thiếu thông tin địa chỉ (Đường hoặc Phường)", creation FAILED shown on the card | Blocker BE-DESIGN-0005 (address directory has only pre-merger wards, no district) |
| GHTK return on staging (job) | 2026-12-11 23:40–23:56, fee quotes on the GHTK production account (real price 31.650đ = 30.000 + fuel surcharge 1.650), orders on the staging account (`GHTK_SHIPMENT_*`). Order ML26121199EE2118 (Đà Nẵng, Phường An Khê; goods 480.000, discount 48.000, shipping 31.650) → Staff "Đã chuẩn bị xong" created `S23174273.BO.1000069594` at once (15-second create timeout). Test button 3 → HANDED_TO_CARRIER 23:48; 11 → RETURNING 23:50 ("GHTK 11"), branch order cancelled `CARRIER_RETURNED`, refund request 432.000 PENDING (goods only, shipping kept). Member card: "Lý do hủy: GHTK hoàn hàng về shop", "Hoàn tiền: 432.000 đ · Chờ hoàn tiền". Staff "Đã nhận lại hàng" 23:52 → RETURNED (RECEIVED_BACK), stock of variant 66 at location 10 back on sale (remaining_unsold 2). Manager `/manager/retail-refunds` recorded `TEST-REFUND-01` 23:56 → REFUNDED | Pass |
| Webhook through a tunnel | GHTK webhook still points to requestcatcher | Not run yet |
| Fixes after the run | Create/cancel wait `ghtk.shipment.create-timeout-seconds` (default 15) instead of the 5-second read timeout; an adopted order keeps GHTK's `ship_money`, `pick_date`, `deliver_date`; with live GHTK on, the Staff views leave the simulated number out until GHTK has the order (Staff card shows no "Mã vận đơn" row yet). `RestClientGhtkShipmentGatewayTest` 14, `GhtkShipmentServiceTest` 15, `StaffRetailShipmentServiceTest` 13 (+ webhook, carrier, shop delivery, pickup switch tests); Vitest `src/features/retail-order` 145/145 | Pass |

## 2026-12-12 — Inner-city shop delivery in the app, post-merger readiness (T124, T125)

| Check | Evidence | Result |
| --- | --- | --- |
| Directory-version zones (FR-08-087) | `RetailDeliveryZoneServiceTest` 12/12, `RetailDeliveryZoneMySqlIT` 3/3, `RetailDeliveryCheckoutTest` 22/22 | Pass |
| Frontend | Vitest `src/features/retail-order` 149/149 (zone notices, address list after saving, open-card refresh, no substitute receiver, shipper in delivered details) | Pass |
| Shop delivery in the app (dev, local backend) | Manager saved Phường Cửa Nam for Mland Hà Nội – Tây Hồ; Member checkout showed "Shop giao nội thành" 30.000đ with the window choice; order ML261212A251B15F paid by VNPay sandbox (561.000đ, "Giờ hành chính"). Staff: Đã chuẩn bị xong → Nhận giao (refused until the Staff profile had a phone, then accepted) → Hẹn giao offered only Mon 14/12 and Tue 15/12 with Sáng/Chiều → Khách dời lịch to Chiều 15/12 (Đã dời lịch 1/2) → Bắt đầu giao → Giao thành công at 01:06; the Member card followed each step | Pass |
| Merge with develop (VN-2026-V2) | FE-08 migrations renumbered V229–V231, V232 moves branch provinces HN/DN to 01/48. FE-08 unit tests (11 classes) and Modulith pass; `RetailDeliveryZoneMySqlIT` 3/3, `RetailShopDeliveryMySqlIT` 5/5, `RetailRefundMySqlIT` 4/4, `RetailStockReturnMySqlIT` 4/4; Vitest retail-order + shared + accountmanagement 395/395 | Pass |
| Found in the run and fixed | Open Staff card stayed on "Đang tải…" after a step; checkout closed the address list after saving an address; no shipper in the Member details once delivered; "Người nhận thay" removed (FR-08-064 change) | Fixed |

- T122 webhook through the tunnel (quickstart step 5); BE-DESIGN-0005 resolved by VN-2026-V2 (V228) and V232/V233.

## 2026-12-12 — Closing checks (T016, T024, T034, T049, T054–T058)

Code on `develop` after `f8a88ce7`. Windows, Java 21, MySQL 8.4 (`ppswbs_test`, port 33377).

| Check | Command or steps | Result |
| --- | --- | --- |
| T016 cart | `npx vitest run src/features/retail-order/tests/memberCartPage.test.jsx`: loading, empty, grouping by branch, quantity over stock and zero refused without a request, valid quantity saved, 409 offers the latest cart, 503 retry, buy button needs a tick | 9/9 |
| T024, T034 checkout | `checkoutPayment.test.jsx`: totals with the voucher code, cash at the counter only for pickup, VNPay opened after placing, VNPay failure keeps the order with "Thanh toán qua VNPay", 409 notice with "Cập nhật lại", expired total refreshed then placed, changed total not placed | 8/8 |
| T049 Đơn mua | `memberOrdersCard.test.jsx`: empty, counts per tab and empty tab, 503 retry; QS-20 return from VNPay with "00" stays unpaid until the server says PAID | 17/17 |
| T054 contract | DTO records compared with the OpenAPI schemas by script; added `/ready-ring-orders/{orderId}/cancellations`, missing fields (`orderCode`, `paymentMethod`, `counterPaymentDeadline`, `checkoutOrderCount`, benefit preview limits and line shares, `estimateOnly`); removed `/ready-ring-fulfilment-options` and `/carrier-handoffs` (no such endpoint). `ppswbs-spec/APIs.md` FE-08 rows updated | yaml ok, 28 paths, 0 missing refs |
| T055 migrations | `RetailMigrationMySqlIT`: no failed Flyway row, V225/V229–V233 applied, retail tables present, order checks are database constraints | 3/3 |
| VN-2026-V2 names | V233 (4 NFD names, "xã Bắc Sơn"); NFC check of 3 321 communes and 34 provinces on dev and test; GHTK requests normalised to NFC (`RestClientGhtkShipmentGatewayTest` 16/16) | 0 non-NFC names |
| T057 QS walkthrough | Each scenario mapped to the tests or runs that prove it (table below); QS-03 timed run E2E-008-003 (2026-11-26) about 175 s, under the 180 s of SC-08-004 | 23 covered, 2 partial, 2 changed by later sessions |
| T058 security and scope | Review below; one fix (fee transport error text), one blocker for another owner (webhook filter) | See below |

**QS-01–QS-27 (T057).** Covered by automated tests: QS-01, 02, 04–10, 12–15, 19, 20 (`memberOrdersCard` VNPay return), 24–27. QS-03, 06, 11, 14 also run by hand (2026-11-13, 2026-11-26, 2026-12-11). Partial: QS-16 (refusal tested, no audit row asserted), QS-22 (production GHTK off: refusal tested, "contact Staff" text not), QS-23 (pickup-only tested per branch, not inside a two-branch checkout), QS-25 (refusal, no timeout case). QS-21 is a static check: no GHTK host or token in `ppswbs_frontend/src`. Changed by later sessions and updated in quickstart.md: QS-11 (GHTK order created at packing), QS-17 (custody from GHTK's status, Staff only pack), QS-18 (30-day obscuring not built, owner decision 2026-11-25).

**Security and scope (T058).**

- Member endpoints take the Member from the session and check ownership of the cart, checkout and order; no IDOR found. Staff endpoints check the role and the order's branch; Manager endpoints check MANAGER and the branch (delivery zones, refunds, daily cash). Carrier portal needs an active CARRIER.
- Amounts: prices, fees, discounts, refunds and cash applied amounts come from the server; `amountReceived` only decides the change.
- Fixed: `RestClientGhtkFeeTransport` put the exception message in its error, and a connection error repeats the request URL with the recipient address, which was then logged. Now only the exception type (`anUnreachableGhtkIsReportedWithoutTheRecipientAddress`).
- Blocker for FE-01: `IdentityGateFilter` answers `401 MISSING_BEARER_TOKEN` to `POST /api/v1/integrations/ghtk/shipment-updates` (checked with curl on dev), so GHTK cannot reach the webhook. The status job still follows every order. Tracked as FE-008 `T126` (immediate `shouldNotFilter` bypass by/approved by FE-01 owner Phan Sơn + `MockMvc` `springSecurity()` filter-chain test) and FE-001 `T139`–`T142` (`R-SEC-SYNC` structural fix, pending Tech Lead approval).
- Known, accepted for V1: the payment reconciliation list shows every branch to a Manager (no branch filter); the cancellation endpoints require an Idempotency-Key but rely on the order state for replays; the carrier portal shows recipient contact for all GHTK shipments and no 30-day obscuring (FR-08-023 not built).
- Frontend: no token or personal data in storage or URLs, no `dangerouslySetInnerHTML`; `/staff/retail-*`, `/manager/retail-*`, `/carrier/*` and `/member/*` guarded by role (`retailRouteAccess.test.jsx`).
- Scope: no email/SMS, VNPay refund API, COD or return/exchange flow.

**Staff and Manager look.** `retail-staff-theme.css` puts the Staff order desk and the Manager retail pages in the operations colours (yellow #eedc35 buttons and counts, ink #1a1a1a tabs, grey lines, operations status pills), scoped to `.retail-staff-main` and `.payment-reconciliation` so the Member pages keep their look.

Open after this section: T109 (FE-06, Khương), T126 (unblock `IdentityGateFilter` + filter-chain test), T122 webhook (needs T126), T052/FR-08-023 (not built by decision), T081 (deployed server URLs).

## 2026-12-13 — Full backend and frontend run (FE-08 T056, FE-10 T049)

| Run | Command | Result |
| --- | --- | --- |
| Whole backend | `mvnw verify` from `ppswbs_backend/` with `PM_TEST_JDBC_*` on `ppswbs_test` | 3557 tests, 1 failure, 567 errors, 25 skipped. Every failing class was outside FE-08 and FE-10 and failed to start for lack of its own test variables (`LOYALTY_`, `PERSONALIZATION_`, `WORKSHOP_OPERATIONS_TEST_JDBC_*`) or of an outside service |
| Rerun of those classes | same, with the four `*_TEST_JDBC_*` sets on `ppswbs_test` | 570 tests, 1 failure, 1 error, both outside FE-08/FE-10 (below) |
| FE-08 and FE-10 classes | all `readyringsales`, `fulfilment`, `reporting` tests and `ModulithArchitectureTests` in the whole run | 0 failures |
| Frontend | `npx vitest run` per folder: `src/features/retail-order`, `src/features/manager-dashboard`, `src/shared` | 171, 59 and 91 tests pass |

Not caused by FE-08 or FE-10, left to their owners:

- `CatalogueMySqlIT`, `WorkshopPackageAvailabilityIT.migrationSeedsTheInitialMatrix`: they create a fresh database and the local test user has no CREATE DATABASE right.
- `CatalogueCloudinaryIT`: needs a real Cloudinary account (`CLOUDINARY_*`).
- `LoyaltyEarnIT.anUnknownSourceIsAConflictAndCreditsNothing`: assumes account 123 has no wallet; the shared test schema already has one (test data, not code).

## 2026-12-12 — T109: FE-06 earn on handover and restoration after payment

FE-06 delivered `RETAIL_BRANCH_COMPLETED`, `RETAIL_BRANCH_CANCELLED_AFTER_PAYMENT` and `RETAIL_CANCELLED_AFTER_PAYMENT` (006 T144, D-016, PR #258). FE-08 connects them as FR-08-074 now reads; earned points are never taken back.

| Check | Result |
| --- | --- |
| `RetailBenefitOutcomeServiceTest` (own part earns once on pickup or delivery; cancellation gives the part back; FE-06 failure keeps `PENDING`; older checkout: no earn at handover, one order restored as a whole, several orders stay `PENDING`; no FE-06 reservation → `NOT_NEEDED`) | 10/10 |
| `RetailBenefitOutcomeMySqlIT` (real FE-06 on MySQL: VNPay checkout has one part, nothing earned at payment, pickup earns once; cancelled paid order gets its 100 points and voucher back, earn `INELIGIBLE`) | 2/2 |
| `RetailMigrationMySqlIT` (V234 applied, `chk_retail_orders_benefit_earn`) | 3/3 |
| readyringsales + fulfilment (unit and MySQL), `ModulithArchitectureTests`, `LoyaltyBranchSettlementFacadeIT`, `LoyaltyRetailSourceIntegrationIT` | 406 run, 0 failures, 1 skipped |

`RetailCatalogueMySqlIntegrationTest` now expects earn `PENDING` right after a verified VNPay payment (three assertions). FE-06's `LoyaltyRetailCheckoutIT` is updated the same way with Khương's agreement: earn `PENDING` after payment and after a zero-total accept, the balance after payment is exactly 500 − 100 used (nothing earned before handover) — 8/8.

Test data note: an earlier full run pointed `WORKSHOP_OPERATIONS_TEST_JDBC_URL` at the shared `ppswbs_test`, and the workshop-operations ITs `TRUNCATE workshop_locations`. The V161 branches (ids 1–3) were restored from `ppswbs_dev`; the local run script no longer sets that variable.

**After pulling `36a28fe8` (FE-01, Phan Sơn).** The GHTK webhook has its own security chain without `IdentityGateFilter` (T126 done): `SecurityFilterChainSyncIT` 5/5, `IdentityGateFilterTest` 12/12, `GhtkWebhookControllerTest` 4/4, `ModulithArchitectureTests` 9/9. Still open: T122 webhook run through a tunnel, T052/FR-08-023 (not built by decision), T081 (deployed server URLs), T112 (report).

## 2026-12-12 — T127: retail GHTK orders leave the simulated partner portal

| Check | Result |
| --- | --- |
| `CarrierShipmentServiceTest` (only custom-order shipments listed and moved; a retail id answers 404 for every action; no port = empty portal) | 6/6 |
| `GhtkShipmentServiceTest` (every GHTK shipment goes to GHTK; switch off = 503 and nothing sent; an `UNKNOWN` creation is still adopted with the switch off) | 15/15 |
| `StaffRetailShipmentServiceTest`, `StaffShopDeliveryServiceTest` (packing creates at GHTK; without GHTK 503 and the order stays `PREPARING`; courier steps refused) | 14/14, 13/13 |
| `RetailStockReturnMySqlIT` (`aRetailGhtkOrderHasNoSimulatedPortalAndWaitsForGhtk` on MySQL; the live return through GHTK unchanged) | 4/4 |
| `CustomOrderIntegrationTest` (FE-07 portal steps unchanged) | 13/13 |
| readyringsales + fulfilment (unit and MySQL), `ModulithArchitectureTests`, FE-07 custom-order shipment tests | 408 run, 0 failures, 1 skipped |
| Vitest `carrier.test.jsx`, `liveGhtk.test.jsx` | 8/8, 5/5 |
| OpenAPI parse (SnakeYAML, refs resolved) | ok, 28 paths |

Vitest over the whole `src/features/retail-order` folder had timeouts in cart and checkout files when run together; each of those files passes on its own (no change in them).

Dev data: `ppswbs_dev` holds two retail GHTK shipments moved by the portal before this change, both terminal (one `DELIVERED`, one `RETURNED`), so none is left without a way forward.
