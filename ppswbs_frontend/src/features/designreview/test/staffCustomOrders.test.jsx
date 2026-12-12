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
    expect(screen.getAllByText('Chờ GHTK lấy hàng').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Đã giao GHTK').length).toBeGreaterThan(0);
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
});
