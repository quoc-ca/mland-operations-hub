# Tech Lead Approval Record: Retail Order and Fulfillment (FE-008)

**Date created**: 2026-11-30
**Date updated**: 2026-12-11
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
