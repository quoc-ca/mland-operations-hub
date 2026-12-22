import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useT } from '../../../shared/i18n/I18nProvider';
import ProtectedMediaImg from '../../../shared/ui/ProtectedMediaImg';
import { reviewManagementMessages } from '../messages';
import { formatDateTime, formatStars } from '../rules';

/**
 * Review photos are stored as data: URLs, which Chrome and Edge refuse to open in a new tab (the tab stays about:blank),
 * so a photo opens enlarged in a popup on the same page. Closes with ×, Escape or a click outside the photo.
 */
function PhotoPreview({ url, label, closeLabel, needsAuth, onClose }) {
  const closeRef = useRef(null);
  useEffect(() => { closeRef.current?.focus(); }, []);
  // Rendered on document.body: a hovered review card uses transform, which would trap a fixed backdrop inside the card.
  return createPortal(
    <div className="dialog-backdrop review-photo-preview" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={label} className="review-photo-preview-box"
        onClick={event => event.stopPropagation()}
        onKeyDown={event => { if (event.key === 'Escape') onClose(); }}>
        <button type="button" ref={closeRef} className="review-photo-preview-close" aria-label={closeLabel} onClick={onClose}>×</button>
        {needsAuth ? <ProtectedMediaImg src={url} alt={label} /> : <img src={url} alt={label} />}
      </div>
    </div>,
    document.body,
  );
}

export default function ReviewCard({ review, onOpen }) {
  const t = useT(reviewManagementMessages);
  const [preview, setPreview] = useState(null);
  if (!review) return null;

  const statusClass = review.status === 'HIDDEN'
    ? 'badge-status-hidden'
    : review.status === 'REMOVED'
      ? 'badge-status-removed'
      : 'badge-status';

  return (
    <article className="review-card">
      <div className="review-card-top">
        <span className="review-stars" aria-label={`${review.rating} / 5 stars`}>
          {formatStars(review.rating)}
        </span>
        <span className={`badge-tag ${statusClass}`}>
          {review.status || 'PUBLIC'}
        </span>
      </div>

      <div className="review-author">
        {review.maskedDisplayName || t('customerBadge')}
      </div>

      {review.bodyText && (
        <div className="review-body">{review.bodyText}</div>
      )}

      {review.imageUrls && review.imageUrls.length > 0 && (
        <div className="review-card-images" data-testid="review-images">
          {review.imageUrls.map((url, idx) => {
            const needsAuth = review.status !== 'PUBLIC' && typeof url === 'string' && url.startsWith('/api/');
            return needsAuth ? (
              <ProtectedMediaImg
                key={idx}
                src={url}
                alt={`Review attachment ${idx + 1}`}
                className="review-card-img"
                onClick={() => setPreview(idx)}
              />
            ) : (
              <img
                key={idx}
                src={url}
                alt={`Review attachment ${idx + 1}`}
                className="review-card-img"
                onClick={() => setPreview(idx)}
              />
            );
          })}
        </div>
      )}

      {preview !== null && review.imageUrls?.[preview] && (
        <PhotoPreview
          url={review.imageUrls[preview]}
          needsAuth={review.status !== 'PUBLIC' && typeof review.imageUrls[preview] === 'string' && review.imageUrls[preview].startsWith('/api/')}
          label={t('photoPreview', { n: preview + 1 })}
          closeLabel={t('closePhotoPreview')}
          onClose={() => setPreview(null)}
        />
      )}

      {review.reply && (
        <div className="manager-reply-box">
          <div className="manager-reply-header">
            <span>{t('managerReplyBadge')}</span>
            <span>{formatDateTime(review.reply.createdAt)}</span>
          </div>
          <div className="manager-reply-body">{review.reply.bodyText}</div>
        </div>
      )}

      {review.packageName && (
        <div className="review-package">
          {t('packageLabel')}: <strong>{review.packageName}</strong>
        </div>
      )}

      <div className="review-meta">
        <span className="badge-tag badge-verified">
          {review.targetType === 'WORKSHOP_SESSION'
            ? t('sourceWorkshop')
            : review.targetType === 'RETAIL_PRODUCT'
              ? t('sourceRetail')
              : (review.targetType || t('verified'))}
        </span>
        <span>{formatDateTime(review.createdAt)}</span>
      </div>

      {onOpen && (
        <button
          type="button"
          className="button outline small"
          onClick={() => onOpen(review)}
        >
          {t('open')}
        </button>
      )}
    </article>
  );
}
