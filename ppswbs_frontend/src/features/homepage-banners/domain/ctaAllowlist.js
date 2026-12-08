export const DEFAULT_CTA_PAGES = [
  { key: 'WORKSHOPS', labelVi: 'Danh sách Workshop', labelEn: 'Workshops', path: '/workshops' },
  { key: 'RING_DESIGN', labelVi: 'Thiết kế nhẫn', labelEn: 'Ring Design', path: '/design/rings' },
  { key: 'PRODUCTS', labelVi: 'Sản phẩm nhẫn bạc', labelEn: 'Products', path: '/products' },
  { key: 'PROMOTIONS', labelVi: 'Chương trình ưu đãi', labelEn: 'Promotions', path: '/promotions' },
  { key: 'TICKET_LOOKUP', labelVi: 'Tra cứu vé workshop', labelEn: 'Ticket Lookup', path: '/workshop-booking/lookup' },
];

export function isExternalUrl(value) {
  const s = String(value || '').trim().toLowerCase();
  return s.startsWith('http://') || s.startsWith('https://') || s.startsWith('//') || s.startsWith('javascript:');
}

export function resolveCtaHref(button, allowlist = null) {
  if (!button || !button.targetType || !button.targetRef) return null;
  if (button.resolvedPath) {
    if (isExternalUrl(button.resolvedPath)) return null;
    return button.resolvedPath;
  }
  if (isExternalUrl(button.targetRef)) return null;

  if (button.targetType === 'PAGE') {
    const pages = allowlist?.pages?.length ? allowlist.pages : DEFAULT_CTA_PAGES;
    const match = pages.find((p) => p.key === button.targetRef || p.path === button.targetRef);
    return match ? match.path : null;
  }
  if (button.targetType === 'PRODUCT') {
    return `/products/${encodeURIComponent(button.targetRef)}`;
  }
  if (button.targetType === 'WORKSHOP_PACKAGE') {
    return `/workshops/${encodeURIComponent(button.targetRef)}`;
  }
  return null;
}

export function filterPublicButtons(buttons) {
  if (!Array.isArray(buttons)) return [];
  return buttons.filter((btn) => {
    if (btn?.available === false) return false;
    const href = resolveCtaHref(btn);
    return Boolean(href) && !isExternalUrl(href);
  });
}
