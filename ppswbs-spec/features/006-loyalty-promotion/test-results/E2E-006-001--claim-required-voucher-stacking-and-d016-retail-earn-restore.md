---
format_version: 2
id: E2E-006-001
feature: 006-loyalty-promotion
test_level: e2e
test_case_type: B
source_ref: spec.md#FR-028,spec.md#FR-035,spec.md#FR-046,spec.md#FR-047
target_url: http://localhost:8080/api/v1/ready-ring-orders
actor_role: Member
browser_tool: browsermcp
health_urls:
  - http://localhost:8080/actuator/health
test_data:
  fixture: loyalty-d016-retail-earn-on-handover-and-claim-stacking
  account_ref: MEMBER_001
  isolation_key: E2E-006-001-20261213
cleanup:
  required: true
  method: restore-loyalty-wallet-or-test-db
---

> **Phạm vi UI WIP:** Tạm bỏ qua kiểm tra badge ưu đãi `FR-042`/`FR-045`/`FR-048` và live form validation `FR-049` trên giao diện (`DEFERRED (UI WIP)`); kiểm chứng đầy đủ quy trình Backend API & CSDL cho `Session 2026-12-12` (`D-016`), `CLAIM_REQUIRED` (`FR-046`) và stacking (`FR-047`).

# E2E-006-001: Loyalty D-016 (Tích điểm khi giao xong / Hoàn khi hủy) & Lưu Voucher Có Giới Hạn + Stacking

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Đào Trọng Khương
**Last updated by**: Ngô Tiến Đạt

## 1. Kịch bản kiểm thử (System FR + UAT `UAT-LOY-001/002`)

1. **`CLAIM_REQUIRED` Save Holds Use (`FR-046`):** Manager tạo chương trình voucher phân phối `CLAIM_REQUIRED` còn đúng 1 lượt. Member A bấm lưu (`PUT /api/v1/members/me/saved-vouchers/{programId}`) -> giữ luôn 1 lượt dùng; Member B lưu -> hết lượt.
2. **Stacking Auto-Discount + Voucher (`FR-047`):** Sản phẩm đang có automatic discount; Member đặt hàng (hoặc checkout 2 chi nhánh) áp dụng cả automatic discount + 1 voucher đã lưu + điểm. Kiểm tra preview & order chia chiết khấu hợp lệ; nếu voucher không giảm thêm đồng nào do auto-discount đã chạm ngưỡng -> bị chặn với `VOUCHER_NO_EXTRA_DISCOUNT`.
3. **Earn-on-Handover (`D-016`, `FR-028`):** Thanh toán VNPay thành công 2 đơn nhánh (chi nhánh 1 & chi nhánh 2):
   - Ngay sau khi thanh toán xác nhận (`PAID`/`PREPARING`), kiểm tra ví điểm (`GET /api/v1/members/me/loyalty-accounts/current`): điểm đã dùng bị trừ, **chưa** cộng điểm thưởng của đơn trả trước!
   - Chi nhánh 1 giao xong (`DELIVERED` / `PICKED_UP`): điểm thưởng của riêng đơn chi nhánh 1 mới được cộng vào ví.
4. **Restore on Post-Payment Cancel (`D-016`, `FR-035`):** Đơn chi nhánh 2 bị hủy sau thanh toán (`INSPECTION_FAILED` hoặc `CARRIER_RETURNED` hoặc quá hạn pickup):
   - Điểm dùng cho phần chi nhánh 2 được hoàn lại ví 1 lần; điểm thưởng chi nhánh 2 không bao giờ được cộng.
   - Nếu cả hai đơn đều hủy (hoặc toàn bộ phần dùng voucher đã hủy) và voucher còn hạn -> lượt voucher được hoàn lại 1 lần; nếu voucher đã hết hạn -> chỉ hoàn điểm, không hoàn voucher.

## 2. Bằng chứng thực thi

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Actual result: NOT_RUN
<!-- EXECUTION:END -->
