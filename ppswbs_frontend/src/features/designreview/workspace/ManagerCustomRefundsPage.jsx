import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useHttp } from '../../../shared/api/useHttp';
import { useFormat } from '../../../shared/i18n/I18nProvider';
import { designReviewApi } from '../api/designReviewApi';
import { wholeAmount } from '../format';
import '../designreview.css';

const CAUSE_LABELS = {
  SWITCHED_TO_PICKUP: 'Khách chuyển sang nhận tại cửa hàng (hoàn phí giao nội thành)',
  INSPECTION_FAILED: 'Đồng kiểm không đạt tại nơi giao (hoàn 100%)',
};

export default function ManagerCustomRefundsPage() {
  const http = useHttp();
  const fmt = useFormat();
  const api = useMemo(() => designReviewApi(http), [http]);

  const [statusFilter, setStatusFilter] = useState('PENDING');
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [txInputs, setTxInputs] = useState({});
  const [submittingRef, setSubmittingRef] = useState(null);

  const loadRefunds = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.listManagerCustomRefunds(statusFilter);
      setRows(Array.isArray(res) ? res : []);
    } catch (err) {
      setError(err?.message || 'Không thể tải danh sách hoàn tiền đơn gia công.');
    } finally {
      setLoading(false);
    }
  }, [api, statusFilter]);

  useEffect(() => {
    loadRefunds();
  }, [loadRefunds]);

  const handleConfirm = async (refundReference) => {
    const txCode = (txInputs[refundReference] || '').trim();
    if (!txCode) {
      setNotice({ type: 'error', message: 'Vui lòng nhập mã giao dịch hoàn tiền VNPay trước khi xác nhận.' });
      return;
    }
    setSubmittingRef(refundReference);
    setNotice(null);
    try {
      await api.confirmCustomOrderRefund(refundReference, txCode);
      setNotice({ type: 'success', message: `Đã xác nhận hoàn tiền thành công cho ${refundReference} (Mã GD: ${txCode}).` });
      await loadRefunds();
    } catch (err) {
      setNotice({ type: 'error', message: err?.message || 'Xác nhận hoàn tiền thất bại.' });
    } finally {
      setSubmittingRef(null);
    }
  };

  return (
    <div className="design-container" style={{ padding: '20px 0 48px' }}>
      <header className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.25rem' }}>
        <div>
          <h2 style={{ margin: '0 0 0.25rem', fontSize: '1.5rem' }}>Hoàn tiền đơn gia công (VNPay thủ công)</h2>
          <p className="muted" style={{ margin: 0 }}>
            Danh sách các yêu cầu hoàn phí giao nội thành (30.000đ) khi khách chuyển sang nhận tại cửa hàng trước khi giao. Quản lý thực hiện hoàn qua cổng VNPay rồi nhập mã giao dịch để hoàn tất.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <Link to="/manager/custom-orders" className="button outline">
            ← Đơn gia công
          </Link>
          <button type="button" className="button outline" onClick={loadRefunds} disabled={loading}>
            {loading ? 'Đang tải...' : '🔄 Làm mới'}
          </button>
        </div>
      </header>

      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.25rem' }} role="tablist" aria-label="Bộ lọc trạng thái hoàn tiền">
        {[
          { key: 'PENDING', label: 'Chờ hoàn tiền' },
          { key: 'REFUNDED', label: 'Đã hoàn tiền' },
          { key: 'ALL', label: 'Tất cả' },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={statusFilter === tab.key}
            className={`button small ${statusFilter === tab.key ? 'primary' : 'outline'}`}
            onClick={() => setStatusFilter(tab.key)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {notice && (
        <div
          role="alert"
          style={{
            padding: '0.75rem 1rem',
            borderRadius: 8,
            marginBottom: '1rem',
            backgroundColor: notice.type === 'success' ? '#dcfce7' : '#fee2e2',
            color: notice.type === 'success' ? '#166534' : '#991b1b',
            border: `1px solid ${notice.type === 'success' ? '#bbf7d0' : '#fecaca'}`,
          }}
        >
          {notice.message}
        </div>
      )}

      {error && (
        <div role="alert" style={{ padding: '1rem', background: '#fee2e2', color: '#991b1b', borderRadius: 8, marginBottom: '1rem' }}>
          {error}
        </div>
      )}

      {loading ? (
        <div className="muted">Đang tải danh sách hoàn tiền...</div>
      ) : rows.length === 0 ? (
        <div style={{ padding: '2rem', textAlign: 'center', background: '#f8fafc', borderRadius: 8, border: '1px solid #e2e8f0' }}>
          Không có yêu cầu hoàn tiền nào trong mục này.
        </div>
      ) : (
        <div style={{ display: 'grid', gap: '1rem' }}>
          {rows.map((row) => (
            <section
              key={row.refundReference}
              style={{
                background: '#fff',
                border: '1px solid #e2e8f0',
                borderRadius: 8,
                padding: '1.25rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.75rem',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                <div>
                  <strong style={{ fontSize: '1.05rem' }}>{row.refundReference}</strong>
                  <span className="muted" style={{ marginLeft: '0.75rem', fontSize: '0.9rem' }}>
                    Đơn hàng: <strong>{row.customOrderReference}</strong>
                  </span>
                </div>
                <span className={`badge-tag ${row.status === 'REFUNDED' ? 'badge-success' : 'badge-warning'}`}>
                  {row.status === 'REFUNDED' ? 'Đã hoàn tiền' : 'Chờ hoàn tiền'}
                </span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.75rem', fontSize: '0.9rem' }}>
                <div>
                  <span className="muted" style={{ display: 'block', fontSize: '0.8rem' }}>Số tiền cần hoàn:</span>
                  <strong style={{ color: '#c2410c', fontSize: '1.05rem' }}>
                    {fmt.money(wholeAmount(row.refundAmountVnd || 0))}
                  </strong>
                </div>
                <div>
                  <span className="muted" style={{ display: 'block', fontSize: '0.8rem' }}>Nguyên nhân:</span>
                  <span>{CAUSE_LABELS[row.cause] || row.cause}</span>
                </div>
                <div>
                  <span className="muted" style={{ display: 'block', fontSize: '0.8rem' }}>Mã GD VNPay gốc:</span>
                  <span>{row.vnpayTransactionNo || '—'}</span>
                </div>
                <div>
                  <span className="muted" style={{ display: 'block', fontSize: '0.8rem' }}>Ngày tạo:</span>
                  <span>{row.createdAt ? fmt.dateTime(row.createdAt) : '—'}</span>
                </div>
              </div>

              {row.status === 'PENDING' ? (
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center', paddingTop: '0.5rem', borderTop: '1px solid #f1f5f9' }}>
                  <input
                    type="text"
                    placeholder="Nhập mã giao dịch hoàn VNPay (VD: VNP-REF-123)"
                    value={txInputs[row.refundReference] || ''}
                    onChange={(e) => setTxInputs((prev) => ({ ...prev, [row.refundReference]: e.target.value }))}
                    aria-label={`Mã giao dịch hoàn tiền cho ${row.refundReference}`}
                    style={{ flex: 1, minWidth: 240, padding: '0.5rem 0.75rem', borderRadius: 6, border: '1px solid #cbd5e1' }}
                  />
                  <button
                    type="button"
                    className="button button-primary"
                    disabled={submittingRef === row.refundReference}
                    onClick={() => handleConfirm(row.refundReference)}
                  >
                    {submittingRef === row.refundReference ? 'Đang xác nhận...' : 'Xác nhận đã hoàn tiền'}
                  </button>
                </div>
              ) : (
                <div style={{ background: '#f0fdf4', padding: '0.6rem 0.75rem', borderRadius: 6, fontSize: '0.88rem', color: '#166534' }}>
                  Mã giao dịch hoàn tiền: <strong>{row.refundTxCode}</strong> · Hoàn lúc: {row.refundedAt ? fmt.dateTime(row.refundedAt) : '—'}
                </div>
              )}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
