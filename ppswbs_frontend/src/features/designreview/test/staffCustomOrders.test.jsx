import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi, describe, expect, it } from 'vitest';
import { fakeSession, json, mockFetch, renderRoutes } from '../../../test/render';
import { designReviewRoutes } from '../routes';

vi.mock('../../../shared/auth/RouteAccessGuard', () => import('../../../test/passThroughGuard'));

const open = (path, options) => renderRoutes(designReviewRoutes, { path, ...options });

describe('Staff & Manager Custom Order Operations Page (Dev C)', () => {
  it('renders Custom Orders Operations page with KPI cards and tab badges', async () => {
    mockFetch({
      'GET /api/v1/staff/custom-orders': json(200, [
        {
          customOrderReference: 'CO-PAID001',
          status: 'PAID',
          createdAt: new Date().toISOString(),
          customerName: 'Nguyễn Văn A',
          customerEmail: 'vana@example.com',
          designRequestId: 'dr-101',
          designRequestReference: 'DR-REQ101',
          designOriginalDescription: 'Yêu cầu nhẫn đôi hoa hồng',
          quote: {
            quoteReference: 'QUO-001',
            totalAmount: '20000000',
            currency: 'VND',
            status: 'PAID',
          },
          designSnapshot: {
            metalType: 'Vàng trắng 18k',
            gemstoneType: 'Kim cương tự nhiên',
            ringSize: '14',
            engravingText: 'A & B',
          },
        },
        {
          customOrderReference: 'CO-PROD002',
          status: 'IN_PRODUCTION',
          createdAt: new Date().toISOString(),
          customerName: 'Trần Thị B',
          customerEmail: 'thib@example.com',
          quote: {
            quoteReference: 'QUO-002',
            totalAmount: '12000000',
            currency: 'VND',
            status: 'PAID',
          },
        },
      ]),
    });

    open('/staff/custom-orders', { session: fakeSession('signed-in', { role: 'STAFF' }) });

    expect(await screen.findByText('Đơn gia công')).toBeInTheDocument();
    expect(screen.getByText('CO-PAID001')).toBeInTheDocument();
    expect(screen.getByText(/DR-REQ101/)).toBeInTheDocument();
    expect(screen.getByText('Nguyễn Văn A')).toBeInTheDocument();
    expect(screen.getByText(/Vàng trắng 18k/)).toBeInTheDocument();
    expect(screen.getByText(/Kim cương tự nhiên/)).toBeInTheDocument();
    expect(screen.getAllByText('Chuẩn bị gia công').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Đang gia công').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Sẵn sàng giao hàng').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Chờ nhận tại shop').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Hoàn thành').length).toBeGreaterThan(0);
  });

  it('allows Staff to transition PAID order to IN_PRODUCTION via radio button and confirmation popup', async () => {
    const user = userEvent.setup();
    let updatedStatusBody = null;

    mockFetch({
      'GET /api/v1/staff/custom-orders': json(200, [
        {
          customOrderReference: 'CO-ORDER123',
          status: 'PAID',
          createdAt: new Date().toISOString(),
          customerName: 'Lê Văn C',
          quote: {
            quoteReference: 'QUO-123',
            totalAmount: '15000000',
            currency: 'VND',
            status: 'PAID',
          },
        },
      ]),
      'PATCH /api/v1/staff/custom-orders/CO-ORDER123/status': (req) => {
        updatedStatusBody = req.body;
        return json(200, {
          customOrderReference: 'CO-ORDER123',
          status: 'IN_PRODUCTION',
          productionStatus: 'IN_PRODUCTION',
        });
      },
    });

    open('/staff/custom-orders', { session: fakeSession('signed-in', { role: 'STAFF' }) });

    // Find the action button for 'IN_PRODUCTION'
    const startBtn = await screen.findByRole('button', { name: /Bắt đầu chế tác/i });
    await user.click(startBtn);

    // Confirmation popup modal appears
    expect(await screen.findByText(/Xác nhận thay đổi trạng thái đơn hàng/i)).toBeInTheDocument();
    expect(screen.getAllByText(/CO-ORDER123/i).length).toBeGreaterThan(0);

    // Click confirm in modal
    const confirmBtn = screen.getByRole('button', { name: /Xác nhận chuyển/i });
    await user.click(confirmBtn);

    await waitFor(() => {
      expect(updatedStatusBody).toEqual({
        productionStatus: 'IN_PRODUCTION',
        status: 'IN_PRODUCTION',
      });
    });
  });

  it('keeps quote approval and customer payment states out of the production queue', async () => {
    mockFetch({
      'GET /api/v1/staff/custom-orders': json(200, [
        { customOrderReference: 'CO-QUOTE', status: 'QUOTE_PENDING' },
        { customOrderReference: 'CO-PAYMENT', status: 'FULL_PAYMENT_PENDING' },
        { customOrderReference: 'CO-PAID', status: 'PAID', productionStatus: 'PENDING' },
      ]),
    });

    open('/staff/custom-orders', { session: fakeSession('signed-in', { role: 'STAFF' }) });

    expect(await screen.findByText('CO-PAID')).toBeInTheDocument();
    expect(screen.queryByText('CO-QUOTE')).not.toBeInTheDocument();
    expect(screen.queryByText('CO-PAYMENT')).not.toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: /Quản lý duyệt/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: /Quản lý duyệt/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: /khách thanh toán/i })).not.toBeInTheDocument();
  });

  it('allows Staff to transition IN_PRODUCTION order to READY_FOR_FULFILMENT via radio button and confirmation popup', async () => {
    const user = userEvent.setup();
    let updatedStatusBody = null;

    mockFetch({
      'GET /api/v1/staff/custom-orders': json(200, [
        {
          customOrderReference: 'CO-PROD999',
          status: 'IN_PRODUCTION',
          createdAt: new Date().toISOString(),
          customerName: 'Hoàng Thị D',
          quote: {
            quoteReference: 'QUO-999',
            totalAmount: '18000000',
            currency: 'VND',
            status: 'PAID',
          },
        },
      ]),
      'PATCH /api/v1/staff/custom-orders/CO-PROD999/status': (req) => {
        updatedStatusBody = req.body;
        return json(200, {
          customOrderReference: 'CO-PROD999',
          status: 'READY_FOR_FULFILMENT',
          productionStatus: 'COMPLETED',
          fulfilmentStatus: 'READY_FOR_FULFILMENT',
        });
      },
    });

    open('/staff/custom-orders', { session: fakeSession('signed-in', { role: 'STAFF' }) });

    // Switch to IN_PRODUCTION tab
    const inProdTab = await screen.findByRole('tab', { name: /Đang gia công/i });
    await user.click(inProdTab);

    // Click action button for READY_FOR_FULFILMENT
    const readyBtn = await screen.findByRole('button', { name: /Hoàn thành chế tác & Sẵn sàng giao/i });
    await user.click(readyBtn);

    // Modal appears
    expect(await screen.findByText(/Xác nhận thay đổi trạng thái đơn hàng/i)).toBeInTheDocument();

    const confirmBtn = screen.getByRole('button', { name: /Xác nhận chuyển/i });
    await user.click(confirmBtn);

    await waitFor(() => {
      expect(updatedStatusBody).toEqual({
        productionStatus: 'COMPLETED',
        fulfilmentStatus: 'READY_FOR_FULFILMENT',
        status: 'READY_FOR_FULFILMENT',
      });
    });
  });

  it('supports Staff inner-city delivery PACKED transition and Manager manual custom refund confirmation', async () => {
    const user = userEvent.setup();
    let shipBody = null;

    mockFetch({
      'GET /api/v1/staff/custom-orders': json(200, [
        {
          customOrderReference: 'CO-SHOP-1',
          status: 'READY_FOR_FULFILMENT',
          productionStatus: 'COMPLETED',
          fulfilmentStatus: 'READY_FOR_FULFILMENT',
          shipmentStatus: 'PREPARING',
          fulfilmentMethod: 'SHOP_DELIVERY',
          createdAt: new Date().toISOString(),
          customerName: 'Nguyễn Thị Nội Thành',
          quote: { quoteReference: 'QUO-S1', totalAmount: '6000000', currency: 'VND', status: 'PAID' },
        },
      ]),
      'POST /api/v1/staff/custom-orders/CO-SHOP-1/shipment/transitions': (req) => {
        shipBody = req.body;
        return json(200, {
          customOrderReference: 'CO-SHOP-1',
          status: 'READY_FOR_FULFILMENT',
          fulfilmentStatus: 'AWAITING_SHIPPER',
          shipmentStatus: 'AWAITING_SHIPPER',
        });
      },
    });

    open('/staff/custom-orders', { session: fakeSession('signed-in', { role: 'STAFF' }) });
    await user.click(await screen.findByRole('tab', { name: /Sẵn sàng giao hàng/i }));
    const packBtn = await screen.findByRole('button', { name: /Đóng gói xong \(Chờ nhân viên nhận giao\)/i });
    await user.click(packBtn);

    await waitFor(() => {
      expect(shipBody).toEqual({ action: 'PACKED' });
    });

    // Manager Custom Refunds page
    let refundPayload = null;
    mockFetch({
      'GET /api/v1/manager/custom-refunds': json(200, [
        {
          refundReference: 'COR-001',
          customOrderReference: 'CO-DEF-1',
          cause: 'INSPECTION_FAILED',
          refundAmountVnd: 6030000,
          vnpayTransactionNo: 'VNP-ORIG-1',
          status: 'PENDING',
          createdAt: new Date().toISOString(),
        },
      ]),
      'POST /api/v1/manager/custom-refunds/COR-001/confirm': (req) => {
        refundPayload = req.body;
        return json(200, {
          refundReference: 'COR-001',
          customOrderReference: 'CO-DEF-1',
          cause: 'INSPECTION_FAILED',
          refundAmountVnd: 6030000,
          status: 'REFUNDED',
          refundTxCode: req.body.refundTxCode,
        });
      },
    });

    open('/manager/custom-refunds', { session: fakeSession('signed-in', { role: 'MANAGER' }) });
    expect(await screen.findByText('COR-001')).toBeInTheDocument();
    const txInput = screen.getByLabelText(/Mã giao dịch hoàn tiền cho COR-001/i);
    await user.type(txInput, 'VNP-REF-777');
    await user.click(screen.getByRole('button', { name: 'Xác nhận đã hoàn tiền' }));

    await waitFor(() => {
      expect(refundPayload).toEqual({ refundTxCode: 'VNP-REF-777' });
    });
  });

  it('classifies CANCELLED + RETURNING orders under RETURNING so RECEIVED_BACK button renders and shows modal errors inline', async () => {
    const user = userEvent.setup();
    let receivedBackBody = null;
    mockFetch({
      'GET /api/v1/staff/custom-orders': json(200, [
        {
          customOrderReference: 'CO-RET-1',
          status: 'CANCELLED',
          productionStatus: 'COMPLETED',
          fulfilmentStatus: 'RETURNING',
          shipmentStatus: 'RETURNING',
          fulfilmentMethod: 'SHOP_DELIVERY',
          createdAt: new Date().toISOString(),
          customerName: 'Khách Trả Hàng',
          quote: { quoteReference: 'QUO-R1', totalAmount: '5000000', currency: 'VND', status: 'PAID' },
        },
        {
          customOrderReference: 'CO-SCH-1',
          status: 'READY_FOR_FULFILMENT',
          productionStatus: 'COMPLETED',
          fulfilmentStatus: 'SCHEDULING',
          shipmentStatus: 'SCHEDULING',
          fulfilmentMethod: 'SHOP_DELIVERY',
          deliveryWindow: 'OFFICE_HOURS',
          createdAt: new Date().toISOString(),
          customerName: 'Khách Hẹn Lịch',
          quote: { quoteReference: 'QUO-S2', totalAmount: '5000000', currency: 'VND', status: 'PAID' },
        },
      ]),
      'POST /api/v1/staff/custom-orders/CO-RET-1/shipment/transitions': (req) => {
        receivedBackBody = req.body;
        return json(200, { customOrderReference: 'CO-RET-1', status: 'CANCELLED', fulfilmentStatus: 'RETURNED', shipmentStatus: 'RETURNED' });
      },
      'POST /api/v1/staff/custom-orders/CO-SCH-1/shipment/transitions': json(400, {
        message: 'Khung giờ hành chính chỉ nhận giao sáng/chiều từ Thứ 2 đến Thứ 6.',
      }),
    });

    open('/staff/custom-orders', { session: fakeSession('signed-in', { role: 'STAFF' }) });
    await user.click(await screen.findByRole('tab', { name: /Chờ nhận lại hàng/i }));
    const receivedBtn = await screen.findByRole('button', { name: /Xác nhận đã nhận lại hàng tại shop/i });
    await user.click(receivedBtn);

    await waitFor(() => {
      expect(receivedBackBody).toEqual({ action: 'RECEIVED_BACK' });
    });

    await user.click(await screen.findByRole('tab', { name: /Chờ hẹn lịch/i }));
    await user.click(await screen.findByRole('button', { name: /Chốt lịch hẹn giao/i }));
    await user.click(await screen.findByRole('button', { name: 'Xác nhận' }));

    const modalErr = await screen.findByTestId('shipment-modal-error');
    expect(modalErr).toHaveTextContent(/Khung giờ hành chính/);

    // Date picker must pre-enforce min & max (3-day window)
    const dateInput = document.querySelector('input[type="date"]');
    expect(dateInput).toHaveAttribute('min');
    expect(dateInput).toHaveAttribute('max');
  });

  it('blocks early DEPART before appointment, delivers with 1 click (no inspection/proxy), and restricts FAIL reason to DELIVERY_FAILED', async () => {
    const user = userEvent.setup();
    let deliveredBody = null;
    let failBody = null;

    const futureDate = '2099-12-31';
    mockFetch({
      'GET /api/v1/staff/custom-orders': json(200, [
        {
          customOrderReference: 'CO-EARLY-1',
          status: 'READY_FOR_FULFILMENT',
          productionStatus: 'COMPLETED',
          fulfilmentStatus: 'SCHEDULED',
          shipmentStatus: 'SCHEDULED',
          fulfilmentMethod: 'SHOP_DELIVERY',
          appointmentDate: futureDate,
          appointmentSlot: 'MORNING',
          createdAt: new Date().toISOString(),
          customerName: 'Khách Hẹn Tương Lai',
          quote: { quoteReference: 'QUO-E1', totalAmount: '4000000', currency: 'VND', status: 'PAID' },
        },
        {
          customOrderReference: 'CO-OUT-1',
          status: 'DELIVERING',
          productionStatus: 'COMPLETED',
          fulfilmentStatus: 'OUT_FOR_DELIVERY',
          shipmentStatus: 'OUT_FOR_DELIVERY',
          fulfilmentMethod: 'SHOP_DELIVERY',
          createdAt: new Date().toISOString(),
          customerName: 'Khách Đang Giao',
          quote: { quoteReference: 'QUO-O1', totalAmount: '5000000', currency: 'VND', status: 'PAID' },
        },
      ]),
      'POST /api/v1/staff/custom-orders/CO-OUT-1/shipment/transitions': (req) => {
        if (req.body.action === 'DELIVERED') deliveredBody = req.body;
        if (req.body.action === 'FAIL') failBody = req.body;
        return json(200, { customOrderReference: 'CO-OUT-1', status: 'CLOSED', fulfilmentStatus: 'DELIVERED', shipmentStatus: 'DELIVERED' });
      },
    });

    open('/staff/custom-orders', { session: fakeSession('signed-in', { role: 'STAFF' }) });

    // SCHEDULED: future appointment blocks DEPART
    await user.click(await screen.findByRole('tab', { name: /Đã hẹn lịch/i }));
    const departBtn = await screen.findByRole('button', { name: /Xuất phát đi giao/i });
    expect(departBtn).toBeDisabled();
    expect(screen.getByText(/Chưa đến thời hạn giao đã hẹn/i)).toBeInTheDocument();

    // OUT_FOR_DELIVERY: no INSPECTION_FAILED button; 1-click DELIVERED; FAIL only has DELIVERY_FAILED
    await user.click(await screen.findByRole('tab', { name: /Đang giao nội thành/i }));
    expect(screen.queryByRole('button', { name: /Đồng kiểm không đạt/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Giao thất bại/i }));
    const options = Array.from(document.querySelectorAll('select option')).map((o) => o.value);
    expect(options).toEqual(['DELIVERY_FAILED']);
    await user.click(screen.getByRole('button', { name: 'Xác nhận' }));
    await waitFor(() => expect(failBody).toEqual({ action: 'FAIL', reason: 'DELIVERY_FAILED' }));

    await user.click(screen.getByRole('button', { name: /Xác nhận đã giao/i }));
    await waitFor(() => expect(deliveredBody).toEqual({ action: 'DELIVERED' }));
  });
});
