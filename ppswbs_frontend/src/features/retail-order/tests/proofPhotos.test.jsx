import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { json, mockFetch, renderRoutes } from '../../../test/render';
import { StaffOrders } from '../ui/manager/StaffRetailOrdersPage';
import { readyRingSalesRoutes } from '../routes/routes';
import { captionTime } from '../ui/ProofPhotos';

// FE-08 T132 (FR-08-088 to FR-08-093, Session 2026-12-19): proof photos of a shop delivery step.
let role = 'STAFF';
vi.mock('../../../shared/auth/useRole', () => ({ useRole: () => role }));
vi.mock('../../../shared/auth/RouteAccessGuard', () => import('../../../test/passThroughGuard'));
// jsdom has no canvas, so the photo is sent as chosen.
vi.mock('../ui/shrinkProofPhoto', () => ({ shrinkProofPhoto: async file => ({ blob: file, name: file.name }) }));

const NOW = new Date('2026-12-10T02:00:00Z');
const taken = { deliveryWindow: 'ANY_TIME', shipperName: 'Nhân viên A', shipperPhone: '0911000001', takenByMe: true,
  appointmentDate: null, appointmentSlot: null, failedAttempts: 0, customerReschedules: 0, receiverName: null };
const shipment = (id, status = 'OUT_FOR_DELIVERY', facts = {}) => ({
  id, branchOrderId: `o-${id}`, orderCode: `ML-${id}`, locationId: 1, mockTrackingNumber: `S${id}`, status, version: 3,
  recipientName: `Khách ${id}`, wardName: 'Phường Cửa Nam', provinceName: 'Thành phố Hà Nội', createdAt: '2026-12-10T01:00:00Z',
  payableAmount: '2030000', itemQuantity: 1, fulfilmentMethod: 'SHOP_DELIVERY', shopDelivery: { ...taken, ...facts },
});
const image = () => new Response(new Blob(['png'], { type: 'image/png' }), { status: 200, headers: { 'Content-Type': 'image/png' } });
const photo = (id, historyId, position, action = 'DELIVERED') => ({
  id, historyId, action, reason: null, position, orderCode: 'ML-k', recordedAt: '2026-12-10T07:05:00Z', recordedByName: 'Trần Văn Giao',
});

/** Renders the Staff page with one shipment; {@code upload} answers each upload in turn. */
function renderStaff(row, { upload, extra = {} } = {}) {
  role = 'STAFF';
  let uploaded = 0;
  const calls = mockFetch({
    'GET /api/v1/staff/retail-pickups': json(200, []),
    'GET /api/v1/staff/retail-shipments': call => json(200, { items: call.query.status === row.status ? [row] : [] }),
    'GET /api/v1/product-selling-locations': json(200, []),
    [`POST /api/v1/staff/retail-shipments/${row.id}/transitions`]: json(200, { id: row.id, status: 'DELIVERED', version: 4 }),
    [`POST /api/v1/staff/retail-shipments/${row.id}/proof-photos`]: call => {
      uploaded += 1;
      return upload ? upload(call, uploaded) : json(201, { mediaId: `m-${uploaded}`, contentType: 'image/jpeg', byteCount: 1 });
    },
    ...extra,
  });
  renderRoutes([{ path: '/staff/retail-orders', element: <StaffOrders initialTab="MY_DELIVERIES" /> }], { path: '/staff/retail-orders' });
  return calls;
}
const files = (...names) => names.map(name => new File(['x'], name, { type: name.endsWith('.gif') ? 'image/gif' : 'image/jpeg' }));
const choose = (form, ...names) => fireEvent.change(within(form).getByLabelText('Chọn ảnh'), { target: { files: files(...names) } });
const uploads = calls => calls.filter(call => call.method === 'POST' && call.path.endsWith('/proof-photos'));
const step = calls => calls.find(call => call.method === 'POST' && call.path.endsWith('/transitions'))?.body;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  URL.createObjectURL = vi.fn(() => 'blob:preview');
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('Proof photos when Staff record a step', () => {
  it('uploads a photo as soon as it is chosen, with its own key, and sends its id with "Giao thành công"', async () => {
    const calls = renderStaff(shipment('g'));

    fireEvent.click(await screen.findByRole('button', { name: 'Giao thành công' }));
    const form = screen.getByRole('form', { name: 'Giao thành công' });
    expect(within(form).getByText('Cần ít nhất 1 ảnh: nhẫn hoặc kiện hàng lúc trao cho khách.')).toBeInTheDocument();
    fireEvent.click(within(form).getByRole('checkbox', { name: 'Khách đã đồng kiểm và ký nhận' }));
    const submit = within(form).getByRole('button', { name: 'Giao thành công' });
    expect(submit).toBeDisabled();

    choose(form, 'ring.jpg');
    await waitFor(() => expect(submit).toBeEnabled());
    const [sent] = uploads(calls);
    expect(sent.path).toBe('/api/v1/staff/retail-shipments/g/proof-photos');
    expect(sent.headers['Idempotency-Key']).toBeTruthy();
    expect(sent.body).toBeInstanceOf(FormData);
    expect(sent.body.get('file').name).toBe('ring.jpg');
    expect(within(form).getByText('1/3 ảnh', { exact: false })).toBeInTheDocument();

    fireEvent.click(submit);
    await waitFor(() => expect(step(calls)).toEqual({
      action: 'DELIVERED', inspectionConfirmed: true, receivedByRecipient: true, expectedVersion: 3, proofPhotoIds: ['m-1'],
    }));
  });

  it('keeps the step closed while a photo failed, and "Thử lại" sends the same upload again', async () => {
    const calls = renderStaff(shipment('h'), {
      upload: (call, count) => (count === 1 ? json(503, { code: 'RETAIL_PROOF_PHOTO_STORAGE_UNAVAILABLE', message: 'x' })
        : json(201, { mediaId: 'm-ok', contentType: 'image/jpeg', byteCount: 1 })),
    });

    fireEvent.click(await screen.findByRole('button', { name: 'Giao thành công' }));
    const form = screen.getByRole('form', { name: 'Giao thành công' });
    fireEvent.click(within(form).getByRole('checkbox', { name: 'Khách đã đồng kiểm và ký nhận' }));
    choose(form, 'ring.jpg');

    expect(await within(form).findByText('Chưa gửi được ảnh.')).toBeInTheDocument();
    const submit = within(form).getByRole('button', { name: 'Giao thành công' });
    expect(submit).toBeDisabled();

    fireEvent.click(within(form).getByRole('button', { name: 'Thử lại' }));
    await waitFor(() => expect(submit).toBeEnabled());
    const [first, again] = uploads(calls);
    expect(again.headers['Idempotency-Key']).toBe(first.headers['Idempotency-Key']);
    fireEvent.click(submit);
    await waitFor(() => expect(step(calls).proofPhotoIds).toEqual(['m-ok']));
  });

  it('asks a failed inspection for two photos with the hint of its reason, and lets a photo be removed', async () => {
    const calls = renderStaff(shipment('i'));

    fireEvent.click(await screen.findByRole('button', { name: 'Đồng kiểm không đạt' }));
    const form = screen.getByRole('form', { name: 'Đồng kiểm không đạt' });
    expect(within(form).getByText('Cần ít nhất 2 ảnh. Chọn lý do để xem cần chụp gì.')).toBeInTheDocument();
    fireEvent.click(within(form).getByRole('radio', { name: 'Sai mẫu' }));
    expect(within(form).getByText('Cần ít nhất 2 ảnh. Ảnh 1: tem kiện hàng. Ảnh 2: món hàng giao sai mẫu.')).toBeInTheDocument();
    fireEvent.click(within(form).getByRole('radio', { name: 'Sai size' }));
    expect(within(form).getByText('Cần ít nhất 2 ảnh. Ảnh 1: tem kiện hàng. Ảnh 2: nhãn ghi ni (size) của nhẫn.')).toBeInTheDocument();
    fireEvent.click(within(form).getByRole('radio', { name: 'Hàng lỗi hoặc hỏng' }));
    expect(within(form).getByText('Cần ít nhất 2 ảnh. Ảnh 1: tem kiện hàng. Ảnh 2: chỗ lỗi hoặc hỏng.')).toBeInTheDocument();
    fireEvent.click(within(form).getByRole('radio', { name: 'Sai mẫu' }));
    const submit = within(form).getByRole('button', { name: 'Đồng kiểm không đạt' });

    choose(form, 'label.jpg');
    await waitFor(() => expect(uploads(calls)).toHaveLength(1));
    expect(submit).toBeDisabled();
    choose(form, 'wrong.jpg', 'extra.jpg');
    await waitFor(() => expect(submit).toBeEnabled());
    // Three photos is the most, so the picker is gone.
    expect(within(form).queryByLabelText('Chọn ảnh')).toBeNull();

    fireEvent.click(within(form).getByRole('button', { name: /3$/ }));
    expect(URL.revokeObjectURL).toHaveBeenCalled();
    fireEvent.click(submit);
    await waitFor(() => expect(step(calls)).toEqual({
      action: 'INSPECTION_FAILED', reason: 'WRONG_ITEM', expectedVersion: 3, proofPhotoIds: ['m-1', 'm-2'],
    }));
  });

  it('refuses another file type and more than three photos', async () => {
    const calls = renderStaff(shipment('j'));

    fireEvent.click(await screen.findByRole('button', { name: 'Giao thành công' }));
    const form = screen.getByRole('form', { name: 'Giao thành công' });
    choose(form, 'anim.gif');
    expect(within(form).getByText('Chỉ nhận ảnh JPEG, PNG hoặc WebP.')).toBeInTheDocument();
    expect(uploads(calls)).toHaveLength(0);

    choose(form, 'a.jpg', 'b.jpg', 'c.jpg', 'd.jpg');
    expect(await within(form).findByText('Chỉ được tối đa 3 ảnh, các ảnh chọn thêm đã bị bỏ qua.')).toBeInTheDocument();
    await waitFor(() => expect(uploads(calls)).toHaveLength(3));
  });

  it('keeps three photos when a second choice comes while the first is still being prepared', async () => {
    const calls = renderStaff(shipment('q'));

    fireEvent.click(await screen.findByRole('button', { name: 'Giao thành công' }));
    const form = screen.getByRole('form', { name: 'Giao thành công' });
    choose(form, 'a.jpg', 'b.jpg');
    choose(form, 'c.jpg', 'd.jpg');

    expect(within(form).getByText('Chỉ được tối đa 3 ảnh, các ảnh chọn thêm đã bị bỏ qua.')).toBeInTheDocument();
    await waitFor(() => expect(uploads(calls)).toHaveLength(3));
    expect(within(form).getAllByRole('listitem')).toHaveLength(3);
    expect(within(form).getByText('3/3 ảnh', { exact: false })).toBeInTheDocument();
  });

  // FR-08-088 (amended 2026-12-20): a first or second failure only takes its reason.
  it('records a first or second failed delivery with its reason only', async () => {
    const calls = renderStaff(shipment('f', 'OUT_FOR_DELIVERY', { failedAttempts: 1 }));

    fireEvent.click(await screen.findByRole('button', { name: 'Giao không thành công' }));
    const form = screen.getByRole('form', { name: 'Giao không thành công' });
    expect(within(form).queryByLabelText('Chọn ảnh')).toBeNull();
    expect(within(form).queryByText(/Ảnh giao hàng/)).toBeNull();
    fireEvent.click(within(form).getByRole('radio', { name: 'Khách vắng khi shop đến' }));
    fireEvent.click(within(form).getByRole('button', { name: 'Giao không thành công' }));

    await waitFor(() => expect(step(calls)).toEqual({ action: 'FAIL', reason: 'CUSTOMER_ABSENT', expectedVersion: 3 }));
  });

  it('asks the third failed delivery, which sends the parcel back, for at least one photo', async () => {
    const calls = renderStaff(shipment('t', 'OUT_FOR_DELIVERY', { failedAttempts: 2 }));

    fireEvent.click(await screen.findByRole('button', { name: 'Giao không thành công' }));
    const form = screen.getByRole('form', { name: 'Giao không thành công' });
    expect(within(form).getByText('Lần giao không thành công thứ 3, đơn sẽ hoàn về shop. Cần ít nhất 1 ảnh: nơi giao (cửa nhà, sảnh…) hoặc kiện hàng.'))
      .toBeInTheDocument();
    fireEvent.click(within(form).getByRole('radio', { name: 'Khách vắng khi shop đến' }));
    const submit = within(form).getByRole('button', { name: 'Giao không thành công' });
    expect(submit).toBeDisabled();

    choose(form, 'door.jpg');
    await waitFor(() => expect(submit).toBeEnabled());
    fireEvent.click(submit);
    await waitFor(() => expect(step(calls)).toEqual({ action: 'FAIL', reason: 'CUSTOMER_ABSENT', expectedVersion: 3, proofPhotoIds: ['m-1'] }));
  });
});

describe('Proof photos in the history', () => {
  it('shows each step its own photos with the caption from the server, read only once the card is open', async () => {
    const calls = renderStaff(shipment('k'), {
      extra: {
        'GET /api/v1/staff/retail-shipments/k': json(200, { id: 'k', recipientPhone: '0900000000', history: [
          { id: 'h1', status: 'OUT_FOR_DELIVERY', createdAt: '2026-12-10T06:00:00Z', actorLabel: 'STAFF#3', proofPhotoCount: 0 },
          { id: 'h2', status: 'SCHEDULING', createdAt: '2026-12-10T07:05:00Z', actorLabel: 'STAFF#3', proofPhotoCount: 2 },
          { id: 'h3', status: 'OUT_FOR_DELIVERY', createdAt: '2026-12-10T08:00:00Z', actorLabel: 'STAFF#3', proofPhotoCount: 0 },
          { id: 'h4', status: 'RETURNING', createdAt: '2026-12-10T09:00:00Z', actorLabel: 'STAFF#3', proofPhotoCount: 1 },
        ] }),
        'GET /api/v1/staff/retail-shipments/k/proof-photos': json(200, { photos: [
          photo('p1', 'h2', 1, 'FAIL'), photo('p2', 'h2', 2, 'FAIL'), { ...photo('p3', 'h4', 1, 'INSPECTION_FAILED'), recordedAt: '2026-12-10T09:00:00Z' },
        ] }),
        'GET /api/v1/staff/retail-shipments/k/proof-photos/p1/content': () => image(),
        'GET /api/v1/staff/retail-shipments/k/proof-photos/p2/content': () => image(),
        'GET /api/v1/staff/retail-shipments/k/proof-photos/p3/content': () => image(),
      },
    });

    const title = await screen.findByText('ML-k');
    expect(calls.some(call => call.path.endsWith('/proof-photos'))).toBe(false);
    fireEvent.click(title);

    // Session 2026-12-20: the caption names the step, so a failed attempt never reads as a delivery.
    const captions = await screen.findAllByText('ML-k · Giao không thành công lúc 14:05 10/12/2026 · Nhân viên Trần Văn Giao');
    expect(captions).toHaveLength(2);
    expect(screen.getByText('ML-k · Đồng kiểm không đạt lúc 16:00 10/12/2026 · Nhân viên Trần Văn Giao')).toBeInTheDocument();
    expect(screen.queryByText(/Giao thành công lúc/)).toBeNull();
    // Each under the step that took it.
    const steps = title.closest('article').querySelectorAll('.order-timeline > li');
    expect(Array.from(steps).map(item => item.querySelectorAll('figure').length)).toEqual([0, 2, 0, 1]);
    await waitFor(() => expect(screen.getAllByRole('img', { name: /^Ảnh \d$/ })).toHaveLength(3));

    // Session 2026-12-20: a photo opens in its own viewer over the page, which moves between the photos of its step.
    const opener = within(steps[1]).getByRole('button', { name: 'Phóng to ảnh 1' });
    fireEvent.click(opener);
    let viewer = screen.getByRole('dialog', { name: 'Ảnh 1/2' });
    expect(within(viewer).getByRole('img', { name: 'Ảnh 1' })).toHaveAttribute('src', 'blob:preview');
    expect(within(viewer).getByText('ML-k · Giao không thành công lúc 14:05 10/12/2026 · Nhân viên Trần Văn Giao')).toBeInTheDocument();
    expect(within(viewer).getByRole('button', { name: 'Đóng' })).toHaveFocus();
    expect(document.body.style.overflow).toBe('hidden');

    fireEvent.click(within(viewer).getByRole('button', { name: 'Ảnh sau' }));
    viewer = screen.getByRole('dialog', { name: 'Ảnh 2/2' });
    fireEvent.keyDown(viewer, { key: 'ArrowRight' });
    expect(screen.getByRole('dialog', { name: 'Ảnh 1/2' })).toBeInTheDocument();

    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.body.style.overflow).toBe('');
    expect(opener).toHaveFocus();

    // A click outside the photo closes it too; the one photo of the failed inspection has no ‹ ›.
    fireEvent.click(within(steps[3]).getByRole('button', { name: 'Phóng to ảnh 1' }));
    viewer = screen.getByRole('dialog', { name: 'Ảnh 1/1' });
    expect(within(viewer).queryByRole('button', { name: 'Ảnh sau' })).toBeNull();
    fireEvent.click(viewer.parentElement);
    expect(screen.queryByRole('dialog')).toBeNull();
    // Clicks in the viewer do not reach the card, so the card stays open.
    expect(title.closest('article')).toHaveAttribute('aria-expanded', 'true');
  });
});

describe('Proof photos that cannot be read', () => {
  it('says so once for the whole history', async () => {
    renderStaff(shipment('u'), {
      extra: {
        'GET /api/v1/staff/retail-shipments/u': json(200, { id: 'u', recipientPhone: '0900000000', history: [
          { id: 'h1', status: 'SCHEDULING', createdAt: '2026-12-10T06:00:00Z', actorLabel: 'STAFF#3', proofPhotoCount: 1 },
          { id: 'h2', status: 'SCHEDULING', createdAt: '2026-12-10T07:05:00Z', actorLabel: 'STAFF#3', proofPhotoCount: 2 },
        ] }),
        'GET /api/v1/staff/retail-shipments/u/proof-photos': json(503, { code: 'RETAIL_PROOF_PHOTO_STORAGE_UNAVAILABLE', message: 'x' }),
      },
    });

    fireEvent.click(await screen.findByText('ML-u'));
    expect(await screen.findByText('Không mở được ảnh giao hàng.')).toBeInTheDocument();
    expect(screen.getAllByText('Không mở được ảnh giao hàng.')).toHaveLength(1);
  });
});

describe('Proof photos of the Member', () => {
  // Session 2026-12-20: like a delivery app, the delivered line of the card opens the "Giao thành công" photos.
  it('opens the photos of the delivery straight from the card', async () => {
    const order = {
      id: 'D2', locationId: 1, fulfilmentMethod: 'SHOP_DELIVERY', paymentState: 'PAID', fulfilmentState: 'DELIVERED',
      subtotal: '560000', shippingCharge: '30000', payableAmount: '590000', discountAmount: '0',
      orderedAt: '2026-12-09T03:00:00Z', paidAt: '2026-12-09T03:01:00Z', completedAt: '2026-12-10T07:05:00Z',
      checkoutId: 'c-D2', paymentMethod: 'VNPAY', counterPaymentDeadline: null, orderCode: 'ML-k', checkoutOrderCount: 1, paymentDeadline: null,
      items: [{ variantId: 11, productName: 'Nhẫn bạc', sku: 'CL-7', size: 7, quantity: 1, unitPrice: '560000', lineTotal: '560000', productId: 42 }],
      delivery: { method: 'SHOP_DELIVERY', fee: '30000', deliveryWindow: 'ANY_TIME', failures: [], customerReschedules: 0, proofPhotoCount: 3 },
    };
    mockFetch({
      'GET /api/v1/accounts/me/profile': json(200, { role: 'MEMBER', fullName: 'Khách' }),
      'GET /api/v1/members/me/ready-ring-orders': json(200, [order]),
      'GET /api/v1/product-selling-locations': json(200, [{ id: 1, name: 'Mland Hà Nội – Tây Hồ' }]),
      'GET /api/v1/members/me/ready-ring-orders/D2/proof-photos': json(200, { photos: [
        photo('f1', 'h1', 1, 'FAIL'), photo('d1', 'h2', 1), photo('d2', 'h2', 2),
      ] }),
      'GET /api/v1/members/me/ready-ring-orders/D2/proof-photos/d1/content': () => image(),
      'GET /api/v1/members/me/ready-ring-orders/D2/proof-photos/d2/content': () => image(),
    });
    renderRoutes(readyRingSalesRoutes, { path: '/member/orders' });

    const card = (await screen.findByRole('link', { name: /Nhẫn bạc/ })).closest('article');
    fireEvent.click(within(card).getByRole('button', { name: 'Xem ảnh giao hàng' }));

    // Only the photos of "Giao thành công"; the failed attempt's photo stays in the details.
    const viewer = await screen.findByRole('dialog', { name: 'Ảnh 1/2' });
    expect(within(viewer).getByText('ML-k · Giao thành công lúc 14:05 10/12/2026 · Nhân viên Trần Văn Giao')).toBeInTheDocument();
    await waitFor(() => expect(within(viewer).getByRole('img', { name: 'Ảnh 1' })).toHaveAttribute('src', 'blob:preview'));
    fireEvent.click(within(viewer).getByRole('button', { name: 'Đóng' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(within(card).queryByText('Mã đơn')).not.toBeInTheDocument();
  });

  it('shows the photos of the own shop delivery in the order details', async () => {
    const order = {
      id: 'D1', locationId: 1, fulfilmentMethod: 'SHOP_DELIVERY', paymentState: 'PAID', fulfilmentState: 'DELIVERED',
      subtotal: '560000', shippingCharge: '30000', payableAmount: '590000', discountAmount: '0',
      orderedAt: '2026-12-09T03:00:00Z', paidAt: '2026-12-09T03:01:00Z', completedAt: '2026-12-10T07:05:00Z',
      checkoutId: 'c-D1', paymentMethod: 'VNPAY', counterPaymentDeadline: null, orderCode: 'ML-k', checkoutOrderCount: 1, paymentDeadline: null,
      items: [{ variantId: 11, productName: 'Nhẫn bạc', sku: 'CL-7', size: 7, quantity: 1, unitPrice: '560000', lineTotal: '560000', productId: 42 }],
      delivery: { method: 'SHOP_DELIVERY', fee: '30000', deliveryWindow: 'ANY_TIME', failures: [], customerReschedules: 0, proofPhotoCount: 1 },
    };
    const calls = mockFetch({
      'GET /api/v1/accounts/me/profile': json(200, { role: 'MEMBER', fullName: 'Khách' }),
      'GET /api/v1/members/me/ready-ring-orders': json(200, [order]),
      'GET /api/v1/product-selling-locations': json(200, [{ id: 1, name: 'Mland Hà Nội – Tây Hồ' }]),
      'GET /api/v1/members/me/ready-ring-orders/D1/proof-photos': json(200, { photos: [photo('p1', 'h2', 1)] }),
      'GET /api/v1/members/me/ready-ring-orders/D1/proof-photos/p1/content': () => image(),
    });
    renderRoutes(readyRingSalesRoutes, { path: '/member/orders' });

    const card = (await screen.findByRole('link', { name: /Nhẫn bạc/ })).closest('article');
    // Read only once the details are open.
    expect(calls.some(call => call.path.endsWith('/proof-photos'))).toBe(false);
    fireEvent.click(within(card).getByRole('button', { name: /Bấm để xem chi tiết/ }));

    expect(await within(card).findByText('ML-k · Giao thành công lúc 14:05 10/12/2026 · Nhân viên Trần Văn Giao')).toBeInTheDocument();
    expect(within(card).getByText('Ảnh giao hàng')).toBeInTheDocument();
    await waitFor(() => expect(within(card).getByRole('img', { name: 'Ảnh 1' })).toHaveAttribute('src', 'blob:preview'));
  });
});

describe('Proof photo caption time', () => {
  it('writes the time of the step in Vietnam as HH:mm dd/MM/yyyy', () => {
    expect(captionTime('2026-12-10T17:30:00Z')).toBe('00:30 11/12/2026');
    expect(captionTime('not a time')).toBe('—');
  });
});
