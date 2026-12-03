# Shared Layout & UI System


## 1. Breakpoints, Grid & Theme
- **Breakpoints:**
  - **Laptop:** `>= 1024px`
  - **Tablet:** `768px – 1023px`
  - **Phone:** `<= 767px`
- **Grid:** Tất cả màn hình chia **12 columns** toàn màn hình, `column-gap: 0`:
  - **Laptop (`>= 1024px`):** `padding-inline: 0` (`col 1` và `col 12` đóng vai trò lề tự nhiên khi nội dung đặt ở `col 2 → col 11`, riêng các khối full-width như Navbar và Div 2 trang chủ đặt `col 1 → col 12`).
  - **Tablet (`768px – 1023px`):** Full `col 1 → col 12`, `padding-inline: 15px` mặc định (trừ thành phần full-bleed hoặc có cột mũi tên biên).
  - **Phone (`<= 767px`):** Full `col 1 → col 12`, `padding-inline: 10px` mặc định (trừ thành phần full-bleed hoặc có cột mũi tên biên).
- **Theme:** **Atelier Light** (`#FFFFFF` / `#F8F9FA`, chữ `#1A1A1A`, điểm nhấn `#EEDC35`, font `Oswald` + `Inter`).
- **Scroll & Touch Baseline:**
  - `html { scroll-padding-top: 80px }` trên Laptop (`72px` trên Tablet & Phone).
  - Touch targets (nút bấm, link drawer) trên Tablet & Phone đạt tối thiểu `44px`.

---

## 2. Shared Navigation (`MainTopbar` cho cả `"/"` và `AppLayout`)

### 2.1. Laptop (`>= 1024px`)
- **Kiểu dáng & Vị trí:** **Navbar phẳng bám trên cùng (`position: sticky; top: 0; border-radius: 0; height: 64px`)**, không đè lên nội dung section đầu tiên; dùng chung 1 component `MainTopbar` cho cả `"/"` và mọi trang con khách hàng (giữ `PendingPaymentNotice`, `EmailVerificationGate`, và cổng nội bộ theo role `STAFF`/`MANAGER`/`ADMIN`/`CARRIER` trong dropdown).
- **Viền & Scroll:** `border-bottom: 1px solid #e5e7eb`, `height: 65px` cố định (kèm `font-family: Inter`, `line-height: 1.5` khóa cứng trên wrapper để không dịch chiều cao giữa các trang); khi scroll thêm `backdrop-filter: blur(12px)` và `box-shadow` nhẹ.
- **Độ rộng & Padding:** `col 1 → col 12`, `padding-block: 0`, `padding` 2 mép trái/phải **`24px`**.
- **Phân bổ 3 cụm (12 cột):**
  1. **Cụm trái (`col 1–3`):** Icon Brand `/icon-192.png` trong `public/` + Link Text `"Mland vùng ký ức"` (`/`).
  2. **Cụm giữa (`col 4–9`):** 5 links điều hướng:
     - `Workshop` (`/workshops`)
     - `Thiết kế nhẫn` (`/design/rings` — chuẩn hóa theo `route-access-matrix.md`, giữ redirect từ `/workshops/:packageReference/design`)
     - `Nhẫn có sẵn` (`/products`)
     - `Kho Voucher` (`/promotions`)
     - `Tra cứu` (`/workshop-booking/lookup`)
  3. **Cụm phải (`col 10–12`):**
     - Tài khoản: Chưa đăng nhập hiện nút `Đăng nhập`; đã đăng nhập hiện tên người dùng (mở dropdown mới hiển thị điểm thưởng & các mục cá nhân/nội bộ).
     - `VI / EN` (`LanguageSwitch`).
     - Icon `Cart` + badge số lượng.

### 2.2. Tablet (`768px – 1023px`) & Phone (`<= 767px`)
- **Nút Hamburger:** Thay thanh Navbar ngang bằng **1 nút tròn cố định** (`44×44px`, `padding: 0`) ở góc trên bên trái:
  - Tablet: `top: 16px; left: 15px;`
  - Phone: `top: 12px; left: 10px;`
- **Drawer trượt `L → R` + Backdrop tối:**
  - Độ rộng Drawer: Tablet **`4 columns`** (`33.33%`), Phone **`9 columns`** (`75vw`, `min-width: 260px`, `max-width: 320px`).
  - Padding Drawer: Tablet `24px 20px`, Phone `20px 16px`.
  - Thứ tự nội dung từ trên xuống:
    1. **Dòng 1:** Tên người dùng (hoặc nút `Đăng nhập` nếu là Guest) — left-aligned, chiếm **`2 columns` (Tablet) / `5 columns` (Phone)** + Nút collapse (`×`) — right-aligned cùng 1 dòng.
    2. **Khu vực tài khoản (khi đã đăng nhập):** Points của user (Member), **`Đơn hàng của tôi`** (`/member/orders` cho `MEMBER`), **Cổng nội bộ** (`STAFF`/`MANAGER`/`ADMIN`/`CARRIER`), `Hồ sơ cá nhân`, và **`Đăng xuất`**.
    3. **Cart + số sản phẩm** (badge số lượng).
    4. **6 Links điều hướng** (`padding: 12px 10px` mỗi link, `min-height: 44px`):
       - `Trang chủ` (`/`)
       - `Workshop` (`/workshops`)
       - `Thiết kế nhẫn` (`/design/rings`)
       - `Nhẫn có sẵn` (`/products`)
       - `Kho Voucher` (`/promotions`)
       - `Tra cứu` (`/workshop-booking/lookup`)
    5. **Cuối:** Bộ chuyển ngôn ngữ `EN / VI`.

---

## 3. Unified Notification Stack (`UnverifiedEmailFloater`, `PendingPaymentNotice`, `SessionNotice`)
- **Cơ chế chung (Laptop / Tablet / Phone):**
  - Trượt **`R → L`** khi xuất hiện, xếp dọc `flex-direction: column` hướng xuống dưới (`gap: 10px` Laptop / `8px` Tablet & Phone — thông báo phía trên tắt/hết hạn thì thông báo dưới tự trượt lên thay vị trí).
  - Kiểu dáng thống nhất: nền `#fffbeb`, `border: 1px solid #f59e0b`, `border-left: 4px solid #d97706`, `border-radius: 8px`, `padding: 12px 14px`, luôn có nút tắt chủ động (`×`).
  - Auto-hide: `SessionNotice` (đã logout / hết phiên / 403) tự ẩn sau **`10s`**, `UnverifiedEmailFloater` tự ẩn sau **`90s`**, `PendingPaymentNotice` giữ đến khi hết hạn thanh toán hoặc user bấm `×`.
- **Vị trí theo màn hình:**
  - **Laptop (`>= 1024px`):** `position: fixed; right: 24px; width: min(360px, calc(100vw - 48px));`, đặt ở `top: 74px` (riêng trên `"/"` khi có nút tròn Đơn hàng của Member thì dịch xuống `top: 128px`).
  - **Tablet (`768px – 1023px`):** `position: fixed; top: 16px; right: 15px;`, rộng **`9 columns`**.
  - **Phone (`<= 767px`):** `position: fixed; top: 12px; right: 10px;`, rộng **`9 columns`**.

---

## 4. Floating AI Chat & `AppLayout` Subpages
- **Floating Chat Button (`FloatingAiChatButton`):** Giữ cố định ở góc dưới phải (tách làm sibling ngoài `.main-topbar-wrapper` để không bị `backdrop-filter` làm sai containing block khi scroll).
- **`AppLayout` (các trang con trên `<= 1023px`):** `.app-layout-content` và `.app-layout-footer` dùng full `col 1 → col 12`, `padding-inline: 15px` (Tablet) / `10px` (Phone), kèm `padding-top` né nút Hamburger (`72px` Tablet / `68px` Phone).

---

## 5. Shared Footer (Dùng chung trên mọi màn hình)
- **Nội dung bắt buộc:**
  - **Cơ sở 1:** `2F, 83 Mã Mây, Hà Nội`
  - **SĐT:** `0362904178`
  - **Instagram:** `https://www.instagram.com/mland_ws/`
  - **Facebook:** `https://www.facebook.com/vungkyuc.09`
- **Bố cục & Padding theo màn hình:**
  - **Laptop (`>= 1024px`):** Độ rộng `col 1 → col 12`, `padding: 48px 0 36px`; nội dung các cột Footer căn **`col 2 → col 11`** (3 cột, `gap: 24px`).
  - **Tablet (`768px – 1023px`):** Full `col 1 → col 12`, `padding: 40px 15px 32px`, giữ 3 cột (`gap: 16px`), `.hd-footer-bottom` `margin-top: 24px; padding-top: 16px`.
  - **Phone (`<= 767px`):** Full `col 1 → col 12`, `padding: 32px 10px 76px` (đáy `76px` để né `FloatingAiChatButton`), xếp **1 cột dọc** (`gap: 20px`), `.hd-footer-bottom` `margin-top: 20px; padding-top: 14px`.
