import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import { useAuth } from '../../../shared/auth/AuthProvider';
import { RequireSession } from '../../../shared/auth/RequireSession';
import { useT } from '../../../shared/i18n/I18nProvider';
import { ErrorNotice, Loading, SuccessNotice, useResource } from '../../../shared/ui/components';
import { useDesignReviewApi } from '../api/useDesignReviewApi';
import { useWorkshopRingDesignApi } from '../../ringdesignconfiguration/api/useWorkshopRingDesignApi';
import {
  isEmailNotVerifiedError,
  useEmailVerificationGate,
} from '../../accountmanagement';
import DesignImage from '../components/DesignImage';
import ProtectedMediaImg from '../../../shared/ui/ProtectedMediaImg';
import RingPreview from '../../ringdesignconfiguration/ui/RingPreview';
import RingCanvas3D from '../../ringdesignconfiguration/ui/threed/RingCanvas3D';
import { derivePreviewModel, derive3dPreviewModel, getRingCircumferenceMm, getRingDiameterMm } from '../../ringdesignconfiguration/domain/designPreview';
import { messages as ringMessages } from '../../ringdesignconfiguration/messages';
import { designReviewMessages } from '../messages';
import { sharedMessages } from '../../../shared/ui/messages';
import {
  CONSENT_VERSION,
  LIMITS,
  detectImageBlur,
  formatFileSize,
  validateImageDimensions,
  validateImageFile,
} from '../rules';

async function readImageAsDataUrl(file, maxWidth = 1200, maxHeight = 1200, quality = 0.85) {
  return new Promise((resolve) => {
    if (typeof FileReader === 'undefined' || !file) {
      resolve(null);
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target.result;
      if (typeof Image === 'undefined' || typeof document === 'undefined') {
        resolve(dataUrl);
        return;
      }
      try {
        const canvas = document.createElement('canvas');
        if (!canvas || typeof canvas.getContext !== 'function') {
          resolve(dataUrl);
          return;
        }
        let resolved = false;
        const finish = (result) => {
          if (!resolved) {
            resolved = true;
            resolve(result);
          }
        };
        // Safety timeout for jsdom / non-rendering test environments
        setTimeout(() => finish(dataUrl), 100);

        const img = new Image();
        img.onload = () => {
          try {
            let width = img.width || 400;
            let height = img.height || 400;
            if (width > maxWidth || height > maxHeight) {
              if (width > height) {
                height = Math.round((height * maxWidth) / width);
                width = maxWidth;
              } else {
                width = Math.round((width * maxHeight) / height);
                height = maxHeight;
              }
            }
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            if (!ctx) {
              finish(dataUrl);
              return;
            }
            ctx.drawImage(img, 0, 0, width, height);
            const mimeType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
            finish(canvas.toDataURL(mimeType, quality));
          } catch {
            finish(dataUrl);
          }
        };
        img.onerror = () => finish(dataUrl);
        img.src = dataUrl;
      } catch {
        resolve(dataUrl);
      }
    };
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}

export default function DesignDetailPage() {
  const { designRequestId } = useParams();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { status, userId } = useAuth();
  const isAuthenticated = status === 'signed-in' || Boolean(userId);
  const t = useT(designReviewMessages);
  const ts = useT(sharedMessages);
  const api = useDesignReviewApi();
  const workshopRingApi = useWorkshopRingDesignApi();
  const { ensureVerifiedEmail, openVerificationRequiredNotice } = useEmailVerificationGate();

  const tokenFromUrl = searchParams.get('token');
  const [copiedLink, setCopiedLink] = useState(false);
  const [selectedPreviewImage, setSelectedPreviewImage] = useState(null);
  const [carouselIndex, setCarouselIndex] = useState(0);
  const [isClarifyModalOpen, setIsClarifyModalOpen] = useState(false);
  const [clarifyResponseText, setClarifyResponseText] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [submittingClarify, setSubmittingClarify] = useState(false);
  const [clarifyError, setClarifyError] = useState(null);
  const [actionNotice, setActionNotice] = useState(null);

  const fileInputRef = useRef(null);
  const [availableDesigns, setAvailableDesigns] = useState([]);
  const [selectedDesignRef, setSelectedDesignRef] = useState('');
  const [selectedImages, setSelectedImages] = useState([]);
  const [removedImageReferences, setRemovedImageReferences] = useState([]);
  const [imageError, setImageError] = useState(null);
  const [clarifyConsentAgreed, setClarifyConsentAgreed] = useState(false);
  const [showClarifyTermsModal, setShowClarifyTermsModal] = useState(false);
  const [hasScrolledClarifyTerms, setHasScrolledClarifyTerms] = useState(false);
  const clarifyTermsScrollRef = useRef(null);

  const successMessage = location.state?.successMessage;

  const hasAnyModalOpen = Boolean(selectedPreviewImage || isClarifyModalOpen || showClarifyTermsModal);
  useEffect(() => {
    if (!hasAnyModalOpen || typeof document === 'undefined') return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [hasAnyModalOpen]);

  const { loading, error, data, reload } = useResource(
    () => api.getDesignRequest(designRequestId, { auth: isAuthenticated, token: tokenFromUrl }),
    [designRequestId, isAuthenticated, tokenFromUrl]
  );

  const [linkedCustomOrder, setLinkedCustomOrder] = useState(null);
  const [loadingLinkedOrder, setLoadingLinkedOrder] = useState(false);

  useEffect(() => {
    let active = true;
    const reqRef = data?.requestReference || data?.id;
    if (!isAuthenticated || Boolean(tokenFromUrl) || data?.reviewStatus !== 'ACCEPTED' || typeof api.listMyCustomOrders !== 'function') {
      setLinkedCustomOrder(null);
      setLoadingLinkedOrder(false);
      return () => { active = false; };
    }
    setLoadingLinkedOrder(true);
    api.listMyCustomOrders()
      .then((res) => {
        if (!active) return;
        const orders = res?.items || (Array.isArray(res) ? res : []);
        const matched = orders.find(
          (o) =>
            (o.designRequestId && data?.id && String(o.designRequestId) === String(data.id))
            || (reqRef && o.designRequestReference === reqRef)
        ) || null;
        setLinkedCustomOrder(matched);
      })
      .catch(() => {
        if (active) setLinkedCustomOrder(null);
      })
      .finally(() => {
        if (active) setLoadingLinkedOrder(false);
      });
    return () => {
      active = false;
    };
  }, [isAuthenticated, tokenFromUrl, data?.id, data?.requestReference, data?.reviewStatus, data?.requestVersion, api]);

  const is3dMode = data?.designSnapshot?.renderMode === '3D';
  const previewModel = useMemo(() => {
    if (!data?.designSnapshot && !data?.designReference) return null;
    return is3dMode
      ? derive3dPreviewModel(data?.designSnapshot, (k) => ringMessages.vi[k] || k)
      : derivePreviewModel(data?.designSnapshot, (k) => ringMessages.vi[k] || k);
  }, [data, is3dMode]);

  function handleCopyCurrentLink() {
    navigator.clipboard.writeText(window.location.href).then(() => {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 3000);
    });
  }

  if (!isAuthenticated) {
    return (
      <div className="design-container">
        <RequireSession requiredText="Vui lòng đăng nhập để xem tiến độ yêu cầu thiết kế." />
      </div>
    );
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

  const reviewStatus = data.reviewStatus || 'NEED_REVIEW';
  const isAccepted = reviewStatus === 'ACCEPTED';
  const isRejected = reviewStatus === 'REJECTED';
  const isClarify = reviewStatus === 'CLARIFICATION_REQUIRED';
  const isProcessing = data.memberDisplayStatus === 'PROCESSING' || reviewStatus === 'QUOTE_PENDING' || reviewStatus === 'NEED_REVIEW';
  const isDecided = isAccepted || isRejected;

  const reviewStatusBadgeClass = isAccepted
    ? 'badge-success'
    : isRejected
      ? 'badge-danger'
      : isClarify
        ? 'badge-warning'
        : 'badge-warning';

  const reviewStatusText =
    reviewStatus === 'ACCEPTED'
      ? t('status.ACCEPTED')
      : reviewStatus === 'REJECTED'
        ? t('status.REJECTED')
        : isClarify
          ? (t('status.CLARIFICATION_REQUIRED') || 'Cần làm rõ thêm')
          : 'Đang xử lý';

  const explanation = isProcessing ? '' : (data.decisionExplanation || data.safeExplanation || '');
  const images = Array.isArray(data.images) ? data.images : [];
  const hasExistingImages = images.length > 0;
  const activeExistingImagesCount = images.filter(
    (img) => !removedImageReferences.includes(img.imageReference)
  ).length;
  const totalActiveImagesCount = activeExistingImagesCount + selectedImages.length;
  const isGuestView = Boolean(tokenFromUrl) || (!isAuthenticated && data.guestSessionId);

  const ringSize = data.designSnapshot?.ringSize || previewModel?.ringSize || 12;
  const circMm = getRingCircumferenceMm(ringSize);
  const diamMm = getRingDiameterMm(ringSize);

  const handleOpenClarifyModal = () => {
    setClarifyResponseText('');
    const rawDesc = data?.description || '';
    const marker = '--- [Phản hồi làm rõ từ khách hàng] ---';
    const cleanDesc = rawDesc.includes(marker) ? rawDesc.split(marker)[0].trim() : rawDesc;
    setNewDescription(cleanDesc);
    setSelectedDesignRef(data?.designReference || '');
    selectedImages.forEach((img) => {
      if (img?.previewUrl) {
        try { URL.revokeObjectURL(img.previewUrl); } catch {}
      }
    });
    setSelectedImages([]);
    setRemovedImageReferences([]);
    setClarifyConsentAgreed(hasExistingImages);
    setShowClarifyTermsModal(false);
    setHasScrolledClarifyTerms(false);
    setImageError(null);
    setClarifyError(null);
    setIsClarifyModalOpen(true);

    if (isAuthenticated) {
      workshopRingApi
        .listMyDesigns(null, true, true)
        .then((designs) => {
          setAvailableDesigns(Array.isArray(designs) ? designs : []);
        })
        .catch(() => { });
    }
  };

  const handleToggleRemoveExistingImage = (imageReference) => {
    if (!imageReference) return;
    setImageError(null);
    setRemovedImageReferences((prev) => {
      if (prev.includes(imageReference)) {
        if (totalActiveImagesCount >= LIMITS.maxImages) {
          setImageError(t('validation.maxImagesExceeded') || 'Chỉ được đính kèm tối đa 5 ảnh cho mỗi yêu cầu.');
          return prev;
        }
        return prev.filter((ref) => ref !== imageReference);
      }
      return [...prev, imageReference];
    });
  };

  const handleClarifyTermsScroll = () => {
    const el = clarifyTermsScrollRef.current;
    if (!el) return;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 20) {
      setHasScrolledClarifyTerms(true);
    }
  };

  const handleImageUpload = async (e) => {
    const rawFiles = Array.from(e.target.files || []);
    if (!rawFiles.length) return;
    if (fileInputRef.current) fileInputRef.current.value = '';

    const availableSlots = LIMITS.maxImages - totalActiveImagesCount;
    if (availableSlots <= 0) {
      setImageError(t('validation.maxImagesExceeded') || 'Chỉ được tải lên tối đa 5 ảnh tham khảo.');
      return;
    }

    const activeExistingImages = images.filter((img) => !removedImageReferences.includes(img.imageReference));
    const uniqueFiles = [];
    const duplicateNames = [];

    for (const file of rawFiles) {
      const isDupExisting = activeExistingImages.some((img) => {
        const existingName = (img.originalFilename || img.name || '').trim().toLowerCase();
        if (!existingName || existingName !== file.name.trim().toLowerCase()) return false;
        if (img.fileSize != null) return Number(img.fileSize) === file.size;
        return true;
      });
      const isDupSelected = selectedImages.some(
        (item) =>
          (item.name || item.file?.name || '').trim().toLowerCase() === file.name.trim().toLowerCase() &&
          (item.size ?? item.file?.size) === file.size
      );
      const isDupBatch = uniqueFiles.some(
        (f) => f.name.trim().toLowerCase() === file.name.trim().toLowerCase() && f.size === file.size
      );

      if (isDupExisting || isDupSelected || isDupBatch) {
        duplicateNames.push(file.name);
      } else {
        uniqueFiles.push(file);
      }
    }

    if (uniqueFiles.length === 0) {
      setImageError(`Ảnh bị trùng lặp: ${duplicateNames.join(', ')}. Vui lòng chọn ảnh khác.`);
      return;
    }

    const filesToProcess = uniqueFiles.slice(0, availableSlots);
    if (duplicateNames.length > 0 && uniqueFiles.length > availableSlots) {
      setImageError(`Đã bỏ qua ảnh trùng (${duplicateNames.join(', ')}) và vượt quá giới hạn tối đa ${LIMITS.maxImages} ảnh.`);
    } else if (duplicateNames.length > 0) {
      setImageError(`Đã bỏ qua ảnh bị trùng lặp: ${duplicateNames.join(', ')}.`);
    } else if (uniqueFiles.length > availableSlots) {
      setImageError(t('validation.maxImagesExceeded') || 'Chỉ được tải lên tối đa 5 ảnh tham khảo.');
    } else {
      setImageError(null);
    }

    const newEntries = filesToProcess.map((file) => ({
      id: crypto.randomUUID(),
      file,
      name: file.name,
      size: file.size,
      previewUrl: typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function' ? URL.createObjectURL(file) : null,
      quality: { checking: true, status: 'PENDING', score: null, reason: '' },
      dataUrl: null,
    }));

    setSelectedImages((prev) => [...prev, ...newEntries]);

    for (const entry of newEntries) {
      const fileErr = validateImageFile(entry.file);
      if (fileErr) {
        updateImageQuality(entry.id, {
          checking: false,
          status: 'INVALID',
          reason: t(fileErr) || 'Tệp ảnh không hợp lệ.',
        });
        continue;
      }

      const dimErr = await validateImageDimensions(entry.file);
      if (dimErr) {
        updateImageQuality(entry.id, {
          checking: false,
          status: 'INVALID',
          reason: t(dimErr) || 'Kích thước ảnh vượt quá 4096px.',
        });
        continue;
      }

      const blurResult = await detectImageBlur(entry.file, 80, t);
      updateImageQuality(entry.id, {
        checking: false,
        status: blurResult.status,
        score: blurResult.score,
        reason: blurResult.reason,
      });

      const compressedUrl = await readImageAsDataUrl(entry.file);
      if (compressedUrl) {
        setSelectedImages((prev) =>
          prev.map((item) => (item.id === entry.id ? { ...item, dataUrl: compressedUrl, imageUrl: compressedUrl } : item))
        );
      }
    }
  };

  const updateImageQuality = (id, qualityUpdate) => {
    setSelectedImages((prev) =>
      prev.map((item) => (item.id === id ? { ...item, quality: { ...item.quality, ...qualityUpdate } } : item))
    );
  };

  const handleRemoveImage = (target) => {
    setSelectedImages((prev) => {
      return prev.filter((item, idx) => {
        const matches = typeof target === 'number' ? idx === target : item.id === target;
        if (matches && item?.previewUrl) {
          try { URL.revokeObjectURL(item.previewUrl); } catch {}
        }
        return !matches;
      });
    });
    setImageError(null);
  };

  const hasBlurryImage = selectedImages.some((item) => item.quality?.status === 'TOO_BLURRY');
  const hasInvalidImage = selectedImages.some((item) => item.quality?.status === 'INVALID');
  const isEvaluatingImages = selectedImages.some((item) => item.quality?.checking);

  const handleSubmitClarify = async (e) => {
    e.preventDefault();
    if (!clarifyResponseText.trim()) {
      setClarifyError('Vui lòng nhập nội dung giải trình hoặc thông tin làm rõ.');
      return;
    }
    if (hasBlurryImage) {
      setImageError(t('validation.imageTooBlurry') || 'Ảnh quá mờ! Vui lòng chọn ảnh khác rõ nét hơn để nhân viên có thể thẩm định.');
      return;
    }
    if (isEvaluatingImages) {
      setImageError('Đang kiểm tra độ sắc nét của ảnh, vui lòng đợi trong giây lát...');
      return;
    }
    if (hasInvalidImage) {
      setImageError('Một số ảnh không hợp lệ hoặc vượt kích thước cho phép.');
      return;
    }
    if (totalActiveImagesCount > LIMITS.maxImages) {
      setImageError(t('validation.maxImagesExceeded') || 'Chỉ được đính kèm tối đa 5 ảnh cho mỗi yêu cầu.');
      return;
    }
    if (selectedImages.length > 0 && !clarifyConsentAgreed) {
      setClarifyError(t('validation.consentRequired') || 'Bạn phải tích chọn đồng ý xử lý hình ảnh trước khi gửi.');
      return;
    }

    if (isAuthenticated) {
      const verified = await ensureVerifiedEmail({ role: 'MEMBER' });
      if (!verified) return;
    }

    setSubmittingClarify(true);
    setClarifyError(null);
    try {
      const selectedDesignObj = availableDesigns.find(d => d.designId === selectedDesignRef);
      const targetDesignRef = selectedDesignRef || data.designReference || undefined;
      const targetDesignVersion = selectedDesignObj?.designVersion || data.designVersion || 1;

      const cleanDesc = newDescription.trim();
      const clarificationText = clarifyResponseText.trim();
      const combinedDescription = cleanDesc
        ? `${cleanDesc}\n\n--- [Phản hồi làm rõ từ khách hàng] ---\n${clarificationText}`
        : `--- [Phản hồi làm rõ từ khách hàng] ---\n${clarificationText}`;

      const rawFileObjects = selectedImages.map(item => item.file || item).filter(Boolean);

      await api.reviseCustomDesignRequest(
        data.requestReference || data.id,
        {
          description: combinedDescription,
          clarificationResponse: clarificationText,
          designReference: targetDesignRef,
          designVersion: targetDesignVersion,
          consentVersion: selectedImages.length > 0 && clarifyConsentAgreed ? CONSENT_VERSION : undefined,
          removedImageReferences,
          images: rawFileObjects,
        },
        {
          idempotencyKey: `clarify_${data.requestReference || data.id}_${Date.now()}`,
          ifMatchVersion: data.version ?? data.requestVersion,
        }
      );
      setIsClarifyModalOpen(false);
      setActionNotice('Đã gửi thông tin làm rõ thành công. Yêu cầu đã được chuyển lại về trạng thái chờ thẩm duyệt.');
      reload();
    } catch (err) {
      if (isEmailNotVerifiedError(err)) {
        openVerificationRequiredNotice();
        return;
      }
      setClarifyError(err?.message || 'Không thể gửi phản hồi làm rõ. Vui lòng thử lại.');
    } finally {
      setSubmittingClarify(false);
    }
  };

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

  const effectiveSnapshot = data.designSnapshot || null;
  const hasDesignSpec = Boolean(effectiveSnapshot || data.designReference);
  const gemstones =
    previewModel?.components && previewModel.components.length > 0
      ? previewModel.components
      : effectiveSnapshot?.components || previewModel?.stones || previewModel?.gemstones || [];
  const customLaserImages = effectiveSnapshot?.engraving?.customImages || previewModel?.customImages || [];
  const engravingText = previewModel?.engravingText || effectiveSnapshot?.engraving?.text || '';
  const engravingPlacement =
    previewModel?.engravingPlacement || effectiveSnapshot?.engraving?.placement || 'INNER_BAND';

  const statusMeta = isAccepted
    ? { icon: 'task_alt', headingClass: 'rd-status-heading--accepted', isClosed: true }
    : isRejected
      ? { icon: 'block', headingClass: 'rd-status-heading--rejected', isClosed: true }
      : isClarify
        ? { icon: 'warning', headingClass: 'rd-status-heading--clarify', isClosed: false }
        : { icon: 'hourglass_top', headingClass: 'rd-status-heading--review', isClosed: false };

  return (
    <div className="rd-page">
      {/* Top Action Bar: Back, Create New, Reload */}
      <div
        style={{
          gridColumn: '1 / -1',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.75rem',
        }}
        data-testid="design-detail-top-actions"
      >
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
          {isAuthenticated && (
            <Link
              to="/my/designs?tab=custom"
              className="button outline small"
              data-testid="back-to-designs-btn"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
            >
              <span className="material-symbols-outlined" aria-hidden="true" style={{ fontSize: 18 }}>
                arrow_back
              </span>
              <span>{t('dd.history')}</span>
            </Link>
          )}
          <Link
            to="/design-requests/new"
            className="button primary small"
            data-testid="create-new-design-btn"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
          >
            <span className="material-symbols-outlined" aria-hidden="true" style={{ fontSize: 18 }}>
              add
            </span>
            <span>{t('detail.createNew')}</span>
          </Link>
        </div>

        <button
          type="button"
          className="button outline small"
          onClick={() => {
            setActionNotice(null);
            reload();
          }}
          disabled={loading}
          data-testid="reload-design-detail-btn"
          style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
        >
          <span className="material-symbols-outlined" aria-hidden="true" style={{ fontSize: 18 }}>
            refresh
          </span>
          <span>Tải lại trạng thái</span>
        </button>
      </div>

      {/* DIV 1: Title + Metadata */}
      <header className={`rd-div1${statusMeta.isClosed ? ' rd-div1--closed' : ''}`}>
        <h1 className="rd-div1-title">{t('detail.title')}</h1>
        <div className="rd-div1-meta">
          <span>{t('detail.reference', { ref: data.requestReference || data.id })}</span>
          <span>|</span>
          <span>{t('detail.version', { version: data.requestVersion || data.version || 1 })}</span>
          {data.designReference && (
            <>
              <span>|</span>
              <span>
                Mã thiết kế: <code>{data.designReference}</code>
              </span>
            </>
          )}
        </div>
      </header>

      {/* DIV 2: Status Heading + Contextual Notices & Cards */}
      <section className="rd-div2" aria-label="Trạng thái yêu cầu thiết kế">
        <h2 className={`rd-status-heading ${statusMeta.headingClass}`} data-testid="design-status-heading">
          <span className="material-symbols-outlined" aria-hidden="true">
            {statusMeta.icon}
          </span>
          <span>{reviewStatusText}</span>
        </h2>

        {isGuestView && (
          <div className="rd-context-card" style={{ borderColor: '#cbd5e1', background: '#f8fafc' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div>
                <strong>{t('detail.guestBanner')}</strong>
                <div className="small muted">{t('dd.keepLink')}</div>
              </div>
              <button type="button" className="button outline small" onClick={handleCopyCurrentLink}>
                {copiedLink ? `✓ ${t('guest.copied')}` : `📋 ${t('guest.copyLink')}`}
              </button>
            </div>
          </div>
        )}

        {/* Single Status Notice matching current request state */}
        {isDecided ? (
          (() => {
            const orderRef = linkedCustomOrder?.customOrderReference || linkedCustomOrder?.id;
            const quote = linkedCustomOrder?.quote || null;
            const resolvedOrderStatus = linkedCustomOrder?.orderStatus || linkedCustomOrder?.status;
            const isPaid = linkedCustomOrder?.paymentStatus === 'PAID' || resolvedOrderStatus === 'PAID';
            const isCancelled = resolvedOrderStatus === 'CANCELLED' || linkedCustomOrder?.paymentStatus === 'CANCELLED';
            const isExpired =
              quote?.status === 'QUOTE_EXPIRED'
              || Boolean(quote?.expired)
              || (quote?.expiresAt && new Date(quote.expiresAt).getTime() <= Date.now());
            const canPay = Boolean(
              orderRef
              && !isPaid
              && !isCancelled
              && !isExpired
              && (
                linkedCustomOrder?.paymentStatus === 'FULL_PAYMENT_PENDING'
                || linkedCustomOrder?.paymentStatus === 'PAYMENT_PENDING'
                || resolvedOrderStatus === 'FULL_PAYMENT_PENDING'
                || resolvedOrderStatus === 'QUOTE_APPROVED'
                || linkedCustomOrder?.nextAction === 'PAY_FULL_AMOUNT'
              )
            );
            const handlePayNow = async () => {
              const verified = await ensureVerifiedEmail({ role: 'MEMBER' });
              if (!verified) return;
              navigate(`/account/my-custom-orders/${encodeURIComponent(orderRef)}/checkout`);
            };
            return (
              <div
                className="rd-context-card"
                data-testid="decision-notice-box"
                style={{
                  borderColor: isAccepted ? '#86efac' : '#fca5a5',
                  background: isAccepted ? '#f0fdf4' : '#fef2f2',
                }}
              >
                <h3 style={{ color: isAccepted ? '#166534' : '#991b1b' }}>
                  <span className="material-symbols-outlined" aria-hidden="true">
                    {isAccepted ? 'task_alt' : 'block'}
                  </span>
                  <span>{isAccepted ? t('dd.acceptedTitle') : t('dd.rejectedTitle')}</span>
                </h3>
                <p style={{ margin: '0.25rem 0 0', whiteSpace: 'pre-wrap', lineHeight: 1.6, fontSize: '0.92rem' }}>
                  <strong>{t('detail.decisionExplanation')}:</strong> {explanation || 'Không có ghi chú thêm'}
                </p>
                {isAccepted && !isGuestView && (
                  <div style={{ marginTop: '0.85rem', display: 'flex', gap: '0.65rem', flexWrap: 'wrap', alignItems: 'center' }}>
                    {canPay && (
                      <button
                        type="button"
                        className="button primary small"
                        onClick={handlePayNow}
                        data-testid="design-detail-pay-btn"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                      >
                        <span className="material-symbols-outlined" aria-hidden="true" style={{ fontSize: 18 }}>
                          payments
                        </span>
                        <span>Thanh toán ngay</span>
                      </button>
                    )}
                    {orderRef ? (
                      <Link
                        to={`/account/my-custom-orders/${encodeURIComponent(orderRef)}`}
                        className="button outline small"
                        data-testid="design-detail-view-order-link"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', background: '#ffffff' }}
                      >
                        <span>{isPaid ? 'Xem đơn gia công (Đã thanh toán)' : 'Xem chi tiết đơn gia công'}</span>
                      </Link>
                    ) : !loadingLinkedOrder ? (
                      <Link
                        to="/account/my-custom-orders"
                        className="button outline small"
                        data-testid="design-detail-orders-list-link"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', background: '#ffffff' }}
                      >
                        <span>Xem đơn gia công của tôi</span>
                      </Link>
                    ) : null}
                  </div>
                )}
              </div>
            );
          })()
        ) : isClarify ? (
          <div
            className="rd-context-card"
            style={{
              borderColor: '#fde68a',
              borderLeft: '4px solid #f59e0b',
              background: '#fffbeb',
            }}
            data-testid="clarification-callout-box"
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem' }}>
              <h3 style={{ color: '#b45309', margin: 0 }}>
                <span className="material-symbols-outlined" aria-hidden="true">warning</span>
                <span>Yêu cầu cần làm rõ thêm thông tin</span>
              </h3>
              {!isGuestView && (
                <button
                  type="button"
                  className="button primary small"
                  onClick={handleOpenClarifyModal}
                  data-testid="open-clarify-modal-btn"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                  }}
                >
                  <span className="material-symbols-outlined" aria-hidden="true" style={{ fontSize: 16 }}>
                    edit_note
                  </span>
                  <span>Phản hồi &amp; Chỉnh sửa yêu cầu</span>
                </button>
              )}
            </div>
            {explanation && (
              <div style={{ marginTop: '0.75rem' }}>
                <div style={{ margin: '0 0 0.35rem', fontSize: '0.9rem', fontWeight: 600, color: '#92400e' }}>
                  Ghi chú từ nhân viên thẩm duyệt:
                </div>
                <p
                  style={{
                    margin: 0,
                    whiteSpace: 'pre-wrap',
                    lineHeight: 1.6,
                    fontSize: '0.95rem',
                    color: '#78350f',
                    backgroundColor: '#ffffff',
                    padding: '0.75rem',
                    borderRadius: 6,
                    border: '1px solid #fef3c7',
                  }}
                  data-testid="clarification-explanation-text"
                >
                  {explanation}
                </p>
              </div>
            )}
            <p style={{ margin: '0.75rem 0 0', fontSize: '0.875rem', color: '#92400e', lineHeight: 1.5 }}>
              Vui lòng nhấn nút <strong>Phản hồi &amp; Chỉnh sửa yêu cầu</strong> để bổ sung thông tin giải trình hoặc điều chỉnh mô tả thiết kế theo hướng dẫn của nhân viên.
            </p>
          </div>
        ) : (actionNotice || successMessage) ? (
          <SuccessNotice>{actionNotice || successMessage}</SuccessNotice>
        ) : (
          <div className="rd-context-card" style={{ borderColor: '#fef08a', background: '#fefce8' }}>
            <h3 style={{ color: '#854d0e' }}>
              <span className="material-symbols-outlined" aria-hidden="true">hourglass_top</span>
              <span>{t('dd.pendingTitle')}</span>
            </h3>
            <p style={{ margin: 0, color: '#713f12', fontSize: '0.9rem' }}>
              {t('dd.pendingBody')}
            </p>
          </div>
        )}

        {/* Submitted Customer Clarification Response (hidden once a final decision is made) */}
        {!isClarify && !isDecided && customerClarification && (
          <div
            className="rd-context-card"
            data-testid="member-clarification-response-box"
            style={{
              backgroundColor: '#f0fdf4',
              borderColor: '#86efac',
              borderLeft: '4px solid #16a34a',
            }}
          >
            <h3 style={{ color: '#166534' }}>
              <span className="material-symbols-outlined" aria-hidden="true">forum</span>
              <span>Phản hồi làm rõ đã gửi (Phiên bản #{data.requestVersion || data.version || 1})</span>
            </h3>
            <p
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
          </div>
        )}

        {/* Free-Text Description */}
        {cleanDescription && (
          <div className="rd-context-card">
            <h3 style={{ color: '#0f172a' }}>
              <span className="material-symbols-outlined" aria-hidden="true">description</span>
              <span>{t('workspace.descriptionLabel')}</span>
            </h3>
            <p style={{ whiteSpace: 'pre-wrap', margin: 0, lineHeight: 1.6, color: '#334155' }}>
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

      {/* DIV 3: Chi tiết thiết kế (matching ReviewDetailPage layout) */}
      <section className="rd-div3" data-testid={hasDesignSpec ? 'linked-ring-design-section' : undefined}>
        <h3 className="rd-div3-heading">Chi tiết thiết kế</h3>

        <div className="rd-detail-grid">
          {/* Sub div 1: Spec Boxes */}
          <div className="rd-subdiv1">
            {/* Box 1: Kích thước & Vật liệu */}
            <article className="rd-spec-box">
              <h4 className="rd-spec-box-title">
                <span className="material-symbols-outlined" aria-hidden="true">straighten</span>
                <span>1. Kích thước &amp; Vật liệu</span>
              </h4>
              {hasDesignSpec ? (
                <div className="rd-spec-kv-grid">
                  <div className="rd-spec-kv-item">
                    <span className="rd-spec-kv-label">Chất liệu</span>
                    <span className="rd-spec-kv-value">
                      {previewModel?.material?.label || effectiveSnapshot?.materialReference || effectiveSnapshot?.metalType || 'Bạc Ý 925'}
                    </span>
                  </div>
                  <div className="rd-spec-kv-item">
                    <span className="rd-spec-kv-label">Dáng đai</span>
                    <span className="rd-spec-kv-value">
                      {is3dMode
                        ? `3D (${effectiveSnapshot?.sectorCount || effectiveSnapshot?.sectors?.length || 1} phần)`
                        : (previewModel?.shape?.label || effectiveSnapshot?.shapeReference || 'Tròn cổ điển')}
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
                    <span className="rd-spec-kv-value">{previewModel?.bandWidthMm || 3.5} mm</span>
                  </div>
                  <div className="rd-spec-kv-item">
                    <span className="rd-spec-kv-label">Độ dày đai</span>
                    <span className="rd-spec-kv-value">{previewModel?.thicknessMm || 1.8} mm</span>
                  </div>
                </div>
              ) : (
                <p className="muted small" style={{ margin: 0 }}>
                  Yêu cầu này không đính kèm cấu hình thông số 2D/3D (xem chi tiết ở mô tả và ảnh mẫu).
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
                      {c.label || c.reference || c.stoneType || 'Đá quý'} (Số lượng: {c.quantity || 1})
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
                  <div style={{ overflowWrap: 'anywhere', wordBreak: 'break-word' }}>
                    <strong>Chữ khắc:</strong> &ldquo;{engravingText}&rdquo; (
                    {engravingPlacement === 'OUTER_BAND' ? 'Mặt ngoài' : 'Mặt trong'})
                  </div>
                ) : (
                  <div style={{ color: '#64748b', fontStyle: 'italic' }}>Không khắc chữ.</div>
                )}

                {customLaserImages.length > 0 && (
                  <div>
                    <strong>Ảnh khắc laser ({customLaserImages.length} ảnh — bấm để xem lớn):</strong>
                    <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.4rem', flexWrap: 'wrap' }}>
                      {customLaserImages.map((img, idx) => {
                        const imgUrl =
                          img.previewDataUrl ||
                          img.processedPreviewReference ||
                          img.imageReference ||
                          img.imageUrl;
                        return (
                          <button
                            key={img.id || idx}
                            type="button"
                            onClick={() =>
                              setSelectedPreviewImage({
                                imageUrl: imgUrl,
                                originalFilename: img.name || `Ảnh khắc laser #${idx + 1}`,
                              })
                            }
                            style={{
                              padding: 2,
                              border: '1px solid #cbd5e1',
                              borderRadius: 6,
                              background: '#f8fafc',
                              cursor: 'pointer',
                            }}
                            title="Bấm để xem ảnh khắc laser"
                          >
                            {imgUrl ? (
                              <ProtectedMediaImg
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
          </div>

          {/* Sub div 2: Visual Views + Ring Size */}
          <div className="rd-subdiv2" data-testid="ring-svg-preview-container">
            {hasDesignSpec ? (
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
                          {previewModel?.bandWidthMm || 3.5} mm / {previewModel?.thicknessMm || 1.8} mm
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
                          {previewModel?.bandWidthMm || 3.5} mm / {previewModel?.thicknessMm || 1.8} mm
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
                  Yêu cầu này được gửi bằng mô tả ý tưởng và ảnh mẫu tham khảo.
                </p>
              </article>
            )}
          </div>

          {/* Sub div 3: Reference Images Horizontal Gallery / Carousel */}
          {images.length > 0 && (() => {
            const safeCarouselIdx = carouselIndex % images.length;
            return (
              <div className="rd-subdiv3" data-testid="member-images-gallery">
                <h4 style={{ margin: '0.5rem 0 0.75rem', fontSize: '1.05rem', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                  <span className="material-symbols-outlined" aria-hidden="true">photo_library</span>
                  <span>{t('detail.imagesGallery', { count: images.length })}</span>
                </h4>
                <div className="rd-gallery-carousel-wrap">
                  {images.length > 1 && (
                    <>
                      <button
                        type="button"
                        className="rd-carousel-nav rd-carousel-nav--prev"
                        aria-label="Ảnh trước"
                        onClick={() => setCarouselIndex((i) => (i - 1 + images.length) % images.length)}
                      >
                        <span className="material-symbols-outlined" aria-hidden="true">chevron_left</span>
                      </button>
                      <button
                        type="button"
                        className="rd-carousel-nav rd-carousel-nav--next"
                        aria-label="Ảnh tiếp theo"
                        onClick={() => setCarouselIndex((i) => (i + 1) % images.length)}
                      >
                        <span className="material-symbols-outlined" aria-hidden="true">chevron_right</span>
                      </button>
                      <span className="rd-carousel-indicator">
                        {safeCarouselIdx + 1} / {images.length}
                      </span>
                    </>
                  )}
                  <div className="rd-gallery-scroll" style={{ '--carousel-index': safeCarouselIdx }}>
                    {images.map((img, idx) => (
                      <div
                        key={img.imageReference || idx}
                        className="rd-gallery-card"
                        onClick={() => setSelectedPreviewImage(img)}
                      >
                        <div className="rd-gallery-thumb-wrap">
                          <DesignImage
                            image={img}
                            alt={img.originalFilename || t('dd.imageFallback', { n: idx + 1 })}
                            className="rd-gallery-thumb"
                          />
                        </div>
                        <div className="rd-gallery-card-caption">
                          <span className="rd-gallery-card-name" title={img.originalFilename}>
                            {img.originalFilename || t('dd.imageFallback', { n: idx + 1 })}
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

      {/* Full-size image modal */}
      {selectedPreviewImage && (
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            width: '100vw',
            height: '100vh',
            background: 'rgba(0, 0, 0, 0.75)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
            padding: '1rem',
          }}
          onClick={() => setSelectedPreviewImage(null)}
        >
          <div
            style={{
              background: '#ffffff',
              padding: '1rem',
              borderRadius: '8px',
              maxWidth: '90vw',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
            }}
            onClick={e => e.stopPropagation()}
          >
            <DesignImage
              image={selectedPreviewImage}
              alt={selectedPreviewImage.originalFilename || t('dd.imageAlt')}
              style={{ maxWidth: '100%', maxHeight: '75vh', objectFit: 'contain' }}
            />
            <div style={{ marginTop: '0.75rem', display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
              <span className="small muted">{selectedPreviewImage.originalFilename}</span>
              <button type="button" className="button outline small" onClick={() => setSelectedPreviewImage(null)}>
                {ts('close')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Clarification & Revision Modal */}
      {isClarifyModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="clarify-modal-title"
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(3px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
            padding: '1rem',
          }}
          data-testid="clarify-revision-modal"
          onClick={() => !submittingClarify && setIsClarifyModalOpen(false)}
        >
          <div
            className="rd-clarify-modal"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Div 1: H1 Phản hồi làm rõ thông tin */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h1 id="clarify-modal-title" style={{ margin: 0, fontSize: '1.3rem', color: '#0f172a' }}>
                Phản hồi làm rõ thông tin
              </h1>
              <button
                type="button"
                onClick={() => setIsClarifyModalOpen(false)}
                disabled={submittingClarify}
                style={{
                  background: 'none',
                  border: 'none',
                  fontSize: '1.25rem',
                  cursor: 'pointer',
                  color: '#64748b',
                }}
              >
                ✕
              </button>
            </div>

            {clarifyError && (
              <div style={{ backgroundColor: '#fef2f2', border: '1px solid #fecaca', borderRadius: '8px', padding: '0.75rem', marginBottom: '1rem', color: '#b91c1c', fontSize: '0.875rem' }}>
                {clarifyError}
              </div>
            )}

            <form onSubmit={handleSubmitClarify}>
              {/* Div 2: H2 Ghi chú từ staff */}
              <div style={{ backgroundColor: '#fffbeb', border: '1px solid #fde68a', borderRadius: '8px', padding: '0.85rem', marginBottom: '1rem' }}>
                <h2 style={{ margin: '0 0 0.35rem', fontSize: '0.95rem', color: '#92400e' }}>
                  Ghi chú từ staff
                </h2>
                <p style={{ margin: 0, fontSize: '0.9rem', color: '#78350f', whiteSpace: 'pre-wrap' }}>
                  {explanation || 'Không có ghi chú thêm.'}
                </p>
              </div>

              {/* Div 3: H2 Nội dung cũ (disabled, non-editable) */}
              <div style={{ marginBottom: '1rem' }}>
                <h2 style={{ margin: '0 0 0.35rem', fontSize: '0.95rem', color: '#334155' }}>
                  Nội dung cũ
                </h2>
                <textarea
                  value={newDescription}
                  disabled
                  readOnly
                  rows={3}
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    padding: '0.65rem 0.85rem',
                    borderRadius: '6px',
                    border: '1px solid #e2e8f0',
                    backgroundColor: '#f1f5f9',
                    color: '#475569',
                    fontSize: '0.9rem',
                    lineHeight: 1.5,
                    fontFamily: 'inherit',
                  }}
                  data-testid="clarify-description-textarea"
                />
              </div>

              {/* Div 4: Input text, label H2 Thông tin bổ sung */}
              <div style={{ marginBottom: '1rem' }}>
                <label htmlFor="clarify-response-input" style={{ display: 'block', marginBottom: '0.35rem' }}>
                  <h2 style={{ margin: 0, fontSize: '0.95rem', color: '#334155' }}>
                    Thông tin bổ sung <span style={{ color: '#dc2626' }}>*</span>
                  </h2>
                </label>
                <input
                  id="clarify-response-input"
                  type="text"
                  value={clarifyResponseText}
                  onChange={(e) => setClarifyResponseText(e.target.value)}
                  placeholder="Nhập thông tin bổ sung giải đáp thắc mắc của nhân viên..."
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    padding: '0.65rem 0.85rem',
                    borderRadius: '6px',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.95rem',
                    fontFamily: 'inherit',
                  }}
                  data-testid="clarify-response-textarea"
                  disabled={submittingClarify}
                />
              </div>

              {/* Div 5: H2 Mẫu thiết kế (Tùy chọn thay đổi) */}
              <div style={{ marginBottom: '1rem' }}>
                <h2 style={{ margin: '0 0 0.35rem', fontSize: '0.95rem', color: '#334155' }}>
                  Mẫu thiết kế (Tùy chọn thay đổi)
                </h2>
                <select
                  value={selectedDesignRef}
                  onChange={(e) => setSelectedDesignRef(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.65rem 0.85rem',
                    borderRadius: '6px',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.95rem',
                    backgroundColor: '#ffffff',
                  }}
                  data-testid="clarify-design-select"
                  disabled={submittingClarify}
                >
                  {data.designReference && (
                    <option value={data.designReference}>
                      Giữ mẫu hiện tại: {data.designReference}
                    </option>
                  )}
                  {availableDesigns
                    .filter((d) => d.designId !== data.designReference)
                    .map((d) => (
                      <option key={d.designId} value={d.designId}>
                        {d.designId} - {d.componentSnapshot?.material?.label || 'Bạc Ý 925'} - Size {d.componentSnapshot?.ringSize || 12}
                      </option>
                    ))}
                </select>
                {selectedDesignRef && selectedDesignRef !== data.designReference && (
                  <p style={{ margin: '0.35rem 0 0', fontSize: '0.8rem', color: '#16a34a' }}>
                    ✓ Sẽ chuyển sang gắn kèm mẫu nhẫn mới: <code>{selectedDesignRef}</code>
                  </p>
                )}
              </div>

              {/* Div 6: Ảnh tham khảo (3 subdivs: subdiv1 tiêu đề, subdiv2 danh sách ảnh + nút chọn ảnh, subdiv3 consent) */}
              <div style={{ marginBottom: '1.25rem' }}>
                {/* Subdiv 1: Tiêu đề */}
                <div data-testid="clarify-images-subdiv1" style={{ marginBottom: '0.5rem' }}>
                  <h2 style={{ margin: 0, fontSize: '0.95rem', color: '#334155' }}>
                    Ảnh tham khảo ({totalActiveImagesCount}/{LIMITS.maxImages})
                  </h2>
                </div>

                {/* Subdiv 2: Danh sách ảnh (card 2 phần, 2 cols, overflow-x auto) & Nút chọn ảnh */}
                <div data-testid="clarify-images-subdiv2">
                  <div style={{ marginBottom: '0.65rem' }}>
                    <input
                      type="file"
                      ref={fileInputRef}
                      multiple
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleImageUpload}
                      style={{ display: 'none' }}
                      data-testid="clarify-image-input"
                      disabled={submittingClarify}
                    />
                    <button
                      type="button"
                      className="button outline small"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={submittingClarify || totalActiveImagesCount >= LIMITS.maxImages}
                      data-testid="clarify-upload-image-btn"
                      style={{ fontSize: '0.85rem' }}
                    >
                      📁 Chọn ảnh từ thiết bị ({totalActiveImagesCount}/{LIMITS.maxImages})
                    </button>
                    <span className="muted small" style={{ display: 'block', marginTop: '0.35rem' }}>Được gửi ảnh tối đa 3 lần trong 5 phút.</span>
                  </div>

                  {imageError && (
                    <p style={{ margin: '0 0 0.5rem', fontSize: '0.8rem', color: '#dc2626' }} data-testid="clarify-image-error">
                      {imageError}
                    </p>
                  )}

                  {hasBlurryImage && (
                    <div
                      style={{
                        marginBottom: '0.5rem',
                        padding: '0.5rem 0.75rem',
                        background: '#fef2f2',
                        border: '1px solid #fecaca',
                        borderRadius: 6,
                        color: '#dc2626',
                        fontSize: '0.85rem',
                      }}
                      data-testid="blurry-image-warning"
                    >
                      ⚠️ {t('validation.imageTooBlurry') || 'Ảnh quá mờ! Vui lòng chọn ảnh khác rõ nét hơn để nhân viên có thể thẩm định.'}
                    </div>
                  )}

                  {(images.length > 0 || selectedImages.length > 0) && (
                    <div className="rd-clarify-images-row" data-testid="clarify-existing-images-list">
                      {images.map((img, idx) => {
                        const ref = img.imageReference;
                        const isRemoved = removedImageReferences.includes(ref);
                        const fileName = img.originalFilename || `Ảnh ${idx + 1}`;
                        return (
                          <div
                            key={ref || idx}
                            data-testid={`clarify-existing-image-${idx}`}
                            className={`rd-clarify-image-card${isRemoved ? ' rd-clarify-image-card--removed' : ''}`}
                          >
                            {/* Div 1: Ảnh */}
                            <div className="rd-clarify-card-media">
                              <DesignImage image={img} alt={fileName} />
                            </div>
                            {/* Div 2: Tên ảnh + nút xóa + dung lượng */}
                            <div className="rd-clarify-card-body">
                              <div
                                title={fileName}
                                style={{
                                  fontWeight: 600,
                                  fontSize: '0.8rem',
                                  color: '#0f172a',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap',
                                  textDecoration: isRemoved ? 'line-through' : 'none',
                                }}
                              >
                                {fileName}
                              </div>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.25rem' }}>
                                <span style={{ fontSize: '0.72rem', color: '#64748b' }}>
                                  {img.fileSize ? formatFileSize(img.fileSize) : 'Ảnh hiện có'}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleToggleRemoveExistingImage(ref)}
                                  disabled={submittingClarify}
                                  data-testid={`clarify-toggle-remove-existing-${idx}`}
                                  style={{
                                    background: isRemoved ? '#e2e8f0' : '#fee2e2',
                                    color: isRemoved ? '#334155' : '#dc2626',
                                    border: 'none',
                                    borderRadius: 4,
                                    padding: '2px 6px',
                                    cursor: 'pointer',
                                    fontSize: '0.72rem',
                                    fontWeight: 600,
                                  }}
                                >
                                  {isRemoved ? 'Hoàn tác' : 'Xóa'}
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}

                      {selectedImages.map((item, idx) => {
                        const isBlurry = item.quality?.status === 'TOO_BLURRY';
                        const isInvalid = item.quality?.status === 'INVALID';
                        const isChecking = item.quality?.checking;
                        const fileName = item.name || item.file?.name || `Ảnh mới ${idx + 1}`;
                        return (
                          <div
                            key={item.id || idx}
                            data-testid={`clarify-selected-image-${idx}`}
                            className={`rd-clarify-image-card${isBlurry || isInvalid ? ' rd-clarify-image-card--error' : ''}`}
                          >
                            {/* Div 1: Ảnh */}
                            <div className="rd-clarify-card-media">
                              {item.previewUrl ? (
                                <img src={item.previewUrl} alt={fileName} />
                              ) : (
                                <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', fontSize: '0.8rem' }}>
                                  📷
                                </div>
                              )}
                            </div>
                            {/* Div 2: Tên ảnh + nút xóa + dung lượng */}
                            <div className="rd-clarify-card-body">
                              <div
                                title={fileName}
                                style={{
                                  fontWeight: 600,
                                  fontSize: '0.8rem',
                                  color: '#0f172a',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap',
                                }}
                              >
                                {fileName}
                              </div>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.25rem' }}>
                                <span style={{ fontSize: '0.72rem', color: '#64748b' }}>
                                  {formatFileSize(item.size || item.file?.size)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveImage(item.id || idx)}
                                  disabled={submittingClarify}
                                  style={{
                                    background: '#fee2e2',
                                    color: '#dc2626',
                                    border: 'none',
                                    borderRadius: 4,
                                    padding: '2px 6px',
                                    cursor: 'pointer',
                                    fontSize: '0.72rem',
                                    fontWeight: 600,
                                  }}
                                  title="Xóa ảnh này"
                                >
                                  Xóa
                                </button>
                              </div>
                              {isChecking && (
                                <span className="badge-tag badge-warning" style={{ fontSize: '0.65rem', alignSelf: 'flex-start' }}>
                                  ⏳ Đang kiểm tra...
                                </span>
                              )}
                              {isBlurry && (
                                <span className="badge-tag badge-danger" data-testid="image-blurry-badge" style={{ fontSize: '0.65rem', alignSelf: 'flex-start', background: '#fee2e2', color: '#dc2626' }}>
                                  ⚠️ Quá mờ ({item.quality?.score})
                                </span>
                              )}
                              {isInvalid && (
                                <span className="badge-tag badge-danger" style={{ fontSize: '0.65rem', alignSelf: 'flex-start' }}>
                                  ✕ Không hợp lệ
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Subdiv 3: Consent ngắn gọn */}
                {selectedImages.length > 0 && (
                  <div data-testid="clarify-images-subdiv3">
                    <div
                      data-testid="clarify-consent-box"
                      style={{
                        marginTop: '0.75rem',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.5rem',
                        fontSize: '0.88rem',
                      }}
                    >
                      <input
                        type="checkbox"
                        id="clarify-consent-checkbox"
                        checked={clarifyConsentAgreed}
                        data-testid="clarify-consent-checkbox"
                        disabled={submittingClarify}
                        onChange={() => {
                          if (!hasExistingImages && !clarifyConsentAgreed) {
                            setHasScrolledClarifyTerms(false);
                            setShowClarifyTermsModal(true);
                          } else {
                            setClarifyConsentAgreed((prev) => !prev);
                          }
                        }}
                      />
                      <button
                        type="button"
                        data-testid="clarify-review-terms-btn"
                        onClick={() => {
                          setHasScrolledClarifyTerms(false);
                          setShowClarifyTermsModal(true);
                        }}
                        style={{
                          background: 'none',
                          border: 'none',
                          padding: 0,
                          color: 'inherit',
                          textDecoration: 'underline',
                          cursor: 'pointer',
                          fontSize: 'inherit',
                          fontWeight: 600,
                        }}
                      >
                        Điều khoản sử dụng
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                <button
                  type="button"
                  className="button outline"
                  onClick={() => setIsClarifyModalOpen(false)}
                  disabled={submittingClarify}
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  className="button primary"
                  disabled={
                    submittingClarify ||
                    !clarifyResponseText.trim() ||
                    hasBlurryImage ||
                    isEvaluatingImages ||
                    hasInvalidImage ||
                    totalActiveImagesCount > LIMITS.maxImages ||
                    (selectedImages.length > 0 && !clarifyConsentAgreed)
                  }
                  data-testid="submit-clarify-btn"
                >
                  {submittingClarify ? 'Đang gửi...' : 'Gửi phản hồi làm rõ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showClarifyTermsModal && (
        <div
          role="dialog"
          aria-modal="true"
          data-testid="clarify-terms-modal"
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.72)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 10001,
            padding: '1rem',
          }}
        >
          <div
            style={{
              background: '#ffffff',
              borderRadius: '10px',
              maxWidth: '640px',
              width: '100%',
              padding: '1.25rem',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.25)',
            }}
          >
            <h3 style={{ marginTop: 0 }}>{t('consent.modalTitle')}</h3>
            <p style={{ fontSize: '0.85rem', color: '#475569' }}>{t('consent.modalSubtitle')}</p>
            <div
              ref={clarifyTermsScrollRef}
              onScroll={handleClarifyTermsScroll}
              tabIndex={0}
              data-testid="clarify-terms-scroll-box"
              style={{
                maxHeight: '260px',
                overflowY: 'auto',
                border: '1px solid #cbd5e1',
                borderRadius: '6px',
                padding: '0.85rem',
                fontSize: '0.85rem',
                lineHeight: 1.55,
                background: '#f8fafc',
              }}
            >
              <h4>1. Mục đích sử dụng & lưu trữ hình ảnh chế tác</h4>
              <p>
                Workshop Mland sẽ sử dụng hình ảnh, bản phác thảo do Quý khách cung cấp để thẩm duyệt tính khả thi thiết kế thủ công, lập mô phỏng 3D, gia công chế tác và lưu trữ lịch sử chế tác trong thời hạn 5 năm theo đơn đặt hàng cá nhân của Quý khách.
              </p>
              <h4>2. Miễn trừ trách nhiệm về bản quyền và sở hữu trí tuệ</h4>
              <p>
                Workshop hoạt động với tư cách là cơ sở gia công theo yêu cầu và không chịu trách nhiệm đối với các tranh chấp bản quyền hoặc sở hữu trí tuệ phát sinh từ hình ảnh Quý khách tải lên.
              </p>
              <h4>3. Bảo mật nội bộ</h4>
              <p>
                Hình ảnh chỉ được lưu hành nội bộ cho nhân viên thẩm duyệt và thợ kim hoàn có thẩm quyền.
              </p>
            </div>
            <div style={{ marginTop: '0.75rem', fontSize: '0.8rem', color: hasScrolledClarifyTerms ? '#166534' : '#b45309' }}>
              {hasScrolledClarifyTerms ? t('consent.modalScrollSuccess') : t('consent.modalScrollWarning')}
            </div>
            <div style={{ marginTop: '1rem', display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
              <button
                type="button"
                className="button outline"
                onClick={() => {
                  setClarifyConsentAgreed(false);
                  setShowClarifyTermsModal(false);
                }}
              >
                {t('consent.decline')}
              </button>
              <button
                type="button"
                className="button primary"
                disabled={!hasScrolledClarifyTerms}
                data-testid="clarify-terms-accept-btn"
                onClick={() => {
                  setClarifyConsentAgreed(true);
                  setShowClarifyTermsModal(false);
                }}
              >
                {t('consent.accept')}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
