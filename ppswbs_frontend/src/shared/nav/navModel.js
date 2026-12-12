// Navigation model of the operations shell (spec 014, decision of 2026-11-22): 9 groups on a rail, each with at most
// five tabs. Group ids and tab ids are a contract: `useNavBadges` keys its counts by `groupId` and `groupId/tabId`.
// Visibility mirrors the old sidebar and is navigation only; the backend decides every permission. A tab that carries a
// waiting-work badge links to the list filtered to exactly the counted set (spec 014 FR-005).

// CARRIER (GHTK partner, Session 2026-11-23) sees only its own three pages, never the Mland operations groups.
const manager = role => role === 'MANAGER';
const staffOrManager = role => role === 'MANAGER' || role === 'STAFF';
const managerOrAdmin = role => role === 'MANAGER' || role === 'ADMIN';
const notAdmin = role => role !== 'ADMIN' && role !== 'CARRIER';
const carrier = role => role === 'CARRIER';
const admin = role => role === 'ADMIN';

/**
 * `match`: exact path, or a prefix when it ends with `*`. `actions` are the header buttons of the tab's own page
 * (links; an in-page action registers itself with <HeaderActions>).
 */
export const GROUPS = [
  {
    id: 'home', icon: 'dash', vi: 'Tổng quan', en: 'Dashboard',
    tabs: [
      { id: 'dashboard', vi: 'Tổng quan', en: 'Dashboard', to: '/manager/dashboard', match: ['/manager/dashboard', '/manager/home'], visible: manager },
      { id: 'staff-home', vi: 'Trang chủ', en: 'Home', to: '/staff/home', match: ['/staff/home'], visible: role => role === 'STAFF' },
      { id: 'home', vi: 'Trang chủ', en: 'Home', to: '/home', match: ['/home'], visible: role => !staffOrManager(role) && !carrier(role) && !admin(role) },
      // ADMIN lands on account management (no Mland operations pages for Admin, spec 003.2 FR-012c).
      {
        id: 'admin-home', vi: 'Tài khoản', en: 'Accounts', to: '/admin/accounts', match: ['/admin/accounts*'], visible: admin,
        actions: [{ id: 'new-account', vi: 'Tạo tài khoản nội bộ', en: 'New internal account', to: '/admin/accounts/new', primary: true }],
      },
      { id: 'carrier-home', vi: 'Trang chủ', en: 'Home', to: '/carrier', match: ['/carrier'], visible: carrier },
    ],
  },
  {
    id: 'products', icon: 'box', vi: 'Sản phẩm', en: 'Products',
    tabs: [
      {
        id: 'list', vi: 'Danh sách sản phẩm', en: 'Product catalogue', to: '/catalogue-management/products', visible: staffOrManager,
        match: ['/catalogue-management/products', '/catalogue-management/products/*', '/catalogue-management/imports*'],
        actions: [
          { id: 'import', vi: 'Nhập từ Excel', en: 'Excel import', to: '/catalogue-management/imports' },
          { id: 'new', vi: 'Thêm sản phẩm', en: 'New product', to: '/catalogue-management/products/new', primary: true },
        ],
      },
      { id: 'categories', vi: 'Danh mục', en: 'Categories', to: '/catalogue-management/categories', match: ['/catalogue-management/categories*'], visible: staffOrManager },
      { id: 'ring-models', vi: 'Mẫu nhẫn gợi ý', en: 'Suggested ring models', to: '/catalogue-management/ring-models', match: ['/catalogue-management/ring-models*'], visible: manager },
      { id: 'ring-tier-mapping', vi: 'Difficulty-Tier Workshop Mapping', en: 'Difficulty-Tier Workshop Mapping', to: '/catalogue-management/ring-difficulty-mapping', match: ['/catalogue-management/ring-difficulty-mapping*'], visible: manager },
    ],
  },
  {
    id: 'promotions', icon: 'tag', vi: 'Ưu đãi', en: 'Promotions',
    tabs: [
      {
        id: 'programs', vi: 'Chương trình ưu đãi', en: 'Promotion programs', to: '/promotion-management/programs', visible: manager,
        match: ['/promotion-management/programs', '/promotion-management/programs/*'],
        actions: [{ id: 'new', vi: 'Tạo chương trình', en: 'New program', to: '/promotion-management/programs/new', primary: true }],
      },
      { id: 'point-policy', vi: 'Chính sách điểm', en: 'Point policy', to: '/promotion-management/point-policy', match: ['/promotion-management/point-policy*'], visible: manager },
    ],
  },
  {
    id: 'customers', icon: 'chat', vi: 'Khách hàng', en: 'Customers',
    tabs: [
      { id: 'design-review', vi: 'Duyệt thiết kế', en: 'Design review', to: '/design-review-requests', match: ['/design-review-requests*'], visible: staffOrManager },
      { id: 'custom-orders-ops', vi: 'Đơn gia công', en: 'Custom orders', to: '/staff/custom-orders', match: ['/staff/custom-orders*', '/manager/custom-orders*'], visible: staffOrManager },
      { id: 'custom-refunds', vi: 'Hoàn tiền gia công', en: 'Custom refunds', to: '/manager/custom-refunds', match: ['/manager/custom-refunds*'], visible: manager },
      { id: 'consultations', vi: 'Hỗ trợ', en: 'Consultation', to: '/operations/consultations?status=OPEN', match: ['/operations/consultations*'], visible: staffOrManager },
      { id: 'reviews', vi: 'Đánh giá', en: 'Reviews', to: '/review-moderation', match: ['/review-moderation*'], visible: staffOrManager },
    ],
  },
  {
    id: 'retail', icon: 'shop', vi: 'Bán lẻ', en: 'Retail',
    tabs: [
      { id: 'orders', vi: 'Đơn bán lẻ', en: 'Retail orders', to: '/staff/retail-orders', match: ['/staff/retail-*'], visible: staffOrManager },
      { id: 'reconciliation', vi: 'Đối soát thanh toán', en: 'Payment reconciliation', to: '/manager/retail-payment-reconciliations', match: ['/manager/retail-payment-reconciliations*'], visible: manager },
      { id: 'delivery-zones', vi: 'Vùng giao nội thành', en: 'Inner-city delivery area', to: '/manager/retail-delivery-zones', match: ['/manager/retail-delivery-zones*'], visible: manager },
      { id: 'retail-refunds', vi: 'Hoàn tiền bán lẻ', en: 'Retail refunds', to: '/manager/retail-refunds', match: ['/manager/retail-refunds*'], visible: manager },
    ],
  },
  {
    id: 'workshop', icon: 'cal', vi: 'Workshop', en: 'Workshop',
    tabs: [
      {
        id: 'sessions', vi: 'Điều phối ca', en: 'Session board', viStaff: 'Ca của tôi', enStaff: 'My sessions',
        to: '/operations/sessions', match: ['/operations/sessions*'], visible: notAdmin,
      },
      {
        id: 'locations', vi: 'Chi nhánh và lịch ca', en: 'Locations & schedule', to: '/operations/admin?tab=locations', match: ['/operations/admin*', '/operations/locations', '/operations/slots'], visible: manager,
        actions: [{ id: 'new-slot', vi: 'Thêm khung giờ', en: 'Add slot', to: '/operations/admin?tab=slots', primary: true }],
      },
      {
        id: 'packages', vi: 'Gói workshop', en: 'Workshop packages', to: '/operations/packages', match: ['/operations/packages*', '/workshop-packages*'], visible: manager,
      },
      { id: 'availability', vi: 'Chi nhánh áp dụng gói', en: 'Package locations', to: '/operations/package-availability', match: ['/operations/package-availability*'], visible: manager },
      { id: 'add-ons', vi: 'Dịch vụ thêm của gói', en: 'Package add-ons', to: '/operations/package-add-ons', match: ['/operations/package-add-ons*'], visible: manager },
      { id: 'booking-settings', vi: 'Cấu hình đặt vé', en: 'Booking settings', to: '/operations/booking-settings', match: ['/operations/booking-settings*'], visible: manager },
    ],
  },
  {
    id: 'collect', icon: 'cash', vi: 'Thu tiền', en: 'Collections',
    tabs: [
      { id: 'folio', vi: 'Hóa đơn vé', en: 'Ticket bill', to: '/settlement', match: ['/settlement'], visible: staffOrManager },
    ],
  },
  {
    id: 'tickets', icon: 'ticket', vi: 'Vé và hoàn tiền', en: 'Tickets & refunds',
    tabs: [
      { id: 'change-requests', vi: 'Yêu cầu đổi vé', en: 'Change requests', to: '/settlement/change-requests?status=PENDING', match: ['/settlement/change-requests*'], visible: notAdmin },
      { id: 'ticket-actions', vi: 'Hỗ trợ đổi vé và hủy', en: 'Change & cancellation support', to: '/settlement/ticket-actions', match: ['/settlement/ticket-actions*'], visible: staffOrManager },
      { id: 'refunds', vi: 'Hàng đợi hoàn tiền', en: 'Refund queue', to: '/settlement/refunds?status=WAITING', toStaff: '/settlement/refunds', match: ['/settlement/refunds*'], visible: staffOrManager },
      { id: 'cases', vi: 'Hồ sơ quyết toán', en: 'Settlement cases', to: '/settlement/cases?tab=cases', match: ['/settlement/cases*'], visible: manager },
      { id: 'refund-key', vi: 'Thay khóa hoàn tiền', en: 'Refund key', to: '/settlement/refund-account-key', match: ['/settlement/refund-account-key*'], visible: manager },
    ],
  },
  {
    id: 'system', icon: 'gear', vi: 'Hệ thống', en: 'System',
    tabs: [
      { id: 'email-templates', vi: 'Mẫu thông báo email', en: 'Email templates', to: '/admin/notifications/templates', match: ['/admin/notifications/templates*'], visible: managerOrAdmin },
      { id: 'delivery-logs', vi: 'Nhật ký gửi email', en: 'Email delivery logs', to: '/admin/notifications/requests', match: ['/admin/notifications/requests*'], visible: managerOrAdmin },
      { id: 'ring-difficulty', vi: 'Độ khó thiết kế nhẫn', en: 'Ring difficulty policy', to: '/admin/ring-difficulty', match: ['/admin/ring-difficulty*'], visible: admin },
      { id: 'audit', vi: 'Lịch sử thao tác', en: 'Activity history', to: '/operations/audit', match: ['/operations/audit*'], visible: manager },
      { id: 'banners', vi: 'Banner trang chủ', en: 'Homepage banners', to: '/operations/banners', match: ['/operations/banners*'], visible: manager },
    ],
  },
  // GHTK partner portal (CARRIER only, Session 2026-11-23): home is the "home" group's carrier tab.
  {
    id: 'carrier-orders', icon: 'truck', vi: 'Vận đơn', en: 'Shipments',
    tabs: [{ id: 'orders', vi: 'Vận đơn', en: 'Shipments', to: '/carrier/orders', match: ['/carrier/orders*'], visible: carrier }],
  },
  {
    id: 'carrier-stats', icon: 'dash', vi: 'Thống kê', en: 'Statistics',
    tabs: [{ id: 'stats', vi: 'Thống kê', en: 'Statistics', to: '/carrier/stats', match: ['/carrier/stats*'], visible: carrier }],
  },
];

const matches = (pattern, pathname) => (pattern.endsWith('*') ? pathname.startsWith(pattern.slice(0, -1)) : pathname === pattern);

/** The group and tab a path belongs to, whatever the role (a tab hidden from the role is still the place the page is in). */
export function locate(pathname) {
  for (const group of GROUPS) {
    for (const tab of group.tabs) {
      if (tab.match.some(pattern => matches(pattern, pathname))) return { group, tab };
    }
  }
  return null;
}

/** Whether a path is served inside the operations shell. */
export const isShellPath = pathname => locate(pathname) !== null;

export const tabKey = (group, tab) => `${group.id}/${tab.id}`;

/** Tab label in the language, with the Staff wording where the tab has one. */
export function tabLabel(tab, language, role) {
  const vi = language === 'vi';
  if (role === 'STAFF' && tab.viStaff) return vi ? tab.viStaff : tab.enStaff;
  return vi ? tab.vi : tab.en;
}

export function groupLabel(group, language, role) {
  if (group.id === 'home' && role === 'STAFF') return language === 'vi' ? 'Trang chủ' : 'Home';
  if (group.id === 'home' && role !== 'MANAGER') return language === 'vi' ? 'Trang chủ' : 'Home';
  return language === 'vi' ? group.vi : group.en;
}

/** The tabs of a group this role sees; a group with none is not on the rail. */
export const visibleTabs = (group, role) => group.tabs.filter(tab => tab.visible(role))
  // A tab may link a Staff elsewhere (`toStaff`), when the Manager's filtered list is not theirs to read.
  .map(tab => (role === 'STAFF' && tab.toStaff ? { ...tab, to: tab.toStaff } : tab));

export const visibleGroups = role => GROUPS
  .map(group => ({ group, tabs: visibleTabs(group, role) }))
  .filter(entry => entry.tabs.length > 0);

/** Header title: the tab's name, or the label of the action whose own page this is (e.g. "Thêm sản phẩm"). */
export function pageTitle({ tab }, pathname, language, role) {
  const action = (tab.actions || []).find(item => item.to === pathname);
  if (action) return language === 'vi' ? action.vi : action.en;
  return tabLabel(tab, language, role);
}

/** Header action links belong to the tab's own page only, not to its detail or create pages. */
export function pageActions({ tab }, pathname) {
  const own = tab.to.split('?')[0];
  return pathname === own ? (tab.actions || []) : [];
}
