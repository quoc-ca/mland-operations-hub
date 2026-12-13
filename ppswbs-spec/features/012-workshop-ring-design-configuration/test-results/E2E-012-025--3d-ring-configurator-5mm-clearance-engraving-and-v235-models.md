---
format_version: 2
id: E2E-012-025
feature: 012-workshop-ring-design-configuration
test_level: e2e
test_case_type: B
source_ref: spec.md#31-parallel-3d-mode-rendermode-2d--3d,spec.md#42-interactive-3d-parameters--2d-parity-boundaries
target_url: http://localhost:5173/
actor_role: Member
browser_tool: browsermcp
health_urls:
  - http://localhost:5173
  - http://localhost:8080/actuator/health
test_data:
  fixture: ring-design-3d-v235-and-cloudinary
  account_ref: MEMBER_001
  isolation_key: E2E-012-025-20261213
cleanup:
  required: true
  method: archive-or-delete-test-design
---

> **Phạm vi UI WIP:** Tạm bỏ qua kiểm tra thẩm mỹ WebGL canvas 3D, nút Toàn màn hình, hướng chữ khắc 3D và layout màn chọn 2D/3D mới (`ed29de8f`: `RingDesignEntryPage.jsx`, `RingConfigurationPage.jsx`, `RingConfiguration3DPage.jsx` — `DEFERRED (UI WIP)`); kiểm chứng đầy đủ quy trình Member-only, giới hạn 10 đá & `5mm`, khắc 3D mặt ngoài + quota độc lập `2 TEXT + 1 SYMBOL`, gợi ý 4-tier (`V235`), và Cloudinary media.

# E2E-012-025: Thiết Kế Nhẫn 3D (`renderMode=3D`), Giới Hạn 5mm, Khắc Mặt Ngoài, Gợi Ý 4-Tier (`V235`) & Cloudinary Media

**Created**: 2026-12-13
**Updated**: 2026-12-13
**Owner**: Ngô Tiến Đạt

## 1. Scenario Charter

- **User goal**: Member tạo thiết kế nhẫn ở chế độ 3D (`1..8` phân vùng, tối đa 10 đá cách nhau `>= 5mm`, khắc `OUTER_BAND` giữ khoảng cách `>= 5mm` với đá và kết hợp tối đa 2 chữ + 2 biểu tượng + ảnh khắc Cloudinary), lưu bản nháp và nhận thẩm định giá + gói workshop gợi ý 4-tier từ `V235`.
- **Starting context**: Truy cập từ trang chủ `http://localhost:5173/`. Có sẵn `MEMBER_001`, tài khoản Member chưa xác thực email, và tài khoản Manager quản lý mẫu gợi ý 3D.
- **Scope**: Bảo vệ Member-only & `EMAIL_NOT_VERIFIED`, tính bất biến chế độ 2D vs 3D, kiểm tra biên 10 viên đá & khoảng cách `5mm`, khắc 3D mặt ngoài + `2 TEXT + 1 SYMBOL`, đánh giá gợi ý 4-tier động (`V235`) và quản lý mẫu 3D của Manager kèm Cloudinary fail-closed `503`.
- **Out of scope**: Kiểm tra giao diện 3D WebGL canvas, fullscreen toggle và CSS entry page (`DEFERRED (UI WIP)`).

## 2. Preconditions and Test Data

- [ ] Frontend (`http://localhost:5173`) và Backend (`http://localhost:8080/actuator/health`) sẵn sàng sau migration `V235+` và bản sửa `ManagerDesignRuleAdapter` (`2 TEXT + 2 SYMBOL`).
- [ ] Fixture `ring-design-3d-v235-and-cloudinary` có vật liệu, dáng nhẫn, đá, và bảng ánh xạ 4-tier active (`EASY`/`MEDIUM`/`HARD`/`VERY_HARD`).
- [ ] Tài khoản `MEMBER_001` và tài khoản `MANAGER` sẵn sàng.

## 3. Exploratory Step Contract

### Step 1 — Kiểm tra rào Guest / chưa xác minh email & tùy chọn thiết kế 3D

- **User charter**: Xác nhận Guest không thể lưu thiết kế nhẫn và Member hợp lệ tải được danh mục hỗ trợ chế độ 3D.
- **Explore & act**: Từ `target_url` mở khu vực thiết kế nhẫn bằng phiên Guest, kiểm tra rào lưu thiết kế. Sau đó đăng nhập `MEMBER_001`, chọn chế độ 3D để tải các lựa chọn vật liệu, dáng, đá, kiểu bề mặt và mẫu gợi ý 3D active.
- **Expected**:
  - Guest bị yêu cầu đăng nhập khi thực hiện lưu thiết kế; Member chưa xác minh email bị chặn ghi (`EMAIL_NOT_VERIFIED`).
  - Danh mục 3D trả về đầy đủ thành phần và mẫu 3D active từ `V235`.
- **Decision rule**:
  - `CONTINUE`: Phân quyền và dữ liệu tùy chọn 3D tải đầy đủ.
  - `LOG_AND_CONTINUE`: Độ trễ nhỏ khi tải preview tài sản (`DEFERRED (UI WIP)` nếu là render 3D).
  - `STOP`: Guest lưu được bản nháp hoặc danh mục 3D rỗng/sai thông số.

### Step 2 — Kiểm tra biên 10 đá, khoảng cách 5mm, khắc mặt ngoài (`2 TEXT + 1 SYMBOL`) & Cloudinary

- **User charter**: Thiết lập cấu hình 3D hợp lệ gồm đá, khắc chữ/biểu tượng mặt ngoài, ảnh khắc Cloudinary và kiểm chứng các điểm gãy biên.
- **Explore & act**: Cấu hình nhẫn 3D (`sectorCount` 1..8), đặt thử 11 viên đá hoặc 2 viên đá gần hơn `5.0mm` để quan sát cảnh báo chặn; đặt đúng 10 viên cách nhau `>= 5.0mm`, thêm khắc `OUTER_BAND` (`2 TEXT + 1 SYMBOL`) cách đá `>= 5.0mm` và tải lên 1 ảnh khắc hợp lệ (cũng thử dán chuỗi `data:image/...` qua API để xác nhận bị chặn `400`). Lưu thiết kế và thử đổi `renderMode` về `2D` ở version sau.
- **Expected**:
  - Đá thứ 11 hoặc khoảng cách `< 5.0mm` bị từ chối (`422`).
  - `2 TEXT + 1 SYMBOL` trên 3D kèm khắc `OUTER_BAND` hợp lệ được lưu thành công; lưu version mới đổi từ `3D` sang `2D` bị chặn bất biến chế độ.
- **Decision rule**:
  - `CONTINUE`: Toàn bộ quy tắc hình học 3D, quota khắc và Cloudinary hoạt động đúng.
  - `LOG_AND_CONTINUE`: Cảnh báo hiển thị cần mượt hơn ở mobile (`DEFERRED (UI WIP)`).
  - `STOP`: Cho phép đổi `renderMode` sau khi tạo, vượt 10 đá, vi phạm `5mm`, hoặc chặn sai `2 TEXT + 1 SYMBOL`.

### Step 3 — Thẩm định 4-tier (`V235`) & Manager quản lý mẫu 3D (khóa sửa + `503`)

- **User charter**: Xem kết quả thẩm định giá/độ khó theo 4-tier và kiểm chứng Manager cập nhật mẫu gợi ý 3D có khóa sửa chữa.
- **Explore & act**: Chạy thẩm định thiết kế 3D vừa lưu để nhận tier (`EASY`/`MEDIUM`/`HARD`/`VERY_HARD`) cùng gói workshop tương ứng. Chuyển sang phiên Manager, mở quản trị mẫu gợi ý, lấy khóa sửa (`edit-lock`), kiểm tra tải ảnh mẫu 3D và quy tắc không cho bật `isActive=true` khi thiếu ảnh hoặc upload lỗi.
- **Expected**:
  - Thẩm định trả kết quả giá và điểm độ khó nhất quán, ánh xạ đúng gói workshop theo `V235` (không phụ thuộc `packageReference` cứng).
  - Manager thứ 2 không chiếm được khóa sửa của Manager đang giữ khóa (`409`); mẫu không đủ ảnh không được kích hoạt public.
- **Decision rule**:
  - `CONTINUE`: Mapping 4-tier và vòng đời mẫu 3D Manager an toàn.
  - `LOG_AND_CONTINUE`: Độ trễ khi đồng bộ khóa sửa trong 1-2 giây.
  - `STOP`: Sai tier độ khó, hoặc bật được mẫu 3D thiếu ảnh lên public.

## 4. Evidence and Findings

- Capture a screenshot for every `LOG_AND_CONTINUE` or `STOP` outcome.
- A `LOG_AND_CONTINUE` record contains: problem description, reproduction steps, screenshot path, and (when confirmed defect) its `BUG-LOG.md` reference.
- Capture console or network output only when it materially helps classify or reproduce the finding (và lưu ý kiểm tra trạng thái `GAP-012-01..03`).

## 5. Execution History

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Browser tool: browsermcp
- Final step: NOT_RUN
- Actual result: NOT_RUN
- Findings: NONE
- Evidence screenshots: NONE
- Bug references: NONE
<!-- EXECUTION:END -->
