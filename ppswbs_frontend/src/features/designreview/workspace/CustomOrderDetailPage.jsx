import React, { useState, useEffect, useMemo } from 'react';
import { useParams, Link, useNavigate, useSearchParams } from 'react-router';
import { useDesignReviewApi } from '../api/useDesignReviewApi';
import { useFormat, useLanguage, useT } from '../../../shared/i18n/I18nProvider';
import { ConfirmDialog } from '../../../shared/ui/components';
import { sharedMessages } from '../../../shared/ui/messages';
import DesignImage from '../components/DesignImage';
import RingPreview from '../../ringdesignconfiguration/ui/RingPreview';
import RingCanvas3D from '../../ringdesignconfiguration/ui/threed/RingCanvas3D';
import { derivePreviewModel, derive3dPreviewModel } from '../../ringdesignconfiguration/domain/designPreview';
import { messages as ringMessages } from '../../ringdesignconfiguration/messages';
import {
  isEmailNotVerifiedError,
  useEmailVerificationGate,
} from '../../accountmanagement';
import { designReviewMessages } from '../messages';
import { wholeAmount } from '../format';
import { getOrderBadgeInfo, getOrderStage, getProductionStatusLabel, getFulfilmentStatusLabel } from '../customOrderStatus';
import '../designreview.css';

export default function CustomOrderDetailPage() {
  const { customOrderId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const api = useDesignReviewApi();
  const t = useT(designReviewMessages);
  const { language } = useLanguage();
  const lang = language === 'en' ? 'en' : 'vi';
  const isEn = lang === 'en';
  const fmt = useFormat();
  const { ensureVerifiedEmail, openVerificationRequiredNotice } = useEmailVerificationGate();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);
  const [switchConfirmOpen, setSwitchConfirmOpen] = useState(false);
  const [selectedImage, setSelectedImage] = useState(null);
  const [paymentNotice, setPaymentNotice] = useState(null);

  const is3dMode = order?.designSnapshot?.renderMode === '3D';
  const previewModel = useMemo(() => {
    if (!order?.designSnapshot) return null;
    return is3dMode
      ? derive3dPreviewModel(order.designSnapshot, (k) => (ringMessages[lang] || ringMessages.vi)[k] || k)
      : derivePreviewModel(order.designSnapshot, (k) => (ringMessages[lang] || ringMessages.vi)[k] || k);
  }, [order?.designSnapshot, is3dMode, lang]);

  // Fix Bug 1: bfcache unlocks actionLoading when navigating back from payment gateway
  useEffect(() => {
    const handlePageShow = () => {
      setActionLoading(false);
    };
    window.addEventListener('pageshow', handlePageShow);
    return () => window.removeEventListener('pageshow', handlePageShow);
  }, []);

  useEffect(() => {
    loadOrder();
  }, [customOrderId]);

  // Fix Bug 2: handle VNPay return redirect with automatic polling & feedback banner
  useEffect(() => {
    const responseCode = searchParams.get('vnp_ResponseCode');
    if (!responseCode) return;

    if (responseCode === '00') {
      setPaymentNotice({
        kind: 'info',
        message: isEn
          ? 'Verifying VNPay payment transaction, please wait a moment...'
          : 'Đang xác thực giao dịch thanh toán từ VNPay, vui lòng đợi trong giây lát...'
      });

      // Poll up to 5 times every 1.5 seconds until order is marked PAID
      let tries = 0;
      const interval = setInterval(async () => {
        tries += 1;
        try {
          const res = await api.getMyCustomOrder(customOrderId);
          if (res?.status === 'PAID' || res?.quote?.status === 'PAID') {
            setOrder(res);
            setPaymentNotice({
              kind: 'success',
              message: isEn
                ? `Payment succeeded for order ${res.customOrderReference || customOrderId}! Your order has moved to production.`
                : `Thanh toán thành công cho đơn hàng ${res.customOrderReference || customOrderId}! Đơn hàng đã được chuyển sang chế tác.`
            });
            setActionLoading(false);
            clearInterval(interval);
            window.history.replaceState(null, '', window.location.pathname);
          } else if (tries >= 5) {
            setOrder(res);
            setPaymentNotice({
              kind: 'info',
              message: isEn
                ? 'Payment transaction received. Order status will update shortly.'
                : 'Giao dịch thanh toán đã được tiếp nhận. Trạng thái đơn sẽ được cập nhật trong ít phút.'
            });
            setActionLoading(false);
            clearInterval(interval);
            window.history.replaceState(null, '', window.location.pathname);
          }
        } catch {
          if (tries >= 5) {
            clearInterval(interval);
            setActionLoading(false);
          }
        }
      }, 1500);

      return () => clearInterval(interval);
    } else {
      setPaymentNotice({
        kind: 'warn',
        message: isEn
          ? 'Payment transaction was incomplete or cancelled. You can retry checkout anytime.'
          : 'Giao dịch thanh toán chưa hoàn tất hoặc đã bị hủy. Quý khách có thể bấm "Thanh toán lại" khi sẵn sàng.'
      });
      setActionLoading(false);
      window.history.replaceState(null, '', window.location.pathname);
    }
  }, [customOrderId, searchParams]);

  const loadOrder = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getMyCustomOrder(customOrderId);
      setOrder(res);
    } catch (err) {
      console.error('Failed to load custom order detail:', err);
      setError(err?.message || t('co.loadDetailFailed'));
    } finally {
      setLoading(false);
    }
  };

  const handlePayFullAmount = async () => {
    const verified = await ensureVerifiedEmail({ role: 'MEMBER' });
    if (!verified) return;
    navigate(`/account/my-custom-orders/${encodeURIComponent(order.customOrderReference || customOrderId)}/checkout`);
  };

  const handleConfirmCancelOrder = async () => {
    if (actionLoading) return;
    const verified = await ensureVerifiedEmail({ role: 'MEMBER' });
    if (!verified) return;
    setActionLoading(true);
    setError(null);
    try {
      const updated = await api.cancelCustomOrder(order.customOrderReference || customOrderId, {
        idempotencyKey: `cancel_${order.customOrderReference || customOrderId}_${Date.now()}`
      });
      setOrder(updated);
      setCancelConfirmOpen(false);
    } catch (err) {
      console.error('Cancel order failed:', err);
      setCancelConfirmOpen(false);
      if (isEmailNotVerifiedError(err)) {
        openVerificationRequiredNotice();
        return;
      }
      setError(err?.message || (isEn ? 'Could not cancel order right now.' : 'Không thể hủy đơn hàng lúc này.'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleConfirmSwitchToPickup = async () => {
    if (actionLoading) return;
    const verified = await ensureVerifiedEmail({ role: 'MEMBER' });
    if (!verified) return;
    setActionLoading(true);
    setError(null);
    try {
      const updated = await api.switchCustomOrderToPickup(order.customOrderReference || customOrderId);
      setOrder(updated);
      setSwitchConfirmOpen(false);
      setPaymentNotice({
        kind: 'success',
        message: isEn
          ? 'Switched to Direct Store Pickup (held indefinitely).'
          : 'Đã chuyển đơn sang hình thức Nhận tại cửa hàng (giữ vô thời hạn).'
      });
    } catch (err) {
      setSwitchConfirmOpen(false);
      if (isEmailNotVerifiedError(err)) {
        openVerificationRequiredNotice();
        return;
      }
      setError(err?.message || (isEn ? 'Could not switch to store pickup.' : 'Không thể chuyển sang nhận tại cửa hàng.'));
    } finally {
      setActionLoading(false);
    }
  };

  const formatCurrency = (amount) => fmt.money(wholeAmount(amount || 0));

  const formatDate = (isoStr) => fmt.dateTime(isoStr);

  const isQuoteExpired = (quote) => {
    if (!quote?.expiresAt) return false;
    return new Date() > new Date(quote.expiresAt) || quote.status === 'QUOTE_EXPIRED';
  };

  if (loading) {
    return (
      <div className="design-container" style={{ padding: '3rem', textAlign: 'center', color: '#64748b' }}>
        {t('co.loadingOrder')}
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="design-container" style={{ padding: '2rem 1rem' }}>
        <div className="alert-banner alert-banner-danger" style={{ marginBottom: '1.5rem' }}>
          <p>{error || t('co.orderNotFound')}</p>
        </div>
        <Link to="/account/my-custom-orders" className="button button-outline">
          &larr; {t('co.backToOrders')}
        </Link>
      </div>
    );
  }

  const quote = order.quote;
  const expired = isQuoteExpired(quote);
  const stage = getOrderStage(order);
  const isCancelled = stage === 'CANCELLED';
  const isPaid = [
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
  ].includes(stage) || quote?.status === 'PAID';
  const canPay = !isCancelled && (order.status === 'FULL_PAYMENT_PENDING' || quote?.status === 'QUOTE_READY') && !expired && !isPaid;
  const methodUpper = (order.fulfilmentMethod || '').toUpperCase();
  const shipStatusUpper = (order.shipmentStatus || '').toUpperCase();
  const canSwitchToPickup = Boolean(
    isPaid &&
    !isCancelled &&
    stage !== 'CLOSED' &&
    methodUpper === 'SHOP_DELIVERY' &&
    (!shipStatusUpper || ['PREPARING', 'AWAITING_SHIPPER', 'SCHEDULING', 'SCHEDULED'].includes(shipStatusUpper))
  );
  const snapshot = order.designSnapshot;
  const badge = getOrderBadgeInfo(order, lang);

  return (
    <div className="design-container custom-order-detail-page">
      <div style={{ marginBottom: '1.25rem' }}>
        <Link to="/account/my-custom-orders" style={{ color: '#0284c7', textDecoration: 'none', fontSize: '0.9rem', fontWeight: 500 }}>
          &larr; {t('co.backToCustomOrders')}
        </Link>
      </div>

      {paymentNotice && (
        <div
          className={`alert-banner alert-banner-${paymentNotice.kind === 'success' ? 'success' : paymentNotice.kind === 'warn' ? 'warning' : 'info'}`}
          style={{
            marginBottom: '1.5rem',
            padding: '1rem 1.25rem',
            borderRadius: 8,
            backgroundColor: paymentNotice.kind === 'success' ? '#f0fdf4' : paymentNotice.kind === 'warn' ? '#fffbeb' : '#f0f9ff',
            border: `1px solid ${paymentNotice.kind === 'success' ? '#bbf7d0' : paymentNotice.kind === 'warn' ? '#fde68a' : '#bae6fd'}`,
            color: paymentNotice.kind === 'success' ? '#166534' : paymentNotice.kind === 'warn' ? '#92400e' : '#0369a1',
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            fontSize: '0.95rem',
            fontWeight: 500
          }}
        >
          <span>{paymentNotice.kind === 'success' ? '✅' : paymentNotice.kind === 'warn' ? '⚠️' : 'ℹ️'}</span>
          <span>{paymentNotice.message}</span>
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', borderBottom: '1px solid #e2e8f0', paddingBottom: '1rem', marginBottom: '1.5rem' }}>
        <div>
          <span style={{ fontSize: '0.85rem', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{t('co.detailTitle')}</span>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 600, color: '#0f172a', margin: '0.2rem 0' }}>
            {order.customOrderReference}
          </h1>
          <span style={{ fontSize: '0.85rem', color: '#64748b' }}>
            {t('co.createdAt', { date: formatDate(order.createdAt) })}
          </span>
        </div>
        <div>
          <span style={{
            display: 'inline-block',
            padding: '0.45rem 1rem',
            borderRadius: '9999px',
            fontSize: '0.9rem',
            fontWeight: 600,
            backgroundColor: badge.bg,
            color: badge.color
          }}>
            {badge.text}
          </span>
        </div>
      </div>

      {/* Production & Fulfilment Status Stepper */}
      <div style={{ background: '#f8fafc', borderRadius: 8, padding: '1.25rem', border: '1px solid #e2e8f0', marginBottom: '1.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <h3 style={{ fontSize: '1rem', fontWeight: 600, color: '#1e293b', margin: 0 }}>
            {t('co.progress.title')}
          </h3>
          <button
            type="button"
            onClick={loadOrder}
            disabled={loading}
            aria-label={isEn ? 'Refresh order progress' : 'Tải lại tiến trình'}
            title={isEn ? 'Refresh order progress' : 'Tải lại tiến trình'}
            data-testid="co-progress-refresh-btn"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '32px',
              height: '32px',
              borderRadius: '6px',
              border: '1px solid #cbd5e1',
              background: '#ffffff',
              color: '#475569',
              cursor: loading ? 'not-allowed' : 'pointer',
              padding: 0,
            }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M17.65 6.35A7.958 7.958 0 0012 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08A5.99 5.99 0 0112 18c-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z" />
            </svg>
          </button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '1rem' }}>
          <div style={{ borderLeft: '3px solid #0284c7', paddingLeft: '0.75rem' }}>
            <span style={{ fontSize: '0.8rem', color: '#64748b', display: 'block' }}>{t('co.progress.step1')}</span>
            <strong style={{ fontSize: '0.9rem', color: quote?.approvedByManager ? '#16a34a' : '#d97706' }}>
              {quote?.approvedByManager ? t('co.progress.quoteApproved') : t('co.progress.processing')}
            </strong>
          </div>
          <div style={{ borderLeft: `3px solid ${isPaid ? '#16a34a' : '#cbd5e1'}`, paddingLeft: '0.75rem' }}>
            <span style={{ fontSize: '0.8rem', color: '#64748b', display: 'block' }}>{t('co.progress.step2')}</span>
            <strong style={{ fontSize: '0.9rem', color: isPaid ? '#16a34a' : '#64748b' }}>
              {isPaid ? t('co.progress.paid') : (canPay ? t('co.progress.awaitingPayment') : t('co.progress.notOpen'))}
            </strong>
          </div>
          <div style={{ borderLeft: `3px solid ${order.productionStatus ? '#0284c7' : '#cbd5e1'}`, paddingLeft: '0.75rem' }}>
            <span style={{ fontSize: '0.8rem', color: '#64748b', display: 'block' }}>{t('co.progress.step3')}</span>
            <strong style={{ fontSize: '0.9rem', color: order.productionStatus ? '#0f172a' : '#64748b' }}>
              {getProductionStatusLabel(order.productionStatus, isPaid, lang)}
            </strong>
          </div>
          <div style={{ borderLeft: `3px solid ${order.fulfilmentStatus ? '#0284c7' : '#cbd5e1'}`, paddingLeft: '0.75rem' }}>
            <span style={{ fontSize: '0.8rem', color: '#64748b', display: 'block' }}>{t('co.progress.step4')}</span>
            <strong style={{ fontSize: '0.9rem', color: order.fulfilmentStatus ? '#0f172a' : '#64748b' }}>
              {getFulfilmentStatusLabel(order.fulfilmentStatus, lang)}
            </strong>
          </div>
        </div>

        {/* Post-Payment Stepper */}
        {isPaid && (
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid #e2e8f0' }} data-testid="post-payment-stepper">
            {(methodUpper === 'GHTK'
              ? [
                  { key: 'PAID', label: isEn ? 'Preparing crafting' : 'Chuẩn bị gia công' },
                  { key: 'IN_PRODUCTION', label: isEn ? 'In production' : 'Đang gia công' },
                  { key: 'READY_FOR_FULFILMENT', label: isEn ? 'Ready for delivery' : 'Sẵn sàng giao hàng' },
                  { key: 'READY_FOR_CARRIER', label: isEn ? 'Awaiting GHTK pickup' : 'Chờ GHTK lấy hàng' },
                  { key: 'DELIVERING', label: isEn ? 'Handed to GHTK' : 'Đã giao GHTK' },
                  { key: 'CLOSED', label: isEn ? 'Completed' : 'Hoàn thành' },
                ]
              : methodUpper === 'PICKUP'
              ? [
                  { key: 'PAID', label: isEn ? 'Preparing crafting' : 'Chuẩn bị gia công' },
                  { key: 'IN_PRODUCTION', label: isEn ? 'In production' : 'Đang gia công' },
                  { key: 'READY_FOR_FULFILMENT', label: isEn ? 'Crafting complete' : 'Hoàn tất chế tác' },
                  { key: 'READY_FOR_PICKUP', label: isEn ? 'Ready for pickup (indefinite)' : 'Chờ nhận tại shop (vô thời hạn)' },
                  { key: 'CLOSED', label: isEn ? 'Picked up' : 'Đã nhận hàng' },
                ]
              : [
                  { key: 'PAID', label: isEn ? 'Preparing crafting' : 'Chuẩn bị gia công' },
                  { key: 'IN_PRODUCTION', label: isEn ? 'In production' : 'Đang gia công' },
                  { key: 'READY_FOR_FULFILMENT', label: isEn ? 'Packing' : 'Đóng gói' },
                  { key: 'SCHEDULED', label: isEn ? 'Delivery scheduled' : 'Hẹn lịch giao' },
                  { key: 'OUT_FOR_DELIVERY', label: isEn ? 'Out for delivery' : 'Đang giao nội thành' },
                  { key: 'CLOSED', label: isEn ? 'Completed' : 'Hoàn thành' },
                ]
            ).map((step, idx, arr) => {
              const normalizedStage =
                methodUpper === 'SHOP_DELIVERY' && ['AWAITING_SHIPPER', 'SCHEDULING'].includes(stage)
                  ? 'SCHEDULED'
                  : stage;
              const currentIdx = arr.findIndex((s) => s.key === normalizedStage);
              const reached = currentIdx >= idx;
              return (
                <span
                  key={step.key}
                  style={{
                    padding: '0.3rem 0.7rem',
                    borderRadius: '9999px',
                    fontSize: '0.8rem',
                    fontWeight: reached ? 600 : 400,
                    background: reached ? '#dcfce7' : '#e2e8f0',
                    color: reached ? '#166534' : '#64748b',
                  }}
                >
                  {idx + 1}. {step.label}
                </span>
              );
            })}
          </div>
        )}
      </div>

      {/* Fulfilment / Delivery / Pickup Card */}
      {(order.trackingNumber || order.fulfilmentMethod) && (
        <div style={{
          background: '#ffffff',
          border: '1px solid #bbf7d0',
          borderRadius: 8,
          padding: '1.25rem',
          marginBottom: '1.5rem',
          boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
          borderLeft: '5px solid #16a34a'
        }} data-testid="co-fulfilment-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.75rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span style={{ fontSize: '1.25rem' }}>{methodUpper === 'PICKUP' ? '🏬' : '🚚'}</span>
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 600, color: '#166534' }}>
                {methodUpper === 'PICKUP'
                  ? (isEn ? 'Direct Store Pickup (Held Indefinitely)' : 'Nhận trực tiếp tại cửa hàng (Giữ vô thời hạn)')
                  : methodUpper === 'GHTK'
                  ? (isEn ? 'GHTK Shipping Information (Legacy)' : 'Thông tin Vận chuyển GHTK (Đơn cũ)')
                  : (isEn ? 'Mland Inner-City Delivery Information' : 'Thông tin Giao hàng nội thành Mland')}
              </h3>
            </div>
            <span style={{
              background: '#dcfce7',
              color: '#15803d',
              padding: '3px 10px',
              borderRadius: 9999,
              fontSize: '0.85rem',
              fontWeight: 600
            }}>
              {getFulfilmentStatusLabel(order.shipmentStatus || order.fulfilmentStatus, lang)}
            </span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', fontSize: '0.9rem' }}>
            {order.trackingNumber && (
              <div>
                <span style={{ color: '#64748b', display: 'block', fontSize: '0.8rem' }}>{isEn ? 'Tracking number:' : 'Mã vận đơn:'}</span>
                <strong style={{ color: '#0f172a', fontSize: '1.05rem', letterSpacing: '0.05em' }}>
                  {order.trackingNumber}
                </strong>
              </div>
            )}
            {order.pickupLocationName && (
              <div>
                <span style={{ color: '#64748b', display: 'block', fontSize: '0.8rem' }}>{isEn ? 'Assigned / pickup branch:' : 'Chi nhánh phụ trách / nhận hàng:'}</span>
                <strong style={{ color: '#0f172a' }}>{order.pickupLocationName}</strong>
              </div>
            )}
            {order.deliveryWindow && methodUpper === 'SHOP_DELIVERY' && (
              <div>
                <span style={{ color: '#64748b', display: 'block', fontSize: '0.8rem' }}>{isEn ? 'Preferred window:' : 'Khung giờ mong muốn:'}</span>
                <span style={{ color: '#334155', fontWeight: 500 }}>
                  {order.deliveryWindow === 'OFFICE_HOURS'
                    ? (isEn ? 'Office hours (8:00–17:00 Mon–Fri)' : 'Giờ hành chính (8:00–17:00 T2–T6)')
                    : (isEn ? 'Any time (8:00–20:00 daily)' : 'Bất kỳ lúc nào (8:00–20:00)')}
                </span>
              </div>
            )}
            {order.shippingAddress && methodUpper !== 'PICKUP' && (
              <div>
                <span style={{ color: '#64748b', display: 'block', fontSize: '0.8rem' }}>{isEn ? 'Delivery address:' : 'Địa chỉ nhận hàng:'}</span>
                <span style={{ color: '#334155', fontWeight: 500 }}>{order.shippingAddress}</span>
              </div>
            )}
            {order.shipperName && (
              <div>
                <span style={{ color: '#64748b', display: 'block', fontSize: '0.8rem' }}>{isEn ? 'Assigned shipper:' : 'Nhân viên giao hàng:'}</span>
                <strong style={{ color: '#0f172a' }}>{order.shipperName} {order.shipperPhone ? `· ${order.shipperPhone}` : ''}</strong>
              </div>
            )}
            {order.appointmentDate && (
              <div>
                <span style={{ color: '#64748b', display: 'block', fontSize: '0.8rem' }}>{isEn ? 'Scheduled delivery:' : 'Lịch hẹn giao:'}</span>
                <strong style={{ color: '#0369a1' }}>
                  {order.appointmentDate} ({order.appointmentSlot === 'MORNING' ? (isEn ? 'Morning' : 'Sáng') : order.appointmentSlot === 'AFTERNOON' ? (isEn ? 'Afternoon' : 'Chiều') : (isEn ? 'Evening' : 'Tối')})
                </strong>
              </div>
            )}
            {Number(order.failedAttempts) > 0 && (
              <div>
                <span style={{ color: '#64748b', display: 'block', fontSize: '0.8rem' }}>{isEn ? 'Failed delivery attempts:' : 'Số lần giao không thành công:'}</span>
                <strong style={{ color: '#b45309' }}>
                  {order.failedAttempts}/3 {order.lastFailureReason ? `(${order.lastFailureReason})` : ''}
                </strong>
              </div>
            )}
          </div>

          {methodUpper === 'PICKUP' && (
            <div style={{ marginTop: '0.75rem', padding: '0.65rem', background: '#f0fdf4', borderRadius: 6, fontSize: '0.85rem', color: '#166534' }}>
              {isEn ? (
                <>Orders are held <strong>indefinitely</strong> at the branch. Uncollected pickup orders are not refundable.</>
              ) : (
                <>Đơn hàng được giữ <strong>vô thời hạn</strong> tại chi nhánh. Không áp dụng hoàn tiền nếu khách không đến nhận.</>
              )}
            </div>
          )}

          {canSwitchToPickup && (
            <div style={{ marginTop: '0.85rem', display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="button outline small"
                data-testid="co-switch-to-pickup-btn"
                disabled={actionLoading}
                onClick={() => setSwitchConfirmOpen(true)}
              >
                {isEn ? '🏬 Switch to store pickup (Held indefinitely)' : '🏬 Chuyển sang nhận tại cửa hàng (Giữ vô thời hạn)'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Manual VNPay Refund Card */}
      {order.refundRequest && (
        <div
          data-testid="co-refund-card"
          style={{
            background: '#fff7ed',
            border: '1px solid #fed7aa',
            borderLeft: '5px solid #ea580c',
            borderRadius: 8,
            padding: '1.1rem 1.25rem',
            marginBottom: '1.5rem',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
            <strong style={{ color: '#9a3412' }}>
              💸 {isEn ? 'Manual VNPay Refund Request' : 'Yêu cầu hoàn tiền VNPay thủ công'} ({order.refundRequest.refundReference})
            </strong>
            <span className={`badge-tag ${order.refundRequest.status === 'REFUNDED' ? 'badge-success' : 'badge-warning'}`}>
              {order.refundRequest.status === 'REFUNDED'
                ? (isEn ? 'Refunded' : 'Đã hoàn tiền')
                : (isEn ? 'Pending manager refund' : 'Đang chờ Quản lý hoàn tiền')}
            </span>
          </div>
          <div style={{ marginTop: '0.5rem', fontSize: '0.9rem', color: '#7c2d12' }}>
            {isEn ? 'Refund amount:' : 'Số tiền hoàn:'} <strong>{formatCurrency(order.refundRequest.refundAmountVnd)}</strong> · {isEn ? 'Reason:' : 'Nguyên nhân:'} <strong>{order.refundRequest.cause}</strong>
            {order.refundRequest.refundTxCode && (
              <div>{isEn ? 'VNPay refund transaction code:' : 'Mã giao dịch hoàn tiền VNPay:'} <strong>{order.refundRequest.refundTxCode}</strong></div>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={switchConfirmOpen}
        title={isEn ? 'Switch to direct store pickup' : 'Chuyển sang nhận tại cửa hàng'}
        confirmLabel={actionLoading ? (isEn ? 'Switching...' : 'Đang chuyển...') : (isEn ? 'Confirm switch' : 'Xác nhận chuyển')}
        onConfirm={handleConfirmSwitchToPickup}
        onCancel={() => { if (!actionLoading) setSwitchConfirmOpen(false); }}
        pending={actionLoading}
      >
        <p>
          {isEn ? (
            <>Your order will be held <strong>indefinitely</strong> at the assigned branch. If no delivery attempt has started, the 30,000 VND inner-city fee will be queued for manual manager refund.</>
          ) : (
            <>Đơn hàng sẽ được giữ <strong>vô thời hạn</strong> tại chi nhánh phụ trách. Nếu chưa giao lần nào, phí giao nội thành 30.000đ sẽ được đưa vào danh sách hoàn tiền thủ công cho Quản lý xử lý.</>
          )}
        </p>
      </ConfirmDialog>

      {/* Quote Summary Box */}
      <div style={{
        background: '#ffffff',
        border: '1px solid #e2e8f0',
        borderRadius: 8,
        padding: '1.5rem',
        marginBottom: '1.5rem',
        boxShadow: '0 1px 3px rgba(0,0,0,0.05)'
      }}>
        <h3 style={{ fontSize: '1.15rem', fontWeight: 600, color: '#0f172a', marginBottom: '1rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.5rem' }}>
          {t('co.quote.title')}
        </h3>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.25rem', marginBottom: '1.5rem' }}>
          {(() => {
            const hasShippingFee = order.shippingFeeVnd != null || order.shippingFee != null;
            const shippingFee = hasShippingFee ? Number(order.shippingFeeVnd ?? order.shippingFee ?? 0) : 0;
            const quotedAmount = Number(quote?.totalAmount ?? order.quotedAmountVnd ?? 0);
            const totalDisplayed = hasShippingFee ? quotedAmount + shippingFee : quotedAmount;
            return (
              <div>
                <span style={{ fontSize: '0.85rem', color: '#64748b', display: 'block' }}>{t('co.quote.total1x')}</span>
                <strong style={{ fontSize: '1.5rem', color: '#0f172a' }}>
                  {quote?.totalAmount || order.quotedAmountVnd ? formatCurrency(totalDisplayed) : t('co.quote.calculating')}
                </strong>
                {hasShippingFee ? (
                  <span style={{ fontSize: '0.8rem', color: '#475569', display: 'block', marginTop: '0.2rem' }}>
                    {isEn ? 'Crafting' : 'Giá chế tác'}: {formatCurrency(quotedAmount)} +{' '}
                    {methodUpper === 'PICKUP'
                      ? (isEn ? 'Store pickup' : 'Nhận tại cửa hàng')
                      : methodUpper === 'GHTK'
                      ? (isEn ? 'GHTK shipping' : 'Phí GHTK')
                      : (isEn ? 'Inner-city delivery fee' : 'Phí giao nội thành')}
                    : {formatCurrency(shippingFee)}
                  </span>
                ) : (
                  <span style={{ fontSize: '0.8rem', color: '#94a3b8', display: 'block' }}>
                    {t('co.quote.onePayment')}
                  </span>
                )}
              </div>
            );
          })()}
          <div>
            <span style={{ fontSize: '0.85rem', color: '#64748b', display: 'block' }}>{t('co.quote.reference')}</span>
            <span style={{ fontWeight: 500, color: '#334155' }}>{quote?.quoteReference || '—'}</span>
            {quote?.quoteGeneration && (
              <span style={{ fontSize: '0.8rem', color: '#64748b', display: 'block' }}>
                {t('co.quote.generation', { n: quote.quoteGeneration })}
              </span>
            )}
          </div>
          <div>
            <span style={{ fontSize: '0.85rem', color: '#64748b', display: 'block' }}>{t('co.quote.deadline')}</span>
            <span style={{ fontWeight: 500, color: expired ? '#dc2626' : '#0f172a' }}>
              {quote?.expiresAt ? formatDate(quote.expiresAt) : t('co.quote.notSet')}
            </span>
            {expired && (
              <span style={{ fontSize: '0.8rem', color: '#dc2626', display: 'block' }}>
                {t('co.quote.deadlinePassed')}
              </span>
            )}
          </div>
        </div>

        {quote?.managerReason && (
          <div style={{ background: '#f8fafc', padding: '0.75rem 1rem', borderRadius: 6, borderLeft: '4px solid #0284c7', marginBottom: '1.25rem' }}>
            <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#0369a1', display: 'block' }}>{t('co.quote.managerNote')}</span>
            <p style={{ margin: '0.25rem 0 0', fontSize: '0.9rem', color: '#334155' }}>{quote.managerReason}</p>
          </div>
        )}

        {/* Action CTAs */}
        <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end', borderTop: '1px solid #f1f5f9', paddingTop: '1rem' }}>
          {canPay && (
            <>
              <button
                type="button"
                className="button outline"
                disabled={actionLoading}
                onClick={() => setCancelConfirmOpen(true)}
                style={{ padding: '0.75rem 1.25rem', fontSize: '0.95rem', color: '#dc2626', borderColor: '#fca5a5' }}
              >
                {isEn ? 'Cancel order' : 'Hủy đơn'}
              </button>
              <button
                type="button"
                className="button button-primary"
                disabled={actionLoading}
                onClick={handlePayFullAmount}
                style={{
                  backgroundColor: '#16a34a',
                  color: '#ffffff',
                  padding: '0.75rem 1.75rem',
                  fontSize: '1rem',
                  fontWeight: 600
                }}
              >
                {actionLoading ? t('co.action.redirecting') : t('co.action.payFull', { amount: formatCurrency(quote?.totalAmount) })}
              </button>
            </>
          )}
        </div>

        <ConfirmDialog
          open={cancelConfirmOpen}
          title={isEn ? 'Confirm custom order cancellation' : 'Xác nhận hủy đơn hàng gia công'}
          confirmLabel={actionLoading ? (isEn ? 'Cancelling...' : 'Đang hủy...') : (isEn ? 'Confirm cancellation' : 'Xác nhận hủy đơn')}
          onConfirm={handleConfirmCancelOrder}
          onCancel={() => { if (!actionLoading) setCancelConfirmOpen(false); }}
          pending={actionLoading}
          danger={true}
        >
          <p>
            {isEn ? (
              <>Are you sure you want to cancel order <strong>#{order.customOrderReference || order.id}</strong>?</>
            ) : (
              <>Bạn có chắc chắn muốn hủy đơn hàng <strong>#{order.customOrderReference || order.id}</strong>?</>
            )}
          </p>
        </ConfirmDialog>
      </div>

      {/* Design Evidence & Linked Request */}
      <div style={{
        background: '#ffffff',
        border: '1px solid #e2e8f0',
        borderRadius: 8,
        padding: '1.5rem',
        boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
        marginBottom: '1.5rem'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1.25rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.75rem' }}>
          <h3 style={{ fontSize: '1.15rem', fontWeight: 600, color: '#0f172a', margin: 0 }}>
            {t('co.evidence.title')}
          </h3>
          {order.designRequestReference && (
            <Link
              to={`/design-requests/${order.designRequestId || order.designRequestReference}`}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                fontSize: '0.85rem',
                fontWeight: 600,
                color: '#0284c7',
                background: '#f0f9ff',
                padding: '4px 10px',
                borderRadius: 6,
                border: '1px solid #bae6fd',
                textDecoration: 'none'
              }}
            >
              🔗 {order.designRequestReference} &bull; {t('co.evidence.viewOriginalRequest')}
            </Link>
          )}
        </div>

        {/* Customer description */}
        {order.designOriginalDescription && (
          <div style={{ marginBottom: '1.25rem', background: '#f8fafc', padding: '0.75rem 1rem', borderRadius: 6, borderLeft: '4px solid #3b82f6' }}>
            <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#1d4ed8', display: 'block', marginBottom: '0.25rem' }}>
              {t('co.evidence.customerDescription')}
            </span>
            <p style={{ margin: 0, fontSize: '0.9rem', color: '#334155', lineHeight: 1.5 }}>
              {order.designOriginalDescription}
            </p>
          </div>
        )}

        {/* Staff explanation */}
        {order.staffExplanation && (
          <div style={{ marginBottom: '1.25rem', background: '#f0fdf4', padding: '0.75rem 1rem', borderRadius: 6, borderLeft: '4px solid #16a34a' }}>
            <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#166534', display: 'block', marginBottom: '0.25rem' }}>
              {t('co.evidence.staffExplanation')}
            </span>
            <p style={{ margin: 0, fontSize: '0.9rem', color: '#14532d', lineHeight: 1.5 }}>
              {order.staffExplanation}
            </p>
          </div>
        )}

        {/* Uploaded design photos gallery */}
        {order.designImages && order.designImages.length > 0 && (
          <div style={{ marginBottom: '1.25rem' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#475569', display: 'block', marginBottom: '0.5rem' }}>
              📷 {t('co.evidence.uploadedImages')}
            </span>
            <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
              {order.designImages.map((img, idx) => {
                return (
                  <div
                    key={img.imageReference || idx}
                    onClick={() => setSelectedImage(img)}
                    style={{
                      cursor: 'pointer',
                      border: '1px solid #cbd5e1',
                      borderRadius: 6,
                      overflow: 'hidden',
                      width: 90,
                      height: 90,
                      boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
                      transition: 'transform 0.15s ease',
                      position: 'relative'
                    }}
                    title={t('co.evidence.clickToEnlarge')}
                  >
                    <DesignImage
                      image={img}
                      alt={img.originalFilename || `Ảnh mẫu ${idx + 1}`}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Technical specs snapshot */}
        {snapshot && (
          <div style={{ borderTop: (order.designImages?.length || order.designOriginalDescription) ? '1px solid #f1f5f9' : 'none', paddingTop: '1rem', marginTop: '1rem' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#475569', display: 'block', marginBottom: '0.75rem' }}>
              📐 {t('co.snapshot.title')}
            </span>
            {previewModel && (
              <div style={{ background: '#f8fafc', padding: '1rem', borderRadius: 8, border: '1px solid #e2e8f0', marginBottom: '1rem' }} data-testid="order-ring-svg-preview">
                {is3dMode ? (
                  <RingCanvas3D
                    config={snapshot}
                    readOnly={true}
                    fallbackImageUrl={snapshot?.previewImageUrl}
                    height={320}
                  />
                ) : (
                  <RingPreview previewModel={previewModel} readOnly={true} />
                )}
              </div>
            )}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', fontSize: '0.9rem' }}>
              {snapshot.model && (
                <div>
                  <span style={{ color: '#64748b', display: 'block' }}>{t('co.snapshot.model')}</span>
                  <strong>{snapshot.model}</strong>
                </div>
              )}
              {snapshot.material && (
                <div>
                  <span style={{ color: '#64748b', display: 'block' }}>{t('co.snapshot.material')}</span>
                  <strong>{snapshot.material}</strong>
                </div>
              )}
              {snapshot.fingerSize && (
                <div>
                  <span style={{ color: '#64748b', display: 'block' }}>{t('co.snapshot.fingerSize')}</span>
                  <strong>{snapshot.fingerSize}</strong>
                </div>
              )}
              {snapshot.gemstones && Array.isArray(snapshot.gemstones) && (
                <div>
                  <span style={{ color: '#64748b', display: 'block' }}>{t('co.snapshot.gemCount')}</span>
                  <strong>{t('co.snapshot.gemUnit', { count: snapshot.gemstones.length })}</strong>
                </div>
              )}
              {snapshot.engravingText && (
                <div>
                  <span style={{ color: '#64748b', display: 'block' }}>{t('co.snapshot.engraving')}</span>
                  <strong>{snapshot.engravingText}</strong>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Lightbox Modal */}
      {selectedImage && (
        <div
          onClick={() => setSelectedImage(null)}
          style={{
            position: 'fixed',
            top: 0, left: 0, right: 0, bottom: 0,
            background: 'rgba(0,0,0,0.75)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 99999,
            padding: '2rem'
          }}
        >
          <div style={{ position: 'relative', maxWidth: '90vw', maxHeight: '90vh' }}>
            <DesignImage
              image={selectedImage}
              alt="Phóng to ảnh mẫu"
              style={{ maxWidth: '100%', maxHeight: '85vh', objectFit: 'contain', borderRadius: 8, boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)' }}
            />
            <button
              type="button"
              onClick={() => setSelectedImage(null)}
              style={{
                position: 'absolute',
                top: -15, right: -15,
                background: '#ffffff',
                border: 'none',
                borderRadius: '50%',
                width: 36,
                height: 36,
                fontSize: '1.25rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 2px 5px rgba(0,0,0,0.2)'
              }}
            >
              ✕
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
