import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router';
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
import Design3dDetailModal from '../components/Design3dDetailModal';
import RingPreview from '../../ringdesignconfiguration/ui/RingPreview';
import RingCanvas3D from '../../ringdesignconfiguration/ui/threed/RingCanvas3D';
import { derivePreviewModel, derive3dPreviewModel, getRingCircumferenceMm, getRingDiameterMm } from '../../ringdesignconfiguration/domain/designPreview';
import { messages as ringMessages } from '../../ringdesignconfiguration/messages';
import { designReviewMessages } from '../messages';
import { sharedMessages } from '../../../shared/ui/messages';
import {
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
  const [serverClarificationImages, setServerClarificationImages] = useState([]);
  const [is3dModalOpen, setIs3dModalOpen] = useState(false);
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
  const [imageError, setImageError] = useState(null);

  const successMessage = location.state?.successMessage;

  const { loading, error, data, reload } = useResource(
    () => api.getDesignRequest(designRequestId, { auth: isAuthenticated, token: tokenFromUrl }),
    [designRequestId, isAuthenticated, tokenFromUrl]
  );

  useEffect(() => {
    if (!data?.id && !data?.requestReference) return;
    const targetId = data.id || data.requestReference;
    if (typeof api?.getClarificationImages === 'function') {
      api.getClarificationImages(targetId)
        .then(res => {
          if (Array.isArray(res) && res.length > 0) {
            setServerClarificationImages(res);
          }
        })
        .catch(() => {});
    }
  }, [api, data?.id, data?.requestReference]);

  const is3dMode = data?.designSnapshot?.renderMode === '3D';
  const previewModel = useMemo(() => {
    if (!data?.designSnapshot && !data?.designReference) return null;
    return is3dMode
      ? derive3dPreviewModel(data?.designSnapshot, (k) => ringMessages.vi[k] || k)
      : derivePreviewModel(data?.designSnapshot, (k) => ringMessages.vi[k] || k);
  }, [data, is3dMode]);

  const clarificationImages = useMemo(() => {
    if (serverClarificationImages && serverClarificationImages.length > 0) {
      return serverClarificationImages;
    }
    if (typeof localStorage !== 'undefined' && data) {
      try {
        const cached = localStorage.getItem(`mland_clarify_images_${data.id}`) ||
                       localStorage.getItem(`mland_clarify_images_${data.requestReference}`);
        if (cached) {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch {}
    }
    return [];
  }, [data, serverClarificationImages]);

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
      <div className="design-container">
        <Loading />
      </div>
    );
  }

  if (error) {
    return (
      <div className="design-container">
        <ErrorNotice error={error} messages={designReviewMessages} onReload={reload} />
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

  const handleImageUpload = async (e) => {
    const rawFiles = Array.from(e.target.files || []);
    if (!rawFiles.length) return;
    if (fileInputRef.current) fileInputRef.current.value = '';

    const availableSlots = LIMITS.maxImages - selectedImages.length;
    if (availableSlots <= 0) {
      setImageError(t('validation.maxImagesExceeded') || 'Chỉ được tải lên tối đa 5 ảnh tham khảo.');
      return;
    }

    const filesToProcess = rawFiles.slice(0, availableSlots);
    if (rawFiles.length > availableSlots) {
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
      let extraClarificationNote = clarificationText;
      if (selectedImages && selectedImages.length > 0) {
        const imageNames = selectedImages.map((f) => f.name || f.file?.name).filter(Boolean).join(', ');
        if (imageNames && !extraClarificationNote.includes(imageNames)) {
          extraClarificationNote += `\n[Tệp ảnh tham khảo tải kèm: ${imageNames}]`;
        }
      }
      const combinedDescription = cleanDesc
        ? `${cleanDesc}\n\n--- [Phản hồi làm rõ từ khách hàng] ---\n${extraClarificationNote}`
        : `--- [Phản hồi làm rõ từ khách hàng] ---\n${extraClarificationNote}`;

      // Ensure all selected images have dataUrl
      const processedImages = await Promise.all(selectedImages.map(async (img, idx) => {
        let finalDataUrl = img.dataUrl;
        if (!finalDataUrl && (img.file || img)) {
          finalDataUrl = await readImageAsDataUrl(img.file || img);
        }
        return {
          id: img.id || crypto.randomUUID(),
          imageReference: img.imageReference || `IMG-CLARIFY-${idx}-${Date.now().toString(36).toUpperCase()}`,
          name: img.name || img.file?.name || `Ảnh đính kèm ${idx + 1}`,
          originalFilename: img.name || img.file?.name || `Ảnh đính kèm ${idx + 1}`,
          size: img.size || img.file?.size || 0,
          dataUrl: finalDataUrl || img.previewUrl,
          imageUrl: finalDataUrl || img.previewUrl,
          qualityStatus: img.quality?.status || 'PASS',
          qualityScore: img.quality?.score ?? 100,
          file: img.file,
        };
      }));

      if (processedImages.length > 0) {
        if (typeof localStorage !== 'undefined') {
          try {
            const reqId = data.id || data.requestReference;
            localStorage.setItem(`mland_clarify_images_${reqId}`, JSON.stringify(processedImages));
            if (data.requestReference) {
              localStorage.setItem(`mland_clarify_images_${data.requestReference}`, JSON.stringify(processedImages));
            }
          } catch (e) {
            console.warn('Could not store clarification images in localStorage:', e);
          }
        }
        if (typeof api?.saveClarificationImages === 'function') {
          api.saveClarificationImages(data.id || data.requestReference, processedImages, { requestReference: data.requestReference }).catch(() => {});
        }
      }

      const rawFileObjects = selectedImages.map(item => item.file || item).filter(Boolean);

      await api.reviseCustomDesignRequest(
        data.requestReference || data.id,
        {
          description: combinedDescription,
          clarificationResponse: clarificationText,
          designReference: targetDesignRef,
          designVersion: targetDesignVersion,
          images: rawFileObjects,
        },
        {
          idempotencyKey: `clarify_${data.requestReference || data.id}_${Date.now()}`,
          ifMatchVersion: data.version || data.requestVersion,
          requestReference: data.requestReference,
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

  return (
    <div className="design-container">
      {(successMessage || actionNotice) && (
        <div style={{ marginBottom: '1.5rem' }}>
          <SuccessNotice>{actionNotice || successMessage}</SuccessNotice>
        </div>
      )}

      {isGuestView && (
        <div className="guest-tracking-card" style={{ marginBottom: '1.5rem', padding: '1rem 1.25rem' }}>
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

      <header className="page-header">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <h1>{t('detail.title')}</h1>
            <p className="muted">
              {t('detail.reference', { ref: data.requestReference || data.id })}
            </p>
          </div>
          <span className={`badge-tag ${reviewStatusBadgeClass}`} style={{ fontSize: '0.95rem', padding: '0.4rem 0.8rem' }}>
            {reviewStatusText}
          </span>
        </div>
      </header>

      {/* Reviewer Decision and Explanation Callout */}
      {isDecided && explanation && (
        <div className="reviewer-feedback-box">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
            <span style={{ fontSize: '1.25rem' }}>{isAccepted ? '✅' : '❌'}</span>
            <h3 style={{ margin: 0, color: isAccepted ? '#166534' : '#991b1b' }}>
              {isAccepted ? t('dd.acceptedTitle') : t('dd.rejectedTitle')}
            </h3>
          </div>
          <h4 style={{ margin: '0.75rem 0 0.25rem', fontSize: '0.9rem', color: '#475569' }}>
            {t('detail.decisionExplanation')}:
          </h4>
          <p style={{ margin: 0, whiteSpace: 'pre-wrap', lineHeight: 1.6, fontSize: '0.95rem' }}>
            {explanation}
          </p>
        </div>
      )}

      {/* Clarification Required Callout */}
      {isClarify && (
        <div
          className="reviewer-feedback-box"
          style={{
            borderLeftColor: '#f59e0b',
            background: '#fffbeb',
            border: '1px solid #fde68a',
            borderRadius: 8,
            padding: '1.25rem',
            marginBottom: '1.5rem',
          }}
          data-testid="clarification-callout-box"
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span style={{ fontSize: '1.25rem' }}>⚠️</span>
              <h3 style={{ margin: 0, color: '#b45309', fontSize: '1.1rem' }}>
                Yêu cầu cần làm rõ thêm thông tin
              </h3>
            </div>
            {!isGuestView && (
              <button
                type="button"
                className="button button-primary small"
                onClick={handleOpenClarifyModal}
                data-testid="open-clarify-modal-btn"
                style={{
                  backgroundColor: '#d97706',
                  color: '#ffffff',
                  fontWeight: 600,
                  padding: '0.5rem 1rem',
                  borderRadius: 6,
                  border: 'none',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                }}
              >
                <span>✏️</span>
                <span>Phản hồi &amp; Chỉnh sửa yêu cầu</span>
              </button>
            )}
          </div>
          {explanation && (
            <div style={{ marginTop: '0.75rem' }}>
              <h4 style={{ margin: '0 0 0.35rem', fontSize: '0.9rem', color: '#92400e' }}>
                Ghi chú từ nhân viên thẩm duyệt:
              </h4>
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
      )}

      {!isDecided && !isClarify && (
        <div className="card" style={{ padding: '1.25rem', border: '1px solid #fef08a', background: '#fefce8', borderRadius: '8px', marginBottom: '1.5rem' }}>
          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
            <span style={{ fontSize: '1.5rem' }}>⏳</span>
            <div>
              <h3 style={{ margin: 0, color: '#854d0e' }}>{t('dd.pendingTitle')}</h3>
              <p style={{ margin: '0.25rem 0 0', color: '#713f12', fontSize: '0.9rem' }}>
                {t('dd.pendingBody')}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Linked Ring Design & SVG Preview */}
      {Boolean(data.designSnapshot || data.designReference) && (
        <section
          className="card"
          style={{
            marginBottom: '1.5rem',
            padding: '1.5rem',
            border: '1px solid #bae6fd',
            borderRadius: '8px',
            background: '#ffffff',
            boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
          }}
          data-testid="linked-ring-design-section"
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1.25rem', borderBottom: '1px solid #e0f2fe', paddingBottom: '0.75rem' }}>
            <h3 style={{ margin: 0, color: '#0369a1', fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span>💍</span>
              <span>Thông tin chi tiết mẫu nhẫn thiết kế</span>
            </h3>
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              {data.designReference && (
                <span style={{ fontSize: '0.85rem', color: '#0284c7', background: '#e0f2fe', padding: '3px 8px', borderRadius: 4, fontWeight: 600 }}>
                  Mã thiết kế: <code>{data.designReference}</code>
                </span>
              )}
              <button
                type="button"
                className="button button-outline small"
                onClick={() => setIs3dModalOpen(true)}
                data-testid="open-specs-modal-btn"
                style={{ fontSize: '0.85rem' }}
              >
                🔍 Xem toàn màn hình
              </button>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: '1.5rem', alignItems: 'start' }}>
            {/* SVG / 3D Ring Preview */}
            <div style={{ background: '#f8fafc', padding: '1rem', borderRadius: 8, border: '1px solid #e2e8f0' }} data-testid="ring-svg-preview-container">
              <h4 style={{ margin: '0 0 0.5rem 0', fontSize: '0.9rem', color: '#475569' }}>
                {is3dMode ? 'Mô hình nhẫn 3D tương tác (360°):' : 'Bản vẽ trực quan 2D / SVG:'}
              </h4>
              {is3dMode ? (
                <RingCanvas3D
                  config={data.designSnapshot}
                  readOnly={true}
                  fallbackImageUrl={data.designSnapshot?.previewImageUrl}
                  height={320}
                />
              ) : (
                <RingPreview previewModel={previewModel} readOnly={true} />
              )}
            </div>

            {/* Specifications Details */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <h4 style={{ margin: '0 0 0.25rem 0', fontSize: '0.95rem', color: '#1e293b' }}>
                Thông số kỹ thuật chế tác
              </h4>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.75rem' }}>
                <div style={{ background: '#f8fafc', padding: '0.5rem 0.75rem', borderRadius: 6, border: '1px solid #f1f5f9' }}>
                  <span style={{ fontSize: '0.75rem', color: '#64748b', display: 'block' }}>Chất liệu:</span>
                  <strong style={{ fontSize: '0.9rem', color: '#0f172a' }}>
                    {previewModel?.material?.label || data.designSnapshot?.materialReference || 'Bạc Ý 925'}
                  </strong>
                </div>
                <div style={{ background: '#f8fafc', padding: '0.5rem 0.75rem', borderRadius: 6, border: '1px solid #f1f5f9' }}>
                  <span style={{ fontSize: '0.75rem', color: '#64748b', display: 'block' }}>Dáng nhẫn:</span>
                  <strong style={{ fontSize: '0.9rem', color: '#0f172a' }}>
                    {is3dMode
                      ? `3D (${data.designSnapshot?.sectorCount || data.designSnapshot?.sectors?.length || 1} phần)`
                      : (previewModel?.shape?.label || data.designSnapshot?.shapeReference || 'Tròn cổ điển')}
                  </strong>
                </div>
                <div style={{ background: '#f8fafc', padding: '0.5rem 0.75rem', borderRadius: 6, border: '1px solid #f1f5f9' }}>
                  <span style={{ fontSize: '0.75rem', color: '#64748b', display: 'block' }}>Kích thước:</span>
                  <strong style={{ fontSize: '0.9rem', color: '#0f172a' }}>
                    Size {ringSize} (~{circMm} mm / Ø {diamMm} mm)
                  </strong>
                </div>
                <div style={{ background: '#f8fafc', padding: '0.5rem 0.75rem', borderRadius: 6, border: '1px solid #f1f5f9' }}>
                  <span style={{ fontSize: '0.75rem', color: '#64748b', display: 'block' }}>Độ dày &amp; Bản rộng:</span>
                  <strong style={{ fontSize: '0.9rem', color: '#0f172a' }}>
                    {previewModel?.thicknessMm || 1.8} mm &times; {previewModel?.bandWidthMm || 3.5} mm
                  </strong>
                </div>
              </div>

              {(previewModel?.engravingText || data.designSnapshot?.engraving?.text) && (
                <div style={{ background: '#fdf4ff', padding: '0.5rem 0.75rem', borderRadius: 6, border: '1px solid #f5d0fe' }}>
                  <span style={{ fontSize: '0.75rem', color: '#86198f', display: 'block' }}>Nội dung khắc laser:</span>
                  <strong style={{ fontSize: '0.9rem', color: '#701a75' }}>
                    &ldquo;{previewModel?.engravingText || data.designSnapshot?.engraving?.text}&rdquo;
                  </strong>
                  <span style={{ fontSize: '0.75rem', color: '#a21caf', marginLeft: '0.5rem' }}>
                    ({previewModel?.engravingPlacement === 'OUTER_BAND' ? 'Mặt ngoài lòng nhẫn' : 'Mặt trong lòng nhẫn'})
                  </span>
                </div>
              )}

              {((previewModel?.gemstones?.length > 0) || (previewModel?.stones?.length > 0) || (data.designSnapshot?.components?.length > 0)) && (
                <div style={{ background: '#f0fdf4', padding: '0.5rem 0.75rem', borderRadius: 6, border: '1px solid #bbf7d0' }}>
                  <span style={{ fontSize: '0.75rem', color: '#166534', display: 'block' }}>Đá đính kèm:</span>
                  <strong style={{ fontSize: '0.9rem', color: '#14532d' }}>
                    {(previewModel?.stones || previewModel?.gemstones || data.designSnapshot?.components || []).length} viên đá trang trí
                  </strong>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Description */}
      {data.description && (
        <section className="card" style={{ marginBottom: '1.5rem', padding: '1.25rem', border: '1px solid #e2e8f0', borderRadius: '8px', background: '#ffffff' }}>
          <h3 style={{ marginTop: 0 }}>{t('workspace.descriptionLabel')}</h3>
          <p style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{data.description}</p>
          {data.catalogueReference && (
            <p className="muted small" style={{ marginTop: '0.75rem' }}>
              {t('workspace.catalogueRefLabel')}: <code>{data.catalogueReference}</code>
            </p>
          )}
        </section>
      )}

      {/* Attached Clarification Images Gallery */}
      {clarificationImages.length > 0 && (
        <section style={{ marginBottom: '2rem' }} data-testid="member-clarification-images-section">
          <h3 style={{ color: '#166534', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span>📷</span>
            <span>Hình ảnh tham khảo đính kèm phản hồi làm rõ ({clarificationImages.length})</span>
          </h3>
          <div className="image-upload-grid">
            {clarificationImages.map((img, idx) => (
              <div
                key={img.id || img.imageReference || idx}
                className="image-upload-card"
                style={{ cursor: 'pointer', border: '1px solid #86efac' }}
                onClick={() => setSelectedPreviewImage(img)}
                data-testid={`member-clarify-image-card-${idx}`}
              >
                <DesignImage
                  image={img}
                  alt={img.name || img.originalFilename || `Ảnh tham khảo ${idx + 1}`}
                  className="image-upload-thumb"
                />
                <div className="image-upload-info">
                  <span style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={img.name || img.originalFilename}>
                    {img.name || img.originalFilename || `Ảnh ${idx + 1}`}
                  </span>
                  <span className="badge-tag badge-success" style={{ alignSelf: 'flex-start', fontSize: '0.7rem' }}>
                    ✓ Sắc nét
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Uploaded Images Gallery */}
      {images.length > 0 && (
        <section style={{ marginBottom: '2rem' }}>
          <h3>{t('detail.imagesGallery', { count: images.length })}</h3>
          <div className="image-upload-grid">
            {images.map((img, idx) => (
              <div
                key={img.imageReference || idx}
                className="image-upload-card"
                style={{ cursor: 'pointer' }}
                onClick={() => setSelectedPreviewImage(img)}
              >
                <DesignImage
                  image={img}
                  alt={img.originalFilename || t('dd.imageFallback', { n: idx + 1 })}
                  className="image-upload-thumb"
                />
                <div className="image-upload-info">
                  <span style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={img.originalFilename}>
                    {img.originalFilename || t('dd.imageFallback', { n: idx + 1 })}
                  </span>
                  <span className="badge-tag badge-success" style={{ alignSelf: 'flex-start', fontSize: '0.7rem' }}>
                    ✓ {t('dd.sharp')}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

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

      {/* Full-size 3D/Technical Specs Modal */}
      {is3dModalOpen && (
        <Design3dDetailModal
          isOpen={is3dModalOpen}
          onClose={() => setIs3dModalOpen(false)}
          designSnapshot={data.designSnapshot}
          designReference={data.designReference || data.requestReference || data.id}
        />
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
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '12px',
              padding: '1.75rem',
              maxWidth: '560px',
              width: '100%',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2)',
              position: 'relative',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <h2 id="clarify-modal-title" style={{ margin: 0, fontSize: '1.25rem', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span>✏️</span>
                <span>Phản hồi làm rõ &amp; Chỉnh sửa yêu cầu</span>
              </h2>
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

            {explanation && (
              <div style={{ backgroundColor: '#fffbeb', border: '1px solid #fde68a', borderRadius: '8px', padding: '0.85rem', marginBottom: '1.25rem' }}>
                <strong style={{ fontSize: '0.85rem', color: '#92400e', display: 'block', marginBottom: '0.25rem' }}>
                  Ghi chú yêu cầu làm rõ của thẩm duyệt viên:
                </strong>
                <p style={{ margin: 0, fontSize: '0.9rem', color: '#78350f', whiteSpace: 'pre-wrap' }}>
                  {explanation}
                </p>
              </div>
            )}

            {clarifyError && (
              <div style={{ backgroundColor: '#fef2f2', border: '1px solid #fecaca', borderRadius: '8px', padding: '0.75rem', marginBottom: '1rem', color: '#b91c1c', fontSize: '0.875rem' }}>
                {clarifyError}
              </div>
            )}

            <form onSubmit={handleSubmitClarify}>
              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', fontWeight: 600, fontSize: '0.875rem', color: '#334155', marginBottom: '0.35rem' }}>
                  Nội dung phản hồi làm rõ <span style={{ color: '#dc2626' }}>*</span>
                </label>
                <textarea
                  value={clarifyResponseText}
                  onChange={(e) => setClarifyResponseText(e.target.value)}
                  placeholder="Nhập thông tin giải trình chi tiết hoặc giải đáp các thắc mắc của nhân viên..."
                  rows={4}
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    padding: '0.65rem 0.85rem',
                    borderRadius: '6px',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.95rem',
                    lineHeight: 1.5,
                    fontFamily: 'inherit',
                  }}
                  data-testid="clarify-response-textarea"
                  disabled={submittingClarify}
                />
              </div>

              <div style={{ marginBottom: '1.25rem' }}>
                <label style={{ display: 'block', fontWeight: 600, fontSize: '0.875rem', color: '#334155', marginBottom: '0.35rem' }}>
                  💍 Mẫu nhẫn thiết kế đính kèm (Tùy chọn thay đổi)
                </label>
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

              <div style={{ marginBottom: '1.25rem' }}>
                <label style={{ display: 'block', fontWeight: 600, fontSize: '0.875rem', color: '#334155', marginBottom: '0.35rem' }}>
                  Mô tả yêu cầu thiết kế (Tùy chọn cập nhật)
                </label>
                <textarea
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder="Điều chỉnh mô tả chi tiết mẫu nhẫn nếu cần thiết..."
                  rows={3}
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    padding: '0.65rem 0.85rem',
                    borderRadius: '6px',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.95rem',
                    lineHeight: 1.5,
                    fontFamily: 'inherit',
                  }}
                  data-testid="clarify-description-textarea"
                  disabled={submittingClarify}
                />
              </div>

              <div style={{ marginBottom: '1.5rem' }}>
                <label style={{ display: 'block', fontWeight: 600, fontSize: '0.875rem', color: '#334155', marginBottom: '0.35rem' }}>
                  📷 Ảnh tham khảo bổ sung (Tùy chọn tải lên)
                </label>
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
                  disabled={submittingClarify || selectedImages.length >= 5}
                  data-testid="clarify-upload-image-btn"
                  style={{ fontSize: '0.85rem' }}
                >
                  📁 Chọn ảnh từ thiết bị ({selectedImages.length}/5)
                </button>
                {imageError && (
                  <p style={{ margin: '0.35rem 0 0', fontSize: '0.8rem', color: '#dc2626' }} data-testid="clarify-image-error">
                    {imageError}
                  </p>
                )}
                {hasBlurryImage && (
                  <div
                    style={{
                      marginTop: '0.5rem',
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
                {selectedImages.length > 0 && (
                  <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginTop: '0.75rem' }}>
                    {selectedImages.map((item, idx) => {
                      const isBlurry = item.quality?.status === 'TOO_BLURRY';
                      const isInvalid = item.quality?.status === 'INVALID';
                      const isChecking = item.quality?.checking;
                      const isPass = item.quality?.status === 'PASS';
                      return (
                        <div
                          key={item.id || idx}
                          style={{
                            position: 'relative',
                            border: `1px solid ${isBlurry ? '#f87171' : isInvalid ? '#dc2626' : '#cbd5e1'}`,
                            borderRadius: 6,
                            padding: '6px 8px',
                            background: isBlurry ? '#fff5f5' : '#f8fafc',
                            fontSize: '0.8rem',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                          }}
                          data-testid={`clarify-selected-image-${idx}`}
                        >
                          {item.previewUrl && (
                            <img
                              src={item.previewUrl}
                              alt={item.name}
                              style={{ width: 36, height: 36, objectFit: 'cover', borderRadius: 4 }}
                            />
                          )}
                          <div>
                            <div style={{ fontWeight: 600, color: '#334155', maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              📷 {item.name || item.file?.name}
                            </div>
                            <div style={{ display: 'flex', gap: 4, alignItems: 'center', marginTop: 2 }}>
                              <span style={{ fontSize: '0.7rem', color: '#64748b' }}>
                                {formatFileSize(item.size || item.file?.size)}
                              </span>
                              {isChecking && (
                                <span className="badge-tag badge-warning" style={{ fontSize: '0.65rem' }}>
                                  ⏳ Đang kiểm tra...
                                </span>
                              )}
                              {isBlurry && (
                                <span className="badge-tag badge-danger" data-testid="image-blurry-badge" style={{ fontSize: '0.65rem', background: '#fee2e2', color: '#dc2626' }}>
                                  ⚠️ Quá mờ ({item.quality?.score})
                                </span>
                              )}
                              {isPass && (
                                <span className="badge-tag badge-success" data-testid="image-sharp-badge" style={{ fontSize: '0.65rem' }}>
                                  ✓ Sắc nét
                                </span>
                              )}
                              {isInvalid && (
                                <span className="badge-tag badge-danger" style={{ fontSize: '0.65rem' }}>
                                  ✕ Không hợp lệ
                                </span>
                              )}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveImage(item.id || idx)}
                            style={{
                              background: '#fee2e2',
                              color: '#dc2626',
                              border: 'none',
                              borderRadius: '50%',
                              width: 20,
                              height: 20,
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: '0.75rem',
                              fontWeight: 'bold',
                              marginLeft: 4,
                            }}
                            title="Xóa ảnh này"
                          >
                            ✕
                          </button>
                        </div>
                      );
                    })}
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
                  style={{ backgroundColor: '#d97706', borderColor: '#d97706' }}
                  disabled={submittingClarify || !clarifyResponseText.trim() || hasBlurryImage || isEvaluatingImages || hasInvalidImage}
                  data-testid="submit-clarify-btn"
                >
                  {submittingClarify ? 'Đang gửi...' : 'Gửi phản hồi làm rõ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="actions" style={{ marginTop: '2rem', display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
        <Link to="/design-requests/new" className="button primary">
          {t('detail.createNew')}
        </Link>
        {isAuthenticated && (
          <Link to="/my/designs?tab=custom" className="button outline">
            {t('dd.history')}
          </Link>
        )}
      </div>
    </div>
  );
}
