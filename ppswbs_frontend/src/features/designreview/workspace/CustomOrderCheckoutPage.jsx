import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import {
  AddressModal,
  addressApiClient,
  isEmailNotVerifiedError,
  useEmailVerificationGate,
  useProfile,
} from '../../accountmanagement';
import { useFormat, useLanguage, useT } from '../../../shared/i18n/I18nProvider';
import { ConfirmDialog, ErrorNotice, Loading, useResource } from '../../../shared/ui/components';
import { useDesignReviewApi } from '../api/useDesignReviewApi';
import { designReviewMessages } from '../messages';
import { wholeAmount } from '../format';
import '../designreview.css';

const SIMULATOR_BASE_URL = (import.meta.env.VITE_PAYMENT_SIMULATOR_BASE_URL || '').replace(/\/$/, '');

export function resolveCustomCheckoutRedirectUrl(paymentUrl, simulatorBaseUrl = SIMULATOR_BASE_URL) {
  if (!paymentUrl) return '';
  const base = (simulatorBaseUrl || '').replace(/\/$/, '');
  if (base) {
    try {
      const ref = new URL(paymentUrl).searchParams.get('vnp_TxnRef');
      if (ref) return `${base}/api/v1/integrations/payments/simulator/${encodeURIComponent(ref)}`;
    } catch {
      // Fallback to raw paymentUrl
    }
  }
  return paymentUrl;
}

export default function CustomOrderCheckoutPage() {
  const { customOrderId } = useParams();
  const navigate = useNavigate();
  const api = useDesignReviewApi();
  const t = useT(designReviewMessages);
  const { language } = useLanguage();
  const isEn = language === 'en';
  const fmt = useFormat();
  const { profile } = useProfile();
  const { ensureVerifiedEmail, openVerificationRequiredNotice } = useEmailVerificationGate();

  const [order, setOrder] = useState(null);
  const [loadingOrder, setLoadingOrder] = useState(true);
  const [orderError, setOrderError] = useState(null);

  const addresses = useResource(() => addressApiClient.getOwnAddresses(), []);
  const branchesRes = useResource(() => api.getCustomOrderPickupBranches(), []);
  const branches = Array.isArray(branchesRes.data) ? branchesRes.data : [];

  const [fulfilmentMethod, setFulfilmentMethod] = useState('SHOP_DELIVERY');
  const [deliveryWindow, setDeliveryWindow] = useState('ANY_TIME');
  const [pickupLocationId, setPickupLocationId] = useState('');
  const [selectedAddressId, setSelectedAddressId] = useState(null);
  const [addressModalOpen, setAddressModalOpen] = useState(false);

  const [shippingQuote, setShippingQuote] = useState(null);
  const [quotingShipping, setQuotingShipping] = useState(false);
  const [shippingError, setShippingError] = useState(null);
  const [outOfZoneError, setOutOfZoneError] = useState(false);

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

  useEffect(() => {
    if (!branches.length) return;
    if (pickupLocationId && branches.some((b) => String(b.locationId) === String(pickupLocationId))) return;
    setPickupLocationId(String(branches[0].locationId));
  }, [branches, pickupLocationId]);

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

  const fetchShippingQuote = async ({
    method = fulfilmentMethod,
    addrId = selectedAddressId,
    windowChoice = deliveryWindow,
    branchId = pickupLocationId,
    skipGate = false,
  } = {}) => {
    if (!isPayable) return;
    if (method === 'SHOP_DELIVERY' && !addrId) return;
    if (method === 'PICKUP' && !branchId) return;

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
    setOutOfZoneError(false);
    setShippingQuote(null);
    try {
      const res = await api.quoteCustomOrderShipping(order.customOrderReference || customOrderId, {
        fulfilmentMethod: method,
        deliveryWindow: method === 'SHOP_DELIVERY' ? windowChoice : undefined,
        addressId: method === 'SHOP_DELIVERY' ? addrId : undefined,
        pickupLocationId: method === 'PICKUP' ? Number(branchId) : undefined,
      });
      if (res?.deliveryAvailable === false) {
        setOutOfZoneError(true);
        setShippingError(
          res?.message ||
            (isEn
              ? 'This address is outside our covered inner-city delivery zones. Please choose an inner-city address or switch to Store Pickup (0 VND).'
              : 'Địa chỉ nằm ngoài khu vực giao nội thành áp dụng. Vui lòng chọn địa chỉ nội thành khác hoặc chuyển sang Nhận tại cửa hàng (0đ).')
        );
        setShippingQuote(null);
      } else {
        setShippingQuote(res);
      }
    } catch (err) {
      if (isEmailNotVerifiedError(err)) {
        openVerificationRequiredNotice({ accountId: profile?.id });
        return;
      }
      if (err?.code === 'CUSTOM_DELIVERY_OUT_OF_ZONE') {
        setOutOfZoneError(true);
      }
      setShippingError(
        err?.message ||
          (isEn
            ? 'Could not verify the delivery option. Please try again or switch to Store Pickup.'
            : 'Không thể kiểm tra phương thức giao nhận. Vui lòng thử lại hoặc chuyển sang Nhận tại cửa hàng.')
      );
      setShippingQuote(null);
    } finally {
      setQuotingShipping(false);
    }
  };

  useEffect(() => {
    if (!profile || profile.emailVerified === false || !isPayable) return;
    if (fulfilmentMethod === 'PICKUP') {
      if (pickupLocationId) {
        fetchShippingQuote({ method: 'PICKUP', branchId: pickupLocationId, skipGate: true });
      }
      return;
    }
    if (selectedAddressId) {
      fetchShippingQuote({
        method: 'SHOP_DELIVERY',
        addrId: selectedAddressId,
        windowChoice: deliveryWindow,
        skipGate: true,
      });
    }
  }, [fulfilmentMethod, selectedAddressId, deliveryWindow, pickupLocationId, isPayable, profile?.emailVerified]);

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
    const readyForMethod = fulfilmentMethod === 'PICKUP' ? Boolean(pickupLocationId) : Boolean(selectedAddressId);
    if (!isPayable || !readyForMethod || submittingPayment) return;
    const verified = await ensureVerifiedEmail({
      knownEmailVerified: profile?.emailVerified,
      accountId: profile?.id,
      role: profile?.role,
    });
    if (!verified) return;
    if (!shippingQuote) {
      await fetchShippingQuote({ skipGate: true });
      return;
    }
    setSubmittingPayment(true);
    setPaymentError(null);
    try {
      const res = await api.startCustomOrderPayment(order.customOrderReference || customOrderId, {
        fulfilmentMethod,
        deliveryWindow: fulfilmentMethod === 'SHOP_DELIVERY' ? deliveryWindow : undefined,
        pickupLocationId: fulfilmentMethod === 'PICKUP' ? Number(pickupLocationId) : undefined,
        addressId: fulfilmentMethod === 'SHOP_DELIVERY' ? selectedAddressId : undefined,
        shippingQuoteId: shippingQuote.shippingQuoteId ?? shippingQuote.id,
        idempotencyKey: `cust_pay_${order.customOrderReference || customOrderId}_${Date.now()}`,
      });
      if (res?.paymentUrl) {
        window.location.href = resolveCustomCheckoutRedirectUrl(res.paymentUrl);
      } else {
        throw new Error(isEn ? 'Did not receive VNPay payment URL.' : 'Không nhận được đường dẫn thanh toán VNPay.');
      }
    } catch (err) {
      if (isEmailNotVerifiedError(err)) {
        openVerificationRequiredNotice({ accountId: profile?.id });
        setSubmittingPayment(false);
        return;
      }
      setPaymentError(err?.message || (isEn ? 'Could not start VNPay payment. Please try again.' : 'Không thể khởi tạo thanh toán VNPay. Vui lòng thử lại.'));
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
      setPaymentError(err?.message || (isEn ? 'Could not cancel order right now.' : 'Không thể hủy đơn hàng lúc này.'));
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
          {isEn ? '← Back to custom order details' : '← Quay lại chi tiết đơn gia công'}
        </Link>
      </div>

      <header className="page-header" style={{ marginBottom: '1.25rem' }}>
        <h1 style={{ margin: 0, fontSize: '1.5rem' }}>
          {isEn
            ? `Custom order checkout #${order.customOrderReference || order.id}`
            : `Thanh toán đơn hàng gia công #${order.customOrderReference || order.id}`}
        </h1>
        {quote?.expiresAt && (
          <p className="muted" style={{ marginTop: '0.35rem' }}>
            {isEn ? 'Payment deadline:' : 'Hạn chót thanh toán:'} <strong>{fmt.dateTime(quote.expiresAt)}</strong>
          </p>
        )}
      </header>

      {(order.status === 'CANCELLED' || isExpired) && (
        <div className="alert-banner alert-banner-danger" role="alert" style={{ marginBottom: '1.25rem', background: '#fee2e2', color: '#991b1b', padding: '1rem', borderRadius: 8, border: '1px solid #fca5a5' }}>
          <strong>{isEn ? 'Order cancelled or expired.' : 'Đơn hàng đã hủy hoặc quá hạn thanh toán.'}</strong>{' '}
          {isEn ? 'Payment can no longer be completed for this order.' : 'Không thể tiếp tục thanh toán đơn này.'}
        </div>
      )}

      {paymentError && (
        <div className="alert-banner alert-banner-danger" role="alert" style={{ marginBottom: '1rem', background: '#fee2e2', color: '#991b1b', padding: '0.75rem 1rem', borderRadius: 8, border: '1px solid #fca5a5' }}>
          {paymentError}
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.25rem' }}>
        {/* Left: Fulfilment Choice & Address / Branch */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <section className="card" style={{ padding: '1.25rem', border: '1px solid #e2e8f0', borderRadius: 8, background: '#fff' }}>
            <h3 style={{ margin: '0 0 0.75rem', fontSize: '1.05rem' }}>
              {isEn ? '1. Fulfilment method' : '1. Phương thức nhận hàng'}
            </h3>
            <div style={{ display: 'grid', gap: '0.65rem' }} role="radiogroup" aria-label={isEn ? 'Fulfilment method' : 'Phương thức nhận hàng'}>
              <label
                style={{
                  display: 'flex',
                  gap: '0.6rem',
                  alignItems: 'flex-start',
                  padding: '0.8rem',
                  borderRadius: 6,
                  border: fulfilmentMethod === 'SHOP_DELIVERY' ? '2px solid #0284c7' : '1px solid #cbd5e1',
                  background: fulfilmentMethod === 'SHOP_DELIVERY' ? '#f0f9ff' : '#fff',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="radio"
                  name="co-fulfilment-method"
                  data-testid="co-method-shop-delivery"
                  checked={fulfilmentMethod === 'SHOP_DELIVERY'}
                  onChange={() => setFulfilmentMethod('SHOP_DELIVERY')}
                />
                <div style={{ fontSize: '0.92rem' }}>
                  <div><strong>{isEn ? 'Inner-city shop delivery — 30,000 VND' : 'Giao nội thành bởi cửa hàng — 30.000 ₫'}</strong></div>
                  <div className="muted" style={{ marginTop: '0.2rem', fontSize: '0.84rem' }}>
                    {isEn
                      ? 'Mland staff deliver directly within covered inner-city wards with inspection & signature upon handover (up to 3 attempts). Inter-provincial areas are not supported.'
                      : 'Nhân viên Mland trực tiếp giao tận nơi trong các phường nội thành áp dụng, hỗ trợ đồng kiểm & ký nhận (tối đa 3 lần giao). Không hỗ trợ khu vực ngoại thành/liên tỉnh.'}
                  </div>
                </div>
              </label>

              <label
                style={{
                  display: 'flex',
                  gap: '0.6rem',
                  alignItems: 'flex-start',
                  padding: '0.8rem',
                  borderRadius: 6,
                  border: fulfilmentMethod === 'PICKUP' ? '2px solid #16a34a' : '1px solid #cbd5e1',
                  background: fulfilmentMethod === 'PICKUP' ? '#f0fdf4' : '#fff',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="radio"
                  name="co-fulfilment-method"
                  data-testid="co-method-pickup"
                  checked={fulfilmentMethod === 'PICKUP'}
                  onChange={() => setFulfilmentMethod('PICKUP')}
                />
                <div style={{ fontSize: '0.92rem' }}>
                  <div><strong>{isEn ? 'Direct store pickup — Free (0 VND)' : 'Nhận trực tiếp tại cửa hàng — Miễn phí (0 ₫)'}</strong></div>
                  <div className="muted" style={{ marginTop: '0.2rem', fontSize: '0.84rem' }}>
                    {isEn
                      ? 'Once crafted, your order is held indefinitely at your chosen branch. Note: no refund is available if uncollected.'
                      : 'Sau khi gia công xong, đơn hàng được giữ vô thời hạn tại chi nhánh bạn chọn. Lưu ý: không áp dụng hoàn tiền nếu khách không đến nhận.'}
                  </div>
                </div>
              </label>
            </div>
          </section>

          {fulfilmentMethod === 'SHOP_DELIVERY' ? (
            <>
              <section className="card" style={{ padding: '1.25rem', border: '1px solid #e2e8f0', borderRadius: 8, background: '#fff' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                  <h3 style={{ margin: 0, fontSize: '1.05rem' }}>
                    {isEn ? '2. Inner-city delivery address' : '2. Địa chỉ nhận hàng nội thành'}
                  </h3>
                  <button
                    type="button"
                    className="button outline small"
                    onClick={() => setAddressModalOpen(true)}
                    data-testid="co-add-address-btn"
                  >
                    {isEn ? '+ Add new address' : '+ Thêm địa chỉ mới'}
                  </button>
                </div>

                {addresses.loading && !addresses.data && <Loading />}
                {addresses.error && <ErrorNotice error={addresses.error} onReload={addresses.reload} />}

                {Array.isArray(addresses.data) && addresses.data.length === 0 ? (
                  <div className="empty-state" style={{ padding: '1rem', textAlign: 'center', background: '#f8fafc', borderRadius: 6 }} data-testid="co-empty-address">
                    <p style={{ margin: '0 0 0.75rem' }}>
                      {isEn
                        ? 'You have no saved inner-city delivery address yet. Please add one or switch to Store Pickup.'
                        : 'Bạn chưa có địa chỉ nhận hàng nội thành nào. Vui lòng thêm địa chỉ hoặc chọn Nhận tại cửa hàng.'}
                    </p>
                    <button type="button" className="button button-primary" onClick={() => setAddressModalOpen(true)}>
                      {isEn ? 'Add new address' : 'Thêm địa chỉ mới'}
                    </button>
                  </div>
                ) : (
                  <div role="radiogroup" aria-label={isEn ? 'Select delivery address' : 'Chọn địa chỉ nhận hàng'} style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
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
                                  {isEn ? 'Default' : 'Mặc định'}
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
                <h3 style={{ margin: '0 0 0.75rem', fontSize: '1.05rem' }}>
                  {isEn ? '3. Preferred delivery window & payment' : '3. Khung giờ giao mong muốn & thanh toán'}
                </h3>
                <div style={{ display: 'grid', gap: '0.5rem', marginBottom: '0.75rem' }}>
                  <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', cursor: 'pointer', fontSize: '0.9rem' }}>
                    <input
                      type="radio"
                      name="co-delivery-window"
                      data-testid="co-window-any-time"
                      checked={deliveryWindow === 'ANY_TIME'}
                      onChange={() => setDeliveryWindow('ANY_TIME')}
                    />
                    <span>{isEn ? 'Any time of day (8:00–20:00 daily)' : 'Mọi thời điểm trong ngày (8:00–20:00 hàng ngày)'}</span>
                  </label>
                  <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', cursor: 'pointer', fontSize: '0.9rem' }}>
                    <input
                      type="radio"
                      name="co-delivery-window"
                      data-testid="co-window-office-hours"
                      checked={deliveryWindow === 'OFFICE_HOURS'}
                      onChange={() => setDeliveryWindow('OFFICE_HOURS')}
                    />
                    <span>{isEn ? 'Office hours (8:00–17:00, Mon–Fri)' : 'Giờ hành chính (8:00–17:00, Thứ 2 – Thứ 6)'}</span>
                  </label>
                </div>
                <div style={{ fontSize: '0.92rem' }}>
                  <strong>{isEn ? 'Payment:' : 'Thanh toán:'}</strong>{' '}
                  {isEn ? 'VNPay online (100% crafting price + inner-city delivery fee)' : 'VNPay online (100% giá chế tác + phí giao nội thành)'}
                </div>
              </section>
            </>
          ) : (
            <section className="card" style={{ padding: '1.25rem', border: '1px solid #e2e8f0', borderRadius: 8, background: '#fff' }}>
              <h3 style={{ margin: '0 0 0.75rem', fontSize: '1.05rem' }}>
                {isEn ? '2. Select pickup branch' : '2. Chọn chi nhánh nhận hàng'}
              </h3>
              {branchesRes.loading && !branches.length ? (
                <Loading />
              ) : branches.length === 0 ? (
                <p className="muted">{isEn ? 'No pickup branches currently available.' : 'Hiện chưa có chi nhánh khả dụng.'}</p>
              ) : (
                <div style={{ display: 'grid', gap: '0.75rem' }}>
                  <select
                    value={pickupLocationId}
                    onChange={(e) => setPickupLocationId(e.target.value)}
                    data-testid="co-pickup-branch-select"
                    style={{ width: '100%', padding: '0.65rem 0.75rem', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: '0.95rem' }}
                  >
                    {branches.map((b) => (
                      <option key={b.locationId} value={String(b.locationId)}>
                        {b.name} {b.code ? `(${b.code})` : ''}
                      </option>
                    ))}
                  </select>
                  <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 6, padding: '0.75rem', fontSize: '0.85rem', color: '#166534' }}>
                    <strong>{isEn ? 'Store pickup policy:' : 'Chính sách nhận tại cửa hàng:'}</strong>{' '}
                    {isEn ? (
                      <>Your ring will be held <strong>indefinitely</strong> at the selected branch. Uncollected orders are non-refundable.</>
                    ) : (
                      <>Sản phẩm sẽ được giữ <strong>vô thời hạn</strong> tại chi nhánh đã chọn. Đơn không đến nhận không được hoàn tiền.</>
                    )}
                  </div>
                </div>
              )}
              <div style={{ fontSize: '0.92rem', marginTop: '0.85rem' }}>
                <strong>{isEn ? 'Payment:' : 'Thanh toán:'}</strong>{' '}
                {isEn ? 'VNPay online (100% crafting price, 0 VND pickup fee)' : 'VNPay online (100% giá chế tác, phí nhận hàng 0 ₫)'}
              </div>
            </section>
          )}
        </div>

        {/* Right: Summary & Actions */}
        <section className="card" style={{ padding: '1.25rem', border: '1px solid #cbd5e1', borderRadius: 8, background: '#f8fafc', alignSelf: 'start' }}>
          <h3 style={{ margin: '0 0 1rem', fontSize: '1.05rem' }}>
            {isEn ? 'Payment summary' : 'Chi tiết thanh toán'}
          </h3>

          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.6rem' }}>
            <span>{isEn ? 'Crafting price:' : 'Giá chế tác:'}</span>
            <strong>{formatMoney(quotedAmount)}</strong>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.6rem' }}>
            <span>
              {fulfilmentMethod === 'PICKUP'
                ? (isEn ? 'Store pickup fee:' : 'Phí nhận tại cửa hàng:')
                : (isEn ? 'Inner-city delivery fee:' : 'Phí giao nội thành:')}
            </span>
            {quotingShipping ? (
              <span className="muted">{isEn ? 'Checking...' : 'Đang kiểm tra...'}</span>
            ) : shippingFee !== null ? (
              <strong>{formatMoney(shippingFee)}</strong>
            ) : (
              <span className="muted">—</span>
            )}
          </div>

          {shippingError && (
            <div role="alert" style={{ background: '#fef2f2', color: '#991b1b', padding: '0.75rem', borderRadius: 6, border: '1px solid #fecaca', marginBottom: '0.75rem', fontSize: '0.85rem' }} data-testid="co-shipping-error">
              <div>{shippingError}</div>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.5rem' }}>
                <button
                  type="button"
                  className="button outline small"
                  onClick={() => fetchShippingQuote()}
                  disabled={quotingShipping}
                >
                  {isEn ? 'Check again' : 'Kiểm tra lại'}
                </button>
                {(outOfZoneError || fulfilmentMethod === 'SHOP_DELIVERY') && (
                  <button
                    type="button"
                    className="button button-primary small"
                    data-testid="co-switch-pickup-shortcut"
                    onClick={() => setFulfilmentMethod('PICKUP')}
                  >
                    {isEn ? 'Switch to Store Pickup (0 VND)' : 'Chuyển sang Nhận tại cửa hàng (0 ₫)'}
                  </button>
                )}
              </div>
            </div>
          )}

          <hr style={{ border: 'none', borderTop: '1px solid #cbd5e1', margin: '0.75rem 0' }} />

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', fontSize: '1.1rem' }}>
            <strong>{isEn ? 'Total VNPay payable:' : 'Tổng thanh toán VNPay:'}</strong>
            <strong style={{ color: '#0369a1' }} data-testid="co-total-payable">
              {totalPayable !== null ? formatMoney(totalPayable) : '—'}
            </strong>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            <button
              type="button"
              className="button button-primary"
              data-testid="co-pay-vnpay-btn"
              disabled={
                !isPayable ||
                (fulfilmentMethod === 'PICKUP' ? !pickupLocationId : !selectedAddressId) ||
                (!shippingQuote && profile?.emailVerified !== false) ||
                quotingShipping ||
                submittingPayment
              }
              onClick={handlePayNow}
              style={{ width: '100%', padding: '0.7rem', fontWeight: 600 }}
            >
              {submittingPayment
                ? (isEn ? 'Redirecting to VNPay...' : 'Đang chuyển tới VNPay...')
                : (isEn ? 'Pay with VNPay' : 'Thanh toán qua VNPay')}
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
                {isEn ? 'Cancel order' : 'Hủy đơn'}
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
        title={isEn ? 'Confirm custom order cancellation' : 'Xác nhận hủy đơn hàng gia công'}
        confirmLabel={cancelling ? (isEn ? 'Cancelling...' : 'Đang hủy...') : (isEn ? 'Confirm cancellation' : 'Xác nhận hủy đơn')}
        onConfirm={handleConfirmCancel}
        onCancel={() => { if (!cancelling) setCancelConfirmOpen(false); }}
        pending={cancelling}
        danger={true}
      >
        <p>
          {isEn ? (
            <>Are you sure you want to cancel order <strong>#{order.customOrderReference || order.id}</strong>? This action cannot be undone.</>
          ) : (
            <>Bạn có chắc chắn muốn hủy đơn hàng <strong>#{order.customOrderReference || order.id}</strong>? Hành động này không thể hoàn tác.</>
          )}
        </p>
      </ConfirmDialog>
    </div>
  );
}
