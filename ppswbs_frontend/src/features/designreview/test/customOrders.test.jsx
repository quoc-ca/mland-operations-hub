import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi, describe, expect, it } from 'vitest';
import { fakeSession, json, mockFetch, renderRoutes } from '../../../test/render';
import { accountManagementApiClient, addressApiClient } from '../../accountmanagement';
import { designReviewRoutes } from '../routes';
import { resolveCustomCheckoutRedirectUrl } from '../workspace/CustomOrderCheckoutPage';

vi.mock('../../../shared/auth/RouteAccessGuard', () => import('../../../test/passThroughGuard'));

const open = (path, options) => renderRoutes(designReviewRoutes, { path, ...options });

describe('Feature-004 & Custom Manufacturing Frontend (Dev C)', () => {
  it('renders Orders tab by default with quote total, generation, and Pay Full Amount button', async () => {
    mockFetch({
      'GET /api/v1/members/me/custom-orders': json(200, {
        items: [
          {
            customOrderReference: 'CO-A1B2C3D4',
            status: 'FULL_PAYMENT_PENDING',
            createdAt: new Date().toISOString(),
            designRequestReference: 'DR-REQ777',
            designOriginalDescription: 'Thiết kế nhẫn hoa hồng',
            quote: {
              quoteReference: 'QUO-12345678',
              quoteGeneration: 1,
              totalAmount: '15000000',
              currency: 'VND',
              status: 'QUOTE_READY',
              expiresAt: new Date(Date.now() + 86400000).toISOString(),
              approvedByManager: true,
            },
            designSnapshot: {
              model: 'Classic Ring',
              material: 'Vàng 18k',
            },
          },
        ],
      }),
    });

    open('/account/my-custom-orders', { session: fakeSession('signed-in') });

    expect(await screen.findByText('CO-A1B2C3D4')).toBeInTheDocument();
    expect(screen.getByText(/^15\.000\.000\s₫$/)).toBeInTheDocument();
    expect(screen.getByText('Phiên bản báo giá: Lần #1')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Thanh toán toàn bộ/i })).toBeInTheDocument();
    expect(screen.getByText(/DR-REQ777/)).toBeInTheDocument();
    expect(screen.getByText(/Thiết kế nhẫn hoa hồng/)).toBeInTheDocument();

    // Invariant checks: NO cart, NO deposit, NO remaining balance
    expect(screen.queryByText(/thêm vào giỏ/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/đặt cọc/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/số dư còn lại/i)).not.toBeInTheDocument();
  });

  it('renders unified Member custom orders + unpromoted design requests (with clarification & Đang xử lý)', async () => {
    const user = userEvent.setup();
    mockFetch({
      'GET /api/v1/members/me/custom-orders': json(200, { items: [] }),
      'GET /api/v1/design-requests': json(200, [
        {
          id: 'req-001',
          requestReference: 'DR-REQ001',
          status: 'CLARIFICATION_REQUIRED',
          reviewStatus: 'CLARIFICATION_REQUIRED',
          requestVersion: 1,
          description: 'Mẫu nhẫn hoa văn lá',
          explanation: 'Vui lòng cung cấp thêm kích thước lòng nhẫn chính xác (size mm).',
          decisionExplanation: 'Vui lòng cung cấp thêm kích thước lòng nhẫn chính xác (size mm).',
        },
        {
          id: 'req-002',
          requestReference: 'DR-REQ002',
          status: 'QUOTE_PENDING',
          reviewStatus: 'QUOTE_PENDING',
          memberDisplayStatus: 'PROCESSING',
          requestVersion: 2,
          description: 'Mẫu nhẫn đang duyệt giá nội bộ',
        },
      ]),
    });

    open('/account/my-custom-orders', { session: fakeSession('signed-in') });

    expect(await screen.findByText('Đơn gia công của tôi')).toBeInTheDocument();
    expect(await screen.findByText('DR-REQ001')).toBeInTheDocument();
    expect(screen.getByText('DR-REQ002')).toBeInTheDocument();
    expect(screen.getByText('Đang xử lý')).toBeInTheDocument();
    expect(screen.getByText('Cần làm rõ thông tin')).toBeInTheDocument();
    expect(screen.getByText(/Vui lòng cung cấp thêm kích thước lòng nhẫn/i)).toBeInTheDocument();

    const clarifyBtn = screen.getByRole('button', { name: /Phản hồi làm rõ/i });
    expect(clarifyBtn).toBeInTheDocument();

    // Open clarification modal
    await user.click(clarifyBtn);
    expect(screen.getByText(/Phản hồi làm rõ yêu cầu \(DR-REQ001\)/i)).toBeInTheDocument();
  });

  it('renders cancelled state without Request New Quote button when quote is expired', async () => {
    mockFetch({
      'GET /api/v1/members/me/custom-orders': json(200, {
        items: [
          {
            customOrderReference: 'CO-EXPIRED01',
            status: 'CANCELLED',
            createdAt: new Date().toISOString(),
            quote: {
              quoteReference: 'QUO-EXP001',
              quoteGeneration: 1,
              totalAmount: '12000000',
              currency: 'VND',
              status: 'CANCELLED',
              expiresAt: new Date(Date.now() - 3600000).toISOString(), // 1 hour ago
            },
          },
        ],
      }),
    });

    open('/account/my-custom-orders', { session: fakeSession('signed-in') });

    expect(await screen.findByText('CO-EXPIRED01')).toBeInTheDocument();
    expect(screen.getByText('Đã hủy')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Yêu cầu báo giá mới/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Thanh toán toàn bộ/i })).not.toBeInTheDocument();
  });

  it('renders CustomOrderDetailPage with complete quote and stepper details', async () => {
    mockFetch({
      'GET /api/v1/members/me/custom-orders/CO-DETAIL99': json(200, {
        customOrderReference: 'CO-DETAIL99',
        status: 'FULL_PAYMENT_PENDING',
        createdAt: new Date().toISOString(),
        designRequestReference: 'DR-LINKED123',
        designOriginalDescription: 'Yêu cầu đính đá kim cương 3ly viền tròn',
        staffExplanation: 'Đã duyệt phương án đính đá viền.',
        designImages: [{ imageReference: 'IMG-REF-01', originalFilename: 'sample.png' }],
        quote: {
          quoteReference: 'QUO-DET99',
          quoteGeneration: 2,
          totalAmount: '20000000',
          currency: 'VND',
          status: 'QUOTE_READY',
          expiresAt: new Date(Date.now() + 172800000).toISOString(),
          approvedByManager: true,
          managerReason: 'Đã thẩm duyệt chi tiết kỹ thuật phôi nhẫn.',
        },
        designSnapshot: {
          model: 'Solitaire Gold Ring',
          material: 'Vàng trắng 14k',
          fingerSize: '12',
        },
      }),
    });

    open('/account/my-custom-orders/CO-DETAIL99', { session: fakeSession('signed-in') });

    expect(await screen.findByText('CO-DETAIL99')).toBeInTheDocument();
    expect(screen.getByText(/^20\.000\.000\s₫$/)).toBeInTheDocument();
    expect(screen.getByText('Phiên bản báo giá: Lần #2')).toBeInTheDocument();
    expect(screen.getByText(/Đã thẩm duyệt chi tiết kỹ thuật/i)).toBeInTheDocument();
    expect(screen.getByText('Solitaire Gold Ring')).toBeInTheDocument();
    expect(screen.getByText(/Thanh toán toàn bộ 20\.000\.000\s₫ qua VNPay/i)).toBeInTheDocument();
    expect(screen.getByText(/DR-LINKED123/)).toBeInTheDocument();
    expect(screen.getByText(/Yêu cầu đính đá kim cương 3ly viền tròn/)).toBeInTheDocument();
    expect(screen.getByText(/Đã duyệt phương án đính đá viền/)).toBeInTheDocument();
    expect(screen.getByAltText('sample.png')).toBeInTheDocument();

    // No cart or balance
    expect(screen.queryByText(/thêm vào giỏ/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/đặt cọc/i)).not.toBeInTheDocument();
  });

  it('supports SHOP_DELIVERY out-of-zone fallback and switching to free indefinite PICKUP on CheckoutPage', async () => {
    const user = userEvent.setup();
    vi.spyOn(accountManagementApiClient, 'getOwnProfile').mockResolvedValue({
      id: 5001,
      emailVerified: true,
      role: 'MEMBER',
      fullName: 'Nguyen Van A',
      phone: '0901234567',
    });
    vi.spyOn(addressApiClient, 'getOwnAddresses').mockResolvedValue([
      {
        id: 10,
        recipientName: 'Nguyen Van A',
        phone: '0901234567',
        provinceName: 'Tỉnh Xa',
        communeName: 'Xã Xa',
        streetAddress: '99 Đường Xa',
        isDefault: true,
      },
    ]);
    const calls = mockFetch({
      'GET /api/v1/members/me/custom-orders/CO-CHK1': json(200, {
        customOrderReference: 'CO-CHK1',
        status: 'FULL_PAYMENT_PENDING',
        quote: {
          quoteReference: 'QUO-CHK1',
          totalAmount: 5000000,
          expiresAt: new Date(Date.now() + 86400000).toISOString(),
          approvedByManager: true,
        },
      }),
      'GET /api/v1/members/me/custom-orders/pickup-branches': json(200, [
        { locationId: 2, code: 'HN-02', name: 'Mland Cầu Giấy' },
      ]),
      'POST /api/v1/members/me/custom-orders/CO-CHK1/shipping-quote': (req) => {
        if (req.body.fulfilmentMethod === 'PICKUP') {
          return json(200, {
            shippingQuoteId: 91,
            fulfilmentMethod: 'PICKUP',
            shippingFeeVnd: 0,
            pickupLocationId: 2,
            pickupLocationName: 'Mland Cầu Giấy',
            deliveryAvailable: true,
          });
        }
        return json(422, {
          code: 'CUSTOM_DELIVERY_OUT_OF_ZONE',
          message: 'Địa chỉ nằm ngoài khu vực giao nội thành áp dụng.',
        });
      },
      'POST /api/v1/members/me/custom-orders/CO-CHK1/payment': json(201, {
        paymentUrl: 'https://sandbox.vnpayment.vn/mock',
      }),
    });

    open('/account/my-custom-orders/CO-CHK1/checkout', { session: fakeSession('signed-in') });

    expect(await screen.findByTestId('co-shipping-error')).toBeInTheDocument();
    expect(screen.getByText(/ngoài khu vực giao nội thành/i)).toBeInTheDocument();

    // Switch via shortcut button to free PICKUP
    await user.click(screen.getByTestId('co-switch-pickup-shortcut'));
    expect(await screen.findByTestId('co-pickup-branch-select')).toBeInTheDocument();
    expect(screen.getByText(/giữ vô thời hạn/i)).toBeInTheDocument();
    expect(await screen.findByTestId('co-total-payable')).toHaveTextContent(/5\.000\.000/);

    expect(calls.some(c => c.path.includes('shipping-quote') && c.body?.fulfilmentMethod === 'PICKUP')).toBe(true);
    vi.restoreAllMocks();
  });

  it('allows Member to switch SHOP_DELIVERY order to indefinite PICKUP and renders refund card on CustomOrderDetailPage', async () => {
    const user = userEvent.setup();
    mockFetch({
      'GET /api/v1/members/me/custom-orders/CO-SW99': json(200, {
        customOrderReference: 'CO-SW99',
        status: 'READY_FOR_FULFILMENT',
        productionStatus: 'COMPLETED',
        fulfilmentStatus: 'SCHEDULED',
        shipmentStatus: 'SCHEDULED',
        fulfilmentMethod: 'SHOP_DELIVERY',
        deliveryWindow: 'OFFICE_HOURS',
        pickupLocationName: 'Mland Hoàn Kiếm',
        shippingFeeVnd: 30000,
        trackingNumber: 'SHOP-1234567890',
        shipperName: 'Staff Giao',
        shipperPhone: '0912345678',
        appointmentDate: '2026-12-20',
        appointmentSlot: 'MORNING',
        createdAt: new Date().toISOString(),
        quote: { quoteReference: 'QUO-SW99', totalAmount: 8000000, status: 'PAID' },
      }),
      'POST /api/v1/members/me/custom-orders/CO-SW99/switch-to-pickup': json(200, {
        customOrderReference: 'CO-SW99',
        status: 'READY_FOR_PICKUP',
        productionStatus: 'COMPLETED',
        fulfilmentStatus: 'READY_FOR_PICKUP',
        shipmentStatus: 'READY_FOR_PICKUP',
        fulfilmentMethod: 'PICKUP',
        pickupLocationName: 'Mland Hoàn Kiếm',
        shippingFeeVnd: 30000,
        trackingNumber: 'SHOP-1234567890',
        refundRequest: {
          refundReference: 'COR-SW99',
          cause: 'SWITCHED_TO_PICKUP',
          refundAmountVnd: 30000,
          status: 'PENDING',
        },
        quote: { quoteReference: 'QUO-SW99', totalAmount: 8000000, status: 'PAID' },
      }),
    });

    open('/account/my-custom-orders/CO-SW99', { session: fakeSession('signed-in') });

    const switchBtn = await screen.findByTestId('co-switch-to-pickup-btn');
    await user.click(switchBtn);
    await user.click(await screen.findByRole('button', { name: 'Xác nhận chuyển' }));

    const refundCard = await screen.findByTestId('co-refund-card');
    expect(within(refundCard).getByText(/COR-SW99/)).toBeInTheDocument();
    expect(within(refundCard).getByText(/30\.000\s₫/)).toBeInTheDocument();
  });

  it('routes custom checkout paymentUrl to local simulator when VITE_PAYMENT_SIMULATOR_BASE_URL is configured', () => {
    const payUrl = 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html?vnp_Amount=88000000&vnp_TxnRef=CO-E9EBC319-123';
    expect(resolveCustomCheckoutRedirectUrl(payUrl, 'http://localhost:5173/')).toBe(
      'http://localhost:5173/api/v1/integrations/payments/simulator/CO-E9EBC319-123'
    );
    expect(resolveCustomCheckoutRedirectUrl(payUrl, '')).toBe(payUrl);
  });
});
