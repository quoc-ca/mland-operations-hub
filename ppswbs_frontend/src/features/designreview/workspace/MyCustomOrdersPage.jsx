import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useDesignReviewApi } from '../api/useDesignReviewApi';
import { useFormat, useT } from '../../../shared/i18n/I18nProvider';
import { sharedMessages } from '../../../shared/ui/messages';
import { ConfirmDialog } from '../../../shared/ui/components';
import DesignImage from '../components/DesignImage';
import { designReviewMessages } from '../messages';
import { wholeAmount } from '../format';
import { getOrderBadgeInfo, getProductionStatusLabel, getFulfilmentStatusLabel } from '../customOrderStatus';
import {
  isEmailNotVerifiedError,
  useEmailVerificationGate,
} from '../../accountmanagement';
import '../designreview.css';

export default function MyCustomOrdersPage() {
  const [searchParams] = useSearchParams();
  const api = useDesignReviewApi();
  const navigate = useNavigate();
  const t = useT(designReviewMessages);
  const ts = useT(sharedMessages);
  const fmt = useFormat();
  const { ensureVerifiedEmail, openVerificationRequiredNotice } = useEmailVerificationGate();

  const [orders, setOrders] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [paymentNotice, setPaymentNotice] = useState(null);
  const [cancellingOrder, setCancellingOrder] = useState(null);

  // Fix Bug 1: bfcache unlocks actionLoading when navigating back
  useEffect(() => {
    const handlePageShow = () => {
      setActionLoading(false);
    };
    window.addEventListener('pageshow', handlePageShow);
    return () => window.removeEventListener('pageshow', handlePageShow);
  }, []);

  // Fix Bug 2: handle VNPay return redirect with automatic polling & notification
  useEffect(() => {
    const responseCode = searchParams.get('vnp_ResponseCode');
    const orderRef = searchParams.get('orderRef');
    if (!responseCode) return;

    if (responseCode === '00') {
      setPaymentNotice({
        kind: 'info',
        message: 'Đang xác thực giao dịch thanh toán từ VNPay, vui lòng đợi trong giây lát...'
      });

      let tries = 0;
      const interval = setInterval(async () => {
        tries += 1;
        try {
          const res = await api.listMyCustomOrders();
          const items = res?.items || [];
          setOrders(items);
          const target = items.find(o => orderRef ? o.customOrderReference === orderRef : o.status === 'PAID');
          if (target && (target.status === 'PAID' || target.quote?.status === 'PAID')) {
            setPaymentNotice({
              kind: 'success',
              message: `Thanh toán thành công cho đơn hàng ${target.customOrderReference}! Đơn hàng đã chuyển sang giai đoạn chuẩn bị chế tác.`
            });
            setActionLoading(false);
            clearInterval(interval);
            window.history.replaceState(null, '', window.location.pathname);
          } else if (tries >= 5) {
            setPaymentNotice({
              kind: 'info',
              message: 'Giao dịch thanh toán đã được tiếp nhận. Danh sách đơn sẽ cập nhật trong ít phút.'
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
        message: 'Giao dịch thanh toán chưa hoàn tất hoặc đã bị hủy. Quý khách có thể bấm "Thanh toán lại" khi sẵn sàng.'
      });
      setActionLoading(false);
      window.history.replaceState(null, '', window.location.pathname);
    }
  }, [searchParams]);

  // Clarification Modal State
  const [clarifyingRequest, setClarifyingRequest] = useState(null);
  const [clarificationText, setClarificationText] = useState('');
  const [clarifyError, setClarifyError] = useState(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [ordersRes, requestsRes] = await Promise.allSettled([
        api.listMyCustomOrders(),
        api.getMyDesignRequests(),
      ]);
      if (ordersRes.status === 'fulfilled') {
        setOrders(ordersRes.value?.items || (Array.isArray(ordersRes.value) ? ordersRes.value : []));
      } else {
        throw ordersRes.reason;
      }
      if (requestsRes.status === 'fulfilled') {
        setRequests(requestsRes.value?.items || (Array.isArray(requestsRes.value) ? requestsRes.value : []));
      } else {
        setRequests([]);
      }
    } catch (err) {
      console.error('Failed to load custom data:', err);
      setError(err?.message || t('co.loadListFailed'));
    } finally {
      setLoading(false);
    }
  };

  const handleGoToCheckout = async (customOrderReference) => {
    const verified = await ensureVerifiedEmail({ role: 'MEMBER' });
    if (!verified) return;
    navigate(`/account/my-custom-orders/${encodeURIComponent(customOrderReference)}/checkout`);
  };

  const handleConfirmCancelOrder = async () => {
    if (!cancellingOrder || actionLoading) return;
    const verified = await ensureVerifiedEmail({ role: 'MEMBER' });
    if (!verified) return;
    setActionLoading(true);
    setError(null);
    try {
      await api.cancelCustomOrder(cancellingOrder.customOrderReference || cancellingOrder.id, {
        idempotencyKey: `cancel_${cancellingOrder.customOrderReference || cancellingOrder.id}_${Date.now()}`,
      });
      setCancellingOrder(null);
      await loadData();
    } catch (err) {
      console.error('Cancel custom order failed:', err);
      setCancellingOrder(null);
      if (isEmailNotVerifiedError(err)) {
        openVerificationRequiredNotice();
        return;
      }
      setError(err?.message || 'Không thể hủy đơn hàng lúc này.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleOpenClarification = (req) => {
    setClarifyingRequest(req);
    setClarificationText('');
    setClarifyError(null);
  };

  const handleSubmitClarification = async (e) => {
    e.preventDefault();
    if (!clarificationText.trim()) {
      setClarifyError(t('co.clarifyRequired'));
      return;
    }
    const verified = await ensureVerifiedEmail({ role: 'MEMBER' });
    if (!verified) return;

    setActionLoading(true);
    setClarifyError(null);
    try {
      await api.reviseCustomDesignRequest(
        clarifyingRequest.requestReference || clarifyingRequest.id,
        {
          description: clarifyingRequest.description,
          clarificationResponse: clarificationText.trim(),
        },
        {
          idempotencyKey: `clarify_${clarifyingRequest.requestReference}_${Date.now()}`,
          ifMatchVersion: clarifyingRequest.version || clarifyingRequest.requestVersion
        }
      );
      setClarifyingRequest(null);
      setClarificationText('');
      await loadData();
    } catch (err) {
      console.error('Clarification submission failed:', err);
      if (isEmailNotVerifiedError(err)) {
        openVerificationRequiredNotice();
        return;
      }
      setClarifyError(err?.message || t('co.clarifyFailed'));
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

  return (
    <div className="design-container custom-orders-page">
      <div className="page-header" style={{ marginBottom: '1.5rem' }}>
        <h1 style={{ fontSize: '1.75rem', fontWeight: 600, color: '#0f172a', marginBottom: '0.5rem' }}>
          {t('co.list.title')}
        </h1>
        <p style={{ color: '#64748b', fontSize: '0.95rem' }}>
          {t('co.list.subtitle')}
        </p>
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

      {error && (
        <div className="alert-banner alert-banner-danger" style={{ marginBottom: '1.5rem' }}>
          <p>{error}</p>
        </div>
      )}

      {(() => {
        const unpromotedRequests = requests.filter((req) => {
          const hasOrder = orders.some(
            (o) =>
              (o.designRequestId && req.id && o.designRequestId === req.id) ||
              (o.designRequestReference && req.requestReference && o.designRequestReference === req.requestReference)
          );
          return !hasOrder;
        });

        if (loading) {
          return (
            <div style={{ padding: '3rem', textAlign: 'center', color: '#64748b' }}>
              {t('co.list.loading')}
            </div>
          );
        }

        if (orders.length === 0 && unpromotedRequests.length === 0) {
          return (
            <div style={{ padding: '3rem', textAlign: 'center', background: '#f8fafc', borderRadius: 8 }}>
              <p style={{ color: '#64748b', marginBottom: '1rem' }}>{t('co.list.noOrders')}</p>
              <Link to="/design-requests/new" className="button button-primary">
                {t('co.list.createRequest')}
              </Link>
            </div>
          );
        }

        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            {orders.map((order) => {
              const quote = order.quote;
              const expired = isQuoteExpired(quote);
              const isCancelled = (order.status || '').toUpperCase() === 'CANCELLED';
              const isPaid = ['PAID', 'IN_PRODUCTION', 'READY_FOR_FULFILMENT', 'READY_FOR_PICKUP', 'DELIVERING', 'CLOSED'].includes((order.status || '').toUpperCase()) || quote?.status === 'PAID';
              const canPay = !isCancelled && (order.status === 'FULL_PAYMENT_PENDING' || quote?.status === 'QUOTE_READY') && !expired && !isPaid;
              const badge = getOrderBadgeInfo(order);
              const badgeText =
                canPay ? t('co.status.payPending') :
                isCancelled ? badge.text :
                expired ? t('co.status.expired') :
                badge.text;

              return (
                <div
                  key={order.customOrderReference || order.id}
                  style={{
                    border: '1px solid #e2e8f0',
                    borderRadius: 8,
                    padding: '1.25rem',
                    background: '#ffffff',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.05)'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.75rem', marginBottom: '1rem' }}>
                    <div>
                      <span style={{ fontSize: '0.85rem', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{t('co.list.orderCode')}</span>
                      <h3 style={{ fontSize: '1.2rem', fontWeight: 600, color: '#0f172a', margin: '0.2rem 0' }}>
                        {order.customOrderReference}
                      </h3>
                      <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
                        {t('co.createdAt', { date: formatDate(order.createdAt) })}
                      </span>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <span style={{
                        display: 'inline-block',
                        padding: '0.35rem 0.75rem',
                        borderRadius: '9999px',
                        fontSize: '0.85rem',
                        fontWeight: 600,
                        backgroundColor: badge.bg,
                        color: badge.color
                      }}>
                        {badgeText}
                      </span>
                      {quote?.quoteGeneration && (
                        <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '0.25rem' }}>
                          {t('co.quote.generation', { n: quote.quoteGeneration })}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Linked Design Reference and Preview */}
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '1rem',
                    background: '#f8fafc',
                    borderRadius: 6,
                    padding: '0.75rem',
                    marginBottom: '1rem',
                    border: '1px solid #edf2f7'
                  }}>
                    {order.designImages && order.designImages.length > 0 ? (
                      <DesignImage
                        image={order.designImages[0]}
                        alt="Mẫu thiết kế"
                        style={{
                          width: 64,
                          height: 64,
                          objectFit: 'cover',
                          borderRadius: 6,
                          border: '1px solid #cbd5e1',
                          flexShrink: 0
                        }}
                      />
                    ) : (
                      <div style={{
                        width: 64,
                        height: 64,
                        background: '#e2e8f0',
                        borderRadius: 6,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '1.5rem',
                        flexShrink: 0
                      }}>
                        💍
                      </div>
                    )}

                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '0.85rem', color: '#64748b' }}>{t('co.list.linkedDesign')}</span>
                        {order.designRequestReference ? (
                          <Link
                            to={`/design-requests/${encodeURIComponent(order.designRequestId || order.designRequestReference)}`}
                            style={{
                              background: '#e0f2fe',
                              color: '#0369a1',
                              border: '1px solid #bae6fd',
                              borderRadius: 4,
                              padding: '2px 8px',
                              fontSize: '0.85rem',
                              fontWeight: 600,
                              textDecoration: 'none',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px'
                            }}
                          >
                            🔗 {order.designRequestReference}
                          </Link>
                        ) : (
                          <span style={{ fontSize: '0.85rem', color: '#94a3b8' }}>—</span>
                        )}
                        {order.designSnapshot?.material && (
                          <span style={{ fontSize: '0.8rem', background: '#fef3c7', color: '#92400e', padding: '2px 6px', borderRadius: 4 }}>
                            {order.designSnapshot.material}
                          </span>
                        )}
                      </div>
                      {order.designOriginalDescription && (
                        <p style={{
                          margin: '0.35rem 0 0',
                          fontSize: '0.85rem',
                          color: '#475569',
                          display: '-webkit-box',
                          WebkitLineClamp: 1,
                          WebkitBoxOrient: 'vertical',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis'
                        }} title={order.designOriginalDescription}>
                          &ldquo;{order.designOriginalDescription}&rdquo;
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Order Details & Quote */}
                  {(() => {
                    const hasShippingFee = order.shippingFeeVnd != null || order.shippingFee != null;
                    const shippingFee = hasShippingFee ? Number(order.shippingFeeVnd ?? order.shippingFee ?? 0) : 0;
                    const quotedAmount = Number(quote?.totalAmount ?? order.quotedAmountVnd ?? 0);
                    const totalDisplayed = hasShippingFee ? quotedAmount + shippingFee : quotedAmount;
                    return (
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', marginBottom: '1.25rem' }}>
                        <div>
                          <span style={{ fontSize: '0.85rem', color: '#64748b', display: 'block' }}>{t('co.list.total100')}</span>
                          <strong style={{ fontSize: '1.25rem', color: '#0f172a' }}>
                            {quote?.totalAmount || order.quotedAmountVnd ? formatCurrency(totalDisplayed) : t('co.quote.calculating')}
                          </strong>
                          {hasShippingFee && (
                            <span style={{ fontSize: '0.78rem', color: '#64748b', display: 'block', marginTop: '0.15rem' }}>
                              Giá chế tác: {formatCurrency(quotedAmount)} + Phí giao hàng: {formatCurrency(shippingFee)}
                            </span>
                          )}
                        </div>
                    <div>
                      <span style={{ fontSize: '0.85rem', color: '#64748b', display: 'block' }}>{t('co.list.deadline')}</span>
                      <span style={{ color: expired ? '#dc2626' : '#0f172a', fontWeight: 500 }}>
                        {quote?.expiresAt ? formatDate(quote.expiresAt) : t('co.quote.notSet')}
                      </span>
                    </div>
                    <div>
                      <span style={{ fontSize: '0.85rem', color: '#64748b', display: 'block' }}>{t('co.list.productionStatus')}</span>
                      <span style={{ color: '#0f172a', fontWeight: 500 }}>
                        {getProductionStatusLabel(order.productionStatus, isPaid)}
                      </span>
                    </div>
                    <div>
                      <span style={{ fontSize: '0.85rem', color: '#64748b', display: 'block' }}>{t('co.list.deliveryStatus')}</span>
                      <span style={{ color: '#0f172a', fontWeight: 500 }}>
                        {getFulfilmentStatusLabel(order.fulfilmentStatus)}
                      </span>
                      {order.trackingNumber && (
                        <div style={{ marginTop: '0.25rem', fontSize: '0.8rem', color: '#16a34a', fontWeight: 600 }}>
                          🚚 Mã vận đơn: {order.trackingNumber}
                        </div>
                      )}
                    </div>
                  </div>
                    );
                  })()}

                  {/* Action buttons */}
                  <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', flexWrap: 'wrap', borderTop: '1px solid #f1f5f9', paddingTop: '1rem' }}>
                    <Link
                      to={`/account/my-custom-orders/${order.customOrderReference}`}
                      className="button button-outline"
                      style={{ padding: '0.5rem 1rem', fontSize: '0.9rem' }}
                    >
                      {t('co.list.orderDetail')}
                    </Link>

                    {canPay && (
                      <>
                        <button
                          type="button"
                          className="button outline"
                          disabled={actionLoading}
                          onClick={() => setCancellingOrder(order)}
                          style={{ padding: '0.5rem 1rem', fontSize: '0.9rem', color: '#dc2626', borderColor: '#fca5a5' }}
                        >
                          Hủy đơn
                        </button>
                        <button
                          type="button"
                          className="button button-primary"
                          disabled={actionLoading}
                          onClick={() => handleGoToCheckout(order.customOrderReference)}
                          style={{
                            padding: '0.5rem 1.25rem',
                            fontSize: '0.9rem',
                            backgroundColor: '#16a34a',
                            color: '#ffffff',
                            fontWeight: 600
                          }}
                        >
                          {t('co.list.payFull', { amount: formatCurrency(quote?.totalAmount) })}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}

            {unpromotedRequests.map((req) => {
              const status = req.reviewStatus || req.status || 'NEED_REVIEW';
              const isClarification = status === 'CLARIFICATION_REQUIRED';
              const isRejected = status === 'REJECTED';
              const isProcessing = req.memberDisplayStatus === 'PROCESSING' || status === 'QUOTE_PENDING' || status === 'NEED_REVIEW';

              return (
                <div
                  key={req.requestReference || req.id}
                  style={{
                    border: '1px solid #e2e8f0',
                    borderRadius: 8,
                    padding: '1.25rem',
                    background: '#ffffff',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.05)'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.75rem', marginBottom: '0.75rem' }}>
                    <div>
                      <span style={{ fontSize: '0.85rem', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{t('co.list.requestCode')}</span>
                      <h3 style={{ fontSize: '1.15rem', fontWeight: 600, color: '#0f172a', margin: '0.2rem 0' }}>
                        {req.requestReference || req.id}
                      </h3>
                      <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
                        {t('co.list.versionUpdated', { version: req.version || req.requestVersion || 1, date: formatDate(req.updatedAt || req.createdAt) })}
                      </span>
                    </div>
                    <div>
                      <span style={{
                        display: 'inline-block',
                        padding: '0.35rem 0.75rem',
                        borderRadius: '9999px',
                        fontSize: '0.85rem',
                        fontWeight: 600,
                        backgroundColor: isRejected ? '#fee2e2' : isClarification ? '#fef3c7' : '#ffedd5',
                        color: isRejected ? '#991b1b' : isClarification ? '#b45309' : '#ea580c'
                      }}>
                        {isRejected ? t('co.list.reqRejected') : isClarification ? t('co.list.reqClarify') : 'Đang xử lý'}
                      </span>
                    </div>
                  </div>
                  {req.description && (
                    <p style={{ margin: '0 0 0.75rem', fontSize: '0.9rem', color: '#334155' }}>{req.description}</p>
                  )}
                  {!isProcessing && (req.decisionExplanation || req.safeExplanation) && (
                    <div style={{ background: isRejected ? '#fef2f2' : '#fffbeb', padding: '0.75rem', borderRadius: 6, marginBottom: '0.75rem', fontSize: '0.88rem', color: isRejected ? '#991b1b' : '#92400e' }}>
                      <strong>{isRejected ? 'Lý do từ chối:' : 'Yêu cầu làm rõ từ chuyên viên:'}</strong> {req.decisionExplanation || req.safeExplanation}
                    </div>
                  )}
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                    <Link to={`/design-requests/${encodeURIComponent(req.id || req.requestReference)}`} className="button button-outline" style={{ padding: '0.45rem 1rem', fontSize: '0.9rem' }}>
                      Xem chi tiết
                    </Link>
                    {isClarification && (
                      <button
                        type="button"
                        className="button button-primary"
                        onClick={() => handleOpenClarification(req)}
                        style={{ padding: '0.45rem 1rem', fontSize: '0.9rem' }}
                      >
                        Phản hồi làm rõ
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        );
      })()}

      <ConfirmDialog
        open={Boolean(cancellingOrder)}
        title="Xác nhận hủy đơn hàng gia công"
        confirmLabel={actionLoading ? 'Đang hủy...' : 'Xác nhận hủy đơn'}
        onConfirm={handleConfirmCancelOrder}
        onCancel={() => { if (!actionLoading) setCancellingOrder(null); }}
        pending={actionLoading}
        danger={true}
      >
        <p>Bạn có chắc chắn muốn hủy đơn hàng <strong>#{cancellingOrder?.customOrderReference || cancellingOrder?.id}</strong>?</p>
      </ConfirmDialog>

      {/* Clarification Response Modal */}
      {clarifyingRequest && (
        <div style={{
          position: 'fixed',
          top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0,0,0,0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999,
          padding: '1rem'
        }}>
          <div style={{
            background: '#ffffff',
            borderRadius: 8,
            maxWidth: 550,
            width: '100%',
            padding: '1.5rem',
            boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)'
          }}>
            <h3 style={{ fontSize: '1.25rem', fontWeight: 600, marginBottom: '0.5rem' }}>
              {t('co.list.modalTitle', { ref: clarifyingRequest.requestReference })}
            </h3>
            <p style={{ fontSize: '0.9rem', color: '#64748b', marginBottom: '1rem' }}>
              {t('co.list.modalIntro')}
            </p>

            {clarifyError && (
              <div className="alert-banner alert-banner-danger" style={{ marginBottom: '1rem' }}>
                <p>{clarifyError}</p>
              </div>
            )}

            <form onSubmit={handleSubmitClarification}>
              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', fontWeight: 500, fontSize: '0.9rem', marginBottom: '0.35rem' }}>
                  {t('co.list.modalLabel')}
                </label>
                <textarea
                  rows={4}
                  value={clarificationText}
                  onChange={(e) => setClarificationText(e.target.value)}
                  placeholder={t('co.list.modalPlaceholder')}
                  style={{ width: '100%', padding: '0.5rem', borderRadius: 6, border: '1px solid #cbd5e1' }}
                  required
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                <button
                  type="button"
                  className="button button-outline"
                  disabled={actionLoading}
                  onClick={() => setClarifyingRequest(null)}
                >
                  {ts('cancel')}
                </button>
                <button
                  type="submit"
                  className="button button-primary"
                  disabled={actionLoading}
                >
                  {actionLoading ? t('co.action.sending') : t('co.list.sendResponse')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
