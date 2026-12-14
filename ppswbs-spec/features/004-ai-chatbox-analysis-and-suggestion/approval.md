# Tech Lead Approval Record: Feature-004 Custom Design Request, Custom Manufacturing & GHTK Fulfillment

**Date created**: 2026-11-29
**Date updated**: 2026-11-30
**Author**: Phan Sơn
**Last updated by**: Phan Sơn

---

## Revision 2026-11-29 (v2) — Atomic Review-Quote Loop, DR→CO on Manager Approval, Formula Estimate, CO Checkout & GHTK Lifecycle

**Decision state:** **APPROVED FOR IMPLEMENTATION of `T001`–`T035`**.  
**Approved by (Tech Lead):** **Phan Sơn**  
**Approval date:** `2026-11-29`  
**Authority / evidence:** Explicit Tech Lead instruction in this specification session (“các tài liệu đang proposed? hãy approve nó tôi cho phép”).

### 1. Approved Artifacts and Paths

| Artifact | Path | Approved Scope |
|---|---|---|
| Feature Specification | `ppswbs-spec/features/004-ai-chatbox-analysis-and-suggestion/spec.md` | Member-only intake (`§1`), actor separation (`§2`), atomic Staff 3 options + Manager reject-to-Staff loop + `DR`→`CO` on approval + formula estimate + Member `"Đang xử lý"` masking (`§2.1`, `§4`), API paths (`§5`), CO checkout/GHTK/VNPay/cancel/24–72h expiry (`§6.1`), Method 1B Staff/Carrier fulfillment & canonical labels (`§6.2`), Scenarios `1–21` (`§9`) |
| Logical Data Model | `ppswbs-spec/features/004-ai-chatbox-analysis-and-suggestion/data-model.md` | `design_requests` (`QUOTE_PENDING`, `estimated_value`, `difficulty_score`), `custom_order_quotes` (`design_request_id NOT NULL`, nullable `custom_order_id` until approval, `quote_validity_hours`, `REJECTED_BY_MANAGER`), `custom_orders` snapshot/cancel columns, `custom_order_shipping_quotes`, `custom_order_payment_context`, `custom_order_shipments`, `custom_order_shipment_status_history` & pre-V206 backfill |
| REST API Contract | `ppswbs-spec/features/004-ai-chatbox-analysis-and-suggestion/contracts/custom-design-order-intake.openapi.yaml` | Atomic `/custom-design-requests/{requestId}/decisions`, Manager-only `/custom-design-requests/{requestId}/quote/approve` & `/reject`, Member `/members/me/custom-orders/*` (`shipping-quote`, `payment`, `cancel`), canonical `/staff/custom-orders/*` operations, removal of `request-new-quote` |
| Implementation Plan | `ppswbs-spec/features/004-ai-chatbox-analysis-and-suggestion/plan.md` | Spring Modulith boundaries (`custommanufacturing → accountmanagement.facade`, `custommanufacturing → readyringsales.facade` incl. `GhtkFeeQuotePort`, `designreview → ringdesignconfiguration.facade`), `V211` Flyway schema extension, React SPA routes & D01–D20 gate resolution |
| Design Pack | `ppswbs-spec/features/004-ai-chatbox-analysis-and-suggestion/design/{architecture,workflows,ui-flow}.md` | Production units (`BookingDesignSnapshotDto`, `GhtkFeeQuotePort/Adapter`, `CustomOrderCheckoutPage`, `Design3dDetailModal` `totalCost` fix, unified `MyCustomOrdersPage`), `WF-01`–`WF-10`, canonical Staff tabs & labels (`Chuẩn bị gia công` → `Hoàn thành`) |
| Research & Quickstart | `ppswbs-spec/features/004-ai-chatbox-analysis-and-suggestion/{research,quickstart}.md` | Decisions `D-01`–`D-06` and validation scenarios `QS-01`–`QS-13` (incl. `QS-04b`) |
| Checklist & Task Breakdown | `ppswbs-spec/features/004-ai-chatbox-analysis-and-suggestion/{checklists/requirements.md,tasks.md}` | Audited `16/16` requirements checklist and dependency-ordered implementation tasks `T001`–`T035` |

### 2. Implementation Conditions & Verification Evidence Required

Approval grants permission for the code and testing personas to execute `T001`–`T035`; it does not assert that code, migrations, or runtime tests are complete yet. Before handoff/release, implementation MUST deliver fresh evidence for:
1. Append-only Flyway `V211__custom_order_checkout_and_shipment_history.sql` passing both fresh empty MySQL (`V1`→`V211`) and upgrade (`V210`→`V211` with pre-V206 legacy backfill) under `spring.jpa.hibernate.ddl-auto=validate`.
2. Backend `./mvnw test` and `./mvnw verify` including Spring Modulith `ApplicationModules.verify()` (verifying zero cycles after `GhtkFeeQuotePort` and `BookingDesignSnapshotDto` extensions).
3. Frontend `npm test` (Vitest) covering role isolation (`STAFF` vs `MANAGER` 403), atomic decision+quote, Manager reject loop, Feature-012 formula estimate + `Design3dDetailModal` non-zero total, unified `DR`+`CO` Member rendering (`"Đang xử lý"` masking), CO checkout GHTK fee/VNPay/cancel/expiry, and canonical post-payment labels.
4. End-to-end verification of `QS-01`–`QS-13` (including `QS-04b`) recorded in Feature-004 & `ppswbs-testing/`.

---

## Revision 2026-11-30 — Member decision-result emails

**Decision state:** **APPROVED FOR IMPLEMENTATION of `T036`–`T038` only**.
**Approved by (Tech Lead):** **Phan Sơn**
**Approval date:** `2026-11-30`
**Authority / evidence:** In this specification session, after review of the corrected 2026-11-30 FE-004/FE-007 email proposal, the Tech Lead Phan Sơn explicitly answered “Có, phê duyệt phạm vi này” to approval of FE-004 `T036`–`T038` and FE-007 `T046`–`T047`.

**Approved revision and paths:** FE-004 `spec.md` §2.1 and §9 scenarios 22–24; `plan.md` §Approved FE-004/FE-007 email extension; `research.md` D-07; `design/architecture.md` §Email extension boundary; `design/workflows.md` WF-11; `tasks.md` T036–T038; `quickstart.md` QS-14–QS-16; and FE-007 `spec.md` FR-035–FR-038, `plan.md` email addendum, `contracts/notification-facade.md` §7, `tasks.md` T046–T047, and `quickstart.md` email scenarios. The approved behavior is exactly three Member decision-result emails, with no payment-deadline reminder. The existing T001–T035 approval remains scoped to its recorded 2026-11-29 revision.

**Implementation conditions:** Complete the FE-007 template seed and safe rendition work before enabling the FE-004 intents. T037 must remove the legacy CO quote-approval routes after T011, leaving the canonical DR approval path. Verify V213 on fresh and upgraded databases, recipient/snapshot/rollback/deduplication behavior, HTML safety, three-attempt general retry and `UNKNOWN_OUTCOME`, authenticated links, and `ApplicationModules.verify()`. This approval authorizes implementation; it does not claim code, migration, SMTP delivery or tests are complete.

---

## Revision 2026-11-30 (v2.1) — Email Verification Gate & Frontend UX Fixes (`T039`–`T042`)

- **Decision state:** **APPROVED FOR IMPLEMENTATION of `T039`–`T042`**.
- **Approved by (Tech Lead):** **Phan Sơn**
- **Approval date:** `2026-11-30`
- **Approved revision and paths:** `spec.md` (§2, §2.1 Legacy Basic AI Support exemption), `plan.md` (§Email Verification Gate & Frontend UX Delta), `design.md` (§Consultation geometry and Smart Auto-Scroll contract, §Frontend and E2E handoff), `design/{ui-flow,workflows}.md`, `contracts/custom-design-order-intake.openapi.yaml`, and `tasks.md` (`Phase 9`, `T039`–`T042`).
- **Approved scope:** enforce `CurrentAccountActor` active `MEMBER` + `emailVerified == true` (`403 EMAIL_NOT_VERIFIED`) on `DesignRequestController` and `MemberCustomOrderController` (`shipping-quote`, `payment`, `cancel`) while keeping `/ai-support` open to Guest and unverified Members; apply `001` auto-recheck + verification-required notification on FE; fix `DesignWorkspacePage.jsx:689` (`common.loading` 3-arg bug); implement full-width `.field`, `Enter`-to-send, post-send `.focus()`, and Smart Auto-Scroll with Google Icons `arrow_downward` (`↓`) jump button in `AiSupportPage.jsx`. Does not assert code or tests are complete yet.

---

## Revision 2026-12-10 (v2.2) — Persistent Reference Image Storage & Clarification Validation (`T043`–`T046`)

- **Decision state:** **APPROVED FOR IMPLEMENTATION of `T043`–`T046`**.
- **Approved by (Tech Lead):** **Phan Sơn**
- **Approval date:** `2026-12-10`
- **Approved revision and paths:** `spec.md` (§1 consent `2026-12-10-v2`, Clarifications 2026-12-10, §7, §9 scenarios 25–27), `data-model.md` (`design_request_images` `V225`, Invariants #1–#2, #9), `contracts/custom-design-order-intake.openapi.yaml` (`reviseCustomDesignRequest` + `CustomDesignRevision` + `GET /design-requests/images/{imageReference}`), `plan.md` (§Persistent Reference Image Storage & Clarification Validation Delta), `design/architecture.md`, `design/workflows.md` (`WF-01`), `quickstart.md` (`QS-17`–`QS-18`), and `tasks.md` (`Phase 10`, `T043`–`T046`).
- **Approved scope:** Replace in-memory `LocalStorageAdapter` (`ConcurrentHashMap`) with `002`/`003.3`-pattern `CloudinaryReferenceImageStorageAdapter` (`type=authenticated`, UUID `public_id`, folder `ppswbs/design-requests`, fail-closed `503`) + explicit `app.design-review.image-storage=cloudinary|local` (default `cloudinary`, no silent local fallback) and `RoutingReferenceImageStorageAdapter` (reads/deletes routed by row `storage_provider`); add `storage_provider`, `provider_asset_id`, `provider_version`, `provider_format` via `V225`; move storage upload/delete outside DB transaction locks with compensation + `afterCommit` hard-delete; stop writing fake `TemporaryImageReference` rows and isolate `DataRetentionCleanupJob`; require `If-Match-Version` + `DesignRequest` row lock on `revise`; allow removing/replacing prior images via `removedImageReferences` during `CLARIFICATION_REQUIRED` (`<= 5` active images) with full MIME/size/`TOO_BLURRY`, `ImageRateLimiter`, and `consentVersion = '2026-12-10-v2'` checks; update `spec.md §1` consent wording for 5-year retention; remove FE `/api/v1/clarification-images/{requestId}`, multipart-to-JSON error fallback, and `localStorage` image caching. Does not modify `productmanagement` or `workshopsettlement` Cloudinary adapters, and does not assert code or tests are complete yet.
