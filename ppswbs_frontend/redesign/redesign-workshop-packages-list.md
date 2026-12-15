# Workshop List (`"/workshops"`)

Kế thừa Navbar, Drawer, Notification Stack, `FloatingAiChatButton`, Shared Footer và `padding-inline: 10px` của `AppLayout` từ [redesign-shared-layout.md](./redesign-shared-layout.md).

## Cấu trúc nội dung & Dữ liệu
- **Thành phần trên trang:** Gồm **`h1` ("Các gói Workshop")**, **danh sách các card workshop** và **khối đánh giá `PackageReviewSummary`** ở cuối trang (bỏ `eyebrow`, `lead`, banner vàng thiết kế nhẫn và `Paginator`). *(2026-12-07, Hồ Hoàng Quốc: giữ khối đánh giá.)*
- **Thông tin mỗi Card (từ trên xuống):**
  1. **Ảnh:** `aspect-ratio: 4 / 3`, `object-fit: cover` (`PackageImage` + fallback Atelier Light).
  2. **Tên gói:** `h2` (`Oswald`).
  3. **Mô tả:** Tối đa 3 dòng (`-webkit-line-clamp: 3`).
  4. **Thời gian & Điều kiện:** `Thời lượng: {sessions} buổi ({sessions * 2} tiếng)` (quy ước 1 buổi = 2 tiếng) + giữ chip `Tối thiểu X vé` (`minParticipants > 1`) và `Cùng chi nhánh` (`sessions > 1 && sameLocationRequired`).
  5. **Giá:** `WorkshopOfferPrice` (màu `#1A1A1A`, hiển thị giá sau giảm tự động/voucher nếu có).
  6. **Voucher / Ưu đãi:** `WorkshopOfferBadges` (hiển thị đầy đủ trên cả Laptop, Tablet, Phone). Bấm vào cụm ưu đãi/voucher mở **Popup chi tiết** (tên chương trình, mã code, mức giảm, đơn tối thiểu, link `/promotions`, nút đóng `×` / `Escape` / backdrop). Khi Popup đang mở, **khóa scroll trang bên ngoài** (`body { overflow: hidden }`), chỉ cho phép scroll bên trong nội dung Popup (`overscroll-behavior: contain`) cho tới khi đóng Popup.
  7. **CTA:** Nút `"Đặt chỗ"` (`#1A1A1A` chữ `#FFFFFF`, hover `#EEDC35` chữ `#1A1A1A`, `min-height: 44px`, full-width).
- **Trạng thái Loading / Empty / Error:** Style **Atelier Light** (`#F8F9FA`, `border: 1px dashed #E5E7EB`, `border-radius: 14px`, `padding: 24px`, spinner + nút `Thử lại` khi lỗi).

---

## Laptop (`>= 1024px`)
- **Độ rộng:** `col 1 → col 12` (trong `padding-inline: 10px` của `AppLayout`).
- **Spacing & Typography:** `padding-block: 36px 56px`; `h1` `"Các gói Workshop"` `36px` (`Oswald`, `margin-bottom: 24px`).
- **Grid Card:** **3 cột** (`gap: 24px`), `.wk-body` `padding: 15px`.
- **Popup Voucher:** Rộng **`col 3 → col 10`** (`8 columns`, `66.67%`), `padding: 15px`.

## Tablet (`768px – 1023px`)
- **Độ rộng:** `col 1 → col 12` (trong `padding-inline: 10px` của `AppLayout`).
- **Spacing & Typography:** `padding-block: 28px 44px`; `h1` `30px` (`margin-bottom: 20px`).
- **Grid Card:** **2 cột** (`gap: 16px`), `.wk-body` `padding: 10px`.
- **Popup Voucher:** Rộng **`8 columns`** (`66.67%`), `padding: 10px`.

## Phone (`<= 767px`)
- **Độ rộng:** `col 1 → col 12` (trong `padding-inline: 10px` của `AppLayout`).
- **Spacing & Typography:** `padding-block: 20px 64px`; `h1` `24px` (`margin-bottom: 16px`).
- **Grid Card:** **1 cột** (`gap: 16px`), `.wk-body` `padding: 10px`.
- **Popup Voucher:** Rộng **`8 columns`** (`66.67%`), `padding: 10px`.
