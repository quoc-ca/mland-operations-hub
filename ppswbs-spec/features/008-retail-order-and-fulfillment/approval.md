# Tech Lead Approval Record: Retail Order and Fulfillment (FE-008)

**Date created**: 2026-11-30
**Date updated**: 2026-12-19
**Author**: Phan Sơn
**Last updated by**: Thinh (recording the Tech Lead decision)

---

## Revision 2026-11-30 — Member Email Verification Gate (`T091`–`T092`)

- **Decision state:** **APPROVED FOR IMPLEMENTATION of `T091`–`T092`**.
- **Approved by (Tech Lead):** **Phan Sơn**
- **Approval date:** `2026-11-30`
- **Authority / evidence:** explicit Tech Lead instruction in this specification session (“Approve & cập nhật approval.md + gỡ nhãn DRAFT/PENDING tại đây”).
- **Approved paths & scope:**
  - `ppswbs-spec/features/008-retail-order-and-fulfillment/spec.md` (`FR-08-001` email verification gate)
  - `ppswbs-spec/features/008-retail-order-and-fulfillment/plan.md` (updated 2026-11-30)
  - `ppswbs-spec/features/008-retail-order-and-fulfillment/contracts/retail-order-and-fulfillment.openapi.yaml` (`403 EMAIL_NOT_VERIFIED` on Member retail mutations)
  - `ppswbs-spec/features/008-retail-order-and-fulfillment/tasks.md` (`Phase 12`, `T091`–`T092`)
- **Approved behavior:** enforce `emailVerified == true` (`403` with `code: "EMAIL_NOT_VERIFIED"` from `RetailAuthorization` / `RetailExceptionHandler`, rather than hardcoded `"FORBIDDEN"`) on Member retail cart, shipping-quote, grouped-checkout, payment, and cancellation mutations; keep `/member/cart`, `/member/checkout`, `/member/orders` viewable on FE and block action initiation with the `001` auto-recheck + verification-required notification gate. Does not assert code or tests are complete yet.

## Revision 2026-12-11 — Live GHTK shipments (`T114`–`T123`)

- **Decision state:** **APPROVED FOR IMPLEMENTATION of `T114`–`T123`**.
- **Approved by (Tech Lead):** **Phan Sơn**
- **Approval date:** `2026-12-11`
- **Authority / evidence:** Tech Lead approval of the whole draft, relayed by Thinh in the implementation session on 2026-12-11 ("họ duyệt rồi", confirmed: Phan Sơn, full scope).
- **Approved paths & scope:**
  - `spec.md`: Session 2026-12-11 (live GHTK shipments), FR-08-079 to FR-08-086, the amended FR-08-025 note and the corrected GHTK tag (10, not 11)
  - `data-model.md`: "Live GHTK on `retail_shipments`" (V231)
  - `contracts/ghtk-integration.md`: "Session 2026-12-11 — live shipments"
  - `tasks.md`: Phase 14, `T114`–`T123`
- **Approved behavior:** behind `GHTK_SHIPMENT_ENABLED`, create the GHTK order at Staff "Đã chuẩn bị xong", retry and adopt by partner id, cancel on a switch to pickup, map GHTK statuses forward-only (returns cancel with the goods-only refund), webhook with a URL secret plus status re-read, a 5-minute status job, read-only live shipments in the partner portal, one configured pickup address. Production go-live gates of `T006` stay open. Does not assert code or tests are complete yet.

## Revision 2026-12-19 — Proof photos on shop delivery (`T132`)

- **Decision state:** **APPROVED FOR IMPLEMENTATION of `T132`**.
- **Approved by (Tech Lead):** **Phan Sơn**
- **Approval date:** `2026-12-19`
- **Authority / evidence:** Tech Lead agreement with the decisions listed below, relayed by Thinh in the specification session on 2026-12-19 ("Sơn đã đồng ý"). Phan Sơn agreed to the decisions before the spec text was written. Two further choices were made by Thinh (FE-08 owner) the same day: photos upload as soon as they are chosen, and "Giao không thành công" takes 0–3 optional photos.
- **Approved paths & scope:**
  - `spec.md`: Session 2026-12-19 (proof photos on shop delivery), FR-08-088 to FR-08-094
  - `data-model.md`: "Proof photos (Session 2026-12-19, approved, V240)" and the endpoint rows of that session
  - `contracts/retail-order-and-fulfillment.openapi.yaml`: `/staff/retail-shipments/{shipmentId}/proof-photos[/{photoId}/content]`, `/members/me/ready-ring-orders/{orderId}/proof-photos[/{photoId}/content]`, `proofPhotoIds`, `proofPhotoCount`, `ProofPhoto*` schemas
  - `tasks.md`: Phase 15, `T132`
- **Approved behavior:** Staff choose existing photos for shop delivery steps (no in-app camera, GPS or burned-in text; not for GHTK); "Giao thành công" 1–3, "Đồng kiểm không đạt" 2–3 with hints per reason, at most 3; the browser shrinks each to about 1600 px; storage through `SharedMediaFacade` (`upload`, `attachOwned` in the step's transaction, `open`) without changing `productmanagement`; overlay "order code · Giao vào … · Nhân viên …" from server fields; visible to Staff and the delegated Manager of the branch and to the Member who placed the order; migration `V240` (`V239` is already used by Đạt). Does not assert code or tests are complete yet.
- **Amendment 2026-12-20 (accepted by Phan Sơn, relayed by Thinh):** the overlay names the step instead of
  "Giao vào": "<order code> · Giao thành công lúc / Đồng kiểm không đạt lúc / Giao không thành công lúc <time> ·
  Nhân viên <name>". A Staff without a name is shown as "Nhân viên #<account id>". Scope: FR-08-093, its Q/A
  note, the `ProofPhoto` description in the OpenAPI. No API field or table changes (`action` was already returned).
- **Amendment 2026-12-20 (Thinh, FE-08 owner, after trying it; Phan Sơn to be told):** a first or second "Giao không thành công" takes no photo, its reason is enough; only the third, which sends the goods back to the shop, needs 1 to 3 photos. "Giao thành công" (1–3) and "Đồng kiểm không đạt" (2–3) are unchanged. This replaces Thinh's 2026-12-19 choice of optional photos on every failure. Scope: FR-08-088, FR-08-091, the Q/A note, `proofPhotoIds` in the OpenAPI; no table or API field change.

## Revision 2026-12-20 — Order journey for the Member (`T133`)

- **Decision state:** **APPROVED FOR IMPLEMENTATION of `T133`**.
- **Approved by (Tech Lead):** **Phan Sơn**
- **Approval date:** `2026-12-20`
- **Authority / evidence:** Tech Lead approval relayed by Thinh in the implementation session on 2026-12-20 ("cứ làm đi Sơn duyệt rồi"). Scope chosen by Thinh (FE-08 owner): every retail order, pickup included, shown in the order details.
- **Approved paths & scope:**
  - `spec.md`: Session 2026-12-20 (order journey for the Member), FR-08-095
  - `data-model.md`: "Pickup ready time (Session 2026-12-20, approved, V241)"
  - `contracts/retail-order-and-fulfillment.openapi.yaml`: `journey` on `RetailOrderHistoryView`, `MemberJourneyStep`
  - `tasks.md`: Phase 16, `T133`
- **Approved behavior:** "Hành trình đơn hàng" in the Member's order details, newest first, for pickup, GHTK and shop delivery orders, read from what is already recorded (order and payment times, shipment status history, switch, pickup ready and pickup times, cancellation, refunds); no GHTK history table; migration `V241` adds `retail_orders.pickup_ready_at`; no Staff account, Staff name, internal note or GHTK reason code in a step. Does not assert code or tests are complete yet.
