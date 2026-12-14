package edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.SharedMediaException;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.SharedMediaFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.dao.ReviewRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.domain.OwnerType;
import edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.domain.Review;
import edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.domain.ReviewStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.dto.ReviewMediaUploadResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Cloudinary-backed review photo storage via {@link SharedMediaFacade} (Feature-011 / Feature-004 policy sync).
 */
@Service
@RequiredArgsConstructor
public class ReviewMediaService {

    public static final String OWNER_MODULE = "reviewmanagement";
    private static final String REVIEW_REF_PREFIX = "review:";
    private static final String STAGING_REF_PREFIX = "review-staging:";
    private static final Pattern MEDIA_URL_PATTERN = Pattern.compile(
            "^/api/v1/reviews/(?:[^/]+/)?media/([0-9a-fA-F-]{36})$");

    private final SharedMediaFacade sharedMediaFacade;
    private final ReviewRepository reviewRepository;
    private final TransactionTemplate transactionTemplate;

    public ReviewMediaUploadResponse uploadReviewMedia(
            CurrentAccountActor actor,
            UUID commandId,
            String contentType,
            byte[] bytes) {
        String actorId = requireMemberActorId(actor);
        if (commandId == null) {
            throw ReviewManagementException.badRequest("REVIEW_INPUT_INVALID",
                    "Idempotency-Key phải là UUID hợp lệ.");
        }
        if (bytes == null || bytes.length == 0) {
            throw ReviewManagementException.badRequest("REVIEW_IMAGE_INVALID",
                    "Tệp ảnh đánh giá không được để trống.");
        }
        SharedMediaFacade.UploadResult uploaded;
        try {
            uploaded = sharedMediaFacade.upload(actorId, commandId, contentType, bytes);
        } catch (SharedMediaException ex) {
            throw mapMediaException(ex);
        }
        transactionTemplate.executeWithoutResult(status -> {
            try {
                sharedMediaFacade.attachOwned(actorId, OWNER_MODULE, STAGING_REF_PREFIX + actorId, uploaded.mediaId());
            } catch (SharedMediaException ex) {
                throw mapMediaException(ex);
            }
        });
        return new ReviewMediaUploadResponse(
                uploaded.mediaId(),
                "/api/v1/reviews/media/" + uploaded.mediaId(),
                uploaded.contentType(),
                uploaded.byteCount());
    }

    /**
     * Validates and attaches all uploaded media references to {@code reviewId}.
     * Rejects any inline {@code data:image/...} payload on write.
     */
    public List<String> attachReviewImages(
            String actorId,
            String reviewId,
            List<String> requestedUrls,
            List<String> existingUrls) {
        if (requestedUrls == null) {
            return List.of();
        }
        Set<String> legacyPreserved = new HashSet<>();
        if (existingUrls != null) {
            for (String u : existingUrls) {
                if (u != null && u.startsWith("data:image/")) {
                    legacyPreserved.add(u);
                }
            }
        }
        List<String> normalized = new ArrayList<>();
        Set<UUID> nextMediaIds = new LinkedHashSet<>();
        for (String raw : requestedUrls) {
            if (raw == null || raw.isBlank()) {
                continue;
            }
            String trimmed = raw.trim();
            if (trimmed.startsWith("data:image/")) {
                if (legacyPreserved.contains(trimmed)) {
                    normalized.add(trimmed);
                    continue;
                }
                throw ReviewManagementException.badRequest("REVIEW_IMAGE_BASE64_NOT_ALLOWED",
                        "Ảnh đánh giá phải được tải lên Cloudinary qua /api/v1/reviews/media trước khi gửi.");
            }
            UUID mediaId = extractMediaId(trimmed);
            if (mediaId == null) {
                throw ReviewManagementException.badRequest("REVIEW_IMAGE_INVALID",
                        "Tham chiếu ảnh đánh giá không hợp lệ: " + trimmed);
            }
            nextMediaIds.add(mediaId);
            normalized.add("/api/v1/reviews/" + reviewId + "/media/" + mediaId);
        }

        String ownerRef = REVIEW_REF_PREFIX + reviewId;
        Set<UUID> oldMediaIds = extractMediaIds(existingUrls);
        for (UUID mediaId : nextMediaIds) {
            if (!oldMediaIds.contains(mediaId)) {
                try {
                    sharedMediaFacade.attachOwned(actorId, OWNER_MODULE, ownerRef, mediaId);
                } catch (SharedMediaException ex) {
                    throw mapMediaException(ex);
                }
            }
        }
        for (UUID oldId : oldMediaIds) {
            if (!nextMediaIds.contains(oldId)) {
                try {
                    sharedMediaFacade.release(OWNER_MODULE, ownerRef, oldId);
                } catch (SharedMediaException ignored) {
                }
            }
        }
        return normalized;
    }

    public SharedMediaFacade.Content openReviewMedia(String reviewId, UUID mediaId, CurrentAccountActor actor) {
        if (reviewId == null || reviewId.isBlank() || mediaId == null) {
            throw ReviewManagementException.badRequest("REVIEW_INPUT_INVALID", "Tham số ảnh đánh giá không hợp lệ.");
        }
        Review review = reviewRepository.findById(reviewId.trim())
                .orElseThrow(() -> ReviewManagementException.notFound("REVIEW_NOT_FOUND",
                        "Không tìm thấy đánh giá với ID: " + reviewId));

        if (review.getStatus() != ReviewStatus.PUBLIC) {
            if (actor == null) {
                throw ReviewManagementException.unauthorized("REVIEW_NOT_AUTHORIZED",
                        "Yêu cầu đăng nhập để xem ảnh đánh giá này.");
            }
            boolean isOwner = actor.role() == ActorRole.MEMBER
                    && review.getOwnerType() == OwnerType.MEMBER
                    && String.valueOf(actor.accountId()).equals(review.getOwnerReference());
            boolean isModerator = actor.role() == ActorRole.STAFF || actor.role() == ActorRole.MANAGER;
            if (!isOwner && !isModerator) {
                throw ReviewManagementException.forbidden("REVIEW_NOT_AUTHORIZED",
                        "Bạn không có quyền xem ảnh đánh giá này.");
            }
        }

        try {
            return sharedMediaFacade.open(OWNER_MODULE, REVIEW_REF_PREFIX + review.getId(), mediaId);
        } catch (SharedMediaException ex) {
            throw mapMediaException(ex);
        }
    }

    public SharedMediaFacade.Content openStagedReviewMedia(UUID mediaId, CurrentAccountActor actor) {
        String actorId = requireMemberActorId(actor);
        if (mediaId == null) {
            throw ReviewManagementException.badRequest("REVIEW_INPUT_INVALID", "Mã ảnh không hợp lệ.");
        }
        try {
            return sharedMediaFacade.open(OWNER_MODULE, STAGING_REF_PREFIX + actorId, mediaId);
        } catch (SharedMediaException ex) {
            throw mapMediaException(ex);
        }
    }

    private static String requireMemberActorId(CurrentAccountActor actor) {
        if (actor == null) {
            throw ReviewManagementException.unauthorized("REVIEW_NOT_AUTHORIZED",
                    "Yêu cầu đăng nhập tài khoản hội viên để tải ảnh đánh giá.");
        }
        if (actor.role() != ActorRole.MEMBER) {
            throw ReviewManagementException.forbidden("REVIEW_NOT_AUTHORIZED",
                    "Chỉ Member mới được tải ảnh đánh giá.");
        }
        return String.valueOf(actor.accountId());
    }

    public static UUID extractMediaId(String url) {
        if (url == null) return null;
        Matcher matcher = MEDIA_URL_PATTERN.matcher(url.trim());
        if (!matcher.matches()) return null;
        try {
            return UUID.fromString(matcher.group(1));
        } catch (IllegalArgumentException ex) {
            return null;
        }
    }

    private static Set<UUID> extractMediaIds(List<String> urls) {
        if (urls == null) return Set.of();
        Set<UUID> ids = new LinkedHashSet<>();
        for (String url : urls) {
            UUID id = extractMediaId(url);
            if (id != null) ids.add(id);
        }
        return ids;
    }

    private static ReviewManagementException mapMediaException(SharedMediaException ex) {
        return switch (ex.reason()) {
            case DEPENDENCY_UNAVAILABLE -> ReviewManagementException.serviceUnavailable(
                    "REVIEW_IMAGE_STORAGE_UNAVAILABLE",
                    "Dịch vụ lưu trữ ảnh đánh giá tạm thời không khả dụng. Vui lòng thử lại sau.");
            case MEDIA_TOO_LARGE -> new ReviewManagementException(
                    "IMAGES_TOO_LARGE",
                    "Dung lượng ảnh vượt quá giới hạn cho phép.",
                    HttpStatus.PAYLOAD_TOO_LARGE);
            case INVALID_MEDIA -> ReviewManagementException.badRequest(
                    "REVIEW_IMAGE_INVALID",
                    "Định dạng ảnh không hợp lệ (chỉ hỗ trợ JPEG, PNG, WebP).");
            case IDEMPOTENCY_CONFLICT -> ReviewManagementException.conflict(
                    "REVIEW_MEDIA_IDEMPOTENCY_CONFLICT",
                    "Khóa Idempotency-Key đã được dùng cho một tệp ảnh khác.");
            case NOT_FOUND -> ReviewManagementException.notFound(
                    "REVIEW_MEDIA_NOT_FOUND",
                    "Không tìm thấy ảnh đánh giá hoặc ảnh không thuộc quyền sở hữu của bạn.");
        };
    }
}
