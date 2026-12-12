import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Link } from 'react-router';
import { useHttp } from '../../../shared/api/useHttp';
import { useRole } from '../../../shared/auth/useRole';
import { designReviewApi } from '../api/designReviewApi';
import {
  ORDER_STAGES,
  getOrderStage,
  getStageConfig,
  getOrderBadgeInfo,
  getProductionStatusLabel,
  getFulfilmentStatusLabel,
} from '../customOrderStatus';
import DesignImage from '../components/DesignImage';
import Design3dDetailModal from '../components/Design3dDetailModal';
import '../designreview.css';

const formatVND = (val) => {
  if (!val && val !== 0) return '---';
  try {
    return new Intl.NumberFormat('vi-VN').format(Number(val)) + ' ₫';
  } catch {
    return `${val} ₫`;
  }
};

const TABS = [
  { id: 'PAID', vi: 'Chuẩn bị gia công', en: 'Preparing production' },
  { id: 'IN_PRODUCTION', vi: 'Đang gia công', en: 'In production' },
  { id: 'READY_FOR_FULFILMENT', vi: 'Sẵn sàng giao hàng', en: 'Ready for fulfilment' },
  { id: 'AWAITING_SHIPPER', vi: 'Chờ nhân viên nhận giao', en: 'Awaiting shipper' },
  { id: 'SCHEDULING', vi: 'Chờ hẹn lịch', en: 'Scheduling' },
  { id: 'SCHEDULED', vi: 'Đã hẹn lịch', en: 'Scheduled' },
  { id: 'OUT_FOR_DELIVERY', vi: 'Đang giao nội thành', en: 'Out for delivery' },
  { id: 'RETURNING', vi: 'Chờ nhận lại hàng', en: 'Returning' },
  { id: 'READY_FOR_PICKUP', vi: 'Chờ nhận tại shop', en: 'Ready for pickup' },
  { id: 'READY_FOR_CARRIER', vi: 'Chờ GHTK lấy hàng', en: 'Ready for GHTK pickup' },
  { id: 'DELIVERING', vi: 'Đã giao GHTK', en: 'Handed to GHTK' },
  { id: 'CLOSED', vi: 'Hoàn thành', en: 'Completed' },
  { id: 'CANCELLED', vi: 'Đã hủy', en: 'Cancelled' },
  { id: 'ALL', vi: 'Tất cả', en: 'All' },
];

const STAFF_VISIBLE_STAGES = new Set([
  'PAID',
  'IN_PRODUCTION',
  'READY_FOR_FULFILMENT',
  'AWAITING_SHIPPER',
  'SCHEDULING',
  'SCHEDULED',
  'OUT_FOR_DELIVERY',
  'RETURNING',
  'READY_FOR_PICKUP',
  'READY_FOR_CARRIER',
  'DELIVERING',
  'CLOSED',
  'CANCELLED',
]);

const todayVnDate = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());

export default function StaffCustomOrdersPage() {
  const http = useHttp();
  const role = useRole();
  const api = useMemo(() => designReviewApi(http), [http]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('PAID');
  const [search, setSearch] = useState('');
  const [actionBusyId, setActionBusyId] = useState(null);
  const [notification, setNotification] = useState(null);
  const [activeLightboxImg, setActiveLightboxImg] = useState(null);
  const [expandedOrders, setExpandedOrders] = useState({});
  const [selected3dOrder, setSelected3dOrder] = useState(null);

  // Confirmation modal state for production stage transition
  const [pendingTransition, setPendingTransition] = useState(null);
  // Shipment operation modal (SCHEDULE, RESCHEDULE_CUSTOMER, RESCHEDULE_SHOP, DELIVERED, FAIL, INSPECTION_FAILED)
  const [shipmentModal, setShipmentModal] = useState(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.listOperationalCustomOrders({ status: '' });
      const list = Array.isArray(data) ? data : (data?.items || []);
      // Quote approval and customer payment are handled outside this
      // production queue. The navigation badge still counts PAID orders.
      setOrders(list.filter((order) => STAFF_VISIBLE_STAGES.has(getOrderStage(order))));
    } catch (err) {
      setError(err.message || 'Không thể tải danh sách đơn gia công.');
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const counts = useMemo(() => {
    const map = {
      PAID: 0,
      IN_PRODUCTION: 0,
      READY_FOR_FULFILMENT: 0,
      AWAITING_SHIPPER: 0,
      SCHEDULING: 0,
      SCHEDULED: 0,
      OUT_FOR_DELIVERY: 0,
      RETURNING: 0,
      READY_FOR_PICKUP: 0,
      READY_FOR_CARRIER: 0,
      DELIVERING: 0,
      CLOSED: 0,
      CANCELLED: 0,
      ALL: orders.length,
    };
    orders.forEach((o) => {
      const stage = getOrderStage(o);
      if (map[stage] !== undefined) {
        map[stage] = (map[stage] || 0) + 1;
      }
    });
    return map;
  }, [orders]);

  // Filter orders according to active stage tab and search query
  const filteredOrders = useMemo(() => {
    const term = search.trim().toLowerCase();
    return orders.filter((o) => {
      const stage = getOrderStage(o);
      // Filter by stage tab
      if (activeTab !== 'ALL' && stage !== activeTab) {
        return false;
      }
      // Search filter
      if (!term) return true;
      const ref = (o.customOrderReference || '').toLowerCase();
      const drRef = (o.designRequestReference || '').toLowerCase();
      const customer = (o.customerName || '').toLowerCase();
      const email = (o.customerEmail || '').toLowerCase();
      const desc = (o.designOriginalDescription || '').toLowerCase();
      return (
        ref.includes(term) ||
        drRef.includes(term) ||
        customer.includes(term) ||
        email.includes(term) ||
        desc.includes(term)
      );
    });
  }, [orders, activeTab, search]);

  const toggleExpand = (id) => {
    setExpandedOrders((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // Perform status update
  const executeStatusUpdate = async (orderRef, targetStage) => {
    setActionBusyId(orderRef);
    setNotification(null);
    try {
      await api.updateCustomOrderStatus(orderRef, {
        productionStatus: targetStage.productionStatus,
        fulfilmentStatus: targetStage.fulfilmentStatus,
        status: targetStage.status,
      });
      setNotification({
        type: 'success',
        message: `Đơn hàng ${orderRef} đã chuyển sang trạng thái "${targetStage.label}" thành công.`,
      });
      await loadOrders();
    } catch (err) {
      setNotification({
        type: 'error',
        message: err.message || `Cập nhật trạng thái cho ${orderRef} thất bại.`,
      });
    } finally {
      setActionBusyId(null);
      setPendingTransition(null);
    }
  };

  // Triggered when user confirms in the popup modal
  const handleConfirmTransition = async () => {
    if (!pendingTransition) return;
    const { order, targetStage } = pendingTransition;
    await executeStatusUpdate(order.customOrderReference, targetStage);
  };

  return (
    <div style={{ padding: '20px 0 48px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.5rem' }}>
        <div>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 700, color: '#0f172a', margin: '0 0 0.25rem 0' }}>
            Đơn gia công
          </h2>
          <p style={{ margin: 0, color: '#475569', fontSize: '0.95rem' }}>
            Theo dõi tiến độ, chuẩn bị chế tác tại xưởng và hoàn tất giao hàng cho các đơn gia công đã thanh toán.
          </p>
        </div>
        <button
          type="button"
          onClick={loadOrders}
          disabled={loading}
          style={{
            padding: '0.5rem 1.25rem',
            borderRadius: 6,
            border: '1px solid #cbd5e1',
            background: '#ffffff',
            color: '#1e293b',
            fontWeight: 600,
            cursor: loading ? 'not-allowed' : 'pointer',
            boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
          }}
        >
          {loading ? 'Đang tải...' : '🔄 Làm mới'}
        </button>
      </div>

      {/* Notifications */}
      {notification && (
        <div
          style={{
            padding: '0.75rem 1rem',
            borderRadius: 8,
            marginBottom: '1.25rem',
            backgroundColor: notification.type === 'success' ? '#dcfce7' : '#fee2e2',
            color: notification.type === 'success' ? '#166534' : '#991b1b',
            border: `1px solid ${notification.type === 'success' ? '#bbf7d0' : '#fecaca'}`,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span>{notification.message}</span>
          <button
            type="button"
            onClick={() => setNotification(null)}
            style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontWeight: 'bold' }}
          >
            ✕
          </button>
        </div>
      )}

      {error && (
        <div style={{ padding: '1rem', background: '#fee2e2', color: '#991b1b', borderRadius: 8, marginBottom: '1.25rem' }}>
          {error}
        </div>
      )}

      {/* Summary KPI Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: '1rem',
          marginBottom: '1.5rem',
        }}
      >
        <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8, padding: '1rem' }}>
          <span style={{ fontSize: '0.85rem', color: '#64748b', display: 'block' }}>Chuẩn bị gia công</span>
          <strong style={{ fontSize: '1.5rem', color: '#0284c7' }}>{counts.PAID || 0}</strong>
        </div>
        <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8, padding: '1rem' }}>
          <span style={{ fontSize: '0.85rem', color: '#64748b', display: 'block' }}>Đang gia công</span>
          <strong style={{ fontSize: '1.5rem', color: '#b45309' }}>{counts.IN_PRODUCTION || 0}</strong>
        </div>
        <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8, padding: '1rem' }}>
          <span style={{ fontSize: '0.85rem', color: '#64748b', display: 'block' }}>Sẵn sàng giao hàng</span>
          <strong style={{ fontSize: '1.5rem', color: '#15803d' }}>{counts.READY_FOR_FULFILMENT || 0}</strong>
        </div>
        <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8, padding: '1rem' }}>
          <span style={{ fontSize: '0.85rem', color: '#64748b', display: 'block' }}>Chờ GHTK lấy hàng</span>
          <strong style={{ fontSize: '1.5rem', color: '#7c3aed' }}>{counts.READY_FOR_CARRIER || 0}</strong>
        </div>
        <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8, padding: '1rem' }}>
          <span style={{ fontSize: '0.85rem', color: '#64748b', display: 'block' }}>Hoàn thành</span>
          <strong style={{ fontSize: '1.5rem', color: '#334155' }}>{counts.CLOSED || 0}</strong>
        </div>
      </div>

      {/* Search Toolbar */}
      <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Tìm theo mã đơn CO-, mã yêu cầu DR-, tên hoặc email khách..."
          style={{
            flex: 1,
            minWidth: 260,
            padding: '0.65rem 1rem',
            border: '1px solid #cbd5e1',
            borderRadius: 6,
            fontSize: '0.95rem',
          }}
        />
      </div>

      {/* Stage Tabs */}
      <div
        role="tablist"
        style={{
          display: 'flex',
          gap: '0.5rem',
          borderBottom: '2px solid #e2e8f0',
          marginBottom: '1.5rem',
          overflowX: 'auto',
          overflowY: 'hidden',
        }}
      >
        {TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          const count = counts[tab.id] || 0;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              style={{
                background: 'none',
                border: 'none',
                padding: '0.75rem 1rem',
                fontSize: '0.95rem',
                fontWeight: isActive ? 700 : 500,
                color: isActive ? '#0f172a' : '#64748b',
                borderBottom: isActive ? '3px solid #0284c7' : '3px solid transparent',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                whiteSpace: 'nowrap',
              }}
            >
              <span>{tab.vi}</span>
              {tab.id !== 'ALL' && (
                <span
                  style={{
                    backgroundColor: isActive ? '#0284c7' : '#e2e8f0',
                    color: isActive ? '#ffffff' : '#475569',
                    fontSize: '0.75rem',
                    padding: '0.1rem 0.5rem',
                    borderRadius: 9999,
                    fontWeight: 600,
                  }}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Orders List */}
      {filteredOrders.length === 0 ? (
        <div
          style={{
            textAlign: 'center',
            padding: '3rem 1rem',
            background: '#f8fafc',
            borderRadius: 8,
            border: '1px dashed #cbd5e1',
            color: '#64748b',
          }}
        >
          <div style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>📦</div>
          <p style={{ margin: 0, fontWeight: 500 }}>Không tìm thấy đơn gia công nào trong danh mục này.</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {filteredOrders.map((order) => {
            const isBusy = actionBusyId === order.customOrderReference;
            const quote = order.quote;
            const snapshot = order.designSnapshot;
            const isExpanded = !!expandedOrders[order.customOrderReference];
            const amountVnd = quote?.totalAmount ? formatVND(Number(quote.totalAmount)) : '---';

            // Normalized stage and badge
            const currentStageKey = getOrderStage(order);
            const currentStageConfig = getStageConfig(currentStageKey);
            const badgeInfo = getOrderBadgeInfo(order);

            return (
              <div
                key={order.customOrderReference}
                style={{
                  border: '1px solid #e2e8f0',
                  borderRadius: 10,
                  background: '#ffffff',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
                  overflow: 'hidden',
                }}
              >
                {/* Order Card Header */}
                <div
                  style={{
                    padding: '1rem 1.25rem',
                    background: '#f8fafc',
                    borderBottom: '1px solid #e2e8f0',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '0.75rem',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                    <strong style={{ fontSize: '1.15rem', color: '#0f172a' }}>
                      {order.customOrderReference}
                    </strong>
                    <span
                      style={{
                        display: 'inline-block',
                        padding: '0.3rem 0.75rem',
                        borderRadius: 9999,
                        fontSize: '0.8rem',
                        fontWeight: 600,
                        color: badgeInfo.color,
                        backgroundColor: badgeInfo.bg,
                      }}
                    >
                      {badgeInfo.text}
                    </span>

                    {/* DR Linking Badge */}
                    {order.designRequestId && (
                      <Link
                        to={`/design-review-requests/${encodeURIComponent(order.designRequestId)}`}
                        style={{
                          fontSize: '0.8rem',
                          color: '#0284c7',
                          background: '#f0f9ff',
                          border: '1px solid #bae6fd',
                          padding: '0.2rem 0.6rem',
                          borderRadius: 4,
                          textDecoration: 'none',
                          fontWeight: 600,
                        }}
                        title="Xem chi tiết hồ sơ thẩm duyệt thiết kế gốc"
                      >
                        🔗 {order.designRequestReference || order.designRequestId}
                      </Link>
                    )}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <span style={{ fontSize: '0.85rem', color: '#64748b' }}>
                      Ngày tạo: {order.createdAt ? new Date(order.createdAt).toLocaleDateString('vi-VN') : '---'}
                    </span>
                    <strong style={{ fontSize: '1.1rem', color: '#0f172a' }}>
                      {amountVnd}
                    </strong>
                  </div>
                </div>

                {/* Order Card Body */}
                <div style={{ padding: '1.25rem' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.25rem' }}>
                    {/* Column 1: Customer & Delivery Info */}
                    <div>
                      <h4 style={{ margin: '0 0 0.5rem 0', fontSize: '0.9rem', color: '#475569', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                        Thông tin khách hàng & Bàn giao
                      </h4>
                      <p style={{ margin: '0 0 0.35rem 0', fontSize: '0.95rem', color: '#1e293b' }}>
                        <strong>Khách hàng:</strong> {order.recipientName || order.customerName || (order.memberAccountId ? `Thành viên #${order.memberAccountId}` : 'Khách vãng lai')}
                      </p>
                      {(order.recipientPhone || order.customerPhone) && (
                        <p style={{ margin: '0 0 0.35rem 0', fontSize: '0.9rem', color: '#475569' }}>
                          <strong>SĐT nhận hàng:</strong> {order.recipientPhone || order.customerPhone}
                        </p>
                      )}
                      {order.customerEmail && (
                        <p style={{ margin: '0 0 0.35rem 0', fontSize: '0.9rem', color: '#475569' }}>
                          <strong>Email:</strong> {order.customerEmail}
                        </p>
                      )}
                      {order.shippingAddress && (
                        <p style={{ margin: '0 0 0.35rem 0', fontSize: '0.9rem', color: '#475569' }}>
                          <strong>Địa chỉ nhận:</strong> {order.shippingAddress}
                        </p>
                      )}
                      {(order.shippingFeeVnd != null || order.shippingFee != null || order.fulfilmentMethod) && (
                        <p style={{ margin: '0 0 0.35rem 0', fontSize: '0.9rem', color: '#475569' }}>
                          <strong>Hình thức nhận:</strong>{' '}
                          {order.fulfilmentMethod === 'PICKUP'
                            ? `Nhận tại cửa hàng (${order.pickupLocationName || 'Chi nhánh'}) — 0 ₫`
                            : order.fulfilmentMethod === 'GHTK'
                            ? `GHTK (Đơn cũ) — ${formatVND(order.shippingFeeVnd ?? order.shippingFee ?? 0)}`
                            : `Giao nội thành — ${formatVND(order.shippingFeeVnd ?? order.shippingFee ?? 30000)}`}
                        </p>
                      )}
                      {order.shipperName && (
                        <p style={{ margin: '0 0 0.35rem 0', fontSize: '0.88rem', color: '#0369a1' }}>
                          <strong>Nhân viên giao:</strong> {order.shipperName} {order.shipperPhone ? `(${order.shipperPhone})` : ''}
                        </p>
                      )}
                      {order.appointmentDate && (
                        <p style={{ margin: '0 0 0.35rem 0', fontSize: '0.88rem', color: '#15803d' }}>
                          <strong>Lịch hẹn:</strong> {order.appointmentDate} · {order.appointmentSlot}
                        </p>
                      )}
                      {Number(order.failedAttempts) > 0 && (
                        <p style={{ margin: '0 0 0.35rem 0', fontSize: '0.88rem', color: '#b45309' }}>
                          <strong>Số lần giao thất bại:</strong> {order.failedAttempts}/3 {order.lastFailureReason ? `(${order.lastFailureReason})` : ''}
                        </p>
                      )}
                      {order.trackingNumber && (
                        <div style={{ margin: '0.4rem 0', background: '#f0fdf4', padding: '0.4rem 0.6rem', borderRadius: 4, border: '1px solid #bbf7d0' }}>
                          <span style={{ fontSize: '0.8rem', color: '#166534', fontWeight: 600 }}>
                            {order.fulfilmentMethod === 'PICKUP' ? '🏬 Mã nhận hàng:' : order.fulfilmentMethod === 'GHTK' ? '🚚 Vận đơn GHTK:' : '🚚 Mã giao nội thành:'}
                          </span>
                          <strong style={{ fontSize: '0.85rem', color: '#14532d', marginLeft: '0.4rem' }}>{order.trackingNumber}</strong>
                          <span style={{ fontSize: '0.75rem', color: '#15803d', display: 'block' }}>
                            Trạng thái: {getFulfilmentStatusLabel(order.shipmentStatus || order.fulfilmentStatus)}
                          </span>
                        </div>
                      )}
                      {order.designOriginalDescription && (
                        <div style={{ marginTop: '0.5rem', background: '#f8fafc', padding: '0.65rem', borderRadius: 6, border: '1px solid #f1f5f9' }}>
                          <span style={{ fontSize: '0.8rem', color: '#64748b', display: 'block', fontWeight: 600 }}>Mô tả yêu cầu gốc của khách:</span>
                          <span style={{ fontSize: '0.85rem', color: '#334155' }}>{order.designOriginalDescription}</span>
                        </div>
                      )}
                    </div>

                    {/* Column 2: Design Specifications & Preview */}
                    <div>
                      <h4 style={{ margin: '0 0 0.5rem 0', fontSize: '0.9rem', color: '#475569', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                        Chi tiết mẫu thiết kế
                      </h4>
                      {snapshot ? (
                        <div style={{ fontSize: '0.9rem', color: '#334155', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                          {snapshot.metalType && <div><strong>Chất liệu:</strong> {snapshot.metalType}</div>}
                          {snapshot.gemstoneType && <div><strong>Đá chủ:</strong> {snapshot.gemstoneType}</div>}
                          {snapshot.ringSize && <div><strong>Size nhẫn:</strong> {snapshot.ringSize}</div>}
                          {snapshot.engravingText && <div><strong>Khắc chữ:</strong> "{snapshot.engravingText}"</div>}
                        </div>
                      ) : (
                        <p style={{ fontSize: '0.9rem', color: '#64748b', fontStyle: 'italic' }}>
                          Thiết kế mẫu nhẫn chế tác thủ công theo yêu cầu thẩm duyệt.
                        </p>
                      )}

                      {/* Customer uploaded design reference images */}
                      {order.designImages && order.designImages.length > 0 && (
                        <div style={{ marginTop: '0.75rem' }}>
                          <span style={{ fontSize: '0.8rem', color: '#64748b', display: 'block', marginBottom: '0.35rem' }}>
                            Ảnh mẫu tham khảo ({order.designImages.length} ảnh):
                          </span>
                          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                            {order.designImages.map((img, idx) => {
                              return (
                                <DesignImage
                                  key={img.imageReference || idx}
                                  image={img}
                                  alt={img.originalFilename || `Ảnh tham khảo ${idx + 1}`}
                                  onClick={() => setActiveLightboxImg(img)}
                                  style={{
                                    width: 52,
                                    height: 52,
                                    objectFit: 'cover',
                                    borderRadius: 4,
                                    border: '1px solid #cbd5e1',
                                    cursor: 'pointer',
                                    transition: 'transform 0.15s ease',
                                  }}
                                  title="Bấm để phóng to xem chi tiết"
                                />
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Button to view 3D Ring Model & Tech Specs */}
                      <div style={{ marginTop: '0.75rem' }}>
                        <button
                          type="button"
                          onClick={() => setSelected3dOrder(order)}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            padding: '0.4rem 0.85rem',
                            borderRadius: 6,
                            border: '1px solid #0284c7',
                            background: '#f0f9ff',
                            color: '#0284c7',
                            fontSize: '0.85rem',
                            fontWeight: 600,
                            cursor: 'pointer',
                          }}
                        >
                          🔍 Xem chi tiết thiết kế & Thông số
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Operational Action Footer */}
                  <div
                    className="order-stage-switcher"
                    style={{
                      marginTop: '1.25rem',
                      padding: '1rem',
                      background: '#f8fafc',
                      borderRadius: 8,
                      border: '1px solid #e2e8f0',
                    }}
                  >
                    {/* Operational Quick Action Buttons (One-click advance) */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                        {currentStageKey === 'PAID' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              setPendingTransition({
                                order,
                                targetStage: getStageConfig('IN_PRODUCTION'),
                                currentStageConfig,
                              })
                            }
                            style={{
                              padding: '0.5rem 1rem',
                              backgroundColor: '#0284c7',
                              color: '#ffffff',
                              border: 'none',
                              borderRadius: 6,
                              fontWeight: 600,
                              fontSize: '0.85rem',
                              cursor: isBusy ? 'not-allowed' : 'pointer',
                            }}
                          >
                            🔨 Bắt đầu chế tác
                          </button>
                        )}

                        {currentStageKey === 'IN_PRODUCTION' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              setPendingTransition({
                                order,
                                targetStage: getStageConfig('READY_FOR_FULFILMENT'),
                                currentStageConfig,
                              })
                            }
                            style={{
                              padding: '0.5rem 1rem',
                              backgroundColor: '#16a34a',
                              color: '#ffffff',
                              border: 'none',
                              borderRadius: 6,
                              fontWeight: 600,
                              fontSize: '0.85rem',
                              cursor: isBusy ? 'not-allowed' : 'pointer',
                            }}
                          >
                            📦 Hoàn thành chế tác & Sẵn sàng giao
                          </button>
                        )}

                        {currentStageKey === 'READY_FOR_FULFILMENT' && (
                          order.fulfilmentMethod === 'GHTK' ? (
                            order.shipmentStatus === 'READY_FOR_CARRIER' ? (
                              <span style={{ fontSize: '0.85rem', color: '#15803d', fontWeight: 600, padding: '0.4rem 0.75rem', background: '#dcfce7', borderRadius: 6 }}>
                                🚚 Đã bàn giao bưu tá GHTK ({order.trackingNumber || 'S...'}) &bull; Chờ bưu tá lấy hàng &amp; giao thành công
                              </span>
                            ) : (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={async () => {
                                  setActionBusyId(order.customOrderReference);
                                  setNotification(null);
                                  try {
                                    await api.advanceCustomOrderShipmentToReadyForCarrier(order.customOrderReference);
                                    setNotification({
                                      type: 'success',
                                      message: `Đơn hàng ${order.customOrderReference} đã đóng gói xong và chuyển sang "Chờ GHTK lấy hàng" (READY_FOR_CARRIER).`,
                                    });
                                    await loadOrders();
                                  } catch (err) {
                                    setNotification({ type: 'error', message: err.message || 'Cập nhật thất bại.' });
                                  } finally {
                                    setActionBusyId(null);
                                  }
                                }}
                                style={{ padding: '0.5rem 1rem', backgroundColor: '#16a34a', color: '#fff', border: 'none', borderRadius: 6, fontWeight: 600, fontSize: '0.85rem', cursor: isBusy ? 'not-allowed' : 'pointer' }}
                              >
                                📦 Đóng gói xong &amp; Bàn giao bưu tá GHTK
                              </button>
                            )
                          ) : (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={async () => {
                                setActionBusyId(order.customOrderReference);
                                setNotification(null);
                                try {
                                  await api.transitionCustomOrderShipment(order.customOrderReference, { action: 'PACKED' });
                                  setNotification({
                                    type: 'success',
                                    message: `Đơn hàng ${order.customOrderReference} đã đóng gói xong, chuyển sang Chờ nhân viên nhận giao.`,
                                  });
                                  await loadOrders();
                                } catch (err) {
                                  setNotification({ type: 'error', message: err.message || 'Cập nhật đóng gói thất bại.' });
                                } finally {
                                  setActionBusyId(null);
                                }
                              }}
                              style={{ padding: '0.5rem 1rem', backgroundColor: '#16a34a', color: '#fff', border: 'none', borderRadius: 6, fontWeight: 600, fontSize: '0.85rem', cursor: isBusy ? 'not-allowed' : 'pointer' }}
                            >
                              📦 Đóng gói xong (Chờ nhân viên nhận giao)
                            </button>
                          )
                        )}

                        {currentStageKey === 'AWAITING_SHIPPER' && (
                          role === 'MANAGER' ? (
                            <span style={{ fontSize: '0.85rem', color: '#92400e', background: '#fef3c7', padding: '0.45rem 0.75rem', borderRadius: 6, fontWeight: 500 }}>
                              Quản lý không được nhận giao trực tiếp thay Nhân viên (Staff).
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={async () => {
                                setActionBusyId(order.customOrderReference);
                                setNotification(null);
                                try {
                                  await api.transitionCustomOrderShipment(order.customOrderReference, { action: 'TAKE' });
                                  setNotification({ type: 'success', message: `Bạn đã nhận giao đơn ${order.customOrderReference}.` });
                                  await loadOrders();
                                } catch (err) {
                                  setNotification({ type: 'error', message: err.message || 'Nhận giao thất bại (kiểm tra SĐT tài khoản).' });
                                } finally {
                                  setActionBusyId(null);
                                }
                              }}
                              style={{ padding: '0.5rem 1rem', backgroundColor: '#7c3aed', color: '#fff', border: 'none', borderRadius: 6, fontWeight: 600, fontSize: '0.85rem', cursor: isBusy ? 'not-allowed' : 'pointer' }}
                            >
                              🚚 Nhận giao đơn nội thành
                            </button>
                          )
                        )}

                        {currentStageKey === 'SCHEDULING' && (
                          <>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setShipmentModal({
                                order,
                                action: 'SCHEDULE',
                                appointmentDate: todayVnDate(),
                                appointmentSlot: order.deliveryWindow === 'OFFICE_HOURS' ? 'MORNING' : 'AFTERNOON',
                                note: '',
                              })}
                              style={{ padding: '0.5rem 1rem', backgroundColor: '#0284c7', color: '#fff', border: 'none', borderRadius: 6, fontWeight: 600, fontSize: '0.85rem', cursor: 'pointer' }}
                            >
                              📅 Chốt lịch hẹn giao
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setShipmentModal({
                                order,
                                action: 'FAIL',
                                reason: 'NO_ANSWER',
                                note: '',
                              })}
                              style={{ padding: '0.5rem 0.9rem', backgroundColor: '#fff', color: '#dc2626', border: '1px solid #fca5a5', borderRadius: 6, fontWeight: 600, fontSize: '0.85rem', cursor: 'pointer' }}
                            >
                              Gọi không nghe máy (Lần lỗi)
                            </button>
                          </>
                        )}

                        {currentStageKey === 'SCHEDULED' && (
                          <>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={async () => {
                                setActionBusyId(order.customOrderReference);
                                setNotification(null);
                                try {
                                  await api.transitionCustomOrderShipment(order.customOrderReference, { action: 'DEPART' });
                                  setNotification({ type: 'success', message: `Đơn ${order.customOrderReference} đã xuất phát đi giao.` });
                                  await loadOrders();
                                } catch (err) {
                                  setNotification({ type: 'error', message: err.message || 'Cập nhật xuất phát thất bại.' });
                                } finally {
                                  setActionBusyId(null);
                                }
                              }}
                              style={{ padding: '0.5rem 1rem', backgroundColor: '#0891b2', color: '#fff', border: 'none', borderRadius: 6, fontWeight: 600, fontSize: '0.85rem', cursor: 'pointer' }}
                            >
                              🛵 Xuất phát đi giao
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setShipmentModal({
                                order,
                                action: 'RESCHEDULE_CUSTOMER',
                                appointmentDate: order.appointmentDate || todayVnDate(),
                                appointmentSlot: order.appointmentSlot || 'MORNING',
                                note: '',
                              })}
                              style={{ padding: '0.5rem 0.85rem', backgroundColor: '#fff', color: '#334155', border: '1px solid #cbd5e1', borderRadius: 6, fontWeight: 600, fontSize: '0.85rem', cursor: 'pointer' }}
                            >
                              Khách hẹn lại ({order.customerReschedules || 0}/2)
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setShipmentModal({
                                order,
                                action: 'RESCHEDULE_SHOP',
                                appointmentDate: order.appointmentDate || todayVnDate(),
                                appointmentSlot: order.appointmentSlot || 'AFTERNOON',
                                reason: '',
                                note: '',
                              })}
                              style={{ padding: '0.5rem 0.85rem', backgroundColor: '#fff', color: '#334155', border: '1px solid #cbd5e1', borderRadius: 6, fontWeight: 600, fontSize: '0.85rem', cursor: 'pointer' }}
                            >
                              Shop dời lịch
                            </button>
                          </>
                        )}

                        {currentStageKey === 'OUT_FOR_DELIVERY' && (
                          <>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setShipmentModal({
                                order,
                                action: 'DELIVERED',
                                inspectionPassed: true,
                                signed: true,
                                receiverName: order.customerName || '',
                                orderCode: '',
                                note: '',
                              })}
                              style={{ padding: '0.5rem 1rem', backgroundColor: '#16a34a', color: '#fff', border: 'none', borderRadius: 6, fontWeight: 600, fontSize: '0.85rem', cursor: 'pointer' }}
                            >
                              ✅ Xác nhận giao thành công
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setShipmentModal({
                                order,
                                action: 'FAIL',
                                reason: 'CUSTOMER_ABSENT',
                                note: '',
                              })}
                              style={{ padding: '0.5rem 0.85rem', backgroundColor: '#fff', color: '#b45309', border: '1px solid #fcd34d', borderRadius: 6, fontWeight: 600, fontSize: '0.85rem', cursor: 'pointer' }}
                            >
                              Giao thất bại
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setShipmentModal({
                                order,
                                action: 'INSPECTION_FAILED',
                                note: '',
                              })}
                              style={{ padding: '0.5rem 0.85rem', backgroundColor: '#fee2e2', color: '#dc2626', border: '1px solid #fca5a5', borderRadius: 6, fontWeight: 600, fontSize: '0.85rem', cursor: 'pointer' }}
                            >
                              ⚠️ Đồng kiểm không đạt
                            </button>
                          </>
                        )}

                        {currentStageKey === 'RETURNING' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={async () => {
                              setActionBusyId(order.customOrderReference);
                              setNotification(null);
                              try {
                                await api.transitionCustomOrderShipment(order.customOrderReference, { action: 'RECEIVED_BACK' });
                                setNotification({ type: 'success', message: `Đã xác nhận nhận lại hàng cho đơn ${order.customOrderReference}.` });
                                await loadOrders();
                              } catch (err) {
                                setNotification({ type: 'error', message: err.message || 'Xác nhận nhận lại hàng thất bại.' });
                              } finally {
                                setActionBusyId(null);
                              }
                            }}
                            style={{ padding: '0.5rem 1rem', backgroundColor: '#b45309', color: '#fff', border: 'none', borderRadius: 6, fontWeight: 600, fontSize: '0.85rem', cursor: 'pointer' }}
                          >
                            📥 Xác nhận đã nhận lại hàng tại shop
                          </button>
                        )}

                        {currentStageKey === 'READY_FOR_PICKUP' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={async () => {
                              setActionBusyId(order.customOrderReference);
                              setNotification(null);
                              try {
                                await api.transitionCustomOrderShipment(order.customOrderReference, { action: 'PICKED_UP' });
                                setNotification({ type: 'success', message: `Khách đã nhận hàng tại cửa hàng cho đơn ${order.customOrderReference}.` });
                                await loadOrders();
                              } catch (err) {
                                setNotification({ type: 'error', message: err.message || 'Xác nhận nhận hàng thất bại.' });
                              } finally {
                                setActionBusyId(null);
                              }
                            }}
                            style={{ padding: '0.5rem 1rem', backgroundColor: '#16a34a', color: '#fff', border: 'none', borderRadius: 6, fontWeight: 600, fontSize: '0.85rem', cursor: 'pointer' }}
                          >
                            ✅ Xác nhận khách đã nhận tại cửa hàng
                          </button>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleExpand(order.customOrderReference)}
                        style={{
                          padding: '0.5rem 0.75rem',
                          backgroundColor: '#ffffff',
                          color: '#475569',
                          border: '1px solid #cbd5e1',
                          borderRadius: 6,
                          fontWeight: 500,
                          fontSize: '0.85rem',
                          cursor: 'pointer',
                        }}
                      >
                        {isExpanded ? 'Ẩn chi tiết ▲' : 'Xem thêm ▼'}
                      </button>
                    </div>
                  </div>

                  {/* Expanded Details Drawer */}
                  {isExpanded && (
                    <div
                      style={{
                        marginTop: '1rem',
                        padding: '1rem',
                        background: '#f1f5f9',
                        borderRadius: 6,
                        border: '1px solid #e2e8f0',
                        fontSize: '0.85rem',
                        color: '#334155',
                      }}
                    >
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.75rem' }}>
                        <div><strong>Mã báo giá:</strong> {quote?.quoteReference || 'Chưa có'}</div>
                        <div><strong>Hạn báo giá:</strong> {quote?.expiresAt ? new Date(quote.expiresAt).toLocaleString('vi-VN') : 'Không có'}</div>
                        <div><strong>Trạng thái sản xuất:</strong> {getProductionStatusLabel(order.productionStatus)}</div>
                        <div><strong>Trạng thái giao nhận:</strong> {getFulfilmentStatusLabel(order.fulfilmentStatus)}</div>
                        {order.staffExplanation && (
                          <div style={{ gridColumn: '1 / -1' }}>
                            <strong>Ghi chú chuyên viên:</strong> {order.staffExplanation}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Confirmation Modal Popup for Status Transition */}
      {pendingTransition && (
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.65)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.5rem',
          }}
        >
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: 12,
              maxWidth: 520,
              width: '100%',
              padding: '1.75rem',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
              border: '1px solid #e2e8f0',
            }}
          >
            <h3 style={{ margin: '0 0 1rem 0', fontSize: '1.25rem', fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span>🔔</span> Xác nhận thay đổi trạng thái đơn hàng
            </h3>
            <p style={{ margin: '0 0 1rem 0', fontSize: '0.95rem', color: '#334155', lineHeight: 1.5 }}>
              Bạn có chắc chắn muốn chuyển trạng thái đơn hàng <strong>{pendingTransition.order.customOrderReference}</strong>?
            </p>

            <div
              style={{
                background: '#f8fafc',
                padding: '1rem',
                borderRadius: 8,
                border: '1px solid #e2e8f0',
                marginBottom: '1rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div>
                <span style={{ fontSize: '0.75rem', color: '#64748b', display: 'block', textTransform: 'uppercase' }}>Trạng thái hiện tại:</span>
                <strong style={{ color: pendingTransition.currentStageConfig.color, fontSize: '0.95rem' }}>
                  {pendingTransition.currentStageConfig.label}
                </strong>
              </div>
              <span style={{ fontSize: '1.5rem', color: '#94a3b8' }}>➔</span>
              <div>
                <span style={{ fontSize: '0.75rem', color: '#64748b', display: 'block', textTransform: 'uppercase' }}>Trạng thái mới:</span>
                <strong style={{ color: pendingTransition.targetStage.color, fontSize: '0.95rem' }}>
                  {pendingTransition.targetStage.label}
                </strong>
              </div>
            </div>

            <p style={{ margin: '0 0 1.5rem 0', fontSize: '0.85rem', color: '#64748b', lineHeight: 1.4 }}>
              <strong>Mô tả:</strong> {pendingTransition.targetStage.desc}.
              <br />
              Sau khi xác nhận, đơn sẽ tự động chuyển sang tab <strong>"{pendingTransition.targetStage.label}"</strong> và cập nhật đồng bộ cho cả Quản lý và Khách hàng.
            </p>

            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={() => setPendingTransition(null)}
                disabled={actionBusyId}
                style={{
                  padding: '0.6rem 1.25rem',
                  background: '#f1f5f9',
                  border: '1px solid #cbd5e1',
                  borderRadius: 6,
                  fontWeight: 600,
                  cursor: 'pointer',
                  color: '#475569',
                }}
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={handleConfirmTransition}
                disabled={actionBusyId}
                style={{
                  padding: '0.6rem 1.5rem',
                  background: pendingTransition.targetStage.color,
                  border: 'none',
                  borderRadius: 6,
                  fontWeight: 600,
                  cursor: actionBusyId ? 'not-allowed' : 'pointer',
                  color: '#ffffff',
                  boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
                }}
              >
                {actionBusyId ? 'Đang cập nhật...' : 'Xác nhận chuyển'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Image Lightbox Modal */}
      {activeLightboxImg && (
        <div
          onClick={() => setActiveLightboxImg(null)}
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.75)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '2rem',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'relative',
              maxWidth: '90vw',
              maxHeight: '90vh',
              background: '#ffffff',
              borderRadius: 8,
              overflow: 'hidden',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5)',
            }}
          >
            <button
              type="button"
              onClick={() => setActiveLightboxImg(null)}
              style={{
                position: 'absolute',
                top: '0.5rem',
                right: '0.5rem',
                backgroundColor: 'rgba(0,0,0,0.6)',
                color: '#fff',
                border: 'none',
                borderRadius: '50%',
                width: 32,
                height: 32,
                cursor: 'pointer',
                fontWeight: 'bold',
                fontSize: '1rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              ✕
            </button>
            <DesignImage
              image={activeLightboxImg}
              alt="Ảnh phóng to"
              style={{ maxWidth: '85vw', maxHeight: '80vh', objectFit: 'contain', display: 'block' }}
            />
          </div>
        </div>
      )}

      {/* Shipment Operation Modal (Schedule, Reschedule, Delivered, Fail, Inspection Failed) */}
      {shipmentModal && (
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.65)', zIndex: 9999,
            display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem',
          }}
        >
          <div style={{ backgroundColor: '#fff', borderRadius: 12, maxWidth: 480, width: '100%', padding: '1.5rem', border: '1px solid #e2e8f0' }}>
            <h3 style={{ margin: '0 0 0.75rem' }}>
              {shipmentModal.action === 'SCHEDULE' && 'Chốt lịch hẹn giao nội thành'}
              {shipmentModal.action === 'RESCHEDULE_CUSTOMER' && 'Khách hẹn lại lịch giao'}
              {shipmentModal.action === 'RESCHEDULE_SHOP' && 'Cửa hàng dời lịch giao'}
              {shipmentModal.action === 'DELIVERED' && 'Xác nhận giao nội thành thành công'}
              {shipmentModal.action === 'FAIL' && 'Ghi nhận giao thất bại'}
              {shipmentModal.action === 'INSPECTION_FAILED' && 'Ghi nhận đồng kiểm không đạt (Hoàn 100%)'}
            </h3>
            <p className="muted" style={{ marginTop: 0, fontSize: '0.85rem' }}>
              Đơn hàng: <strong>{shipmentModal.order.customOrderReference}</strong>
            </p>

            {['SCHEDULE', 'RESCHEDULE_CUSTOMER', 'RESCHEDULE_SHOP'].includes(shipmentModal.action) && (
              <div style={{ display: 'grid', gap: '0.75rem', marginBottom: '1rem' }}>
                <label style={{ display: 'grid', gap: '0.25rem', fontSize: '0.9rem' }}>
                  <span>Ngày hẹn giao</span>
                  <input
                    type="date"
                    min={todayVnDate()}
                    value={shipmentModal.appointmentDate}
                    onChange={(e) => setShipmentModal((prev) => ({ ...prev, appointmentDate: e.target.value }))}
                  />
                </label>
                <label style={{ display: 'grid', gap: '0.25rem', fontSize: '0.9rem' }}>
                  <span>Khung giờ</span>
                  <select
                    value={shipmentModal.appointmentSlot}
                    onChange={(e) => setShipmentModal((prev) => ({ ...prev, appointmentSlot: e.target.value }))}
                  >
                    <option value="MORNING">Buổi sáng (8:00–12:00)</option>
                    <option value="AFTERNOON">Buổi chiều (12:00–17:00)</option>
                    {shipmentModal.order.deliveryWindow !== 'OFFICE_HOURS' && (
                      <option value="EVENING">Buổi tối (17:00–20:00)</option>
                    )}
                  </select>
                </label>
                {shipmentModal.action === 'RESCHEDULE_SHOP' && (
                  <label style={{ display: 'grid', gap: '0.25rem', fontSize: '0.9rem' }}>
                    <span>Lý do dời lịch *</span>
                    <input
                      type="text"
                      value={shipmentModal.reason || ''}
                      placeholder="VD: Thời tiết mưa lớn, hẹn giao sáng hôm sau..."
                      onChange={(e) => setShipmentModal((prev) => ({ ...prev, reason: e.target.value }))}
                    />
                  </label>
                )}
              </div>
            )}

            {shipmentModal.action === 'DELIVERED' && (
              <div style={{ display: 'grid', gap: '0.75rem', marginBottom: '1rem', fontSize: '0.9rem' }}>
                <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                  <input
                    type="checkbox"
                    checked={Boolean(shipmentModal.inspectionPassed)}
                    onChange={(e) => setShipmentModal((prev) => ({ ...prev, inspectionPassed: e.target.checked }))}
                  />
                  <span>Khách đã đồng kiểm sản phẩm đạt chuẩn</span>
                </label>
                <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                  <input
                    type="checkbox"
                    checked={Boolean(shipmentModal.signed)}
                    onChange={(e) => setShipmentModal((prev) => ({ ...prev, signed: e.target.checked }))}
                  />
                  <span>Người nhận đã ký xác nhận</span>
                </label>
                <label style={{ display: 'grid', gap: '0.25rem' }}>
                  <span>Tên người nhận thực tế</span>
                  <input
                    type="text"
                    value={shipmentModal.receiverName || ''}
                    onChange={(e) => setShipmentModal((prev) => ({ ...prev, receiverName: e.target.value }))}
                  />
                </label>
                <label style={{ display: 'grid', gap: '0.25rem' }}>
                  <span>Mã đơn hàng (Bắt buộc nếu nhận hộ khác tên khách)</span>
                  <input
                    type="text"
                    value={shipmentModal.orderCode || ''}
                    placeholder={shipmentModal.order.customOrderReference}
                    onChange={(e) => setShipmentModal((prev) => ({ ...prev, orderCode: e.target.value }))}
                  />
                </label>
              </div>
            )}

            {shipmentModal.action === 'FAIL' && (
              <div style={{ display: 'grid', gap: '0.75rem', marginBottom: '1rem', fontSize: '0.9rem' }}>
                <label style={{ display: 'grid', gap: '0.25rem' }}>
                  <span>Lý do thất bại</span>
                  <select
                    value={shipmentModal.reason}
                    onChange={(e) => setShipmentModal((prev) => ({ ...prev, reason: e.target.value }))}
                  >
                    <option value="NO_ANSWER">Khách không nghe máy</option>
                    <option value="CUSTOMER_POSTPONED">Khách xin dời lịch lúc đang giao</option>
                    <option value="CUSTOMER_ABSENT">Khách vắng mặt khi tới nơi</option>
                  </select>
                </label>
                <label style={{ display: 'grid', gap: '0.25rem' }}>
                  <span>Ghi chú thêm</span>
                  <input
                    type="text"
                    value={shipmentModal.note || ''}
                    onChange={(e) => setShipmentModal((prev) => ({ ...prev, note: e.target.value }))}
                  />
                </label>
              </div>
            )}

            {shipmentModal.action === 'INSPECTION_FAILED' && (
              <div style={{ display: 'grid', gap: '0.75rem', marginBottom: '1rem', fontSize: '0.9rem' }}>
                <div style={{ background: '#fef2f2', padding: '0.65rem', borderRadius: 6, color: '#991b1b', fontSize: '0.84rem' }}>
                  Đơn sẽ bị hủy và tự động tạo yêu cầu hoàn tiền <strong>100%</strong> (giá chế tác + phí ship) cho Quản lý xử lý.
                </div>
                <label style={{ display: 'grid', gap: '0.25rem' }}>
                  <span>Mô tả lỗi / Lý do đồng kiểm không đạt</span>
                  <input
                    type="text"
                    value={shipmentModal.note || ''}
                    placeholder="VD: Sản phẩm bị móp hoặc sai size..."
                    onChange={(e) => setShipmentModal((prev) => ({ ...prev, note: e.target.value }))}
                  />
                </label>
              </div>
            )}

            {shipmentModal.error && (
              <div
                role="alert"
                data-testid="shipment-modal-error"
                style={{
                  background: '#fef2f2',
                  color: '#991b1b',
                  padding: '0.65rem 0.75rem',
                  borderRadius: 6,
                  border: '1px solid #fecaca',
                  marginBottom: '0.9rem',
                  fontSize: '0.85rem',
                }}
              >
                {shipmentModal.error}
              </div>
            )}

            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
              <button type="button" className="button outline" onClick={() => setShipmentModal(null)}>
                Hủy
              </button>
              <button
                type="button"
                className="button button-primary"
                disabled={Boolean(actionBusyId)}
                onClick={async () => {
                  const ref = shipmentModal.order.customOrderReference;
                  setActionBusyId(ref);
                  setNotification(null);
                  setShipmentModal((prev) => (prev ? { ...prev, error: null } : prev));
                  try {
                    const body = { action: shipmentModal.action };
                    if (shipmentModal.appointmentDate) body.appointmentDate = shipmentModal.appointmentDate;
                    if (shipmentModal.appointmentSlot) body.appointmentSlot = shipmentModal.appointmentSlot;
                    if (shipmentModal.reason) body.reason = shipmentModal.reason;
                    if (shipmentModal.note) body.note = shipmentModal.note;
                    if (shipmentModal.action === 'DELIVERED') {
                      body.inspectionPassed = Boolean(shipmentModal.inspectionPassed);
                      body.signed = Boolean(shipmentModal.signed);
                      body.receiverName = shipmentModal.receiverName;
                      if (shipmentModal.orderCode) body.orderCode = shipmentModal.orderCode;
                    }
                    await api.transitionCustomOrderShipment(ref, body);
                    setShipmentModal(null);
                    setNotification({ type: 'success', message: `Đã cập nhật vận đơn cho ${ref}.` });
                    await loadOrders();
                  } catch (err) {
                    const msg = err?.message || 'Thao tác vận đơn thất bại.';
                    setShipmentModal((prev) => (prev ? { ...prev, error: msg } : prev));
                    setNotification({ type: 'error', message: msg });
                  } finally {
                    setActionBusyId(null);
                  }
                }}
              >
                {actionBusyId ? 'Đang lưu...' : 'Xác nhận'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3D Interactive Ring Model Modal */}
      <Design3dDetailModal
        isOpen={Boolean(selected3dOrder)}
        onClose={() => setSelected3dOrder(null)}
        designSnapshot={selected3dOrder?.designSnapshot}
        designReference={selected3dOrder?.customOrderReference || selected3dOrder?.designRequestReference}
      />
    </div>
  );
}
