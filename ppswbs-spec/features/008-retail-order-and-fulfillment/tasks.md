---
description: "Dependency-ordered implementation tasks for FE-08"
---

# Tasks: Retail Order and Fulfillment

**Date created**: 2026-10-24
**Date updated**: 2026-12-19
**Author**: thinh
**Last updated by**: thinh

**Input**: Design documents in ppswbs-spec/features/008-retail-order-and-fulfillment/

**Tests**: Required for API, persistence, authorization, payment, loyalty,
provider, frontend state, migration, and module-boundary changes.

**Path convention**: Repository-relative. Backend uses
features/feature/{controller,dto,dao,entity,service,facade}; UI uses the separate
React + Vite client (JavaScript/JSX), never Thymeleaf/htmx.

**Status (2026-11-13)**: the task list is reconciled with the code on `develop`
(commit `a3187b73`). File paths now name the real files; the original plan named
TypeScript files and service names that the implementation did not use. 56 of 70
tasks are done. The open tasks are frontend unit tests, live GHTK shipment
creation and callbacks (V1 uses a mock carrier label), recipient-data retention,
notifications, and the final verification records. They are marked
**Deferred** or **Open** with the reason.

`[x]` done and tested · `[ ]` open, deferred or partial (the reason is on the task).

## Phase 1: Setup and decision gates

- [x] T001 Synchronize automatic GHTK V1 and pickup-only production fallback in documents/docs/report-3-software-requirement-specification/sections/03-i-overall-requirements/05-system-fuctionalities/02-external-api-inventory.md and documents/docs/report-3-software-requirement-specification/sections/03-i-overall-requirements/05-system-fuctionalities/03-background-job-inventory.md.
- [x] T002 [P] Align FE-08 route/provider maturity with the feature contracts in ppswbs-spec/APIs.md.
- [x] T003 Resolve and approve FE-06 benefit preview, canonical `BenefitSelection` (`choice`, `voucherCode`, `requestedPoints`), decimal-string money/points, accepted-terms acknowledgement, quote reference, zero-total acceptance, and typed benefit errors in ppswbs-spec/features/008-retail-order-and-fulfillment/contracts/retail-order-and-fulfillment.openapi.yaml; lifecycle commands remain internal to loyaltypromotion::facade.
- [x] T004 Record pinned frontend versions and tools in ppswbs-spec/features/008-retail-order-and-fulfillment/implementation-readiness.md: React 19.3.1, react-router 7.18.5, Vite 7.3.7, Vitest 4.1.12, JavaScript/JSX (no TypeScript), shared `useResource`/`useCommand` state, bearer session from `shared/auth`.
- [x] T005 Record approved backend module relocation, schema, role/delegation mapping, facade graph, and migration allocation for the approved cart-first slice in ppswbs-spec/features/008-retail-order-and-fulfillment/implementation-readiness.md.
- [ ] T006 **Partly done in Phase 14 (T114–T123)**: live GHTK creation, webhook with a shared secret (constant-time compare) and the status job are built; the webhook cannot be reached until FE-01's IdentityGateFilter lets `/api/v1/integrations/ghtk/shipment-updates` through (verification.md 2026-12-12, T058). Quotas and retry budget are not set.

**Checkpoint**: T001–T005 reviewed; T006 gates only live GHTK shipment creation.

## Phase 2: Foundational prerequisites

- [x] T007 Frontend foundation in ppswbs_frontend/package.json, ppswbs_frontend/vite.config.js, and ppswbs_frontend/src/app/App.jsx.
- [x] T008 [P] REST client and bearer/error mapping in ppswbs_frontend/src/features/retail-order/infrastructure/retailApi.js and ppswbs_frontend/src/features/retail-order/application/useRetailApi.js.
- [x] T009 Separately detected modules in ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/readyringsales/package-info.java and ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/fulfilment/package-info.java.
- [x] T010 [P] Minimal boundaries in ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/readyringsales/facade/RetailOrderPaid.java and ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/fulfilment/facade/RetailShipmentStatusView.java.
- [x] T011 [P] Typed errors and ownership/branch/delegation guards in ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/readyringsales/service/RetailAuthorization.java, controller/RetailExceptionHandler.java and dto/RetailErrorResponse.java (tested by RetailAuthorizationTest, RetailExceptionHandlerPrecedenceTest).
- [x] T012 Cart-first migration ppswbs_backend/src/main/resources/db/migration/V13__retail_cart.sql; later FE-08 migrations: V14, V54–V59, V76–V85, V91–V95, V111, V112, V124.
- [x] T013 [P] Provider-neutral shipping quote port with local mock and fail-closed GHTK config in ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/readyringsales/facade/RetailShippingQuotePort.java, service/LocalRetailShippingQuoteAdapter.java, service/GhtkRetailShippingQuoteAdapter.java and service/GhtkQuoteProperties.java.
- [x] T014 Verify separate modules and the facade graph in ppswbs_backend/src/test/java/edu/fpt/sep490_g22/ppswbs_backend/ModulithArchitectureTests.java.

## Phase 3: User Story 1 — Prepare a retail purchase (Priority: P1) — MVP

**Goal**: An active Member manages an own branch-bound cart without purchase effects.

**Independent Test**: Cart changes work while order, payment, stock hold, and
benefit reservation counts remain unchanged.

- [x] T015 [P] [US1] Ownership, branch, stale-version, 50-line and quantity tests in ppswbs_backend/src/test/java/edu/fpt/sep490_g22/ppswbs_backend/features/readyringsales/CartJourneyTest.java, CartServiceTest.java and controller/CartControllerTest.java.
- [X] T016 [P] [US1] React cart tests (loading, empty, validation, conflict, retry, grouping) in ppswbs_frontend/src/features/retail-order/tests/memberCartPage.test.jsx (2026-12-12, 9 tests).
- [x] T017 [P] [US1] RetailCart and CartLine mappings in ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/readyringsales/entity/RetailCart.java and CartLine.java.
- [x] T018 [US1] Cart commands in ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/readyringsales/service/CartService.java and dao/RetailCartRepository.java; branch changes never rewrite old lines.
- [x] T019 [US1] Cart DTOs/endpoints in ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/readyringsales/dto/CartDtos.java and controller/CartController.java.
- [x] T020 [US1] Branch-grouped cart UI with auto-applied best voucher price in ppswbs_frontend/src/features/retail-order/ui/cart/MemberCartPage.jsx and ui/cart-shopee.css.

## Phase 4: User Story 2 — Checkout and pay (Priority: P1)

**Goal**: Atomically create all branch orders, reserve FE-06 benefits, and apply
one verified grouped payment exactly once.

**Independent Test**: Mixed branches, voucher/points, rollback, zero-total,
VNPay, duplicate callback, deadlines, expiry, and late evidence create no partial
or duplicate source/loyalty effects.

- [x] T021 [P] [US2] MySQL atomic checkout/concurrency tests in ppswbs_backend/src/test/java/edu/fpt/sep490_g22/ppswbs_backend/features/readyringsales/GroupedCheckoutIntegrationTest.java and RetailCatalogueMySqlIntegrationTest.java (`twoMembersCannotBothAcceptTheLastStock`, `changedCartRejectsAcceptanceWithoutCreatingOrderOrHold`).
- [x] T022 [P] [US2] FE-06 G-03 tests (changed terms rollback, reserve, settle-then-grant, release once on cancel/expiry, cart restoration) in ppswbs_backend/src/test/java/edu/fpt/sep490_g22/ppswbs_backend/features/readyringsales/RetailCatalogueMySqlIntegrationTest.java and RetailCartRestorationTest.java.
- [x] T023 [P] [US2] Payment/idempotency tests (wrong amount, late callback, concurrent callbacks, cancellation after initiation keeps the hold) in ppswbs_backend/src/test/java/edu/fpt/sep490_g22/ppswbs_backend/features/readyringsales/RetailCatalogueMySqlIntegrationTest.java, service/RetailPaymentEvidenceServiceTest.java and service/VnpayRetailPaymentAdapterTest.java.
- [X] T024 [P] [US2] Voucher/points tests in RetailBenefitPanel.test.jsx; totals, payment method and errors on MemberCheckoutPage.jsx in tests/checkoutPayment.test.jsx (2026-12-12).
- [x] T025 [P] [US2] GroupedCheckout, RetailOrder, OrderItem, CheckoutHold, RetailVariantHold mappings with snapshots and deadlines in ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/readyringsales/entity/.
- [x] T026 [US2] Trusted preview and same-transaction reserve through loyaltypromotion::facade in ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/readyringsales/service/RetailCheckoutQuotePreviewService.java and RetailCheckoutAcceptanceService.java; shipping is excluded from the discount/earn base.
- [x] T027 [US2] All-or-nothing grouping, revalidation, snapshots and replay in ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/readyringsales/service/RetailCheckoutAcceptanceService.java, RetailCheckoutQuoteValidator.java and RetailCheckoutService.java (local profile).
- [x] T028 [US2] One verified VNPay attempt, zero-total acceptance and pre-initiation cancellation guard in ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/readyringsales/service/RetailPaymentService.java, VnpayRetailPaymentAdapter.java and RetailCheckoutCancellationService.java.
- [x] T029 [US2] Settle/grant/release/finish-ineligible outcomes with cart restoration in ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/readyringsales/service/RetailPaymentEvidenceService.java, RetailCheckoutCancellationService.java and RetailBranchPartService.java.
- [x] T030 [US2] Expiry and late-evidence review in ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/readyringsales/service/RetailUnstartedExpiryJob.java, RetailConfirmedUnpaidExpiryJob.java, RetailQueryReconciliationService.java and ppswbs_frontend/src/features/retail-order/ui/manager/ManagerPaymentReconciliationPage.jsx.
- [x] T031 [US2] Checkout, payment, zero-total and cancellation DTOs/endpoints in ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/readyringsales/dto/CheckoutDtos.java, controller/CheckoutController.java and controller/RetailCheckoutCancellationController.java.
- [x] T032 [US2] Voucher picker, points, automatic re-quote, full breakdown and payment method in ppswbs_frontend/src/features/retail-order/ui/checkout/MemberCheckoutPage.jsx, RetailBenefitPanel.jsx and VoucherPicker.jsx.

## Phase 5: User Story 3 — Choose fulfilment and track delivery (Priority: P1)

**Goal**: Pickup or GHTK per branch with server-issued pre-order quotes and safe recovery.

**Independent Test**: Recipient limits, quote binding/expiry/change, per-branch
failure, no-access fallback, draft preservation, and own tracking satisfy QS-06–08/22–25.

- [x] T033 [P] [US3] Quote/provider tests in ppswbs_backend/src/test/java/edu/fpt/sep490_g22/ppswbs_backend/features/readyringsales/service/RestClientGhtkFeeTransportTest.java, service/LocalRetailShippingQuoteAdapterTest.java and RetailCheckoutQuoteTest.java.
- [X] T034 [P] [US3] Address picker and per-branch pickup fallback in tests/checkoutDelivery.test.jsx; quote expiry (refreshed then placed, changed total not placed) in tests/checkoutPayment.test.jsx (2026-12-12).
- [x] T035 [P] [US3] FE-02 eligibility and package data in ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/readyringsales/service/CatalogueRetailAdapter.java and LocalCatalogueFacts.java.
- [x] T036 [P] [US3] Bound shipping quote and frozen selection in ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/readyringsales/entity/RetailShippingQuote.java, RetailCheckoutQuote.java and RetailCheckoutQuoteBranch.java.
- [x] T037 [US3] Provider-neutral quote with fail-closed capability in ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/readyringsales/service/GhtkRetailShippingQuoteAdapter.java and DurableShippingQuoteWriter.java.
- [x] T038 [US3] Quote DTOs/endpoints and recipient rules in ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/readyringsales/dto/CheckoutDtos.java and controller/CheckoutController.java.
- [x] T039 [US3] Quote revalidation and frozen selection in ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/readyringsales/service/RetailCheckoutQuoteValidator.java; client fees are never trusted.
- [x] T040 [US3] Fulfilment choice, saved-address picker and tracking in ppswbs_frontend/src/features/retail-order/ui/checkout/MemberCheckoutPage.jsx and ui/orders/MemberOrdersPage.jsx.

## Phase 6: User Story 4 — Process and hand over orders (Priority: P1)

**Goal**: Authorized branch actors prepare paid orders and record pickup/carrier custody.

**Independent Test**: Redelivery, ambiguous create, duplicate partner/webhook,
wrong branch/state, pickup, and handoff create no duplicate terminal effect.

- [X] T041 [P] [US4] Mock shipment lifecycle in RetailShipmentLifecycleTest, RetailShipmentCreationServiceTest and RetailOrderShipmentFulfilmentSyncTest; live GHTK create/retry/webhook/status in GhtkShipmentServiceTest, RestClientGhtkShipmentGatewayTest, GhtkWebhookControllerTest and RetailStockReturnMySqlIT (Phase 14).
- [x] T042 [P] [US4] Branch, delegation, pickup and handoff tests in ppswbs_backend/src/test/java/edu/fpt/sep490_g22/ppswbs_backend/features/readyringsales/service/StaffRetailShipmentServiceTest.java, service/RetailAuthorizationTest.java and RetailCatalogueMySqlIntegrationTest.java (`pickupRequiresPaidOrderAndAssignedStaff...`).
- [x] T043 [P] [US4] Shipment, status history and evidence mappings in ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/readyringsales/entity/RetailShipment.java, RetailShipmentStatusHistory.java and ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/fulfilment/entity/PickupEvidence.java.
- [x] T044 [US4] Paid-order shipment creation, one per branch order, in ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/readyringsales/service/RetailShipmentCreationService.java (mock carrier label).
- [ ] T045 [US4] **Partly done in Phase 14**: the GHTK status job and the authenticated webhook are built; the webhook waits for the FE-01 filter bypass (see T006). The simulated carrier portal stays only for the custom-order GHTK shipments created before 2026-12-12 (T127, spec 004 v2.3).
- [x] T046 [US4] Pickup, cash at counter and shipment transitions in ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/fulfilment/service/PickupOperationsService.java, ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/readyringsales/service/RetailCashCollectionService.java and StaffRetailShipmentService.java.
- [x] T047 [US4] Staff order desk (awaiting cash, awaiting pickup, to ship, in transit, history) in ppswbs_frontend/src/features/retail-order/ui/manager/StaffRetailOrdersPage.jsx.

## Phase 7: User Story 5 — View order history/details (Priority: P2)

**Goal**: Members see only own frozen purchase and permitted fulfilment facts.

**Independent Test**: Own reads work; foreign references reveal nothing; raw
callbacks, secrets, and expired recipient PII are absent.

- [x] T048 [P] [US5] Ownership/snapshot tests in ppswbs_backend/src/test/java/edu/fpt/sep490_g22/ppswbs_backend/features/readyringsales/service/RetailOrderQueryServiceTest.java, controller/RetailOrderQueryControllerTest.java and RetailCatalogueMySqlIntegrationTest.java (`orderHistoryReturnsOnlyOwnersSavedItemsAndAmounts`).
- [X] T049 [P] [US5] React tests for MemberOrdersPage.jsx in tests/memberOrdersCard.test.jsx (cards, tabs, empty, error and retry, return from VNPay) (2026-12-12).
- [x] T050 [US5] Ownership-scoped projections/endpoints in ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/readyringsales/service/RetailOrderQueryService.java, dto/RetailOrderHistoryView.java and controller/RetailOrderQueryController.java.
- [x] T051 [US5] Order list with status tabs, order code, search and inline detail in ppswbs_frontend/src/features/retail-order/ui/orders/MemberOrdersPage.jsx.
- [ ] T052 [US5] **Not built by decision** (owner, 2026-11-25): 30-day recipient obscuring job (FR-08-023 stays a target; QS-18).

## Phase 8: Polish and cross-cutting verification

- [x] T053 [P] **Withdrawn** (Thinh, 2026-12-10): FE-08 sends no email or SMS; the customer follows the order in "Đơn của tôi" (spec Session 2026-12-09, Out of scope).
- [X] T054 [P] retail-order-and-fulfillment.openapi.yaml revalidated against the DTOs by script on 2026-12-12 (per-branch cancellation added, missing fields added, two endpoints that do not exist removed); APIs.md FE-08 rows updated.
- [X] T055 [P] RetailMigrationMySqlIT: every Flyway migration succeeded on `ppswbs_test`, V225/V229–V233 applied, retail tables and order check constraints present (2026-12-12, 3/3).
- [X] T056 Full backend, frontend and module run on 2026-12-13 (verification.md): no FE-08 failure; the failing classes of other features are listed with their cause.
- [X] T057 QS-01–QS-27 mapped to tests and runs, QS-03 timed at about 175 s (E2E-008-003); partial and changed scenarios listed in verification.md 2026-12-12.
- [X] T058 Final security/scope review in verification.md 2026-12-12 (one fix in the GHTK fee transport; webhook filter bypass needed from FE-01).

## Dependencies and execution order

- Phase 1 gates Phase 2: T003 blocks loyalty APIs, T004 frontend, T005 backend,
  and T006 live GHTK.
- Phase 2 blocks every story. US1 is the MVP. US2 depends on US1 and T003.
- US3 quote work may proceed after Phase 2, but checkout freezing integrates with US2.
- US4 depends on US2 paid orders and US3 GHTK choice. US5 depends on US2.
- Phase 8 follows all selected stories.

## Reality-check constraints

- A voucher widget does not prove points/quota atomicity.
- A mock GHTK label does not prove custody.
- A browser VNPay return does not prove payment.
- A timer cannot release benefits while payment is unresolved, except the
  five-minute grace expiry of a started checkout without a verified success
  (Session 2026-11-29, FR-08-038).

## Phase 9: Convergence

- [x] T059 [P] MySQL tests for held quantities, guard rows, concurrent holds, release and settlement in ppswbs_backend/src/test/java/edu/fpt/sep490_g22/ppswbs_backend/features/readyringsales/RetailBranchHoldIT.java, service/RetailAvailabilityGuardServiceTest.java and RetailCatalogueMySqlIntegrationTest.java (`concurrentGuardedReservationsCannotBothHoldTheSameStock`).
- [x] T060 Guard and hold schema in ppswbs_backend/src/main/resources/db/migration/V55__retail_variant_holds.sql and V112__retail_branch_holds.sql with ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/readyringsales/entity/RetailVariantAvailabilityGuard.java, RetailBranchAvailabilityGuard.java and RetailVariantHold.java.
- [x] T061 Holds are created, released, expired and settled through FE-02 `AvailabilityGuardPort.withBranchGuard` in ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/readyringsales/service/RetailAvailabilityGuardService.java and RetailVariantHoldLifecycleService.java.
- [x] T062 `readSaleFacts` for cart/preview only; `withLockedHistoricalBranchContext` and `recordAcceptedSale` at acceptance and settlement in ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/readyringsales/service/RetailCheckoutAcceptanceService.java and RetailBranchPartService.java.

## Phase 10: Session 2026-11 additions

- [x] T063 Cash at the counter for store pickup (FR-08-045/046): ppswbs_backend/src/main/resources/db/migration/V111__retail_counter_cash_payment.sql, ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/readyringsales/service/RetailCashCollectionService.java, controller/RetailCounterCashController.java; Staff enter the amount received and the change is computed.
- [x] T064 Order display code `ML` + yyMMdd + id prefix (FR-08-050/051) in ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/readyringsales/service/RetailOrderCodes.java and ppswbs_frontend/src/features/retail-order/ui/orderCode.jsx.
- [x] T065 Discount split per branch: voucher share over eligible lines, points over the rest, largest-remainder rounding with no 1 đ drift, in ppswbs_backend/src/main/resources/db/migration/V124__retail_quote_branch_discount.sql and ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/readyringsales/service/RetailDiscountAllocation.java (RetailDiscountAllocationTest).
- [x] T066 FE-06 settlement parts (006 D-011): one part per branch order for multi-branch cash; each branch order is paid, cancelled or expired on its own and the checkout resolves from its orders, in ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/readyringsales/service/RetailBranchPartService.java and entity/GroupedCheckout.java (RetailBranchOrderStateTest; verified in the browser with two branches).
- [x] T067 Member cancels one branch order before paying at the counter: `POST /api/v1/ready-ring-orders/{orderId}/cancellations` in controller/RetailCheckoutCancellationController.java and LocalCheckoutCancellationController.java.
- [x] T068 Shopee-style cart, checkout bottom bar, voucher picker with greyed ineligible vouchers, and saved-address picker in ppswbs_frontend/src/features/retail-order/ui/cart/, ui/checkout/ and the related CSS.
- [x] T069 Member and Staff order pages with status tabs, order code, and a detail panel that shows the discount line only when applied and a note when the discount was split across branches.
- [x] T070 Local demo data: ppswbs_backend/scripts/local-seed-demo-catalogue-vouchers-points.sql (5 products, 3 vouchers, points, stock at every active branch).

## Phase 11: Sessions 2026-11-18 and 2026-11-20

- [x] T071 Real VNPay without the `retail-vnpay` profile: `VNPAY_ENABLED=true` as for workshop payments; ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/readyringsales/service/VnpayRetailPaymentAdapter.java is `@Profile("!local")`, the unpaid-expiry job runs only when VNPay is enabled.
- [x] T072 Specific refusal codes RETAIL_VOUCHER_REFUSED and RETAIL_POINTS_CHANGED in ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/readyringsales/service/RetailConflictException.java and RetailCheckoutAcceptanceService.java; the checkout shows the notice above the button with "Cập nhật lại" and drops the refused benefit.
- [x] T073 Product images: `productId` on cart lines and order items, shown by ppswbs_frontend/src/features/retail-order/ui/ProductThumb.jsx in the cart, checkout and order pages.
- [x] T074 "Đặt hàng" with VNPay goes straight to VNPay; the stored link (ppswbs_backend/src/main/resources/db/migration/V188__retail_checkout_payment_link.sql, entity/GroupedCheckout.java) lives for the 15-minute hold and "Thanh toán" reopens it (GroupedCheckoutPaymentLinkTest). "Hủy đơn" also works in PAYMENT_INITIATED.
- [x] T075 Member order tabs, newest first, opening the tab of the order after payment, with a countdown for Chờ thanh toán, in ppswbs_frontend/src/features/retail-order/ui/orders/MemberOrdersPage.jsx (orderStages.test.js). A cash order goes straight to Đơn mua with a notice.
- [x] T076 Staff stages: shipment `READY_FOR_CARRIER` in ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/readyringsales/entity/RetailShipmentStatus.java and RetailOrder.syncShipmentFulfilmentState; Staff tabs in ppswbs_frontend/src/features/retail-order/ui/manager/StaffRetailOrdersPage.jsx (StaffRetailShipmentServiceTest walks PREPARING → READY_FOR_CARRIER → HANDED_TO_CARRIER → DELIVERED).
- [x] T077 Cart opens with nothing ticked; "Mua lại" ticks only the rings it added back and lists the skipped ones; pages open at the top (`ScrollRestoration` in ppswbs_frontend/src/app/AppLayout.jsx).
- [x] T078 Received time: ppswbs_backend/src/main/resources/db/migration/V189__retail_order_completed_at.sql and `RetailOrder.completedAt` set by the counter handover and the GHTK delivery; `paidAt` and `completedAt` in dto/RetailOrderHistoryView.java, shown in Đơn mua and the Staff history.
- [x] T079 GHTK partner portal (`/carrier/orders`, `/carrier/stats`, linked from the FE-01 partner home `/carrier`): ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/readyringsales/controller/CarrierShipmentController.java, service/CarrierShipmentService.java and dto/CarrierShipmentDtos.java (`/api/v1/carrier/shipments`, CarrierShipmentServiceTest); ppswbs_frontend/src/features/retail-order/ui/carrier/CarrierPages.jsx with `/carrier` and `/carrier/stats` (carrier.test.jsx). *(Session 2026-12-12, T127: the portal now lists only the custom-order GHTK shipments created before 2026-12-12, spec 004 v2.3.)*
- [x] T080 FE-01 role `CARRIER` (Sơn, V190__carrier_role.sql, admin account creation, login redirect to `/carrier`); the Staff simulated courier buttons are removed and ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/readyringsales/service/StaffRetailShipmentService.java refuses courier steps (StaffRetailShipmentServiceTest).
- [x] T083 Cash at the counter in one step: ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/fulfilment/service/PickupOperationsService.java `collectCashAndHandOver` with the readyringsales facade RetailCounterCashFacade (PickupCounterCashTest); the Staff page has only "Xác nhận đã thu <amount>".
- [x] T082 Duplicate migration version 188 on `develop`: V188 stays FE-08 `retail_checkout_payment_link`; `carrier_role` renumbered to V190 and `design_request_human_review` to V191.
- [ ] T081 **Open**: deployed server sets `VNPAY_RETURN_URL` and `VNPAY_IPN_URL` to its own domain.
- [x] T084 VNPay hold 10 minutes (Session 2026-11-22): ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/readyringsales/service/RetailPaymentMethods.java `VNPAY_HOLD`, LocalRetailPaymentAdapter.java uses the same hold (RetailPaymentMethodsTest); Đơn mua countdown starts at 10:00 (ppswbs_frontend/src/features/retail-order/ui/orders/MemberOrdersPage.jsx).
- [x] T085 FR-08-039 restated: cancelling after opening VNPay releases the hold and restores the cart (RetailCatalogueMySqlIntegrationTest `cancellationAfterOpeningVnpayReleasesHoldAndRestoresCart`).
- [x] T087 Stacked automatic discount + voucher from FE-06 (V195): ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/readyringsales/service/RetailCheckoutQuotePreviewService.java allocates by `lineDiscounts`, returns `autoDiscountAmount`/`voucherDiscountAmount` (dto/CheckoutDtos.java, RetailStackedDiscountTest); checkout shows Ưu đãi sản phẩm / Voucher giảm giá / Tiết kiệm and translates `VOUCHER_NOT_SAVED`, `VOUCHER_NO_EXTRA_DISCOUNT` (MemberCheckoutPage.jsx, RetailBenefitPanel.jsx, voucherOptions.js; stackedDiscount.test.js).
- [x] T086 Staff home `/staff/home` with Workshop and Đơn hàng cards (ppswbs_frontend/src/features/operatorhome/StaffHome.jsx, staffWork.js; ppswbs_frontend/src/features/retail-order/ui/manager/staffTabs.js; operatorHome.test.jsx).
- [x] T088 **Closed by decision** (Thinh, 2026-11-25): the order code given to Staff is enough; FR-08-017 is amended. Original note (from the Report 3 handover of 2026-11-25): FR-08-017 requires the signed-in owning Member to be verified at the counter before pickup is recorded. `PickupOperationsService.handOver` and `collectCashAndHandOver` only require an active Staff of the branch, so an order code read out loud is enough. Not changed; the verification mechanism (for example the Member confirming on their own signed-in device) needs a decision from the FE-08 owner. Report 3 UC 7.9 and FR-08-017 keep the requirement.
- [x] T089 Decision 2026-11-25 (Thịnh): for retail the Manager acts only within the delegated branches and the counter handover stays with Staff, as in spec 008 and the code; the cross-feature permission-matrix footnote 1 ("global Manager scope") does not apply to retail, and Quốc's footnote 9 records the exception. Code (2026-11-25): `RetailCashCollectionService.confirm` now requires an active Staff (`requireActiveStaff`), a Manager gets 403; the Manager daily cash view (FR-08-047, `RetailCounterCashQueryService.daily`) is unchanged (RetailCashCollectionAuthorizationTest).
- [x] T090 Route access and counter buttons, handover from Quốc 2026-11-26 (R1, U4, C2). R1: `/carrier/orders` and `/carrier/stats` use `RoleArea roles={['CARRIER']}` (another role or a suspended account is replaced to /404 before any API call). C2 decided (Thinh, 2026-11-26): STAFF and MANAGER open `/staff/retail-*`; U4: "Xác nhận đã thu" and "Giao cho khách" show only for STAFF (`RetailCashCollectionService.requireActiveStaff`, `PickupOperationsService.handOver`); "Đã chuẩn bị xong" (GHTK parcel and pickup order) shows for STAFF and MANAGER. Backend: `PickupOperationsService.prepare` now accepts an active Manager of the branch (PickupPreparationAuthorizationTest). Spec 008 clarification and route allowlist, route-access-matrix.md updated. Guard `RoleArea` taken from Quốc's branch (0700ef41, 14d67ed4). Code: ppswbs_backend/.../features/fulfilment/service/PickupOperationsService.java, ppswbs_frontend/src/features/retail-order/routes/routes.jsx, ui/manager/StaffRetailOrdersPage.jsx; tests retailRouteAccess.test.jsx, staffCounterButtons.test.jsx. R3c (2026-11-26): `/member/cart`, `/member/checkout`, `/member/orders` use `MemberOnly` (ppswbs_frontend/src/shared/auth/RoleArea.jsx); a signed-in STAFF, MANAGER, ADMIN or CARRIER is replaced to /404 before any API call, a guest keeps the page's sign-in prompt (retailRouteAccess.test.jsx). `/carrier` (GHTK home) is guarded by FE-01 (`accountmanagement/routes.tsx`).

## Phase 12: Session 2026-11-30 — Email Verification Gate (`APPROVED FOR IMPLEMENTATION T091–T092 — Tech Lead: Phan Sơn`)

- [x] T091 Enforce `emailVerified == true` (`403 EMAIL_NOT_VERIFIED` — updating `RetailAuthorization` and `RetailExceptionHandler` so unverified Members return `code: "EMAIL_NOT_VERIFIED"` rather than hardcoded `"FORBIDDEN"`) on Member retail write endpoints in `readyringsales` (cart line add/update/delete, shipping quote, grouped checkout creation, VNPay payment initiation, unpaid checkout/order cancellation) and add backend unit/integration tests. Done 2026-12-01 by Phan Sơn (`23faabff`, FE-01 account verification): `requireVerifiedMember` on cart line add/update/delete, shipping quote, order creation, payment initiation and both cancellations; reads stay `requireActiveMember`; `CartControllerTest`, `RetailExceptionHandlerPrecedenceTest`. Checked against the code 2026-12-10.
- [x] T092 Keep `/member/cart`, `/member/checkout`, `/member/orders` viewable for unverified Members, block action initiation (add to cart, checkout/place order, pay, cancel) with a verification-required notification, and handle `403 EMAIL_NOT_VERIFIED` in `ppswbs_frontend/src/features/retail-order/`. Done 2026-12-01 by Phan Sơn (`23faabff`): `useEmailVerificationGate` on the cart, checkout and orders pages and `AddToCartPanel`; `emailVerificationGate.test.jsx`. Checked against the code 2026-12-10.


## Phase 13: Session 2026-12-09 — Delivery redesign (spec FR-08-053 to FR-08-078)

Design: spec.md Session 2026-12-09, User Stories 7–8; proposed schema and API in
data-model.md "Delivery redesign". Each slice is meant for its own session. Tests
per slice: backend unit tests for every rule and refusal, MySQL integration test
for migrations and concurrency, Vitest for the pages.

Slice A — zone, fee and checkout

- [x] T093 Migration: `retail_branch_delivery_zones` (seed province per branch), `retail_inner_city_wards`, new `retail_orders` columns (`delivery_window`, `pickup_deadline`, `switched_to_pickup_at`, `cancellation_cause`, `cancelled_at`, `benefit_restoration_state`) and quote-branch method/window (FR-08-053, FR-08-055). Done 2026-12-10: V225 (renumbered from V223 after V223/V224 of 003 landed on develop); `RetailDeliveryZoneMySqlIT` 3/3 on MySQL 8.4 `ppswbs_test` (seed, checks, concurrent save).
- [x] T094 Zone service + `GET`/`PUT /api/v1/manager/retail-delivery-zones/{locationId}`: delegated Manager only, suggestions = `WARD` of the branch province, refuse other types/provinces/unknown codes, version check (FR-08-054). Done 2026-12-10: read-only `AdministrativeDirectoryFacade` added to FE-01 with owner approval; `RetailDeliveryZoneServiceTest` 9/9, `RetailDeliveryZoneMySqlIT` (real HN wards, refusals, stale save).
- [x] T095 [P] Manager page "Vùng giao nội thành" `/manager/retail-delivery-zones` with searchable ward suggestions and route guard (FR-08-054, FR-08-078). Done 2026-12-10: `ManagerDeliveryZonePage.test.jsx` 6/6, `retailRouteAccess.test.jsx`, `navModel.test.js`.
- [x] T096 Checkout: derive `SHOP_DELIVERY`/`GHTK` from the address commune, flat 30,000 VND fee without GHTK call, refuse `GHTK` over 20,000,000 VND goods value, delivery window, VNPay only for delivery, re-derive at acceptance (FR-08-053, FR-08-056 to FR-08-058). Done 2026-12-10: recipient carries the saved `addressId`; `RetailDeliveryCheckoutTest` 22/22, preview/validator tests, `GroupedCheckoutIntegrationTest`, `LocalCheckoutCancellationIntegrationTest`. GHTK `fee.delivery` is ignored (retired per GHTK support, 2026-12-10).
- [x] T097 [P] Checkout page: "Nhận tại cửa hàng"/"Giao hàng", show "Shop giao nội thành — 30.000đ" or "Giao qua GHTK — fee" or "Chỉ nhận tại cửa hàng" with reason, window picker, drop "Nhanh" (`checkout.fast`). Done 2026-12-10: `checkoutDelivery.test.jsx` 4/4.

Slice B — inner-city delivery lifecycle

- [x] T098 Migration + `RetailShipmentStatus`: new statuses, shipper/appointment/counter columns, history reason/attempt/appointment (FR-08-059). Done 2026-12-10: V229 (shipper snapshot, appointment, counters, `receiver_name`, history previous status/action/reason/attempt/appointment, with checks); `RetailShopDeliveryMySqlIT` 2/2 on MySQL 8.4 (columns and checks, two Staff taking at once).
- [x] T099 Staff transitions `PACKED`, `TAKE`, `SCHEDULE`, `RESCHEDULE_CUSTOMER`, `RESCHEDULE_SHOP`, `DEPART`, `DELIVERED`, `FAIL` with window/slot/3-day checks, any Staff of the branch records (actual actor stored, Member sees the Staff in charge), receiver name + order code check, reschedule and attempt counting (FR-08-060 to FR-08-064, FR-08-076). Done 2026-12-10: `StaffShopDeliveryService` by `action` on the existing transitions endpoint, read-only `StaffContactFacade` added to FE-01 (approved by Thinh 2026-12-10) for the shipper phone; `StaffShopDeliveryServiceTest` 11/11, controller test, readyringsales unit 165/165, `ModulithArchitectureTests` 8/8.
- [x] T100 [P] Staff page tabs Chờ nhận giao, Đơn tôi giao and the per-state actions (FR-08-077). Done 2026-12-10: tabs Chờ nhận giao and Đơn tôi giao (count of the actor's own) with the section "Đồng nghiệp đang giao" (Session 2026-12-10); `ShopDeliveryCard` offers the steps of each state (packing Staff or Manager, the rest Staff only), dates and slots bookable for the window, the failure reasons of the state, and the inspection and substitute receiver for "Giao thành công"; `staffShopDelivery.test.jsx` 11/11, retail-order + shared + operatorhome Vitest 225/225. Not yet checked in a browser.
- [x] T101 [P] Member order card delivery facts (FR-08-075) and tab mapping (FR-08-050 note). Done 2026-12-10: `delivery` on the Member order (`RetailOrderQueryService`, history fetch-join, no Staff id or note); `RetailOrderQueryServiceTest` 7/7, `RetailShopDeliveryMySqlIT` 3/3 on MySQL 8.4; card lines `MemberDeliveryLines` and tab mapping (To ship until taken, then Shipping); `orderStages` and `memberOrdersCard` tests.

Slice C — cancellation, refund, stock

- [x] T102 Refund requests: creation per cause with the FR-08-071 amounts, Manager list and `POST .../refunded` with code (FR-08-071, FR-08-072); Manager page `/manager/retail-refunds`. Done 2026-12-11: V230 `retail_refund_requests` with checks; `RetailRefundService` (`request` joins the caller's transaction, once per cause, never 0; list and record by a Manager of the branch, repeat is a no-op, demo code on the sandbox per Session 2026-12-11), `RetailOrder.cancelAfterPayment`, Member `afterSale` facts; `RetailRefundServiceTest` 9/9, `RetailOrderCancelAfterPaymentTest` 2/2, `ManagerRetailRefundControllerTest` 2/2, `RetailOrderQueryServiceTest` 9/9, `RetailRefundMySqlIT` 4/4 on MySQL 8.4. Frontend page "Hoàn tiền bán lẻ" (tabs with counts, code field, ask-again, refunded line), sidebar entry, Member card lines "Lý do hủy", "Hoàn tiền", "Nhận hàng trước"; `managerRefund.test.jsx` 6/6, retail-order + shared + operatorhome Vitest 240/240. No caller creates a request yet (T103 to T107). Not yet checked in a browser.
- [x] T103 Third failure and failed inspection cancel the branch order and move the shipment to `RETURNING` (FR-08-065, FR-08-067). Done 2026-12-11: Staff action `INSPECTION_FAILED` on `OUT_FOR_DELIVERY` with reason `WRONG_ITEM`, `WRONG_SIZE` or `DAMAGED` (not a counted failure); it and the third `FAIL` cancel the paid branch order (stays `PAID`, cause and time, benefit restoration `PENDING`) and request the refund (full payable or goods paid) in the Staff command's transaction; `StaffShopDeliveryServiceTest` 12/12, `RetailShopDeliveryMySqlIT` 4/4 on MySQL 8.4. Staff card button "Đồng kiểm không đạt" with the three reasons; `staffShopDelivery.test.jsx` 13/13. The `RETURNING` shipment has no Staff tab until T104.
- [x] T104 `RECEIVED_BACK` returns stock once; tab Chờ nhận lại hàng (FR-08-073). Done 2026-12-11: Staff action `RECEIVED_BACK` (Staff only) moves a `RETURNING` shop delivery or GHTK shipment to `RETURNED`; `RetailStockReturnService` adds the order's quantities back through the new FE-02 `CatalogueSalesFacade.recordReturnedSale` (receipt action `sale.returned`, one operation per order × size × branch; added by Thinh, approved 2026-12-10, Khương to be informed before commit). `CatalogueReturnedSaleIT` 4/4, `RetailStockReturnMySqlIT` 1/1, `StaffShopDeliveryServiceTest` 13/13, readyringsales unit + `ModulithArchitectureTests` 246/246, `RetailCatalogueMySqlIntegrationTest` 35/35, FE-02 `CatalogueBranchSalesIT` + `CatalogueSalesIT` 23/23. Staff tab "Chờ nhận lại hàng" after "Đã giao GHTK" with "Đã nhận lại hàng", asked again, on shop and GHTK cards; Vitest 244/244. Not counted in the Staff "Việc cần làm" badge (operatorhome owner to decide).
- [x] T105 Pickup deadline on ready-for-pickup and the 72-hour cancel job with stock return and refund request (FR-08-069). Done 2026-12-11: "Đã chuẩn bị xong" sets `pickup_deadline` = ready + 72 h once for a paid non-cash pickup (older ready orders keep none); `RetailPickupDeadlineJob` (every 60 s, `retail.pickup-deadline.enabled`, also on the local profile since it needs no gateway) and `RetailPickupDeadlineService` lock the order, cancel it (`PICKUP_NOT_COLLECTED`), request the goods-only refund and return the stock in one transaction; preparation and handover refuse a cancelled order. `RetailPickupDeadlineTest` 4/4, fulfilment pickup tests 9/9, `RetailStockReturnMySqlIT` 2/2 on MySQL 8.4. Staff counter shows "Nhận hàng trước …" and moves a lapsed order to Hoàn thành as "Đã hủy" with its reason; Member card line from T102; `staffPickupDeadline.test.jsx` 3/3, Vitest 247 (4 timeouts in the full run pass alone, 21/21). The switched order (T106) gets its deadline in T106.
- [x] T106 Member switch to pickup with fee-refund rule (FR-08-068). Done 2026-12-11: `POST /api/v1/ready-ring-orders/{orderId}/pickup-switches` (verified Member who placed the checkout) while the delivery is PREPARING or READY_FOR_CARRIER, or a shop delivery not yet handed over; `RetailPickupSwitchService` locks the shipment, records SWITCH_TO_PICKUP, sets `switched_to_pickup_at`, and requests the fee refund (`SWITCHED_TO_PICKUP`) unless the shop already made an attempt; a packed order is ready at once and gets its 72-hour deadline, an unpacked one waits for "Đã chuẩn bị xong"; a repeat is a no-op, a later status gives `RETAIL_SWITCH_NOT_ALLOWED`. The branch counter lists switched orders. `RetailPickupSwitchServiceTest` 5/5, `RetailShopDeliveryMySqlIT` 5/5 on MySQL 8.4. Member card button "Chuyển sang nhận tại cửa hàng" with ask-again (fee refund, no refund, or free), the order then shows as a store pickup with its deadline and refund line; `memberOrdersCard` + `orderStages` + `retailI18n` 23/23, retail-order + shared + operatorhome Vitest 250/250. Not yet checked in a browser.
- [x] T107 Carrier portal actions `CARRIER_RETURNED`, `INSPECTION_FAILED` (FR-08-070). Done 2026-12-11: GHTK `HANDED_TO_CARRIER` → `RETURNING` (`RetailShipment.carrierReturn`, history action = the partner's action); `CarrierShipmentService` cancels the paid branch order in the same transaction and requests the refund (goods-only for `CARRIER_RETURNED`, full for `INSPECTION_FAILED`); `IN_TRANSIT` and every other status are refused; the goods go back on sale only with Staff "Đã nhận lại hàng" (T104). `CarrierShipmentServiceTest` 7/7, readyringsales unit + Modulith 258/258, `RetailStockReturnMySqlIT` 3/3 (partner collects, returns, Staff receives back), `RetailShopDeliveryMySqlIT` 5/5, `RetailRefundMySqlIT` 4/4 on MySQL 8.4. Partner portal: "Hoàn về shop" and "Đồng kiểm không đạt" on a collected ready-ring parcel (not on custom-order `CUST_SHIP_` parcels), each asked again; new tabs "Trả hàng" (`RETURNING`, `RETURNED`) and "Đã hủy" (`SWITCHED_TO_PICKUP`, which T106 had left in "Đã tiếp nhận"); `carrier.test.jsx` 10/10, retail-order + shared + operatorhome + accountmanagement Vitest 409/409. Not yet checked in a browser. *(Superseded 2026-12-12 by T127: the portal actions and `RetailShipment.carrierReturn` are removed; a GHTK return comes from GHTK, T117.)*

Slice D — withdrawn

- [x] T108 **Withdrawn** (Thinh, 2026-12-09): no third-attempt fee; the 30,000 VND covers all three attempts (FR-08-066).

Cross-feature and documents

- [x] T109 Connect the FE-06 outcomes for paid branch orders (FR-08-074, FE-06 T144/D-016). Done 2026-12-12: every checkout (VNPay and zero-total too) is accepted with one FE-06 part per branch order and takes its discount share from it; a single payment only settles when the checkout has parts (older checkouts still earn at payment), cash still earns at collection; a delivered or picked-up order is marked `benefit_earn_state = PENDING` (V234) and `RetailBenefitOutcomeService` sends `RETAIL_BRANCH_COMPLETED`, a cancelled paid order sends `RETAIL_BRANCH_CANCELLED_AFTER_PAYMENT` (or `RETAIL_CANCELLED_AFTER_PAYMENT` for an older one-order checkout; older multi-order checkouts stay `PENDING`), each in its own transaction after the change committed, `DONE` on success; `RetailBenefitOutcomeJob` (every 15 s, `retail.benefit-outcomes.*`) sends and retries pending ones. Earned points are never taken back. `RetailBenefitOutcomeServiceTest` 10/10, `RetailBenefitOutcomeMySqlIT` 2/2 (pickup earns once; cancellation gives 100 points and the voucher back), `RetailCatalogueMySqlIntegrationTest` 35/35 (payment now leaves earn `PENDING`), `RetailMigrationMySqlIT` (V234 check).
- [x] T110 FE-10: exclude cancelled paid branch orders from revenue and show refunds (FR-08-078). Done 2026-12-12: the reporting adapters (`JdbcReportingSourceAdapter`, `JdbcReportingTrendAdapter`, `JdbcReportingTopSellerAdapter`) add `cancelled_at IS NULL` to revenue, paid count, revenue trend and best sellers, and count such orders as cancelled in the outcome trend; the report adds `retailRefundAmount`/`retailRefundCount` (refund requests created in the period) and the retail revenue card hint names them (five KPI cards kept, FE-10 Session 2026-12-12). `ExecutiveReportServiceTest` 7/7, reporting unit + API 34/34, `RetailRefundMySqlIT` 5/5 (new difference test on MySQL), `ExecutiveReportReadOnlyMySqlTest` 1/1, Vitest manager-dashboard 55/55.
- [x] T111 Update contracts/retail-order-and-fulfillment.openapi.yaml with the endpoints of data-model.md once Slices A–D settle them. Done 2026-12-12: pickup switches, delivery zones (GET/PUT, `outdatedWardCount`), Manager refunds (list, `refunded`), shipping quote `method`/`reason`, `BranchOrderCheckoutInput` as built (`method`, `shippingQuoteId`, `recipient`, `deliveryWindow`), `afterSale` on the Member order, Staff actions `INSPECTION_FAILED`/`RECEIVED_BACK`, carrier `CARRIER_RETURNED`/`INSPECTION_FAILED`. YAML parses, 29 paths, every `$ref` resolves.
- [ ] T112 Synchronize Report 3 (delivery use cases and business rules) and the route-access matrix with Session 2026-12-09.
- [x] T113 Decided (Thinh, 2026-12-09): the Member always sees the Staff in charge and any Staff of the branch may record the steps (FR-08-060); handover to another person who gives the order code (FR-08-064); no third-attempt fee (FR-08-066).

## Phase 14: Session 2026-12-11 — Live GHTK shipments (spec FR-08-079 to FR-08-086) (`APPROVED FOR IMPLEMENTATION T114–T123 — Tech Lead: Phan Sơn`)

Approved 2026-12-11 (approval.md). Design: spec.md Session
2026-12-11 (live GHTK shipments), data-model.md "Live GHTK on retail_shipments",
contracts/ghtk-integration.md "Session 2026-12-11". When approved, T006 and T045
are replaced by this phase for staging; production gates stay with T006.

- [x] T114 V231: live GHTK columns, checks and index on `retail_shipments`; entity fields; history actions (data-model.md). Done 2026-12-11: `V231__retail_shipments_live_ghtk.sql` (carrier_mode, partner order id and label unique, creation round/state/error, status/reason/times, fee, estimates; checks `chk_retail_shipments_carrier_mode`, `_ghtk_creation`, `_ghtk_label`, `_ghtk_only`; index `idx_retail_shipments_ghtk_sync`); `RetailShipment` fields and history actions GHTK_CREATED, GHTK_STATUS, GHTK_CANCELLED. Applied in the MySQL ITs (48/48); the IT checks that `chk_retail_shipments_ghtk_only` refuses GHTK fields on a simulated row.
- [x] T115 GHTK shipment client: create, read by label or partner id, cancel; configuration of FR-08-086; safe error mapping (ORDER_ID_EXIST, refusal with message, timeout/5xx as unknown, 401/403); tests against a stub HTTP server. Done 2026-12-11: `GhtkShipmentGateway` + `RestClientGhtkShipmentGateway` (create ver 1.5, `v2/{label}`, `v2/partner_id:{id}`, cancel; ORDER_ID_EXIST → adopt `ghtk_label`; 4xx with message → Refused; timeout/5xx/IO → Unknown; 401/403 → unavailable), `GhtkShipmentProperties` (`ghtk.shipment.*`). A refusal naming the district is sent once more with the two-level address (Session 2026-11-14 rule; staging refuses the old pickup district next to a post-merger ward). `RestClientGhtkShipmentGatewayTest` 12/12 on a stub HTTP server.
- [x] T116 Creation at "Đã chuẩn bị xong" with retry and adoption (FR-08-079, FR-08-080); refusal when live config is incomplete. Done 2026-12-11: `GhtkShipmentService.createAtPacking` from `StaffShopDeliveryService` (PACKED) and `StaffRetailShipmentService.transition` (older nextStatus); partner id `<branch order id>-<round>`; UNKNOWN looks the partner id up first; incomplete config → 503 without a change; refusal keeps PREPARING with creation FAILED and GHTK's message. `GhtkShipmentServiceTest`, `StaffRetailShipmentServiceTest` (`packingByNextStatusGoesToGhtkWhenLive`), `RetailStockReturnMySqlIT.aLiveGhtkOrderIsCreatedAtPackingAndFollowsGhtksStatus`.
- [x] T117 Status mapping and its effects (FR-08-082): forward-only moves with the steps in between, history entries, return → cancel + goods-only refund. Done 2026-12-11: mapping of FR-08-082 in `GhtkShipmentService.apply` (forward-only by rank, the steps in between recorded, informational codes stored only, ignored codes skipped); 5/6 delivers and completes the branch order; 11/20/21 → RETURNING through `carrierReturn` (cancel + goods-only CARRIER_RETURNED refund, T107). `GhtkShipmentServiceTest` 14/14 (all on the fake gateway).
- [x] T118 GHTK webhook endpoint with secret check and re-read (FR-08-083); security config for the unauthenticated path. Done 2026-12-11: `GhtkWebhookController` `POST /api/v1/integrations/ghtk/shipment-updates?hash=` (secret compared in constant time, 401 otherwise; form or JSON; re-reads by label; always 200 after the check; errors logged by class only); permitAll in `SecurityConfiguration` for that POST only. `GhtkWebhookControllerTest` 4/4.
- [x] T119 Status job (FR-08-084). Done 2026-12-11: `GhtkShipmentSyncJob` (`ghtk.shipment.sync-delay-ms`, default 5 minutes; off with `ghtk.shipment.sync-enabled=false`; skips without live config; 100 shipments per run via `findLiveGhtkToRead`).
- [x] T120 Switch to pickup on a live shipment with GHTK cancel and status check; GHTK's own cancellation back to PREPARING (FR-08-081). Done 2026-12-11: `RetailPickupSwitchService` calls `GhtkShipmentService.releaseForSwitch` first (cancel at GHTK, then the switch only when GHTK reads -1, otherwise refused); GHTK's own -1 at READY_FOR_CARRIER returns the shipment to PREPARING with the next creation round (GHTK_CANCELLED). `GhtkShipmentServiceTest`.
- [x] T121 Screens: read-only live shipments in the partner portal and 409 `RETAIL_CARRIER_LIVE`; Staff card GHTK facts and creation error; Member tracking label and estimated delivery (FR-08-085). Done 2026-12-11: `CarrierShipmentService` refuses steps on a live shipment with 409 `RETAIL_CARRIER_LIVE` and shows the label; `CarrierPages.jsx` shows `carrier.liveHint` without buttons; Staff card (`StaffRetailOrdersPage.jsx`) shows GHTK label, status in GHTK's words (`ghtkStatus`), read time, estimate, FAILED/UNKNOWN hints and `staff.ghtk.notCreated`; Member `MemberDeliveryLines` shows label and estimated delivery. `CarrierShipmentServiceTest` 8/8, `liveGhtk.test.jsx` 5/5, Vitest retail-order + shared + operatorhome + accountmanagement 414/414. Copy is derived (ERROR-LOG) and waits for confirmation; not checked in a browser yet. *(Session 2026-12-12, T127: retail shipments left the portal; the read-only card and the 409 are removed.)*
- [ ] T122 Staging run: create from the app, change status with GHTK's "Test" button, webhook through a public tunnel and the job without it; record evidence in test-results; document the new variables in .env.example and the run guide. Partly done 2026-12-11: `GhtkStagingSmokeTest` (opt-in `GHTK_STAGING_SMOKE=true`, staging only) passed on GHTK staging: create, read by label and partner id, duplicate → existing label, cancel → -1; variables in `ppswbs_backend/.env.example`; steps in quickstart.md "Live GHTK shipments on staging"; results in verification.md 2026-12-11. App flow with the job passed 2026-12-11 (ML261211CBE71ABC: UNKNOWN → adopted, GHTK 3 → HANDED_TO_CARRIER, GHTK 5 → DELIVERED; verification.md). Fixes from that run: 15-second create/cancel timeout, fee and dates of an adopted order, no simulated number on the Staff card while live GHTK has not created the order. Still open: the webhook through a tunnel; pre-merger wards are refused by GHTK creation (BE-DESIGN-0005).
- [x] T124 Post-merger directory readiness for inner-city wards (FR-08-087, approved 2026-12-12 — Tech Lead: Phan Sơn). Done 2026-12-12: `RetailDeliveryZoneService.isInnerCity` matches only wards saved under `activeDirectoryVersion()`; the zone view lists only active-version wards and returns `outdatedWardCount`; `ManagerDeliveryZonePage` shows `zone.outdated` and `zone.provinceMissing` (derived copy, ERROR-LOG). `RetailDeliveryZoneServiceTest` 12/12, `RetailDeliveryZoneMySqlIT` 3/3, `RetailDeliveryCheckoutTest` 22/22, Vitest retail-order 147/147. The zone endpoints are not in the OpenAPI yet (T111). After Sơn's V228 (VN-2026-V2, GSO province codes), V232 moves the branch provinces from 'HN'/'DN' to '01'/'48'. FE-08 migrations were renumbered V229–V231 (were V226–V228, never pushed) because develop already had V226–V228. After the merge (2026-12-12): `RetailDeliveryZoneMySqlIT` 3/3 on the VN-2026-V2 codes (adds the outdated-ward check), `RetailShopDeliveryMySqlIT` 5/5, `RetailRefundMySqlIT` 4/4, `RetailStockReturnMySqlIT` 4/4; Vitest retail-order + shared + accountmanagement 395/395. What the new directory needs from Sơn: son-handoff-address-vnpay.md section 3.
- [x] T125 Staff shop-delivery screen fixes from the 2026-12-12 run. Done 2026-12-12: an open card reads its details again after a step (`refreshDetail` in `StaffRetailOrdersPage.jsx`; it stayed on "Đang tải…" before); "Giao thành công" has no "Người nhận thay" choice (FR-08-064 change approved 2026-12-12 — Tech Lead: Phan Sơn); checkout returns to "Địa chỉ của tôi" after saving an address, with the saved one marked; the history shows the Staff's name instead of "STAFF#id" (`StaffRetailShipmentService.withNames`, stored label kept); "Lần giao n/3" became "Đang giao lần n/3"; the Member details of a delivered or cancelled shop delivery keep "Người giao" (`orders.shipper`, change approved with FR-08-064). `staffShopDelivery.test.jsx` 16/16, `checkoutDelivery.test.jsx` 5/5, Vitest retail-order 149/149.
- [x] T123 OpenAPI for the webhook, the 409 and the new view fields (with T111). Done 2026-12-11 (T111 itself still open): webhook path `/integrations/ghtk/shipment-updates` with `hash`, form or JSON; 409 `RETAIL_CARRIER_LIVE`; 503 on Staff packing; `CarrierShipment.live`, `GhtkShipmentFacts` on the Staff summary and view, `MemberDeliveryFacts.trackingNumber`/`estimatedDelivery`. YAML parses and every `$ref` resolves (snakeyaml check).
- [x] T126 Unblock GHTK webhook through `IdentityGateFilter` and verify through full `SecurityFilterChain` (FR-08-083; Step 1 fix). By agreement/implementation of FE-01 owner (Phan Sơn) or delegated to Thinh upon Sơn's approval: bypass `/api/v1/integrations/ghtk/shipment-updates` in `IdentityGateFilter.shouldNotFilter`, and add a `MockMvc` + `springSecurity()` filter-chain test proving unauthenticated `POST /api/v1/integrations/ghtk/shipment-updates` (without Bearer token) reaches `GhtkWebhookController` (401 on missing/wrong `hash`, 200 on matching `hash`) instead of failing with `401 MISSING_BEARER_TOKEN`. (Long-term structural sync is tracked in FE-001 `T139`–`T142`.) Unblocks `T122` webhook run through tunnel. Done 2026-12-12 by Phan Sơn (FE-01, `36a28fe8`): instead of a filter bypass, `IntegrationSecurityConfiguration` adds a separate chain for `POST /api/v1/integrations/ghtk/shipment-updates` (and the VNPay IPN) without `IdentityGateFilter`, CORS or CSRF; public routes moved to `PublicEndpointPolicy`. Checked by FE-08 after the pull: `SecurityFilterChainSyncIT` 5/5 (GHTK callback reaches the controller without a bearer: 200 with the right `hash`, 401 otherwise), `IdentityGateFilterTest` 12/12, `GhtkWebhookControllerTest` 4/4, `ModulithArchitectureTests` 9/9. T122 can now use the webhook through a tunnel.
- [x] T127 Retail GHTK orders leave the simulated partner portal (spec Session 2026-12-12; FR-08-070, FR-08-085, FR-08-086 amended). Done 2026-12-12: `GhtkShipmentService.handles` is true for every GHTK shipment and `createAtPacking` answers 503 `RETAIL_INTEGRATION_UNAVAILABLE` when `GHTK_SHIPMENT_ENABLED` is off (after the lookup of an `UNKNOWN` creation) or GHTK is not configured; `StaffRetailShipmentService` and `StaffShopDeliveryService` have no simulated packing and refuse courier steps with "Bước này do GHTK cập nhật."; `CarrierShipmentService` lists and moves only custom-order shipments (`CustomShipmentCarrierPort`; since spec 004 v2.3 these are the GHTK ones created before 2026-12-12), a retail id answers 404; removed `RetailShipment.carrierReturn` and `RetailShipmentRepository.findCarrierShipments`; `CarrierPages.jsx` drops the return buttons, the live hint and the "Trả hàng"/"Đã hủy" tabs; OpenAPI and APIs.md updated. Tests: `CarrierShipmentServiceTest` 6, `GhtkShipmentServiceTest` 15, `StaffRetailShipmentServiceTest` 14, `StaffShopDeliveryServiceTest` 13, `RetailStockReturnMySqlIT` 4 (`aRetailGhtkOrderHasNoSimulatedPortalAndWaitsForGhtk` replaces the portal return test), `CustomOrderIntegrationTest` 13 (FE-07 portal unchanged); Vitest `carrier.test.jsx` 8, `liveGhtk.test.jsx` 5.
- [x] T128 Switch to pickup fixes from the 2026-12-14 ST_RO_10 run (spec Session 2026-12-14; FR-08-068, FR-08-081 amended). Done 2026-12-14: `PickupOperationsService` lets Staff hand over an order that is already ready (`readyConfirmed`) without a "Đã chuẩn bị xong" record, so a packed delivery order switched to pickup (`ML26121478C700A4`, `ML261214801DBAC9`) is no longer stuck with 409; preparing it again stays refused. `GhtkShipmentService.releaseForSwitch` reads GHTK's status up to `ghtk.shipment.switch-cancel-reads` (4) times, `switch-cancel-wait-ms` (1000) apart, while it is 1, 2, 7, 8, 12 or unreadable, and then answers 409 `RETAIL_SWITCH_PENDING` ("GHTK chưa xác nhận huỷ đơn. Vui lòng thử lại sau ít phút."); only a status after pickup answers `RETAIL_SWITCH_NOT_ALLOWED`. Message added in `messages.js` (vi/en); OpenAPI 409 updated. Tests: `RetailShopDeliveryMySqlIT#aPackedOrderSwitchedToPickupIsHandedOverWithoutPreparingAgain` (6/6), `GhtkShipmentServiceTest` 17/17 (two new), `RetailPickupSwitchServiceTest`, `PickupOperationsControllerTest`, `PickupCounterCashTest`, `PickupPreparationAuthorizationTest`, `RetailCatalogueMySqlIntegrationTest` 35/35; Vitest `memberOrdersCard.test.jsx` 17/17.
- [x] T129 Review fixes 2026-12-14 for the switch to pickup (spec Session 2026-12-14; FR-08-081). Done 2026-12-14: `releaseForSwitch` reads GHTK first and refuses `RETAIL_SWITCH_NOT_ALLOWED` without a cancel when GHTK already has the parcel; when the cancel is not shown yet it records `SWITCH_REQUESTED` (`RetailShipment.switchCancelRequested`) and throws `RetailSwitchPendingException` with `noRollbackFor` on both transactions; `GhtkShipmentService.apply` finishes that switch on GHTK's -1 (`SWITCHED_TO_PICKUP`, ready for pickup, `SWITCHED_TO_PICKUP` refund) instead of `ghtkCancelled`. Staff card shows "GHTK đã huỷ đơn. Bấm “Đã chuẩn bị xong” để gửi lại cho GHTK." for a cancel the shop did not ask for (`staff.ghtk.cancelled`). Tests: `GhtkShipmentServiceTest` (3 new), Vitest `liveGhtk.test.jsx` (1 new).
- [x] T130 Second review fixes 2026-12-14 (spec Session 2026-12-14; FR-08-072, FR-08-081). Done 2026-12-14: `GhtkShipmentService.releaseForSwitch` looks a GHTK order up by partner order id when the shipment has no label, so an order the status job marked failed but GHTK showed later is cancelled on a switch; `RetailCheckoutQuotePreviewService` answers `RETAIL_DELIVERY_METHOD_CHANGED` for a shop-delivery window on an address now outside the zone; `StaffRetailOrdersPage` reads every page of each open shipment state (at most 20 × 50), the newest 50 only for `DELIVERED`/`RETURNED`; OpenAPI `/manager/retail-refunds/{refundId}/refunded` says a repeated confirmation is a 200 no-op. Spec copy of `RETAIL_SWITCH_PENDING` aligned with the shipped message. Tests: `GhtkShipmentServiceTest#aSwitchCancelsAnOrderGhtkShowedOnlyAfterTheJobMarkedItFailed`, `RetailDeliveryCheckoutTest#shopDeliveryWindowForAnOutOfZoneAddressMeansTheZoneChanged`, Vitest `staffShopDelivery.test.jsx` 17/17 (one new).
- [x] T131 GHTK status on both sides and refund list order 2026-12-19 (spec Session 2026-12-19; FR-08-072, FR-08-085). Done 2026-12-19: `RetailRefundService.list` sorts pending refunds newest first; `MemberDeliveryFacts` adds `ghtkStatusCode` and `ghtkStatusAt` for a live GHTK order; the Member card shows "Trạng thái GHTK" in plain words (`ghtk.member.*`); the Staff card line under a parcel says what GHTK reports, 7/8/9/10 as a warning; `useAutoRefresh` reads the Staff and Member orders pages every 30 s while visible and on focus. Tests: `RetailRefundServiceTest`, `RetailOrderQueryServiceTest`, `liveGhtk.test.jsx`.

## Phase 15: Session 2026-12-19 — Proof photos on shop delivery (spec FR-08-088 to FR-08-094) (`APPROVED FOR IMPLEMENTATION T132 — Tech Lead: Phan Sơn`)

Design: spec.md Session 2026-12-19 (proof photos), data-model.md "Proof photos"
(V240), OpenAPI `/staff/retail-shipments/{shipmentId}/proof-photos`,
`/members/me/ready-ring-orders/{orderId}/proof-photos` and `proofPhotoIds`.

- [x] T132 Proof photos on shop delivery (FR-08-088 to FR-08-094), in this order:
  1. V240 `retail_shipment_proof_photos` with its checks and unique keys; entity and repository; MySQL IT for the table.
  2. Upload endpoint (Staff of the branch, shop delivery in SCHEDULING/SCHEDULED/OUT_FOR_DELIVERY, `Idempotency-Key`, `SharedMediaFacade.upload`, error mapping); controller and service tests.
  3. `proofPhotoIds` on the transitions: counts per action, refusals, `attachOwned` and rows in the step's transaction, rollback on any failure; `StaffShopDeliveryServiceTest` and a MySQL IT (step and photos saved together, a foreign or reused photo rolls back the step).
  4. Read endpoints for Staff/Manager and the Member with the 404 rule and `Cache-Control: private, no-store`; `proofPhotoCount` on history entries and `MemberDeliveryFacts`; access tests.
  5. `ShopDeliveryCard`: picker with hints per step and reason, shrink to 1600 px, upload on selection with progress/retry/remove, confirm gated by the count; Vitest.
  6. Photos with the overlay in the Staff history (Staff and Manager) and in the Member order details; Vitest.
  7. OpenAPI recheck against the DTOs, `ModulithArchitectureTests`, readyringsales unit tests and the retail-order Vitest folder.

  Done 2026-12-20 (not committed; not checked in a browser yet; derived copy in ERROR-LOG FE-COPY 2026-12-20 waits for Thinh):
  V240 `retail_shipment_proof_photos` (unique step+position and media, position 1–3, FKs to shipment and history);
  `RetailProofPhotoService` (upload through `SharedMediaFacade.upload` with 400/403/404/409/413/503 codes,
  `requireCount`, `attach` with `attachOwned` in the step transaction, Staff/Manager/Member reads with the 404 rule);
  `StaffShopDeliveryService` checks the count before any change and attaches after the step row;
  `StaffRetailShipmentController` POST/GET `proof-photos` and `content`, `RetailOrderQueryController` Member reads,
  `Cache-Control: no-store, private`; `proofPhotoCount` on history entries and `MemberDeliveryFacts`.
  Frontend: `ProofPhotos.jsx` (picker, upload on choice with its own `Idempotency-Key`, retry with the same key,
  remove, gallery with the overlay), `shrinkProofPhoto.js` (1600 px JPEG), `ShopDeliveryCard` and `MemberOrdersPage`.
  Tests: `RetailProofPhotoServiceTest` 10/10, `StaffShopDeliveryServiceTest` 19/19, `StaffRetailShipmentControllerTest`
  13/13, `RetailOrderQueryControllerTest` 3/3, `StaffRetailShipmentServiceTest` 14/14, `RetailOrderQueryServiceTest`
  10/10; MySQL `RetailMigrationMySqlIT` 3/3, `RetailShopDeliveryMySqlIT` 9/9 (V240 constraints, step and photos saved
  together and shown to the owner, a foreign or reused photo rolls the step back), `RetailStockReturnMySqlIT` 4/4;
  all readyringsales tests 364 run, 0 failures (1 skipped: opt-in `GhtkStagingSmokeTest`);
  `ModulithArchitectureTests` 9/9; Vitest `proofPhotos.test.jsx` 10/10, `staffShopDelivery.test.jsx` 17/17
  (DELIVERED and INSPECTION_FAILED now upload their photos), retail-order + shared 248/248. OpenAPI: schemas
  `ProofPhotoUploadResult`, `ProofPhoto`, `ProofPhotoList`, `proofPhotoIds`, `proofPhotoCount` and every
  `RETAIL_PROOF_PHOTO*` code match the DTOs and the handler; YAML parses and every `$ref` resolves.
  Review fixes 2026-12-20:
  - the picker holds at most 3 photos even when a second choice comes while photos are still being shrunk;
  - photos sent with a `nextStatus` step get 409 `RETAIL_PROOF_PHOTOS_NOT_ALLOWED` instead of being dropped;
  - a closed form stops shrinking and uploading;
  - a failed photo list shows one notice;
  - an image without a type is sent as `application/octet-stream`.

  FR-08-093 amended 2026-12-20 (accepted by Phan Sơn): the overlay names the step ("Giao thành công lúc",
  "Đồng kiểm không đạt lúc", "Giao không thành công lúc"), and a Staff without a name is stored as `#<id>`.
  Copy reworded so it reads less ambiguously (ERROR-LOG FE-COPY 2026-12-20).
  Tests after these changes: `RetailProofPhotoServiceTest` 11/11, `StaffRetailShipmentControllerTest` 13/13,
  Vitest retail-order + shared 248/248.

  Browser trial 2026-12-20 on dev data (VNPay does not confirm a local payment, so a delivered shop order
  was set back to `OUT_FOR_DELIVERY` with a `DEV_RESET` history row). Changes after the trial:
  - a photo opens in its own viewer (×, Escape, a click outside, ‹ › between the photos of a step) with a
    larger caption, instead of growing in the history;
  - FR-08-088 amended (Thinh): a first or second failure takes no photo; only the third, which sends the
    goods back, needs 1–3 (`RetailShipment.nextFailureReturns`, `proofMinimum`).

  Tests: `StaffShopDeliveryServiceTest` 19/19, `RetailProofPhotoServiceTest` 11/11,
  `StaffRetailShipmentControllerTest` 13/13, MySQL `RetailShopDeliveryMySqlIT` 9/9, `RetailStockReturnMySqlIT`
  4/4 and `RetailRefundMySqlIT` 6/6; Vitest retail-order + shared 249/249.
  Then: "Xem ảnh giao hàng" beside the delivered line of the Member card opens the "Giao thành công" photos
  (`MemberDeliveryPhotosLink`); a click in the viewer no longer folds the Staff card behind it. Vitest 250/250.

## Phase 16: Session 2026-12-20 — Order journey for the Member (spec FR-08-095) (`APPROVED FOR IMPLEMENTATION T133 — Tech Lead: Phan Sơn`)

Design: spec.md Session 2026-12-20 (order journey), data-model.md "Pickup ready time" (V241), OpenAPI `journey` on
`RetailOrderHistoryView` and `MemberJourneyStep`.

- [x] T133 "Hành trình đơn hàng" in the Member's order details, for pickup, GHTK and shop delivery orders (FR-08-095):
  - Backend: `V241__retail_order_pickup_ready_at.sql` (column + backfill from the `PREPARED` evidence, else the switch
    time); `RetailOrder.markPickupReady(at)` keeps the first ready time, called by `RetailPickupOrderFacadeImpl.markPrepared`
    and the switch of a packed parcel; `MemberJourneyStep` DTO; `MemberOrderJourney` builds the steps (order, checkout,
    shipment history, switch, ready, pickup, cancellation, refunds), newest first, without Staff or GHTK reason codes;
    `RetailOrderQueryService` reads the shipment and the refunds once for the delivery facts, the after-sale facts and
    the journey; `RetailOrderHistoryView.journey` (older constructors give an empty journey).
  - Frontend: `ui/orders/OrderJourney.jsx` in the details of `MemberOrdersPage` (newest highlighted, failures in red,
    "Xem ảnh giao hàng" on the delivered step of a shop delivery with photos, unknown kinds hidden); `journey.*` copy
    in vi and en; `.order-journey` styles.
  - Tests: `MemberOrderJourneyTest` 6/6, `RetailOrderQueryServiceTest` 12/12; all `readyringsales` and `fulfilment`
    tests with MySQL 418 run, 0 failures, 1 skipped (opt-in GHTK), V241 applied on `ppswbs_test`; Vitest
    `orderJourney.test.jsx` 4/4, retail-order + shared 254/254. OpenAPI parses with every `$ref` resolved.
  - Open: Thinh to confirm the copy (ERROR-LOG FE-COPY 2026-12-20); browser trial on the dev data.

## Phase 17: Session 2026-12-21 — Branch inner-city delivery fee (spec FR-08-096) (`APPROVED FOR IMPLEMENTATION T134 — Tech Lead: Phan Sơn`)

Design: spec.md Session 2026-12-21 (branch inner-city fee), data-model.md "Branch inner-city fee" (V243, V244), OpenAPI
`DeliveryZoneView` / `SaveDeliveryZoneRequest` fee fields.

- [x] T134 Each branch's Manager sets its inner-city fee on "Vùng giao nội thành" (FR-08-096):
  - Backend: `V243__retail_branch_shop_delivery_fee.sql` (nullable column + CHECK) and
    `V244__retail_branch_shop_delivery_fee_no_maximum.sql` (no upper limit: 0 or more, multiple of 1,000);
    `RetailBranchDeliveryZone.shopDeliveryFee`; `RetailDeliveryZoneService` saves the fee with the wards (refuses
    `RETAIL_ZONE_FEE_INVALID` before any change), returns the fee and the default;
    `RetailDeliveryPolicy.shopDeliveryFee(locationId)` used by the shipping quote and the checkout preview;
    acceptance refuses a changed fee (`RETAIL_DELIVERY_FEE_CHANGED`); custom orders keep the system default
    through `RetailDeliveryZoneLookupAdapter` (unchanged).
  - Frontend: fee field on `ManagerDeliveryZonePage` (checked before sending, saved with the wards); checkout shows
    `RETAIL_DELIVERY_FEE_CHANGED` like the other delivery changes; `zone.*` copy in vi and en.
  - Tests: `RetailDeliveryZoneServiceTest` 15/15, `RetailDeliveryCheckoutTest` 25/25; all `readyringsales` and
    `fulfilment` tests 432 run, 0 failures, 1 skipped (opt-in GHTK), MySQL ITs with the fee migration on `ppswbs_test`,
    `ModulithArchitectureTests` 9/9; Vitest `ManagerDeliveryZonePage.test.jsx` 10/10, retail-order + shared
    259/260 with `memberOrdersCard.test.jsx` passing 17/17 on its own (timeout under load).
  - Open: Thinh to confirm the copy (ERROR-LOG FE-COPY 2026-12-21); browser trial.

## Phase 18: Session 2026-12-21 — "Mua ngay" buys the chosen quantity (spec FR-08-097) (`APPROVED FOR IMPLEMENTATION T135 — Tech Lead: Phan Sơn`)

Design: spec.md Session 2026-12-21 ("Mua ngay" buys the chosen quantity), OpenAPI `BuyNowQuantity` on
`ShippingQuoteRequest`, `BenefitPreviewRequest` and `CreateGroupedCheckoutRequest`. No migration.

- [x] T135 "Mua ngay" checks out exactly the chosen quantity (FR-08-097):
  - Backend: `buyNowQuantity` (1 to 99) on the three requests; `RetailCartSelection.select(cart, ids, buyNowQuantity)`
    gives the one line with that quantity (`CartLine.forBuyNow`, a copy that is never saved) to the shipping quote,
    the preview (stock check and quote items) and the local checkout; `RetailCheckoutQuoteValidator` accepts a
    buy-now quote whose line is still in the cart with any quantity; after acceptance
    `RetailCartSelection.removeBought` / `removeCheckedOut` take the bought quantity off the line and remove an
    empty line.
  - Frontend: `AddToCartPanel` (FE-02, change agreed with its owners) reads the cart and adds the size only when it is
    not there, then opens checkout with `buyNowQuantity`; `MemberCheckoutPage` shows and sends that quantity
    (preview, shipping quote, voucher checks, order).
  - Tests: `RetailCartSelectionTest` 10/10, `RetailCheckoutQuoteValidatorTest` 8/8, `RetailDeliveryCheckoutTest`
    27/27; Vitest `checkoutDelivery.test.jsx`, `checkoutPayment.test.jsx` and product-management
    `screens.test.jsx` 83/83.
  - Open: browser trial (3 in the cart, "Mua ngay" 1 → checkout 1, cart keeps 2).

## Phase 19: Session 2026-12-22 — No departure before the appointment (spec FR-08-063) (`APPROVED FOR IMPLEMENTATION T136 — Tech Lead: Phan Sơn`)

Design: spec.md Session 2026-12-22 (no departure before the appointment), as the custom-order shop delivery
(FE-04, 86c9bbd9). No migration, no API change (a new refusal code `RETAIL_BEFORE_APPOINTMENT`).

- [x] T136 "Bắt đầu giao" and "Giao thành công" wait for the appointment date and slot start (FR-08-063):
  - Backend: `ShopDeliveryAppointmentRules.requireReached` (Vietnam time, slot start from `RetailDeliverySlot`),
    called by `StaffShopDeliveryService` for `DEPART` and `DELIVERED`; a passed appointment is not refused.
  - Frontend: `appointmentReached` in `ui/shopDelivery.jsx`; `ShopDeliveryCard` disables "Bắt đầu giao" and
    says why, pointing to "Khách dời lịch".
  - Tests: `StaffShopDeliveryServiceTest` 21/21 (new: before the date, before the slot start, after a
    reschedule to today, a missed appointment), `StaffRetailShipmentControllerTest` 13/13; the MySQL ITs
    `RetailShopDeliveryMySqlIT` 9/9 and `RetailStockReturnMySqlIT` 4/4 move the appointment to yesterday before departing;
    Vitest `src/features/retail-order` 172/172.
