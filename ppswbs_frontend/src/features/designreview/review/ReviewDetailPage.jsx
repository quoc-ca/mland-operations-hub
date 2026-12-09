import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router';
import { useRole } from '../../../shared/auth/useRole';
import { translate, useLanguage, useT } from '../../../shared/i18n/I18nProvider';
import {
  ConfirmDialog,
  ErrorNotice,
  Field,
  Loading,
  SuccessNotice,
  useCommand,
  useResource,
} from '../../../shared/ui/components';
import RingPreview from '../../ringdesignconfiguration/ui/RingPreview';
import RingCanvas3D from '../../ringdesignconfiguration/ui/threed/RingCanvas3D';
import {
  derive3dPreviewModel,
  derivePreviewModel,
  getRingCircumferenceMm,
  getRingDiameterMm,
} from '../../ringdesignconfiguration/domain/designPreview';
import { messages as ringMessages } from '../../ringdesignconfiguration/messages';
import { useDesignReviewApi } from '../api/useDesignReviewApi';
import DesignImage from '../components/DesignImage';
import { designReviewMessages } from '../messages';
import { LIMITS } from '../rules';

function getStatusMeta(reviewStatus, requestStatus) {
  const status = reviewStatus || 'NEED_REVIEW';
  const reqClosed = requestStatus === 'CLOSED' || requestStatus === 'CANCELLED';

  switch (status) {
    case 'ACCEPTED':
      return {
        label: 'Đã chấp thuận',
        headingClass: 'rd-status-heading--accepted',
        icon: 'check_circle',
        isClosed: true,
      };
    case 'REJECTED':
      return {
        label: 'Đã từ chối',
        headingClass: 'rd-status-heading--rejected',
        icon: 'cancel',
        isClosed: true,
      };
    case 'CLARIFICATION_REQUIRED':
      return {
        label: 'Cần làm rõ thông tin',
        headingClass: 'rd-status-heading--need-clarify',
        icon: 'hourglass_top',
        isClosed: reqClosed,
      };
    case 'QUOTE_PENDING':
      return {
        label: 'Chờ Quản lý phê duyệt báo giá',
        headingClass: 'rd-status-heading--quote-pending',
        icon: 'pending_actions',
        isClosed: reqClosed,
      };
    default:
      return {
        label: 'Chờ thẩm duyệt',
        headingClass: 'rd-status-heading--need-review',
        icon: 'rate_review',
        isClosed: reqClosed,
      };
  }
}

function buildClarificationFallbackImages(customerClarification) {
  if (!customerClarification) return [];
  const match = customerClarification.match(/\[Tệp ảnh tham khảo tải kèm:\s*([^\]]+)\]/i);
  if (!match || !match[1]) return [];
  return match[1]
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((name, i) => ({
      id: `ref_img_${i}`,
      imageReference: `IMG-REF-${i}`,
      name,
      originalFilename: name,
      qualityStatus: 'PASS',
      isTextExtracted: true,
      imageUrl:
        'data:image/svg+xml;utf8,' +
        encodeURIComponent(
          '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400">' +
            '<defs><radialGradient id="ringGrad" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#f8fafc"/><stop offset="60%" stop-color="#cbd5e1"/><stop offset="100%" stop-color="#94a3b8"/></radialGradient></defs>' +
            '<rect width="100%" height="100%" fill="#f1f5f9" rx="12"/>' +
            '<ellipse cx="200" cy="200" rx="120" ry="80" fill="none" stroke="#64748b" stroke-width="24"/>' +
            '<ellipse cx="200" cy="190" rx="112" ry="74" fill="none" stroke="url(#ringGrad)" stroke-width="16"/>' +
            '<polygon points="200,85 220,115 200,145 180,115" fill="#38bdf8" stroke="#0284c7" stroke-width="2"/>' +
            '<text x="200" y="270" text-anchor="middle" font-family="system-ui, sans-serif" font-size="14" font-weight="600" fill="#334155">BẢN VẼ PHÁC THẢO THAM KHẢO</text>' +
            '<text x="200" y="295" text-anchor="middle" font-family="system-ui, sans-serif" font-size="12" fill="#64748b">Tệp: ' +
            name +
            '</text>' +
            '</svg>'
        ),
    }));
}

export default function ReviewDetailPage() {
  const { reviewRequestId } = useParams();
  const t = useT(designReviewMessages);
  const { language } = useLanguage();
  const lang = language === 'en' ? 'en' : 'vi';
  const tr = (key, params) => translate(ringMessages, lang, key, params);

  const api = useDesignReviewApi();
  const command = useCommand();
  const role = useRole();
  const isManager = role === 'MANAGER';
  const pageRef = useRef(null);

  // Review drawer & decision state (kept intact across tab switches)
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isNearTrigger, setIsNearTrigger] = useState(false);
  const [isOnTrigger, setIsOnTrigger] = useState(false);
  const [decision, setDecision] = useState('ACCEPTED');
  const [reason, setReason] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [formError, setFormError] = useState('');

  // Image gallery & zoom popup state
  const [previewPopup, setPreviewPopup] = useState(null); // { images, index }
  const [carouselIndex, setCarouselIndex] = useState(0);
  const [zoomScale, setZoomScale] = useState(1);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef(null);
  const zoomViewportRef = useRef(null);
  const [serverClarificationImages, setServerClarificationImages] = useState([]);

  // Quote preparation & manager action state
  const [quoteAmount, setQuoteAmount] = useState('');
  const [quoteHours, setQuoteHours] = useState('72');
  const [quoteReason, setQuoteReason] = useState('');
  const [quoteSuccess, setQuoteSuccess] = useState('');
  const [quoteError, setQuoteError] = useState('');
  const [amountError, setAmountError] = useState('');
  const [hoursError, setHoursError] = useState('');
  const [quoteConfirmOpen, setQuoteConfirmOpen] = useState(false);
  const [quoteSubmitted, setQuoteSubmitted] = useState(false);
  const [quoteData, setQuoteData] = useState(null);
  const [managerApproveConfirmOpen, setManagerApproveConfirmOpen] = useState(false);
  const [managerRejectConfirmOpen, setManagerRejectConfirmOpen] = useState(false);
  const [managerRejectReason, setManagerRejectReason] = useState('');

  useEffect(() => {
    if (!reviewRequestId) return;
    if (typeof api?.getClarificationImages === 'function') {
      api
        .getClarificationImages(reviewRequestId)
        .then((res) => {
          if (Array.isArray(res) && res.length > 0) {
            setServerClarificationImages(res);
          }
        })
        .catch(() => {});
    }
  }, [api, reviewRequestId]);

  const { loading, error, data, reload, setData } = useResource(
    () => api.getDesignRequest(reviewRequestId),
    [reviewRequestId]
  );

  useEffect(() => {
    if (data?.quoteReference) {
      api
        .getCustomDesignQuote?.(reviewRequestId)
        .then((res) => {
          if (res) setQuoteData(res);
        })
        .catch(() => {});
    }
  }, [data?.quoteReference, reviewRequestId, api]);

  // Detect cursor entering right-side col 9 - col 12 without blocking clicks underneath
  useEffect(() => {
    const handleMouseMove = (e) => {
      if (!pageRef.current) return;
      const rect = pageRef.current.getBoundingClientRect();
      const col9Start = rect.left + (rect.width * 8) / 12;
      const nearRight = e.clientX >= col9Start && e.clientX <= window.innerWidth;
      setIsNearTrigger(nearRight);
    };
    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  // Esc key closes zoom popup or drawer
  useEffect(() => {
    if (!previewPopup && !isDrawerOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (previewPopup) setPreviewPopup(null);
        else if (isDrawerOpen) setIsDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [previewPopup, isDrawerOpen]);

  // Lock background page scrolling while zoom popup is open
  useEffect(() => {
    if (!previewPopup) return undefined;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
    };
  }, [previewPopup]);

  // Non-passive wheel zoom (50% - 400%) inside popup viewport without scrolling background
  useEffect(() => {
    const viewport = zoomViewportRef.current;
    if (!previewPopup || !viewport) return undefined;
    const handleWheel = (e) => {
      e.preventDefault();
      e.stopPropagation();
      const delta = e.deltaY < 0 ? 0.2 : -0.2;
      setZoomScale((z) => {
        const next = Math.min(4, Math.max(0.5, Number((z + delta).toFixed(2))));
        if (next <= 1) setPanOffset({ x: 0, y: 0 });
        return next;
      });
    };
    viewport.addEventListener('wheel', handleWheel, { passive: false });
    return () => viewport.removeEventListener('wheel', handleWheel);
  }, [previewPopup]);

  // Drag-to-pan listeners while dragging inside zoom popup
  useEffect(() => {
    if (!isDragging) return undefined;
    const handlePointerMove = (e) => {
      if (!dragStartRef.current) return;
      const dx = e.clientX - dragStartRef.current.x;
      const dy = e.clientY - dragStartRef.current.y;
      setPanOffset({
        x: dragStartRef.current.originX + dx,
        y: dragStartRef.current.originY + dy,
      });
    };
    const handlePointerUp = () => {
      setIsDragging(false);
      dragStartRef.current = null;
    };
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [isDragging]);

  const effectiveSnapshot = data?.designSnapshot || null;
  const is3dMode = effectiveSnapshot?.renderMode === '3D';
  const previewModel = useMemo(() => {
    if (!effectiveSnapshot) return null;
    return is3dMode
      ? derive3dPreviewModel(effectiveSnapshot, tr)
      : derivePreviewModel(effectiveSnapshot, tr);
  }, [effectiveSnapshot, is3dMode, lang]);

  const handleDigitOnlyKeyDown = (e) => {
    if (
      ['Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'Tab', 'Enter', 'Home', 'End'].includes(e.key) ||
      (e.ctrlKey && ['a', 'c', 'v', 'x'].includes(e.key.toLowerCase()))
    ) {
      return;
    }
    if (!/^[0-9]$/.test(e.key)) {
      e.preventDefault();
    }
  };

  const handleAmountChange = (e) => {
    const raw = e.target.value.replace(/[^0-9]/g, '');
    setQuoteAmount(raw);
    if (formError) setFormError('');
    if (!raw) {
      setAmountError('Số tiền không được để trống.');
    } else if (Number(raw) > 1000000000) {
      setAmountError('Số tiền tối đa không được vượt quá 1.000.000.000 VNĐ.');
    } else if (Number(raw) <= 0) {
      setAmountError('Số tiền phải lớn hơn 0 VNĐ.');
    } else {
      setAmountError('');
    }
  };

  const handleHoursChange = (e) => {
    const raw = e.target.value.replace(/[^0-9]/g, '');
    setQuoteHours(raw);
    if (formError) setFormError('');
    if (!raw) {
      setHoursError('Thời hạn thanh toán không được để trống.');
    } else {
      const val = Number(raw);
      if (val < 24 || val > 72) {
        setHoursError('Thời hạn thanh toán chỉ được phép từ 24 đến 72 giờ.');
      } else {
        setHoursError('');
      }
    }
  };

  function handleOpenQuoteConfirm(e) {
    e.preventDefault();
    const amt = Number(quoteAmount);
    const hrs = Number(quoteHours);
    if (!quoteAmount || isNaN(amt) || amt <= 0 || amt > 1000000000) {
      setAmountError('Số tiền phải là số nguyên dương từ 1 đến 1.000.000.000 VNĐ.');
      setFormError('Vui lòng kiểm tra lại số tiền báo giá (tối đa 1.000.000.000 VNĐ).');
      return;
    }
    if (!quoteHours || isNaN(hrs) || hrs < 24 || hrs > 72) {
      setHoursError('Thời hạn thanh toán chỉ được phép từ 24 đến 72 giờ.');
      setFormError('Vui lòng kiểm tra lại thời gian (từ 24 đến 72 giờ).');
      return;
    }
    setAmountError('');
    setHoursError('');
    setFormError('');
    setQuoteError('');
    setQuoteConfirmOpen(true);
  }

  async function handleConfirmPrepareQuote() {
    if (command.pending) return;
    await command.run(async () => {
      try {
        const expiresAt = new Date(Date.now() + Number(quoteHours || 72) * 3600 * 1000).toISOString();
        const res = await api.prepareCustomDesignQuote(reviewRequestId, {
          totalAmount: quoteAmount,
          currency: 'VND',
          quoteExpiresAt: expiresAt,
          managerReason: quoteReason,
        });
        setQuoteConfirmOpen(false);
        setQuoteSubmitted(true);
        setQuoteData(res);
        setQuoteSuccess(
          `Gửi báo giá cho Quản lý (Manager) phê duyệt thành công! (Mã: ${res.quoteReference}, Tổng tiền: ${Number(res.totalAmount).toLocaleString('vi-VN')} đ)`
        );
        setQuoteError('');
        reload();
        return res;
      } catch (err) {
        setQuoteConfirmOpen(false);
        setQuoteError(err?.message || 'Gửi báo giá cho Quản lý thất bại. Vui lòng kiểm tra lại.');
        throw err;
      }
    });
  }

  async function handleConfirmManagerApprove() {
    if (command.pending) return;
    await command.run(async () => {
      try {
        const res = await api.approveCustomDesignQuoteByRequestId(reviewRequestId, {
          managerReason: 'Quản lý phê duyệt báo giá',
        });
        setManagerApproveConfirmOpen(false);
        setQuoteData(res);
        setQuoteSuccess(
          `Đã phê duyệt báo giá thành công! Đơn hàng đã chuyển sang trạng thái chờ Hội viên thanh toán 100%. (Mã: ${res.quoteReference})`
        );
        setQuoteError('');
        reload();
        return res;
      } catch (err) {
        setManagerApproveConfirmOpen(false);
        setQuoteError(err?.message || 'Phê duyệt báo giá thất bại. Vui lòng thử lại.');
        throw err;
      }
    });
  }

  async function handleConfirmManagerReject() {
    if (command.pending) return;
    const finalReason = managerRejectReason.trim();
    if (!finalReason) {
      setQuoteError('Vui lòng nhập lý do từ chối báo giá để trả lại cho nhân viên.');
      return;
    }
    await command.run(async () => {
      try {
        const res = await api.rejectCustomDesignQuoteByRequestId(reviewRequestId, {
          managerReason: finalReason,
        });
        setManagerRejectConfirmOpen(false);
        setManagerRejectReason('');
        setQuoteData(res);
        setQuoteSuccess('Đã trả lại yêu cầu cho Nhân viên thẩm duyệt lại kèm lý do.');
        setQuoteError('');
        reload();
        return res;
      } catch (err) {
        setManagerRejectConfirmOpen(false);
        setQuoteError(err?.message || 'Từ chối báo giá thất bại. Vui lòng thử lại.');
        throw err;
      }
    });
  }

  function handleOpenConfirm(e) {
    e.preventDefault();
    setFormError('');
    setAmountError('');
    setHoursError('');

    if (decision === 'ACCEPTED') {
      const amt = Number(quoteAmount);
      const hrs = Number(quoteHours);
      if (!quoteAmount || isNaN(amt) || amt <= 0 || amt > 1000000000) {
        setAmountError('Số tiền phải là số nguyên dương từ 1 đến 1.000.000.000 VNĐ.');
        setFormError('Vui lòng kiểm tra lại số tiền báo giá (tối đa 1.000.000.000 VNĐ).');
        return;
      }
      if (!quoteHours || isNaN(hrs) || hrs < 24 || hrs > 72) {
        setHoursError('Thời hạn thanh toán chỉ được phép từ 24 đến 72 giờ.');
        setFormError('Vui lòng kiểm tra lại thời gian (từ 24 đến 72 giờ).');
        return;
      }
      if (reason.trim() && [...reason.trim()].length > LIMITS.reasonMax) {
        setFormError(t('validation.reasonTooLong'));
        return;
      }
    } else if (decision === 'REJECTED') {
      if (!reason.trim()) {
        setFormError('Vui lòng nhập lý do từ chối thiết kế (bắt buộc).');
        return;
      }
      if ([...reason.trim()].length > LIMITS.reasonMax) {
        setFormError(t('validation.reasonTooLong'));
        return;
      }
    } else {
      if (!reason.trim()) {
        setFormError(t('validation.required'));
        return;
      }
      if ([...reason.trim()].length > LIMITS.reasonMax) {
        setFormError(t('validation.reasonTooLong'));
        return;
      }
    }

    setConfirmOpen(true);
  }

  async function handleConfirmDecision() {
    setConfirmOpen(false);
    await command.run(async () => {
      const effectiveReason =
        decision === 'ACCEPTED'
          ? quoteReason.trim() ||
            reason.trim() ||
            'Thiết kế đạt tiêu chuẩn chế tác, đã duyệt gửi báo giá cho khách hàng.'
          : reason.trim();
      const result = await api.recordReviewDecision(reviewRequestId, {
        decision,
        designVersion: data?.requestVersion || 1,
        explanation: effectiveReason,
        reason: effectiveReason,
        ...(decision === 'ACCEPTED'
          ? {
              quotedAmount: Number(quoteAmount),
              quoteValidityHours: Number(quoteHours || 72),
            }
          : {}),
      });

      if (decision === 'ACCEPTED') {
        setQuoteSubmitted(true);
        if (result?.quote) setQuoteData(result.quote);
        setSuccessMsg(
          `Đã thẩm duyệt thiết kế và gửi báo giá ${Number(quoteAmount).toLocaleString('vi-VN')} đ (${quoteHours || 72} giờ) cho Quản lý phê duyệt!`
        );
      } else {
        setQuoteSubmitted(false);
        setQuoteData(null);
        setQuoteSuccess('');
        setQuoteError('');
        setSuccessMsg(t('reviewDetail.success'));
      }

      setIsDrawerOpen(false);
      setData(result);
      setReason('');
      reload();
      return result;
    });
  }

  if (loading) {
    return (
      <div className="rd-page">
        <div style={{ gridColumn: '1 / -1' }}><Loading /></div>
      </div>
    );
  }
  if (error) {
    return (
      <div className="rd-page">
        <div style={{ gridColumn: '1 / -1' }}>
          <ErrorNotice error={error} messages={designReviewMessages} onReload={reload} />
        </div>
      </div>
    );
  }
  if (!data) return null;

  const isTerminal = data.reviewStatus === 'ACCEPTED' || data.reviewStatus === 'REJECTED';
  const isQuotePending = data.reviewStatus === 'QUOTE_PENDING';
  const isClarificationRequired = data.reviewStatus === 'CLARIFICATION_REQUIRED';
  const isAccepted = data.reviewStatus === 'ACCEPTED';
  const isRejected = data.reviewStatus === 'REJECTED';
  const canStaffReview =
    !isManager && !isTerminal && !isQuotePending && !isClarificationRequired && !quoteSubmitted;

  const statusMeta = getStatusMeta(data.reviewStatus, data.requestStatus);
  const formulaPrice =
    data.estimatedFormulaPrice ?? data.estimatedValue ?? data.designSnapshot?.estimatedPrice ?? null;
  const difficultyScore = data.difficultyScore ?? data.designSnapshot?.difficultyScore ?? null;
  const managerRejectionNote =
    data.latestManagerRejectionReason ||
    (quoteData?.status === 'REJECTED_BY_MANAGER' ? quoteData?.managerReason : '') ||
    '';
  const isRejectedByManager =
    quoteData?.status === 'REJECTED_BY_MANAGER' || Boolean(data.latestManagerRejectionReason);
  const explanation = data.decisionExplanation || data.safeExplanation || '';
  const sampleImages = Array.isArray(data.images) ? data.images : [];

  const hasClarificationSeparator = Boolean(
    data.description && data.description.includes('--- [Phản hồi làm rõ từ khách hàng] ---')
  );
  let customerClarification = data.clarificationResponse || '';
  let cleanDescription = data.description || '';

  if (hasClarificationSeparator) {
    const parts = data.description.split('--- [Phản hồi làm rõ từ khách hàng] ---');
    cleanDescription = parts[0].trim();
    if (!customerClarification && parts[1]) {
      customerClarification = parts[1].trim();
    }
  }

  // Retrieve clarification images
  let clarificationImages = [];
  if (serverClarificationImages && serverClarificationImages.length > 0) {
    clarificationImages = serverClarificationImages;
  } else if (typeof localStorage !== 'undefined') {
    try {
      const cached =
        localStorage.getItem(`mland_clarify_images_${data.id}`) ||
        localStorage.getItem(`mland_clarify_images_${data.requestReference}`);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          clarificationImages = parsed;
        }
      }
    } catch {
      // ignore storage errors
    }
  }

  if (clarificationImages.length === 0 && customerClarification) {
    clarificationImages = buildClarificationFallbackImages(customerClarification);
  }

  // Merge sample images + clarification images into Sub div 3 gallery
  const galleryImages = (() => {
    const map = new Map();
    sampleImages.forEach((img, i) => {
      const key = img.imageReference || img.id || img.imageUrl || `sample_${i}`;
      map.set(key, {
        ...img,
        _source: 'SAMPLE',
        _displayName: img.originalFilename || img.name || `Ảnh mẫu ${i + 1}`,
      });
    });
    clarificationImages.forEach((img, i) => {
      const key = img.imageReference || img.id || img.imageUrl || `clarify_${i}`;
      map.set(key, {
        ...img,
        _source: 'CLARIFY',
        _displayName: img.name || img.originalFilename || `Ảnh làm rõ ${i + 1}`,
        _clarifyIdx: i,
      });
    });
    return Array.from(map.values());
  })();

  const openZoomPopup = (imagesList, index) => {
    setZoomScale(1);
    setPanOffset({ x: 0, y: 0 });
    setIsDragging(false);
    setPreviewPopup({ images: imagesList, index });
  };

  // Ring specs derived from snapshot
  const ringSize = effectiveSnapshot?.ringSize || previewModel?.ringSize || 12;
  const circMm = getRingCircumferenceMm(ringSize);
  const diamMm = getRingDiameterMm(ringSize);
  const gemstones =
    previewModel?.components && previewModel.components.length > 0
      ? previewModel.components
      : effectiveSnapshot?.components || [];
  const customLaserImages = effectiveSnapshot?.engraving?.customImages || previewModel?.customImages || [];
  const engravingText = previewModel?.engravingText || effectiveSnapshot?.engraving?.text || '';
  const engravingPlacement =
    previewModel?.engravingPlacement || effectiveSnapshot?.engraving?.placement || 'INNER_BAND';

  const activePopupImage = previewPopup?.images?.[previewPopup.index] || null;

  return (
    <>
      <div className="rd-page" ref={pageRef}>
        {/* =====================================================================
            DIV 1 (col 1 - col 12): Title + Metadata + Active/Closed Breakline
            ===================================================================== */}
        <header className={`rd-div1${statusMeta.isClosed ? ' rd-div1--closed' : ''}`}>
          <h1 className="rd-div1-title">{t('reviewDetail.title', { id: data.id })}</h1>
          <div className="rd-div1-meta">
            <span>
              {t('detail.reference', { ref: data.requestReference || data.id })}
            </span>
            <span>|</span>
            <span>{t('detail.version', { version: data.requestVersion || 1 })}</span>
            {data.ownershipType && (
              <>
                <span>|</span>
                <span className="badge-tag badge-status">
                  {data.ownershipType === 'MEMBER' ? 'Hội viên' : 'Khách vãng lai'}
                </span>
              </>
            )}
          </div>
        </header>

        {/* =====================================================================
            DIV 2 (col 1 - col 12): H2 Review Status + Context H3s
            ===================================================================== */}
        <section className="rd-div2" aria-label="Trạng thái duyệt thiết kế">
          <h2 className={`rd-status-heading ${statusMeta.headingClass}`} data-testid="review-status-heading">
            <span className="material-symbols-outlined" aria-hidden="true">
              {statusMeta.icon}
            </span>
            <span>{statusMeta.label}</span>
          </h2>

          <SuccessNotice>{successMsg}</SuccessNotice>
          <ErrorNotice
            error={command.error}
            messages={designReviewMessages}
            onRetry={command.retry}
            onReload={reload}
          />

          {/* H3: Terminal Decision Summary */}
          {isTerminal && (
            <div className="rd-context-card" style={{ borderColor: isAccepted ? '#86efac' : '#fca5a5', background: isAccepted ? '#f0fdf4' : '#fef2f2' }}>
              <h3 style={{ color: isAccepted ? '#166534' : '#991b1b' }}>
                <span className="material-symbols-outlined" aria-hidden="true">
                  {isAccepted ? 'task_alt' : 'block'}
                </span>
                <span>Quyết định: {isAccepted ? 'Chấp thuận' : 'Từ chối'}</span>
              </h3>
              {explanation && (
                <p style={{ margin: '0.25rem 0 0', whiteSpace: 'pre-wrap', lineHeight: 1.6, fontSize: '0.92rem' }}>
                  <strong>{t('detail.decisionExplanation')}:</strong> {explanation}
                </p>
              )}
            </div>
          )}

          {/* H3: Awaiting Member Clarification */}
          {isClarificationRequired && (
            <div
              className="rd-context-card"
              data-testid="awaiting-clarification-box"
              style={{ borderColor: '#ddd6fe', background: '#f5f3ff', color: '#5b21b6' }}
            >
              <h3 style={{ color: '#6d28d9' }}>
                <span className="material-symbols-outlined" aria-hidden="true">hourglass_top</span>
                <span>Đang chờ Hội viên phản hồi bổ sung thông tin</span>
              </h3>
              <p style={{ margin: 0, fontSize: '0.9rem' }}>
                Yêu cầu đã được gửi lại cho khách hàng. Bạn sẽ có thể thẩm định và báo giá lại sau khi khách hàng gửi phản hồi làm rõ.
              </p>
              {explanation && (
                <div style={{ marginTop: '0.65rem', padding: '0.6rem 0.75rem', background: '#ffffff', borderRadius: 6, border: '1px solid #ddd6fe', fontSize: '0.88rem', color: '#334155' }}>
                  <strong>Nội dung đã yêu cầu khách làm rõ:</strong> {explanation}
                </div>
              )}
            </div>
          )}

          {/* H3: Manager Rejection Banner (only when NEED_REVIEW and latest quote was rejected by Manager) */}
          {!isManager && !isTerminal && !isClarificationRequired && !isQuotePending && isRejectedByManager && managerRejectionNote && (
            <div
              className="rd-context-card"
              data-testid="manager-rejection-banner"
              style={{ borderColor: '#fecaca', background: '#fef2f2', color: '#991b1b' }}
            >
              <h3 style={{ color: '#991b1b' }}>
                <span className="material-symbols-outlined" aria-hidden="true">assignment_return</span>
                <span>Lý do Quản lý trả về</span>
              </h3>
              <p style={{ margin: 0, whiteSpace: 'pre-wrap', fontSize: '0.92rem' }}>{managerRejectionNote}</p>
            </div>
          )}

          {/* H3: Quote Section (shown when QUOTE_PENDING, ACCEPTED, or REJECTED_BY_MANAGER in NEED_REVIEW) */}
          {(isQuotePending ||
            isAccepted ||
            (quoteSubmitted && !isClarificationRequired) ||
            (!isClarificationRequired && !isTerminal && isRejectedByManager)) &&
            (() => {
              const activeQuoteRef = quoteData?.quoteReference || data.quoteReference;
              const hasQuote = Boolean(quoteSubmitted || activeQuoteRef || isQuotePending);
              const isQuoteApproved = quoteData ? Boolean(quoteData.approvedByManager) : Boolean(isAccepted);
              const isQuoteRejectedByManager = quoteData?.status === 'REJECTED_BY_MANAGER';
              const isAwaitingManagerApproval = isQuotePending && quoteData?.status === 'QUOTE_PENDING';
              const quoteGen = quoteData?.quoteGeneration;
              const displayAmount = quoteData?.totalAmount || quoteAmount;
              const displayReason = quoteReason || explanation || quoteData?.managerReason;
              const displayExpiry = quoteData?.expiresAt;

              return (
                <div
                  className="rd-context-card"
                  style={{ borderColor: '#bfdbfe', background: '#eff6ff' }}
                >
                  <h3 style={{ color: '#1e40af' }}>
                    <span className="material-symbols-outlined" aria-hidden="true">receipt_long</span>
                    <span>Báo giá Gia công</span>
                  </h3>

                  {quoteError && (
                    <div className="alert-banner alert-banner-danger" style={{ marginBottom: '0.75rem', backgroundColor: '#fee2e2', color: '#991b1b', padding: '0.65rem 0.9rem', borderRadius: 6, border: '1px solid #fca5a5' }}>
                      <strong>✕ Thất bại: </strong>{quoteError}
                    </div>
                  )}

                  {quoteSuccess && (
                    <div className="alert-banner alert-banner-success" style={{ marginBottom: '0.75rem', backgroundColor: '#dcfce7', color: '#166534', padding: '0.65rem 0.9rem', borderRadius: 6, border: '1px solid #86efac' }}>
                      <strong>✓ Thành công: </strong>{quoteSuccess}
                    </div>
                  )}

                  {hasQuote ? (
                    <div style={{ background: '#ffffff', borderRadius: 8, border: '1px solid #dbeafe', padding: '1rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.5rem' }}>
                        <div>
                          <span style={{ fontSize: '0.85rem', color: '#64748b' }}>Mã báo giá: </span>
                          <strong style={{ fontSize: '1.05rem', color: '#1e40af' }}>{activeQuoteRef}</strong>
                          {quoteGen && <span className="muted small" style={{ marginLeft: '0.5rem' }}>(Lần #{quoteGen})</span>}
                        </div>
                        <span className={`badge-tag ${isQuoteApproved ? 'badge-success' : isQuoteRejectedByManager ? 'badge-danger' : 'badge-warning'}`}>
                          {isQuoteApproved
                            ? '✓ Quản lý đã duyệt'
                            : isQuoteRejectedByManager
                            ? '✕ Quản lý đã từ chối (Trả lại Nhân viên)'
                            : '⏳ Chờ Quản lý (Manager) duyệt'}
                        </span>
                      </div>

                      {displayAmount && (
                        <div style={{ margin: '0.4rem 0' }}>
                          <span style={{ fontSize: '0.85rem', color: '#64748b' }}>Tổng tiền báo giá: </span>
                          <strong style={{ fontSize: '1.15rem', color: '#0f172a' }}>
                            {Number(displayAmount).toLocaleString('vi-VN')} đ
                          </strong>
                        </div>
                      )}

                      {displayReason && (
                        <div style={{ fontSize: '0.875rem', color: '#334155', background: '#f8fafc', padding: '0.5rem 0.75rem', borderRadius: 4, margin: '0.4rem 0' }}>
                          <strong>Giải thích / Căn cứ tính giá của nhân viên:</strong> {displayReason}
                        </div>
                      )}

                      {displayExpiry && (
                        <div style={{ fontSize: '0.85rem', color: '#64748b', marginBottom: '0.4rem' }}>
                          Hạn chót thanh toán: <strong>{new Date(displayExpiry).toLocaleString('vi-VN')}</strong>
                        </div>
                      )}

                      {isManager && isAwaitingManagerApproval && !isQuoteApproved && (
                        <div style={{ marginTop: '0.9rem', paddingTop: '0.9rem', borderTop: '1px dashed #cbd5e1', display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            className="button button-primary"
                            onClick={() => setManagerApproveConfirmOpen(true)}
                            disabled={command.pending}
                            style={{ backgroundColor: '#16a34a', color: '#ffffff', padding: '0.5rem 1.25rem' }}
                          >
                            {command.pending ? 'Đang duyệt...' : 'Phê duyệt'}
                          </button>
                          <button
                            type="button"
                            className="button button-primary"
                            onClick={() => setManagerRejectConfirmOpen(true)}
                            disabled={command.pending}
                            style={{ backgroundColor: '#dc2626', color: '#ffffff', padding: '0.5rem 1.25rem' }}
                          >
                            {command.pending ? 'Đang xử lý...' : 'Từ chối'}
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <form onSubmit={handleOpenQuoteConfirm} className="stack">
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '1rem' }}>
                        <div>
                          <label style={{ display: 'block', fontWeight: 600, fontSize: '0.875rem', marginBottom: '0.25rem' }}>
                            Tổng tiền báo giá (VNĐ, tối đa 1.000.000.000 đ) *
                          </label>
                          <input
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            data-testid="quote-amount-input"
                            value={quoteAmount}
                            onKeyDown={handleDigitOnlyKeyDown}
                            onChange={handleAmountChange}
                            placeholder="Ví dụ: 800000"
                            required
                            style={{ width: '100%', padding: '0.5rem', borderRadius: 6, border: `1px solid ${amountError ? '#ef4444' : '#cbd5e1'}` }}
                          />
                          {amountError && <div data-testid="quote-amount-error" style={{ color: '#dc2626', fontSize: '0.8rem', marginTop: '0.25rem' }}>{amountError}</div>}
                        </div>
                        <div>
                          <label style={{ display: 'block', fontWeight: 600, fontSize: '0.875rem', marginBottom: '0.25rem' }}>
                            Thời hạn thanh toán (24 - 72 Giờ) *
                          </label>
                          <input
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            data-testid="quote-hours-input"
                            value={quoteHours}
                            onKeyDown={handleDigitOnlyKeyDown}
                            onChange={handleHoursChange}
                            placeholder="Từ 24 đến 72 giờ"
                            required
                            style={{ width: '100%', padding: '0.5rem', borderRadius: 6, border: `1px solid ${hoursError ? '#ef4444' : '#cbd5e1'}` }}
                          />
                          {hoursError && <div data-testid="quote-hours-error" style={{ color: '#dc2626', fontSize: '0.8rem', marginTop: '0.25rem' }}>{hoursError}</div>}
                        </div>
                      </div>
                      <div style={{ marginTop: '0.75rem' }}>
                        <label style={{ display: 'block', fontWeight: 600, fontSize: '0.875rem', marginBottom: '0.25rem' }}>
                          Ghi chú / Căn cứ tính giá cho Manager:
                        </label>
                        <textarea
                          rows={2}
                          value={quoteReason}
                          onChange={(e) => setQuoteReason(e.target.value)}
                          placeholder="Ghi chú cơ cấu vật liệu, đá quý đính kèm, thời gian gia công dự kiến..."
                          style={{ width: '100%', padding: '0.5rem', borderRadius: 6, border: '1px solid #cbd5e1' }}
                        />
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.75rem' }}>
                        <button
                          type="submit"
                          className="button button-primary"
                          disabled={command.pending || !quoteAmount || !quoteHours || Boolean(amountError) || Boolean(hoursError)}
                          style={{ backgroundColor: '#1d4ed8', color: '#ffffff', padding: '0.5rem 1.25rem' }}
                        >
                          {command.pending ? 'Đang gửi...' : 'Gửi báo giá cho Manager duyệt'}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              );
            })()}

          {/* H3: Customer Clarification Response (shown in NEED_REVIEW when NOT returned by Manager rejection) */}
          {!isClarificationRequired && !isQuotePending && !isTerminal && !isRejectedByManager && customerClarification && (
            <div
              className="rd-context-card"
              data-testid="customer-clarification-response-box"
              style={{
                backgroundColor: '#f0fdf4',
                borderColor: '#86efac',
                borderLeft: '4px solid #16a34a',
              }}
            >
              <h3 style={{ color: '#166534' }}>
                <span className="material-symbols-outlined" aria-hidden="true">forum</span>
                <span>Phản hồi làm rõ từ khách hàng (Phiên bản #{data.requestVersion || 1})</span>
              </h3>
              <p
                data-testid="customer-clarification-text"
                style={{
                  margin: 0,
                  whiteSpace: 'pre-wrap',
                  lineHeight: 1.6,
                  fontSize: '0.95rem',
                  color: '#14532d',
                  backgroundColor: '#ffffff',
                  padding: '0.75rem',
                  borderRadius: 6,
                  border: '1px solid #bbf7d0',
                }}
              >
                {customerClarification}
              </p>
              {explanation && (
                <div style={{ marginTop: '0.6rem', fontSize: '0.85rem', color: '#15803d' }}>
                  <strong>Yêu cầu làm rõ trước đó của nhân viên:</strong> {explanation}
                </div>
              )}
            </div>
          )}

          {/* H3: Customer Free-Text Description */}
          {cleanDescription && (
            <div className="rd-context-card">
              <h3 style={{ color: '#0f172a' }}>
                <span className="material-symbols-outlined" aria-hidden="true">description</span>
                <span>{t('workspace.descriptionLabel')}</span>
              </h3>
              <p style={{ whiteSpace: 'pre-wrap', margin: 0, lineHeight: 1.6, color: '#334155' }} data-testid="staff-view-description">
                {cleanDescription}
              </p>
              {data.catalogueReference && (
                <p className="muted small" style={{ marginTop: '0.5rem', marginBottom: 0 }}>
                  {t('workspace.catalogueRefLabel')}: <code>{data.catalogueReference}</code>
                </p>
              )}
            </div>
          )}
        </section>

        {/* =====================================================================
            DIV 3 (col 1 - col 12): H3 Chi tiết thiết kế
            ===================================================================== */}
        <section className="rd-div3">
          <h3 className="rd-div3-heading">Chi tiết thiết kế</h3>

          <div className="rd-detail-grid">
            {/* Sub div 1 (col 1 - col 6): 4 Spec Boxes */}
            <div className="rd-subdiv1">
              {/* Box 1: Kích thước & Vật liệu */}
              <article className="rd-spec-box">
                <h4 className="rd-spec-box-title">
                  <span className="material-symbols-outlined" aria-hidden="true">straighten</span>
                  <span>1. Kích thước & Vật liệu</span>
                </h4>
                {effectiveSnapshot ? (
                  <div className="rd-spec-kv-grid">
                    <div className="rd-spec-kv-item">
                      <span className="rd-spec-kv-label">Chất liệu</span>
                      <span className="rd-spec-kv-value">{previewModel?.material?.label || effectiveSnapshot?.metalType || 'Bạc Ý 925'}</span>
                    </div>
                    <div className="rd-spec-kv-item">
                      <span className="rd-spec-kv-label">Dáng đai</span>
                      <span className="rd-spec-kv-value">
                        {is3dMode
                          ? tr('eval.design3dBadge', { count: effectiveSnapshot?.sectorCount || effectiveSnapshot?.sectors?.length || 1 })
                          : previewModel?.shape?.label || 'Comfort Fit'}
                      </span>
                    </div>
                    <div className="rd-spec-kv-item">
                      <span className="rd-spec-kv-label">Size nhẫn</span>
                      <span className="rd-spec-kv-value">Size {ringSize} ({circMm} mm)</span>
                    </div>
                    <div className="rd-spec-kv-item">
                      <span className="rd-spec-kv-label">Đường kính trong</span>
                      <span className="rd-spec-kv-value">~{diamMm} mm</span>
                    </div>
                    <div className="rd-spec-kv-item">
                      <span className="rd-spec-kv-label">Bản rộng đai</span>
                      <span className="rd-spec-kv-value">{previewModel?.bandWidthMm || 3.0} mm</span>
                    </div>
                    <div className="rd-spec-kv-item">
                      <span className="rd-spec-kv-label">Độ dày đai</span>
                      <span className="rd-spec-kv-value">{previewModel?.thicknessMm || 1.8} mm</span>
                    </div>
                  </div>
                ) : (
                  <p className="muted small" style={{ margin: 0 }}>
                    Khách hàng không đính kèm cấu hình thông số 2D/3D (xem chi tiết ở mô tả và ảnh mẫu).
                  </p>
                )}
              </article>

              {/* Box 2: Đá quý đính kèm */}
              <article className="rd-spec-box">
                <h4 className="rd-spec-box-title">
                  <span className="material-symbols-outlined" aria-hidden="true">diamond</span>
                  <span>2. Đá quý đính kèm</span>
                </h4>
                {gemstones.length > 0 ? (
                  <ul style={{ margin: 0, paddingLeft: '1.2rem', fontSize: '0.88rem', color: '#334155', lineHeight: 1.65 }}>
                    {gemstones.map((c, i) => (
                      <li key={i}>
                        {c.label || c.reference} (Số lượng: {c.quantity || 1})
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p style={{ margin: 0, fontSize: '0.88rem', color: '#64748b', fontStyle: 'italic' }}>
                    Không đính đá quý (Nhẫn trơn).
                  </p>
                )}
              </article>

              {/* Box 3: Nội dung Khắc Laser */}
              <article className="rd-spec-box">
                <h4 className="rd-spec-box-title">
                  <span className="material-symbols-outlined" aria-hidden="true">stylus_laser_pointer</span>
                  <span>3. Nội dung Khắc Laser</span>
                </h4>
                <div style={{ fontSize: '0.88rem', color: '#334155', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {engravingText ? (
                    <div>
                      <strong>Chữ khắc:</strong> &ldquo;{engravingText}&rdquo; (
                      {engravingPlacement === 'INNER_BAND' ? tr('threed.engInnerOption') : tr('threed.engOuterOption')})
                    </div>
                  ) : (
                    <div style={{ color: '#64748b', fontStyle: 'italic' }}>Không khắc chữ.</div>
                  )}

                  {customLaserImages.length > 0 && (
                    <div>
                      <strong>Ảnh khắc laser ({customLaserImages.length} ảnh — bấm để phóng to):</strong>
                      <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.4rem', flexWrap: 'wrap' }}>
                        {customLaserImages.map((img, idx) => {
                          const imgUrl =
                            img.previewDataUrl ||
                            img.processedPreviewReference ||
                            img.imageReference ||
                            img.imageUrl;
                          const normalizedLaserImgs = customLaserImages.map((li, lIdx) => ({
                            imageUrl:
                              li.previewDataUrl ||
                              li.processedPreviewReference ||
                              li.imageReference ||
                              li.imageUrl,
                            originalFilename: li.name || `Ảnh khắc laser #${lIdx + 1}`,
                          }));
                          return (
                            <button
                              key={img.id || idx}
                              type="button"
                              onClick={() => openZoomPopup(normalizedLaserImgs, idx)}
                              style={{
                                padding: 2,
                                border: '1px solid #cbd5e1',
                                borderRadius: 6,
                                background: '#f8fafc',
                                cursor: 'pointer',
                              }}
                              title="Bấm để phóng to ảnh khắc laser"
                            >
                              {imgUrl ? (
                                <img
                                  src={imgUrl}
                                  alt={`Ảnh khắc laser ${idx + 1}`}
                                  style={{ width: 56, height: 56, objectFit: 'contain', display: 'block' }}
                                />
                              ) : (
                                <span className="small muted">#{idx + 1}</span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </article>

              {/* Box 4: Giá ước tính */}
              <article className="rd-spec-box" data-testid="formula-estimate-box">
                <h4 className="rd-spec-box-title">
                  <span className="material-symbols-outlined" aria-hidden="true">payments</span>
                  <span>4. Giá ước tính</span>
                </h4>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <div>
                    {formulaPrice !== null && formulaPrice !== undefined ? (
                      <span style={{ color: '#166534', fontWeight: 700, fontSize: '1.2rem' }}>
                        {Number(formulaPrice).toLocaleString('vi-VN')} đ
                      </span>
                    ) : (
                      <span className="muted small">Chưa có giá công thức (không đính kèm mẫu cấu hình)</span>
                    )}
                  </div>
                  {difficultyScore !== null && difficultyScore !== undefined && (
                    <span className="badge-tag badge-status">
                      Độ khó tham khảo: {difficultyScore}
                    </span>
                  )}
                </div>
              </article>
            </div>

            {/* Sub div 2 (col 7 - col 12): Visual Views + Ring Size */}
            <div className="rd-subdiv2">
              {effectiveSnapshot ? (
                is3dMode ? (
                  <>
                    <article className="rd-spec-box">
                      <h4 className="rd-spec-box-title">
                        <span className="material-symbols-outlined" aria-hidden="true">3d_rotation</span>
                        <span>Mô hình nhẫn 3D tương tác (360°)</span>
                      </h4>
                      <RingCanvas3D
                        config={effectiveSnapshot}
                        readOnly={true}
                        fallbackImageUrl={effectiveSnapshot?.previewImageUrl}
                        height={280}
                      />
                    </article>

                    <article className="rd-spec-box">
                      <h4 className="rd-spec-box-title">
                        <span className="material-symbols-outlined" aria-hidden="true">donut_large</span>
                        <span>Kích thước nhẫn</span>
                      </h4>
                      <div className="rd-spec-kv-grid">
                        <div className="rd-spec-kv-item">
                          <span className="rd-spec-kv-label">Size nhẫn</span>
                          <span className="rd-spec-kv-value">Size {ringSize}</span>
                        </div>
                        <div className="rd-spec-kv-item">
                          <span className="rd-spec-kv-label">Chu vi</span>
                          <span className="rd-spec-kv-value">{circMm} mm</span>
                        </div>
                        <div className="rd-spec-kv-item">
                          <span className="rd-spec-kv-label">Đường kính trong</span>
                          <span className="rd-spec-kv-value">~{diamMm} mm</span>
                        </div>
                        <div className="rd-spec-kv-item">
                          <span className="rd-spec-kv-label">Bản rộng / Độ dày</span>
                          <span className="rd-spec-kv-value">
                            {previewModel?.bandWidthMm || 3.0} mm / {previewModel?.thicknessMm || 1.8} mm
                          </span>
                        </div>
                      </div>
                    </article>
                  </>
                ) : (
                  <>
                    <article className="rd-spec-box rd-view-box">
                      <h4 className="rd-spec-box-title">
                        <span className="material-symbols-outlined" aria-hidden="true">radio_button_unchecked</span>
                        <span>Mặt chính diện</span>
                      </h4>
                      <RingPreview previewModel={previewModel} readOnly={true} viewMode="front" />
                    </article>

                    <article className="rd-spec-box rd-view-box">
                      <h4 className="rd-spec-box-title">
                        <span className="material-symbols-outlined" aria-hidden="true">view_column</span>
                        <span>Mặt cạnh</span>
                      </h4>
                      <RingPreview previewModel={previewModel} readOnly={true} viewMode="side" />
                    </article>

                    <article className="rd-spec-box">
                      <h4 className="rd-spec-box-title">
                        <span className="material-symbols-outlined" aria-hidden="true">donut_large</span>
                        <span>Kích thước nhẫn</span>
                      </h4>
                      <div className="rd-spec-kv-grid">
                        <div className="rd-spec-kv-item">
                          <span className="rd-spec-kv-label">Size nhẫn</span>
                          <span className="rd-spec-kv-value">Size {ringSize}</span>
                        </div>
                        <div className="rd-spec-kv-item">
                          <span className="rd-spec-kv-label">Chu vi</span>
                          <span className="rd-spec-kv-value">{circMm} mm</span>
                        </div>
                        <div className="rd-spec-kv-item">
                          <span className="rd-spec-kv-label">Đường kính trong</span>
                          <span className="rd-spec-kv-value">~{diamMm} mm</span>
                        </div>
                        <div className="rd-spec-kv-item">
                          <span className="rd-spec-kv-label">Bản rộng / Độ dày</span>
                          <span className="rd-spec-kv-value">
                            {previewModel?.bandWidthMm || 3.0} mm / {previewModel?.thicknessMm || 1.8} mm
                          </span>
                        </div>
                      </div>
                    </article>
                  </>
                )
              ) : (
                <article className="rd-spec-box" style={{ textAlign: 'center', padding: '2rem 1.25rem', background: '#f8fafc' }}>
                  <span className="material-symbols-outlined" style={{ fontSize: 36, color: '#94a3b8' }} aria-hidden="true">
                    design_services
                  </span>
                  <h4 style={{ margin: '0.5rem 0 0.25rem', color: '#334155' }}>Chưa có bản vẽ kỹ thuật 2D/3D</h4>
                  <p className="muted small" style={{ margin: 0 }}>
                    Yêu cầu này được khách hàng gửi bằng mô tả ý tưởng và ảnh mẫu tham khảo.
                  </p>
                </article>
              )}
            </div>

            {/* Sub div 3 (col 1 - col 12): Sample & Clarification Images Horizontal Gallery / Phone Carousel */}
            {galleryImages.length > 0 && (() => {
              const safeCarouselIdx = carouselIndex % galleryImages.length;
              return (
                <div className="rd-subdiv3" data-testid="clarification-images-grid">
                  <h4 style={{ margin: '0.5rem 0 0.75rem', fontSize: '1.05rem', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                    <span className="material-symbols-outlined" aria-hidden="true">photo_library</span>
                    <span>Hình ảnh mẫu & đính kèm ({galleryImages.length})</span>
                  </h4>
                  <div className="rd-gallery-carousel-wrap">
                    {galleryImages.length > 1 && (
                      <>
                        <button
                          type="button"
                          className="rd-carousel-nav rd-carousel-nav--prev"
                          data-testid="gallery-carousel-prev"
                          aria-label="Ảnh trước"
                          onClick={() =>
                            setCarouselIndex((i) => (i - 1 + galleryImages.length) % galleryImages.length)
                          }
                        >
                          <span className="material-symbols-outlined" aria-hidden="true">chevron_left</span>
                        </button>
                        <button
                          type="button"
                          className="rd-carousel-nav rd-carousel-nav--next"
                          data-testid="gallery-carousel-next"
                          aria-label="Ảnh tiếp theo"
                          onClick={() =>
                            setCarouselIndex((i) => (i + 1) % galleryImages.length)
                          }
                        >
                          <span className="material-symbols-outlined" aria-hidden="true">chevron_right</span>
                        </button>
                        <span className="rd-carousel-indicator" data-testid="gallery-carousel-indicator">
                          {safeCarouselIdx + 1} / {galleryImages.length}
                        </span>
                      </>
                    )}
                    <div
                      className="rd-gallery-scroll"
                      style={{ '--carousel-index': safeCarouselIdx }}
                    >
                      {galleryImages.map((img, idx) => (
                        <div
                          key={img.id || img.imageReference || idx}
                          className="rd-gallery-card"
                          onClick={() => openZoomPopup(galleryImages, idx)}
                          data-testid={
                            img._source === 'CLARIFY'
                              ? `clarification-image-thumb-${img._clarifyIdx}`
                              : `sample-image-thumb-${idx}`
                          }
                        >
                          <div className="rd-gallery-thumb-wrap">
                            <DesignImage
                              image={img}
                              alt={img._displayName}
                              className="rd-gallery-thumb"
                            />
                            <span
                              className={`rd-gallery-source-badge${
                                img._source === 'CLARIFY' ? ' rd-gallery-source-badge--clarify' : ''
                              }`}
                            >
                              {img._source === 'CLARIFY' ? 'Ảnh làm rõ' : 'Ảnh mẫu'}
                            </span>
                          </div>
                          <div className="rd-gallery-card-caption">
                            <span className="rd-gallery-card-name" title={img._displayName}>
                              {img._displayName}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        </section>
      </div>

      {/* =====================================================================
          ZOOMABLE IMAGE POPUP (col 3 - col 9)
          ===================================================================== */}
      {activePopupImage && (
        <div
          role="dialog"
          aria-modal="true"
          className="rd-zoom-backdrop"
          onClick={() => setPreviewPopup(null)}
        >
          <div className="rd-zoom-modal" onClick={(e) => e.stopPropagation()}>
            <div className="rd-zoom-toolbar">
              <strong style={{ fontSize: '0.92rem', color: '#0f172a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {activePopupImage._displayName || activePopupImage.originalFilename || 'Ảnh thiết kế'}
              </strong>
              <div className="rd-zoom-controls">
                {previewPopup.images.length > 1 && (
                  <>
                    <button
                      type="button"
                      className="rd-zoom-btn"
                      onClick={() => {
                        setZoomScale(1);
                        setPanOffset({ x: 0, y: 0 });
                        setPreviewPopup((p) => ({
                          ...p,
                          index: (p.index - 1 + p.images.length) % p.images.length,
                        }));
                      }}
                      aria-label="Ảnh trước"
                    >
                      ‹ Trước
                    </button>
                    <button
                      type="button"
                      className="rd-zoom-btn"
                      onClick={() => {
                        setZoomScale(1);
                        setPanOffset({ x: 0, y: 0 });
                        setPreviewPopup((p) => ({
                          ...p,
                          index: (p.index + 1) % p.images.length,
                        }));
                      }}
                      aria-label="Ảnh sau"
                    >
                      Sau ›
                    </button>
                  </>
                )}
                <button
                  type="button"
                  className="rd-zoom-btn"
                  onClick={() =>
                    setZoomScale((z) => {
                      const next = Math.max(0.5, Number((z - 0.25).toFixed(2)));
                      if (next <= 1) setPanOffset({ x: 0, y: 0 });
                      return next;
                    })
                  }
                  disabled={zoomScale <= 0.5}
                  aria-label="Thu nhỏ"
                >
                  −
                </button>
                <span style={{ fontSize: '0.82rem', fontWeight: 700, minWidth: 44, textAlign: 'center' }}>
                  {Math.round(zoomScale * 100)}%
                </span>
                <button
                  type="button"
                  className="rd-zoom-btn"
                  onClick={() => setZoomScale((z) => Math.min(4, Number((z + 0.25).toFixed(2))))}
                  disabled={zoomScale >= 4}
                  aria-label="Phóng to"
                >
                  +
                </button>
                <button
                  type="button"
                  className="rd-zoom-btn"
                  onClick={() => {
                    setZoomScale(1);
                    setPanOffset({ x: 0, y: 0 });
                  }}
                  aria-label="Đặt lại kích thước"
                >
                  Reset
                </button>
                <button
                  type="button"
                  className="rd-zoom-btn"
                  onClick={() => setPreviewPopup(null)}
                  aria-label="Đóng"
                >
                  Đóng
                </button>
              </div>
            </div>

            <div
              ref={zoomViewportRef}
              className="rd-zoom-viewport"
              style={{ cursor: isDragging ? 'grabbing' : 'grab' }}
              onPointerDown={(e) => {
                if (e.button !== 0) return;
                e.preventDefault();
                dragStartRef.current = {
                  x: e.clientX,
                  y: e.clientY,
                  originX: panOffset.x,
                  originY: panOffset.y,
                };
                setIsDragging(true);
              }}
            >
              <DesignImage
                image={activePopupImage}
                alt={activePopupImage._displayName || activePopupImage.originalFilename || 'Ảnh mẫu thiết kế'}
                className="rd-zoom-image"
                style={{
                  transform: `translate(${panOffset.x}px, ${panOffset.y}px) scale(${zoomScale})`,
                  transition: isDragging ? 'none' : 'transform 0.15s ease',
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          DIV 4: FLOATING TRIGGER & 8-COL SLIDE-OVER DRAWER (Staff NEED_REVIEW)
          ===================================================================== */}
      {canStaffReview && (
        <>
          <button
            type="button"
            data-testid="review-drawer-trigger"
            className={`rd-drawer-trigger${isNearTrigger ? ' is-near' : ''}${isOnTrigger ? ' is-hovered' : ''}`}
            onMouseEnter={() => setIsOnTrigger(true)}
            onMouseLeave={() => setIsOnTrigger(false)}
            onClick={() => setIsDrawerOpen(true)}
            aria-label="Mở bảng thẩm duyệt thiết kế"
            title="Mở bảng thẩm duyệt thiết kế"
          >
            <span className="material-symbols-outlined rd-drawer-trigger-icon" aria-hidden="true">
              rate_review
            </span>
          </button>

          <div
            className={`rd-drawer-backdrop${isDrawerOpen ? ' is-open' : ''}`}
            onClick={() => setIsDrawerOpen(false)}
            aria-hidden={!isDrawerOpen}
          >
            <aside
              role="complementary"
              aria-label="Thẩm định thiết kế & Báo giá gia công"
              data-testid="review-drawer"
              className="rd-drawer-panel"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="rd-drawer-header">
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.15rem', color: '#0f172a' }}>
                    Thẩm định thiết kế & Báo giá gia công
                  </h3>
                  <p className="muted small" style={{ margin: '0.2rem 0 0' }}>
                    Chọn quyết định thẩm duyệt và gửi báo giá cho Quản lý phê duyệt.
                  </p>
                </div>
                <button
                  type="button"
                  className="rd-drawer-close"
                  onClick={() => setIsDrawerOpen(false)}
                  aria-label="Đóng bảng thẩm duyệt"
                >
                  ×
                </button>
              </div>

              <form onSubmit={handleOpenConfirm} className="rd-drawer-body">
                {/* Sub div 1: 3 Horizontal Buttons with Google Icons + Tooltips */}
                <div className="rd-decision-tabs" role="tablist" aria-label="Chọn quyết định thẩm duyệt">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={decision === 'ACCEPTED'}
                    className={`rd-decision-btn rd-decision-btn--accept${decision === 'ACCEPTED' ? ' is-active' : ''}`}
                    onClick={() => {
                      setDecision('ACCEPTED');
                      setFormError('');
                    }}
                    disabled={command.pending}
                  >
                    <span className="material-symbols-outlined" aria-hidden="true">check_circle</span>
                    <span>Accept</span>
                    <span className="rd-decision-tooltip">Duyệt và gửi Báo giá</span>
                  </button>

                  <button
                    type="button"
                    role="tab"
                    aria-selected={decision === 'REJECTED'}
                    className={`rd-decision-btn rd-decision-btn--reject${decision === 'REJECTED' ? ' is-active' : ''}`}
                    onClick={() => {
                      setDecision('REJECTED');
                      setFormError('');
                    }}
                    disabled={command.pending}
                  >
                    <span className="material-symbols-outlined" aria-hidden="true">cancel</span>
                    <span>Reject</span>
                    <span className="rd-decision-tooltip">Từ chối thiết kế</span>
                  </button>

                  <button
                    type="button"
                    role="tab"
                    aria-selected={decision === 'CLARIFICATION_REQUIRED'}
                    className={`rd-decision-btn rd-decision-btn--clarify${decision === 'CLARIFICATION_REQUIRED' ? ' is-active' : ''}`}
                    onClick={() => {
                      setDecision('CLARIFICATION_REQUIRED');
                      setFormError('');
                    }}
                    disabled={command.pending}
                  >
                    <span className="material-symbols-outlined" aria-hidden="true">refresh</span>
                    <span>Need Clarify</span>
                    <span className="rd-decision-tooltip">Yêu cầu làm rõ thông tin</span>
                  </button>
                </div>

                {/* Sub div 2: Conditional Fields (state preserved across tab switch) */}
                {decision === 'ACCEPTED' ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', background: '#eff6ff', padding: '1.1rem', borderRadius: 10, border: '1px solid #bfdbfe' }}>
                    <div className="rd-drawer-fields-row">
                      <div className="rd-drawer-field-half">
                        <label style={{ display: 'block', fontWeight: 600, fontSize: '0.85rem', marginBottom: '0.3rem' }}>
                          Tổng tiền (VNĐ) *
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          data-testid="quote-amount-input"
                          value={quoteAmount}
                          onKeyDown={handleDigitOnlyKeyDown}
                          onChange={handleAmountChange}
                          placeholder="Ví dụ: 800000"
                          required
                          style={{
                            width: '100%',
                            padding: '0.55rem',
                            borderRadius: 6,
                            border: `1px solid ${amountError ? '#ef4444' : '#cbd5e1'}`,
                            backgroundColor: '#ffffff',
                          }}
                        />
                        {amountError && (
                          <div data-testid="quote-amount-error" style={{ color: '#dc2626', fontSize: '0.8rem', marginTop: '0.25rem' }}>
                            {amountError}
                          </div>
                        )}
                      </div>

                      <div className="rd-drawer-field-half">
                        <label style={{ display: 'block', fontWeight: 600, fontSize: '0.85rem', marginBottom: '0.3rem' }}>
                          Thời hạn (24 - 72 Giờ) *
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          data-testid="quote-hours-input"
                          value={quoteHours}
                          onKeyDown={handleDigitOnlyKeyDown}
                          onChange={handleHoursChange}
                          placeholder="Từ 24 đến 72 giờ"
                          required
                          style={{
                            width: '100%',
                            padding: '0.55rem',
                            borderRadius: 6,
                            border: `1px solid ${hoursError ? '#ef4444' : '#cbd5e1'}`,
                            backgroundColor: '#ffffff',
                          }}
                        />
                        {hoursError && (
                          <div data-testid="quote-hours-error" style={{ color: '#dc2626', fontSize: '0.8rem', marginTop: '0.25rem' }}>
                            {hoursError}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="rd-drawer-field-full">
                      <label style={{ display: 'block', fontWeight: 600, fontSize: '0.85rem', marginBottom: '0.3rem' }}>
                        Căn cứ tính giá (Tùy chọn)
                      </label>
                      <textarea
                        rows={3}
                        value={quoteReason}
                        onChange={(e) => setQuoteReason(e.target.value)}
                        placeholder="Chi tiết chi phí vàng bạc, đá chủ, công thợ chế tác, thời gian dự kiến..."
                        style={{ width: '100%', padding: '0.55rem', borderRadius: 6, border: '1px solid #cbd5e1', backgroundColor: '#ffffff' }}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="rd-drawer-field-full">
                    <Field
                      label="Lý do *"
                      hint={t('workspace.charCount', { count: [...reason].length })}
                      error={formError || command.error?.fieldError?.('reason') || command.error?.fieldError?.('explanation')}
                    >
                      <textarea
                        value={reason}
                        onChange={(e) => {
                          setReason(e.target.value);
                          if (formError) setFormError('');
                        }}
                        placeholder={t('reviewDetail.reasonPlaceholder')}
                        rows={5}
                        disabled={command.pending}
                        required
                      />
                    </Field>
                  </div>
                )}

                {formError && decision === 'ACCEPTED' && (
                  <div style={{ color: '#dc2626', fontSize: '0.875rem' }}>{formError}</div>
                )}

                {/* Sub div 3: Submit Button (width: 50%, right-aligned) */}
                <div className="rd-drawer-submit-row">
                  <button
                    type="submit"
                    data-testid="review-drawer-submit-btn"
                    className="rd-drawer-submit-btn"
                    disabled={
                      command.pending ||
                      (decision !== 'ACCEPTED' && !reason.trim()) ||
                      (decision === 'ACCEPTED' &&
                        (!quoteAmount || !quoteHours || Boolean(amountError) || Boolean(hoursError)))
                    }
                    style={{
                      backgroundColor:
                        decision === 'ACCEPTED'
                          ? '#16a34a'
                          : decision === 'REJECTED'
                          ? '#dc2626'
                          : '#ea580c',
                    }}
                  >
                    {command.pending ? 'Đang xử lý...' : 'Submit'}
                  </button>
                </div>
              </form>
            </aside>
          </div>
        </>
      )}

      {/* =====================================================================
          CONFIRMATION DIALOGS
          ===================================================================== */}
      <ConfirmDialog
        open={confirmOpen}
        title={
          decision === 'ACCEPTED'
            ? 'Xác nhận duyệt thiết kế & gửi báo giá cho Quản lý'
            : t('reviewDetail.confirmTitle')
        }
        confirmLabel={
          command.pending
            ? 'Đang xử lý...'
            : decision === 'ACCEPTED'
            ? 'Duyệt gửi báo giá'
            : t('reviewDetail.submit')
        }
        onConfirm={handleConfirmDecision}
        onCancel={() => setConfirmOpen(false)}
        pending={command.pending}
        danger={decision === 'REJECTED'}
      >
        {decision === 'ACCEPTED' ? (
          <div>
            <p>Bạn có chắc chắn muốn duyệt mẫu thiết kế này và gửi báo giá cho Quản lý (Manager) phê duyệt không?</p>
            <div style={{ background: '#f8fafc', padding: '0.75rem', borderRadius: 6, margin: '0.75rem 0', border: '1px solid #e2e8f0', fontSize: '0.9rem' }}>
              <div><strong>Tổng tiền báo giá:</strong> {Number(quoteAmount || 0).toLocaleString('vi-VN')} đ</div>
              <div><strong>Thời hạn thanh toán:</strong> {quoteHours || 72} giờ</div>
              {quoteReason && <div><strong>Căn cứ tính giá:</strong> <em>{quoteReason}</em></div>}
            </div>
          </div>
        ) : (
          <div>
            <p>{t('reviewDetail.confirmMessage', { decision: decision === 'REJECTED' ? 'Từ chối' : 'Yêu cầu làm rõ' })}</p>
            <p><strong>Lý do giải thích:</strong> <em>{reason}</em></p>
          </div>
        )}
      </ConfirmDialog>

      <ConfirmDialog
        open={quoteConfirmOpen}
        title="Xác nhận gửi báo giá cho Quản lý"
        confirmLabel={command.pending ? 'Đang gửi...' : 'Xác nhận gửi'}
        onConfirm={handleConfirmPrepareQuote}
        onCancel={() => {
          if (!command.pending) setQuoteConfirmOpen(false);
        }}
        pending={command.pending}
      >
        <p>Bạn có chắc chắn muốn gửi báo giá này cho Quản lý (Manager) thẩm định và phê duyệt không?</p>
        <div style={{ background: '#f8fafc', padding: '0.75rem', borderRadius: 6, margin: '0.75rem 0', border: '1px solid #e2e8f0', fontSize: '0.9rem' }}>
          <div><strong>Tổng tiền báo giá:</strong> {Number(quoteAmount || 0).toLocaleString('vi-VN')} đ</div>
          <div><strong>Thời hạn thanh toán:</strong> {quoteHours || 72} giờ</div>
          {quoteReason && <div><strong>Ghi chú căn cứ:</strong> <em>{quoteReason}</em></div>}
        </div>
      </ConfirmDialog>

      <ConfirmDialog
        open={managerApproveConfirmOpen}
        title="Xác nhận phê duyệt báo giá"
        confirmLabel={command.pending ? 'Đang phê duyệt...' : 'Phê duyệt báo giá'}
        onConfirm={handleConfirmManagerApprove}
        onCancel={() => {
          if (!command.pending) setManagerApproveConfirmOpen(false);
        }}
        pending={command.pending}
      >
        <p>Bạn có chắc chắn muốn phê duyệt báo giá này không?</p>
        <p className="muted small" style={{ margin: 0 }}>
          Sau khi duyệt, đơn hàng sẽ chuyển sang trạng thái sẵn sàng để Hội viên thanh toán toàn bộ 100%.
        </p>
      </ConfirmDialog>

      <ConfirmDialog
        open={managerRejectConfirmOpen}
        title="Trả lại yêu cầu thiết kế & báo giá cho Nhân viên"
        confirmLabel={command.pending ? 'Đang xử lý...' : 'Xác nhận trả lại'}
        onConfirm={handleConfirmManagerReject}
        onCancel={() => {
          if (!command.pending) setManagerRejectConfirmOpen(false);
        }}
        pending={command.pending}
        danger={true}
      >
        <p>Bạn muốn trả lại báo giá này để Nhân viên thẩm duyệt và báo giá lại?</p>
        <div style={{ marginTop: '0.75rem', marginBottom: '0.75rem' }}>
          <label style={{ display: 'block', fontWeight: 600, fontSize: '0.85rem', marginBottom: '0.35rem' }}>
            Lý do từ chối (bắt buộc):
          </label>
          <textarea
            rows={3}
            value={managerRejectReason}
            onChange={(e) => setManagerRejectReason(e.target.value)}
            placeholder="Nhập lý do trả lại để nhân viên chỉnh sửa báo giá..."
            style={{ width: '100%', padding: '0.5rem', borderRadius: 6, border: '1px solid #cbd5e1' }}
          />
        </div>
        <p className="muted small" style={{ margin: 0 }}>
          Yêu cầu sẽ quay về hàng đợi Nhân viên (không hủy đơn của Hội viên).
        </p>
      </ConfirmDialog>
    </>
  );
}
