import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import {
  AddressModal,
  addressApiClient,
  isEmailNotVerifiedError,
  useEmailVerificationGate,
  useProfile,
} from '../../accountmanagement';
import { useFormat, useT } from '../../../shared/i18n/I18nProvider';
import { ConfirmDialog, ErrorNotice, Loading, useResource } from '../../../shared/ui/components';
import { useDesignReviewApi } from '../api/useDesignReviewApi';
import { designReviewMessages } from '../messages';
import { wholeAmount } from '../format';
import '../designreview.css';

export default function CustomOrderCheckoutPage() {
  const { customOrderId } = useParams();
  const navigate = useNavigate();
  const api = useDesignReviewApi();
  const t = useT(designReviewMessages);
  const fmt = useFormat();
  const { profile } = useProfile();
  const { ensureVerifiedEmail, openVerificationRequiredNotice } = useEmailVerificationGate();

  const [order, setOrder] = useState(null);
  const [loadingOrder, setLoadingOrder] = useState(true);
  const [orderError, setOrderError] = useState(null);

  const addresses = useResource(() => addressApiClient.getOwnAddresses(), []);
  const [selectedAddressId, setSelectedAddressId] = useState(null);
  const [addressModalOpen, setAddressModalOpen] = useState(false);

  const [shippingQuote, setShippingQuote] = useState(null);
  const [quotingShipping, setQuotingShipping] = useState(false);
  const [shippingError, setShippingError] = useState(null);

  const [submittingPayment, setSubmittingPayment] = useState(false);
  const [paymentError, setPaymentError] = useState(null);
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const loadOrder = async () => {
    setLoadingOrder(true);
    setOrderError(null);
    try {
      const res = await api.getMyCustomOrder(customOrderId);
      setOrder(res);
    } catch (err) {
      setOrderError(err);
    } finally {
      setLoadingOrder(false);
    }
  };

  useEffect(() => {
    loadOrder();
  }, [customOrderId]);

  useEffect(() => {
    const list = addresses.data;
    if (!Array.isArray(list) || list.length === 0) return;
    if (selectedAddressId != null && list.some((a) => a.id === selectedAddressId)) return;
    const def = list.find((a) => a.isDefault) || list[0];
    setSelectedAddressId(def.id);
  }, [addresses.data, selectedAddressId]);

  const quote = order?.quote || null;
  const isExpired = useMemo(() => {
    if (!order) return false;
    if ((order.status || '').toUpperCase() === 'CANCELLED') return true;
    if (!quote?.expiresAt) return false;
    return new Date() > new Date(quote.expiresAt);
  }, [order, quote]);

  const isPayable = Boolean(
    order &&
      (order.status || '').toUpperCase() === 'FULL_PAYMENT_PENDING' &&
      !isExpired
  );

  const fetchShippingQuote = async (addrId, { skipGate = false } = {}) => {
    if (!addrId || !isPayable) return;
    if (!skipGate) {
      const verified = await ensureVerifiedEmail({
        knownEmailVerified: profile?.emailVerified,
        accountId: profile?.id,
        role: profile?.role,
      });
      if (!verified) return;
    }
    setQuotingShipping(true);
    setShippingError(null);
    setShippingQuote(null);
    try {
      const res = await api.quoteCustomOrderShipping(order.customOrderReference || customOrderId, {
        addressId: addrId,
      });
      if (res?.deliveryAvailable === false) {
        setShippingError(res?.message || 'GHTK hiện chưa hỗ trợ giao hàng đến địa chỉ này. Vui lòng chọn địa chỉ khác.');
        setShippingQuote(null);
      } else {
        setShippingQuote(res);
      }
    } catch (err) {
      if (isEmailNotVerifiedError(err)) {
        openVerificationRequiredNotice({ accountId: profile?.id });
        return;
      }
      setShippingError(err?.message || 'Không thể tính phí vận chuyển GHTK. Vui lòng thử lại hoặc đổi địa chỉ.');
      setShippingQuote(null);
    } finally {
      setQuotingShipping(false);
    }
  };

  useEffect(() => {
    if (!profile || profile.emailVerified === false) return;
    if (selectedAddressId && isPayable) {
      fetchShippingQuote(selectedAddressId, { skipGate: true });
    }
  }, [selectedAddressId, isPayable, profile?.emailVerified]);

  const handleSaveNewAddress = async (payload) => {
    const verified = await ensureVerifiedEmail({
      knownEmailVerified: profile?.emailVerified,
      accountId: profile?.id,
      role: profile?.role,
    });
    if (!verified) return;
    try {
      const created = await addressApiClient.createOwnAddress(payload);
      await addresses.reload();
      if (created?.id) {
        setSelectedAddressId(created.id);
      }
      setAddressModalOpen(false);
    } catch (err) {
      if (isEmailNotVerifiedError(err)) {
        setAddressModalOpen(false);
        openVerificationRequiredNotice({ accountId: profile?.id });
        return;
      }
      throw err;
    }
  };

  const handlePayNow = async () => {
    if (!isPayable || !selectedAddressId || submittingPayment) return;
    const verified = await ensureVerifiedEmail({
      knownEmailVerified: profile?.emailVerified,
      accountId: profile?.id,
      role: profile?.role,
    });
    if (!verified) return;
    if (!shippingQuote) {
      await fetchShippingQuote(selectedAddressId, { skipGate: true });
      return;
    }
    setSubmittingPayment(true);
    setPaymentError(null);
    try {
      const res = await api.startCustomOrderPayment(order.customOrderReference || customOrderId, {
        addressId: selectedAddressId,
        shippingQuoteId: shippingQuote.shippingQuoteId ?? shippingQuote.id,
        idempotencyKey: `cust_pay_${order.customOrderReference || customOrderId}_${Date.now()}`,
      });
      if (res?.paymentUrl) {
        window.location.href = res.paymentUrl;
      } else {
        throw new Error('Không nhận được đường dẫn thanh toán VNPay.');
      }
    } catch (err) {
      if (isEmailNotVerifiedError(err)) {
        openVerificationRequiredNotice({ accountId: profile?.id });
        setSubmittingPayment(false);
        return;
      }
      setPaymentError(err?.message || 'Không thể khởi tạo thanh toán VNPay. Vui lòng thử lại.');
      setSubmittingPayment(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (cancelling) return;
    const verified = await ensureVerifiedEmail({
      knownEmailVerified: profile?.emailVerified,
      accountId: profile?.id,
      role: profile?.role,
    });
    if (!verified) return;
    setCancelling(true);
    setPaymentError(null);
    try {
      const updated = await api.cancelCustomOrder(order.customOrderReference || customOrderId, {
        idempotencyKey: `cust_cancel_${order.customOrderReference || customOrderId}_${Date.now()}`,
      });
      setOrder(updated);
      setCancelConfirmOpen(false);
      navigate('/account/my-custom-orders', { replace: true });
    } catch (err) {
      setCancelConfirmOpen(false);
      if (isEmailNotVerifiedError(err)) {
        openVerificationRequiredNotice({ accountId: profile?.id });
        return;
      }
      setPaymentError(err?.message || 'Không thể hủy đơn hàng lúc này.');
    } finally {
      setCancelling(false);
    }
  };

  const formatMoney = (amount) => fmt.money(wholeAmount(amount || 0));

  if (loadingOrder) {
    return (
      <div className="design-container">
        <Loading />
      </div>
    );
  }

  if (orderError) {
    return (
      <div className="design-container">
        <ErrorNotice error={orderError} messages={designReviewMessages} onReload={loadOrder} />
      </div>
    );
  }

  if (!order) return null;

  const quotedAmount = Number(quote?.totalAmount ?? order.quotedAmountVnd ?? 0);
  const shippingFee = shippingQuote ? Number(shippingQuote.shippingFeeVnd ?? shippingQuote.shippingFee ?? 0) : null;
  const totalPayable = shippingFee !== null ? quotedAmount + shippingFee : null;

  return (
    <div className="design-container custom-orders-page">
      <div style={{ marginBottom: '1rem' }}>
        <Link to={`/account/my-custom-orders/${encodeURIComponent(order.customOrderReference || customOrderId)}`} className="muted" style={{ textDecoration: 'none' }}>
          ← Quay lại chi tiết đơn gia công
        </Link>
      </div>

      <header className="page-header" style={{ marginBottom: '1.25rem' }}>
        <h2 style={{ margin: 0 }}>Thanh toán đơn hàng gia công #{order.customOrderReference || order.id}</h2>
        {quote?.expiresAt && (
          <p className="muted" style={{ marginTop: '0.35rem' }}>
            Hạn chót thanh toán: <strong>{fmt.dateTime(quote.expiresAt)}</strong>
          </p>
        )}
      </header>

      {(order.status === 'CANCELLED' || isExpired) && (
        <div className="alert-banner alert-banner-danger" role="alert" style={{ marginBottom: '1.25rem', background: '#fee2e2', color: '#991b1b', padding: '1rem', borderRadius: 8, border: '1px solid #fca5a5' }}>
          <strong>Đơn hàng đã hủy hoặc quá hạn thanh toán.</strong> Không thể tiếp tục thanh toán đơn này.
        </div>
      )}

      {paymentError && (
        <div className="alert-banner alert-banner-danger" role="alert" style={{ marginBottom: '1rem', background: '#fee2e2', color: '#991b1b', padding: '0.75rem 1rem', borderRadius: 8, border: '1px solid #fca5a5' }}>
          {paymentError}
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.25rem' }}>
        {/* Left: Address & Delivery/Payment Method */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <section className="card" style={{ padding: '1.25rem', border: '1px solid #e2e8f0', borderRadius: 8, background: '#fff' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
              <h3 style={{ margin: 0, fontSize: '1.05rem' }}>1. Địa chỉ nhận hàng</h3>
              <button
                type="button"
                className="button outline small"
                onClick={() => setAddressModalOpen(true)}
                data-testid="co-add-address-btn"
              >
                + Thêm địa chỉ mới
              </button>
            </div>

            {addresses.loading && !addresses.data && <Loading />}
            {addresses.error && <ErrorNotice error={addresses.error} onReload={addresses.reload} />}

            {Array.isArray(addresses.data) && addresses.data.length === 0 ? (
              <div className="empty-state" style={{ padding: '1rem', textAlign: 'center', background: '#f8fafc', borderRadius: 6 }} data-testid="co-empty-address">
                <p style={{ margin: '0 0 0.75rem' }}>Bạn chưa có địa chỉ giao hàng nào. Vui lòng tạo địa chỉ để tính phí GHTK.</p>
                <button type="button" className="button button-primary" onClick={() => setAddressModalOpen(true)}>
                  Thêm địa chỉ mới
                </button>
              </div>
            ) : (
              <div role="radiogroup" aria-label="Chọn địa chỉ nhận hàng" style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                {(addresses.data || []).map((addr) => {
                  const selected = Number(selectedAddressId) === Number(addr.id);
                  return (
                    <label
                      key={addr.id}
                      style={{
                        display: 'flex',
                        gap: '0.6rem',
                        alignItems: 'flex-start',
                        padding: '0.75rem',
                        borderRadius: 6,
                        border: selected ? '2px solid #0284c7' : '1px solid #cbd5e1',
                        background: selected ? '#f0f9ff' : '#fff',
                        cursor: 'pointer',
                      }}
                    >
                      <input
                        type="radio"
                        name="co-shipping-address"
                        checked={selected}
                        onChange={() => setSelectedAddressId(addr.id)}
                      />
                      <div style={{ fontSize: '0.9rem' }}>
                        <div>
                          <strong>{addr.recipientName}</strong> · {addr.phone}
                          {addr.isDefault && (
                            <span className="badge-tag badge-success" style={{ marginLeft: '0.5rem', fontSize: '0.7rem' }}>
                              Mặc định
                            </span>
                          )}
                        </div>
                        <div className="muted" style={{ marginTop: '0.2rem' }}>
                          {[addr.streetAddress, addr.wardName, addr.districtName, addr.provinceName].filter(Boolean).join(', ')}
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
          </section>

          <section className="card" style={{ padding: '1.25rem', border: '1px solid #e2e8f0', borderRadius: 8, background: '#fff' }}>
            <h3 style={{ margin: '0 0 0.75rem', fontSize: '1.05rem' }}>2. Phương thức vận chuyển & thanh toán</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.92rem' }}>
              <div><strong>Vận chuyển:</strong> Giao hàng tận nơi (GHTK)</div>
              <div><strong>Thanh toán:</strong> VNPay online (100%)</div>
            </div>
          </section>
        </div>

        {/* Right: Summary & Actions */}
        <section className="card" style={{ padding: '1.25rem', border: '1px solid #cbd5e1', borderRadius: 8, background: '#f8fafc', alignSelf: 'start' }}>
          <h3 style={{ margin: '0 0 1rem', fontSize: '1.05rem' }}>3. Chi tiết thanh toán</h3>

          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.6rem' }}>
            <span>Giá chế tác:</span>
            <strong>{formatMoney(quotedAmount)}</strong>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.6rem' }}>
            <span>Phí vận chuyển GHTK:</span>
            {quotingShipping ? (
              <span className="muted">Đang tính phí GHTK...</span>
            ) : shippingFee !== null ? (
              <strong>{formatMoney(shippingFee)}</strong>
            ) : (
              <span className="muted">—</span>
            )}
          </div>

          {shippingError && (
            <div role="alert" style={{ background: '#fef2f2', color: '#991b1b', padding: '0.65rem', borderRadius: 6, border: '1px solid #fecaca', marginBottom: '0.75rem', fontSize: '0.85rem' }} data-testid="co-shipping-error">
              <div>{shippingError}</div>
              <button
                type="button"
                className="button outline small"
                style={{ marginTop: '0.5rem' }}
                onClick={() => fetchShippingQuote(selectedAddressId)}
                disabled={quotingShipping}
              >
                Thử lại tính phí
              </button>
            </div>
          )}

          <hr style={{ border: 'none', borderTop: '1px solid #cbd5e1', margin: '0.75rem 0' }} />

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', fontSize: '1.1rem' }}>
            <strong>Tổng thanh toán VNPay:</strong>
            <strong style={{ color: '#0369a1' }} data-testid="co-total-payable">
              {totalPayable !== null ? formatMoney(totalPayable) : '—'}
            </strong>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            <button
              type="button"
              className="button button-primary"
              data-testid="co-pay-vnpay-btn"
              disabled={!isPayable || !selectedAddressId || (!shippingQuote && profile?.emailVerified !== false) || quotingShipping || submittingPayment}
              onClick={handlePayNow}
              style={{ width: '100%', padding: '0.7rem', fontWeight: 600 }}
            >
              {submittingPayment ? 'Đang chuyển tới VNPay...' : 'Thanh toán qua VNPay'}
            </button>

            {isPayable && (
              <button
                type="button"
                className="button outline"
                data-testid="co-cancel-order-btn"
                disabled={submittingPayment || cancelling}
                onClick={() => setCancelConfirmOpen(true)}
                style={{ width: '100%', color: '#dc2626', borderColor: '#fca5a5' }}
              >
                Hủy đơn
              </button>
            )}
          </div>
        </section>
      </div>

      <AddressModal
        isOpen={addressModalOpen}
        onClose={() => setAddressModalOpen(false)}
        onSave={handleSaveNewAddress}
        initialAddress={null}
        profileDefaults={{ fullName: profile?.fullName, phone: profile?.phone }}
        isFirstAddress={!addresses.data?.length}
      />

      <ConfirmDialog
        open={cancelConfirmOpen}
        title="Xác nhận hủy đơn hàng gia công"
        confirmLabel={cancelling ? 'Đang hủy...' : 'Xác nhận hủy đơn'}
        onConfirm={handleConfirmCancel}
        onCancel={() => { if (!cancelling) setCancelConfirmOpen(false); }}
        pending={cancelling}
        danger={true}
      >
        <p>Bạn có chắc chắn muốn hủy đơn hàng <strong>#{order.customOrderReference || order.id}</strong>? Hành động này không thể hoàn tác.</p>
      </ConfirmDialog>
    </div>
  );
}
