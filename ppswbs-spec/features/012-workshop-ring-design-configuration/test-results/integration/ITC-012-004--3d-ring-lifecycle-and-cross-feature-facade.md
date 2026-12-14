---
id: ITC-012-004
feature: 012-workshop-ring-design-configuration
test_level: integration
test_case_type: P
source_ref: spec.md#4.2
source_class: edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.service.WorkshopRingDesignApplicationService
source_method: saveVersion
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.RingDesign3dIntegrationTest
test_method: full3dLifecycle_EndToEndIntegration
---

# ITC-012-004: Vòng đời đầy đủ thiết kế 3D đa phân đoạn, khóa bất biến 2D/3D và bàn giao Facade sang Đơn đặt hàng & Chat Tư vấn

**Ngày tạo**: 2026-12-08
**Tác giả**: Ngô Tiến Đạt
**Cập nhật lần cuối bởi**: Ngô Tiến Đạt
**Trạng thái**: PASS

## 1. Mục tiêu kiểm thử

Xác minh quy trình tích hợp Spring Boot cho luồng thiết kế nhẫn 3D:
- Tạo bản nháp `BLANK_3D` với `renderMode = "3D"`, `sectorCount = 1`.
- Lưu phiên bản đa phân đoạn (`sectorCount = 2`, gồm `beveled` + `ball-peen` và `domed` + `polished`), gắn đá 3D, chi tiết phụ `ATT-BEAD-EDGE`, khắc mặt ngoài cách đá >= 5mm và `previewImageUrl`.
- Xác nhận điểm độ khó tính theo tích hợp phân đoạn (`5.8500`) và cảnh báo bề mặt gồ ghề (`gồ ghề`).
- Xác nhận từ chối chuyển ngược từ `3D` về `2D` với mã lỗi `RENDER_MODE_IMMUTABLE`.
- Xác nhận `WorkshopRingDesignFacade` trả đúng `renderMode`, `previewImageUrl` và tóm tắt `"Thiết kế 3D (2 phần)..."` cho Feature-004 (Custom Order) và Feature-013 (Consultation Chat), cũng như `WorkshopRingDesignTechnicalProjectionDto` phản ánh đúng `renderMode = "3D"`, `sectorCount = 2`.

## 2. Tiền điều kiện và Dữ liệu

- Profile kiểm thử tích hợp `@SpringBootTest` + `@ActiveProfiles("test")` + `RingDifficultyTestSeedHelper`.
- Hội viên thử nghiệm `memberId = 9001L`, gói `PKG-COUPLE-SILVER`.

## 3. Các bước thực hiện

1. Gọi `designService.createDraft` với `startMode = "BLANK_3D"`, `renderMode = "3D"`.
2. Gọi `designService.saveVersion` với cấu hình 2 phân đoạn, đá 3D, phụ kiện và khắc mặt ngoài hợp lệ (`pi` rad).
3. Gọi lại `designService.saveVersion` với `renderMode = "2D"` trên cùng `designId`.
4. Truy vấn `facade.getOwnedActiveDesignSnapshot`, `facade.findMemberDesignsForConsultation`, và `designService.getTechnicalProjection`.

## 4. Kết quả mong đợi

- Lưu phiên bản 3D thành công (`SAVED`, `difficultyScore = "5.8500"`).
- Ném `RingDesignException` với mã `RENDER_MODE_IMMUTABLE` khi đổi sang `2D`.
- Facade bàn giao chính xác `previewImageUrl` và tóm tắt đa phân đoạn 3D.

## 5. Kết quả thực thi

<!-- EXECUTION:START -->
- Trạng thái: PASS
- Thực thi bởi: Ngô Tiến Đạt
- Ngày thực thi: 2026-12-09
- Ghi chú: Chạy lại qua Maven Surefire sau khi bổ sung `@JsonProperty("vOffset")` (`BUG-E2E-0060`) và test `jacksonDeserialization_PreservesVOffsetFor3dDtos`: `RingDesign3dIntegrationTest` đạt `2/2`, tổng bộ kiểm thử tích hợp Feature-012 đạt `15/15` (0 Failures, 0 Errors, 0 Skipped).
<!-- EXECUTION:END -->
