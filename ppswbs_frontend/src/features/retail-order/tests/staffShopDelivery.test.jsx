import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { json, mockFetch, renderRoutes } from '../../../test/render';
import { StaffOrders } from '../ui/manager/StaffRetailOrdersPage';
import { shipmentTab } from '../ui/manager/staffTabs';
import { appointmentReached, bookableDates, bookableSlots, failureReasons } from '../ui/shopDelivery';

// T132: jsdom has no canvas, so the photo is sent as chosen.
vi.mock('../ui/shrinkProofPhoto', () => ({ shrinkProofPhoto: async file => ({ blob: file, name: file.name }) }));
URL.createObjectURL = () => 'blob:preview';
URL.revokeObjectURL = () => {};

// FE-08 T100 (FR-08-059 to FR-08-064, FR-08-077) with the wording and the "Đồng nghiệp đang giao" section of
// Session 2026-12-10.
let role = 'STAFF';
vi.mock('../../../shared/auth/useRole', () => ({ useRole: () => role }));

// Thursday 10/12/2026, 09:00 in Vietnam.
const NOW = new Date('2026-12-10T02:00:00Z');

const facts = overrides => ({
  deliveryWindow: 'ANY_TIME', shipperName: null, shipperPhone: null, takenByMe: false, appointmentDate: null, appointmentSlot: null,
  failedAttempts: 0, customerReschedules: 0, receiverName: null, ...overrides,
});
const taken = overrides => facts({ takenByMe: true, shipperName: 'Nhân viên A', shipperPhone: '0911000001', ...overrides });
const shipment = (id, status, shopDelivery = facts()) => ({
  id, branchOrderId: `o-${id}`, orderCode: `ML-${id}`, locationId: 1, mockTrackingNumber: `S${id}`, status, version: 3,
  recipientName: `Khách ${id}`, wardName: 'Phường Cửa Nam', provinceName: 'Thành phố Hà Nội', createdAt: '2026-12-10T01:00:00Z',
  payableAmount: '2030000', itemQuantity: 1, fulfilmentMethod: 'SHOP_DELIVERY', shopDelivery,
});

function renderPage(shipments, { actor = 'STAFF', tab, transition } = {}) {
  role = actor;
  const steps = Object.fromEntries(shipments.map(row => [`POST /api/v1/staff/retail-shipments/${row.id}/transitions`,
    call => (transition ? transition(call) : json(200, { id: row.id, status: 'SCHEDULING', version: 4 }))]));
  // T132: each chosen photo is uploaded at once and answers with its media id m-1, m-2, …
  let uploaded = 0;
  const uploads = Object.fromEntries(shipments.map(row => [`POST /api/v1/staff/retail-shipments/${row.id}/proof-photos`,
    () => json(201, { mediaId: `m-${++uploaded}`, contentType: 'image/jpeg', byteCount: 1 })]));
  const calls = mockFetch({
    'GET /api/v1/staff/retail-pickups': json(200, []),
    'GET /api/v1/staff/retail-shipments': call => json(200, { items: shipments.filter(row => row.status === call.query.status) }),
    'GET /api/v1/product-selling-locations': json(200, []),
    ...steps,
    ...uploads,
  });
  renderRoutes([{ path: '/staff/retail-orders', element: <StaffOrders initialTab={tab} /> }], { path: '/staff/retail-orders' });
  return calls;
}
const sent = calls => calls.find(call => call.method === 'POST' && call.path.endsWith('/transitions'))?.body;
const choosePhotos = (form, count) => fireEvent.change(within(form).getByLabelText('Chọn ảnh'), {
  target: { files: Array.from({ length: count }, (_, index) => new File(['x'], `p${index + 1}.jpg`, { type: 'image/jpeg' })) },
});
const labels = scope => within(scope).getAllByRole('radio').map(radio => radio.closest('label').textContent);

describe('Shop delivery on the Staff page', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('counts the shipper queue and the actor\'s own deliveries, and lists colleagues under Đơn tôi giao', async () => {
    renderPage([
      shipment('a', 'AWAITING_SHIPPER'),
      shipment('b', 'SCHEDULED', taken({ appointmentDate: '2026-12-12', appointmentSlot: 'MORNING', failedAttempts: 1, customerReschedules: 1 })),
      shipment('c', 'OUT_FOR_DELIVERY', facts({ shipperName: 'Nhân viên B', shipperPhone: '0911000002' })),
    ]);

    // Without a chosen tab the page opens the first tab with orders.
    const queue = await screen.findByRole('tab', { name: /Chờ nhận giao/ });
    await waitFor(() => expect(queue).toHaveAttribute('aria-selected', 'true'));
    expect(within(queue).getByText('1')).toBeInTheDocument();
    expect(screen.getByText('ML-a')).toBeInTheDocument();

    const mine = screen.getByRole('tab', { name: /Đơn tôi giao/ });
    expect(within(mine).getByText('1')).toBeInTheDocument();
    fireEvent.click(mine);
    const myCard = screen.getByText('ML-b').closest('article');
    expect(within(myCard).getByText(/· Shop giao$/)).toBeInTheDocument();
    expect(within(myCard).getByText('Đã hẹn giao')).toBeInTheDocument();
    expect(within(myCard).getByText('Người giao: Nhân viên A · 0911000001')).toBeInTheDocument();
    expect(within(myCard).getByText('Lịch hẹn: Sáng 12/12 (8:00–12:00)')).toBeInTheDocument();
    expect(within(myCard).getByText('Đang giao lần 2/3 · Đã dời lịch 1/2')).toBeInTheDocument();

    expect(screen.getByRole('heading', { name: 'Đồng nghiệp đang giao' })).toBeInTheDocument();
    const colleague = screen.getByText('ML-c').closest('article');
    expect(within(colleague).getByText('Người giao: Nhân viên B · 0911000002')).toBeInTheDocument();
    // A Staff member who delivers instead of the Staff in charge has the same steps.
    expect(within(colleague).getByRole('button', { name: 'Giao thành công' })).toBeInTheDocument();
  });

  it('reads every page of open work so an old order is not hidden behind newer ones, but only the newest history', async () => {
    role = 'STAFF';
    const pageOf = (status, page) => ({ PREPARING: [shipment('new', 'PREPARING'), shipment('old', 'PREPARING')],
      DELIVERED: [shipment('d1', 'DELIVERED'), shipment('d2', 'DELIVERED')] }[status] || [])[page];
    const calls = mockFetch({
      'GET /api/v1/staff/retail-pickups': json(200, []),
      'GET /api/v1/staff/retail-shipments': call => {
        const row = pageOf(call.query.status, Number(call.query.page));
        return json(200, { items: row ? [row] : [], totalPages: pageOf(call.query.status, 0) ? 2 : 0 });
      },
      'GET /api/v1/product-selling-locations': json(200, []),
    });
    renderRoutes([{ path: '/staff/retail-orders', element: <StaffOrders initialTab="PREPARING" /> }], { path: '/staff/retail-orders' });

    expect(await screen.findByText('ML-old')).toBeInTheDocument();
    expect(screen.getByText('ML-new')).toBeInTheDocument();
    const pages = status => calls.filter(call => call.query?.status === status).map(call => Number(call.query.page));
    expect(pages('PREPARING')).toEqual([0, 1]);
    expect(pages('DELIVERED')).toEqual([0]);
  });

  it('lets Staff take a delivery after confirming it', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const calls = renderPage([shipment('a', 'AWAITING_SHIPPER')], { tab: 'AWAITING_SHIPPER' });

    fireEvent.click(await screen.findByRole('button', { name: 'Nhận giao' }));

    expect(confirm).toHaveBeenCalledWith('Chuyển đơn ML-a sang “Chờ hẹn giao”?');
    await waitFor(() => expect(sent(calls)).toEqual({ action: 'TAKE', expectedVersion: 3 }));
    expect(await screen.findByText('Đơn ML-a: Chờ hẹn giao.')).toBeInTheDocument();
  });

  it('lets the Manager pack a shop delivery but not take it', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const calls = renderPage([shipment('a', 'AWAITING_SHIPPER'), shipment('p', 'PREPARING')], { actor: 'MANAGER', tab: 'AWAITING_SHIPPER' });

    expect(await screen.findByText('ML-a')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Nhận giao' })).toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: /Cần chuẩn bị/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Đã chuẩn bị xong' }));
    await waitFor(() => expect(sent(calls)).toEqual({ action: 'PACKED', expectedVersion: 3 }));
  });

  it('books only the dates and slots that the customer\'s window allows', async () => {
    const calls = renderPage([shipment('d', 'SCHEDULING', taken({ deliveryWindow: 'OFFICE_HOURS' }))], { tab: 'MY_DELIVERIES' });

    fireEvent.click(await screen.findByRole('button', { name: 'Hẹn giao' }));
    const form = screen.getByRole('form', { name: 'Hẹn giao' });
    // Thursday 09:00 with office hours: today and Friday, no weekend and no evening.
    const date = within(form).getByRole('combobox', { name: 'Ngày hẹn' });
    expect(within(date).getAllByRole('option').map(option => option.value)).toEqual(['2026-12-10', '2026-12-11']);
    expect(within(date).getAllByRole('option')[1]).toHaveTextContent('Thứ Sáu 11/12');
    expect(labels(form)).toEqual(['Sáng (8:00–12:00)', 'Chiều (12:00–17:00)']);
    const submit = within(form).getByRole('button', { name: 'Hẹn giao' });
    expect(submit).toBeDisabled();

    fireEvent.change(date, { target: { value: '2026-12-11' } });
    fireEvent.click(within(form).getByRole('radio', { name: 'Chiều (12:00–17:00)' }));
    fireEvent.click(submit);

    await waitFor(() => expect(sent(calls)).toEqual({ action: 'SCHEDULE', date: '2026-12-11', slot: 'AFTERNOON', expectedVersion: 3 }));
  });

  it('asks a shop change for its reason', async () => {
    const calls = renderPage([shipment('r', 'SCHEDULED', taken({ appointmentDate: '2026-12-10', appointmentSlot: 'AFTERNOON' }))], { tab: 'MY_DELIVERIES' });

    fireEvent.click(await screen.findByRole('button', { name: 'Shop đổi lịch' }));
    const form = screen.getByRole('form', { name: 'Shop đổi lịch' });
    fireEvent.click(within(form).getByRole('radio', { name: 'Tối (17:00–20:00)' }));
    expect(within(form).getByRole('button', { name: 'Shop đổi lịch' })).toBeDisabled();
    fireEvent.click(within(form).getByRole('radio', { name: 'Nhân viên giao bận' }));
    fireEvent.click(within(form).getByRole('button', { name: 'Shop đổi lịch' }));

    await waitFor(() => expect(sent(calls)).toEqual({
      action: 'RESCHEDULE_SHOP', date: '2026-12-10', slot: 'EVENING', reason: 'SHIPPER_UNAVAILABLE', expectedVersion: 3,
    }));
  });

  it('offers only the failure reasons of the state and no third customer reschedule', async () => {
    const calls = renderPage([
      shipment('e', 'SCHEDULED', taken({ appointmentDate: '2026-12-11', appointmentSlot: 'MORNING', customerReschedules: 2 })),
      shipment('f', 'OUT_FOR_DELIVERY', taken()),
    ], { tab: 'MY_DELIVERIES' });

    const scheduled = (await screen.findByText('ML-e')).closest('article');
    expect(within(scheduled).queryByRole('button', { name: 'Khách dời lịch' })).toBeNull();
    // Tomorrow's appointment: the departure waits for it (FR-08-063).
    expect(within(scheduled).getByRole('button', { name: 'Bắt đầu giao' })).toBeDisabled();
    fireEvent.click(within(scheduled).getByRole('button', { name: 'Giao không thành công' }));
    expect(labels(scheduled)).toEqual(['Không liên lạc được (3 cuộc gọi trong ngày)', 'Khách xin dời lịch lần thứ 3']);

    const out = screen.getByText('ML-f').closest('article');
    fireEvent.click(within(out).getByRole('button', { name: 'Giao không thành công' }));
    expect(labels(out)).toEqual(['Không liên lạc được (3 cuộc gọi trong ngày)', 'Khách hẹn lại sau khi shop đã đi giao', 'Khách vắng khi shop đến']);
    fireEvent.click(within(out).getByRole('radio', { name: 'Khách vắng khi shop đến' }));
    fireEvent.click(within(out).getByRole('button', { name: 'Giao không thành công' }));

    await waitFor(() => expect(sent(calls)).toEqual({ action: 'FAIL', reason: 'CUSTOMER_ABSENT', expectedVersion: 3 }));
  });

  it('records a delivery to the recipient on the order only with the inspection, without a substitute receiver', async () => {
    const calls = renderPage([shipment('g', 'OUT_FOR_DELIVERY', taken())], { tab: 'MY_DELIVERIES' });

    fireEvent.click(await screen.findByRole('button', { name: 'Giao thành công' }));
    const form = screen.getByRole('form', { name: 'Giao thành công' });
    const submit = within(form).getByRole('button', { name: 'Giao thành công' });
    expect(submit).toBeDisabled();
    // Session 2026-12-12: no "Người nhận thay" choice and no receiver fields.
    expect(within(form).queryByRole('radio')).toBeNull();
    expect(within(form).queryByRole('textbox')).toBeNull();
    fireEvent.click(within(form).getByRole('checkbox', { name: 'Khách đã đồng kiểm và ký nhận' }));
    // T132 (FR-08-088): and with at least one uploaded photo.
    expect(submit).toBeDisabled();
    choosePhotos(form, 1);
    await waitFor(() => expect(submit).toBeEnabled());
    fireEvent.click(submit);

    await waitFor(() => expect(sent(calls)).toEqual({
      action: 'DELIVERED', inspectionConfirmed: true, receivedByRecipient: true, expectedVersion: 3, proofPhotoIds: ['m-1'],
    }));
  });

  // FR-08-063 (Thinh, 2026-12-22): "Bắt đầu giao" waits for the appointment date and the start of its slot.
  it('lets Staff start a delivery only once the appointment has come', async () => {
    renderPage([
      shipment('later', 'SCHEDULED', taken({ appointmentDate: '2026-12-10', appointmentSlot: 'AFTERNOON' })),
      shipment('now', 'SCHEDULED', taken({ appointmentDate: '2026-12-10', appointmentSlot: 'MORNING' })),
      shipment('missed', 'SCHEDULED', taken({ appointmentDate: '2026-12-09', appointmentSlot: 'EVENING' })),
    ], { tab: 'MY_DELIVERIES' });

    const later = (await screen.findByText('ML-later')).closest('article');
    expect(within(later).getByRole('button', { name: 'Bắt đầu giao' })).toBeDisabled();
    expect(within(later).getByRole('note')).toHaveTextContent(/Chưa đến lịch hẹn .*“Khách dời lịch” trước/);
    for (const code of ['ML-now', 'ML-missed']) {
      const card = screen.getByText(code).closest('article');
      expect(within(card).getByRole('button', { name: 'Bắt đầu giao' })).toBeEnabled();
      expect(within(card).queryByRole('note')).toBeNull();
    }
  });

  it('reads the details of an open card again after a step instead of leaving them loading', async () => {
    const reads = [];
    const calls = mockFetch({
      'GET /api/v1/staff/retail-pickups': json(200, []),
      'GET /api/v1/staff/retail-shipments': call => json(200, { items: call.query.status === 'SCHEDULED' ? [shipment('k', 'SCHEDULED', taken())] : [] }),
      'GET /api/v1/product-selling-locations': json(200, []),
      'GET /api/v1/staff/retail-shipments/k': () => {
        reads.push(1);
        return json(200, { id: 'k', recipientPhone: '0900000000', history: reads.length === 1
          ? [{ status: 'SCHEDULED', createdAt: '2026-12-10T01:00:00Z', actorLabel: 'STAFF#3' }]
          : [{ status: 'SCHEDULED', createdAt: '2026-12-10T01:00:00Z', actorLabel: 'STAFF#3' }, { status: 'OUT_FOR_DELIVERY', createdAt: '2026-12-10T02:00:00Z', actorLabel: 'STAFF#3' }] });
      },
      'POST /api/v1/staff/retail-shipments/k/transitions': json(200, { id: 'k', status: 'OUT_FOR_DELIVERY', version: 4 }),
    });
    role = 'STAFF';
    renderRoutes([{ path: '/staff/retail-orders', element: <StaffOrders initialTab="MY_DELIVERIES" /> }], { path: '/staff/retail-orders' });

    vi.spyOn(window, 'confirm').mockReturnValue(true);
    fireEvent.click(await screen.findByText('ML-k'));
    await waitFor(() => expect(reads).toHaveLength(1));
    fireEvent.click(screen.getByRole('button', { name: 'Bắt đầu giao' }));
    await waitFor(() => expect(calls.some(call => call.method === 'POST')).toBe(true));
    await waitFor(() => expect(reads).toHaveLength(2));
    expect(screen.queryByText('Đang tải…')).toBeNull();
  });

  // T103 (FR-08-065, Session 2026-12-10): "Đồng kiểm không đạt" with its reason.
  it('records a failed inspection only with one of its reasons', async () => {
    const calls = renderPage([shipment('i', 'OUT_FOR_DELIVERY', taken())], { tab: 'MY_DELIVERIES', transition: () => json(200, { id: 'i', status: 'RETURNING', version: 4 }) });

    fireEvent.click(await screen.findByRole('button', { name: 'Đồng kiểm không đạt' }));
    const form = screen.getByRole('form', { name: 'Đồng kiểm không đạt' });
    expect(labels(form)).toEqual(['Sai mẫu', 'Sai size', 'Hàng lỗi hoặc hỏng']);
    const submit = within(form).getByRole('button', { name: 'Đồng kiểm không đạt' });
    expect(submit).toBeDisabled();
    fireEvent.click(within(form).getByRole('radio', { name: 'Sai size' }));
    // T132 (FR-08-088): and with the parcel label and the fault.
    expect(submit).toBeDisabled();
    choosePhotos(form, 2);
    await waitFor(() => expect(submit).toBeEnabled());
    fireEvent.click(submit);

    await waitFor(() => expect(sent(calls)).toEqual({
      action: 'INSPECTION_FAILED', reason: 'WRONG_SIZE', expectedVersion: 3, proofPhotoIds: ['m-1', 'm-2'],
    }));
  });

  it('offers no failed inspection before the shipper leaves', async () => {
    renderPage([shipment('j', 'SCHEDULED', taken({ appointmentDate: '2026-12-11', appointmentSlot: 'MORNING' }))], { tab: 'MY_DELIVERIES' });
    const card = (await screen.findByText('ML-j')).closest('article');
    expect(within(card).queryByRole('button', { name: 'Đồng kiểm không đạt' })).toBeNull();
  });

  // T104 (FR-08-073, Session 2026-12-10): "Đã nhận lại hàng" in the tab Chờ nhận lại hàng, asked again.
  it('lets Staff confirm a shop delivery or a GHTK parcel is back after asking again', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValue(true);
    const ghtk = { ...shipment('l', 'RETURNING', null), fulfilmentMethod: 'GHTK' };
    const calls = renderPage([shipment('k', 'RETURNING', taken({ failedAttempts: 3 })), ghtk], {
      tab: 'AWAITING_RETURN', transition: () => json(200, { id: 'k', status: 'RETURNED', version: 4 }),
    });

    expect(await screen.findByRole('tab', { name: /Chờ nhận lại hàng/ })).toHaveTextContent('2');
    const shop = (await screen.findByText('ML-k')).closest('article');
    fireEvent.click(within(shop).getByRole('button', { name: 'Đã nhận lại hàng' }));
    expect(confirm).toHaveBeenLastCalledWith('Chuyển đơn ML-k sang “Đã nhận lại hàng”?');
    expect(calls.some(call => call.method === 'POST')).toBe(false);
    fireEvent.click(within(shop).getByRole('button', { name: 'Đã nhận lại hàng' }));
    await waitFor(() => expect(sent(calls)).toEqual({ action: 'RECEIVED_BACK', expectedVersion: 3 }));

    const parcel = screen.getByText('ML-l').closest('article');
    fireEvent.click(within(parcel).getByRole('button', { name: 'Đã nhận lại hàng' }));
    await waitFor(() => expect(calls.filter(call => call.method === 'POST').map(call => call.path))
      .toContain('/api/v1/staff/retail-shipments/l/transitions'));
  });

  it('shows the Manager the goods on their way back without the confirmation', async () => {
    renderPage([shipment('m', 'RETURNING', taken())], { actor: 'MANAGER', tab: 'AWAITING_RETURN' });
    const card = (await screen.findByText('ML-m')).closest('article');
    expect(within(card).queryByRole('button', { name: 'Đã nhận lại hàng' })).toBeNull();
  });

  it('keeps the form open and explains a refused delivery', async () => {
    renderPage([shipment('h', 'OUT_FOR_DELIVERY', taken())], {
      tab: 'MY_DELIVERIES',
      transition: () => json(409, { code: 'RETAIL_SHIPMENT_STALE', message: 'Đơn vừa được cập nhật, hãy tải lại rồi thử lại.' }),
    });

    fireEvent.click(await screen.findByRole('button', { name: 'Giao thành công' }));
    const form = screen.getByRole('form', { name: 'Giao thành công' });
    fireEvent.click(within(form).getByRole('checkbox', { name: 'Khách đã đồng kiểm và ký nhận' }));
    choosePhotos(form, 1);
    await waitFor(() => expect(within(form).getByRole('button', { name: 'Giao thành công' })).toBeEnabled());
    fireEvent.click(within(form).getByRole('button', { name: 'Giao thành công' }));

    expect(await screen.findByText('Đơn vừa được cập nhật, hãy tải lại rồi thử lại.')).toBeInTheDocument();
    expect(screen.getByRole('form', { name: 'Giao thành công' })).toBeInTheDocument();
  });
});

describe('Shop delivery rules on the Staff page', () => {
  it('offers today to three days later, without weekends and evenings for office hours, and drops ended slots', () => {
    expect(bookableDates('ANY_TIME', NOW)).toEqual(['2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13']);
    expect(bookableDates('OFFICE_HOURS', NOW)).toEqual(['2026-12-10', '2026-12-11']);
    expect(bookableSlots('2026-12-12', 'ANY_TIME', NOW)).toEqual(['MORNING', 'AFTERNOON', 'EVENING']);
    expect(bookableSlots('2026-12-12', 'OFFICE_HOURS', NOW)).toEqual([]);
    // 13:00 in Vietnam: the morning of today has ended.
    expect(bookableSlots('2026-12-10', 'ANY_TIME', new Date('2026-12-10T06:00:00Z'))).toEqual(['AFTERNOON', 'EVENING']);
    // 20:30 in Vietnam: nothing is left today.
    expect(bookableDates('ANY_TIME', new Date('2026-12-10T13:30:00Z'))).toEqual(['2026-12-11', '2026-12-12', '2026-12-13']);
    // 17:30 UTC is already Friday 00:30 in Vietnam: Friday, then Monday.
    expect(bookableDates('OFFICE_HOURS', new Date('2026-12-10T17:30:00Z'))).toEqual(['2026-12-11', '2026-12-14']);
  });

  it('reaches an appointment on its date from the start of its slot, Vietnam time', () => {
    expect(appointmentReached(null, null)).toBe(true);
    expect(appointmentReached('2026-12-11', 'MORNING', new Date('2026-12-10T16:59:00Z'))).toBe(false); // 23:59 the day before
    expect(appointmentReached('2026-12-11', 'MORNING', new Date('2026-12-11T00:59:00Z'))).toBe(false); // 7:59
    expect(appointmentReached('2026-12-11', 'MORNING', new Date('2026-12-11T01:00:00Z'))).toBe(true); // 8:00
    expect(appointmentReached('2026-12-11', 'EVENING', new Date('2026-12-11T09:59:00Z'))).toBe(false); // 16:59
    expect(appointmentReached('2026-12-11', 'EVENING', new Date('2026-12-11T10:00:00Z'))).toBe(true); // 17:00
    expect(appointmentReached('2026-12-11', 'EVENING', new Date('2026-12-12T02:00:00Z'))).toBe(true); // missed, next day
  });

  it('accepts the failure reasons of each state', () => {
    expect(failureReasons('SCHEDULING')).toEqual(['NO_ANSWER']);
    expect(failureReasons('SCHEDULED', 1)).toEqual(['NO_ANSWER']);
    expect(failureReasons('SCHEDULED', 2)).toEqual(['NO_ANSWER', 'CUSTOMER_RESCHEDULED_TOO_OFTEN']);
    expect(failureReasons('OUT_FOR_DELIVERY')).toEqual(['NO_ANSWER', 'CUSTOMER_POSTPONED', 'CUSTOMER_ABSENT']);
    expect(failureReasons('AWAITING_SHIPPER')).toEqual([]);
  });

  it('puts each shipment state in its tab, colleagues apart, and leaves the switch to pickup out', () => {
    expect(shipmentTab({ status: 'PREPARING' })).toBe('PREPARING');
    expect(shipmentTab({ status: 'AWAITING_SHIPPER' })).toBe('AWAITING_SHIPPER');
    expect(shipmentTab({ status: 'SCHEDULED', shopDelivery: { takenByMe: true } })).toBe('MY_DELIVERIES');
    expect(shipmentTab({ status: 'OUT_FOR_DELIVERY', shopDelivery: { takenByMe: false } })).toBe('COLLEAGUE_DELIVERIES');
    expect(shipmentTab({ status: 'READY_FOR_CARRIER' })).toBe('AWAITING_CARRIER');
    expect(shipmentTab({ status: 'IN_TRANSIT' })).toBe('HANDED_OVER');
    expect(shipmentTab({ status: 'DELIVERED' })).toBe('HISTORY');
    // T104 (FR-08-073): Chờ nhận lại hàng, then Hoàn thành; the switch to pickup is T106.
    expect(shipmentTab({ status: 'RETURNING' })).toBe('AWAITING_RETURN');
    expect(shipmentTab({ status: 'RETURNED' })).toBe('HISTORY');
    expect(shipmentTab({ status: 'SWITCHED_TO_PICKUP' })).toBeNull();
  });
});
