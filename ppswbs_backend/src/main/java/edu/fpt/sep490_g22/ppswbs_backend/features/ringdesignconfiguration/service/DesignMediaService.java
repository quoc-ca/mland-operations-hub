package edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.SharedMediaException;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.SharedMediaFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.dao.RingDesignRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.domain.RingDesign;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.domain.RingDesignOwnerType;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.dto.CustomEngravingImageDto;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.dto.DesignMediaUploadResponse;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.dto.SaveDesignVersionRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Cloudinary-backed Member 2D/3D design media storage via {@link SharedMediaFacade}
 * (Feature-012 / Feature-004 policy sync).
 */
@Service
@RequiredArgsConstructor
public class DesignMediaService {

    public static final String OWNER_MODULE = "ringdesignconfiguration";
    private static final String STAGING_REF_PREFIX = "design-staging:";
    private static final String DESIGN_REF_PREFIX = "design:";
    private static final Pattern MEDIA_URL_PATTERN = Pattern.compile(
            "^/api/v1/workshop-designs/media/([0-9a-fA-F-]{36})$");

    private final SharedMediaFacade sharedMediaFacade;
    private final RingDesignRepository designRepository;
    private final TransactionTemplate transactionTemplate;

    public DesignMediaUploadResponse uploadDesignMedia(
            CurrentAccountActor actor,
            UUID commandId,
            String contentType,
            byte[] bytes) {
        if (actor == null) {
            throw RingDesignException.unauthorized("DESIGN_NOT_AUTHORIZED",
                    "Yêu cầu đăng nhập tài khoản hội viên để tải ảnh thiết kế.");
        }
        if (actor.role() != ActorRole.MEMBER) {
            throw RingDesignException.forbidden("DESIGN_ACCESS_DENIED",
                    "Chỉ Member mới được tải ảnh thiết kế.");
        }
        if (commandId == null) {
            throw RingDesignException.badRequest("DESIGN_INPUT_INVALID",
                    "Idempotency-Key phải là UUID hợp lệ.");
        }
        if (bytes == null || bytes.length == 0) {
            throw RingDesignException.badRequest("DESIGN_MEDIA_INVALID",
                    "Tệp ảnh thiết kế không được để trống.");
        }
        String actorId = String.valueOf(actor.accountId());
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
        return new DesignMediaUploadResponse(
                uploaded.mediaId(),
                "/api/v1/workshop-designs/media/" + uploaded.mediaId(),
                uploaded.contentType(),
                uploaded.byteCount());
    }

    public void attachDesignMedia(String actorId, String designReference, SaveDesignVersionRequest request) {
        if (request == null) return;
        Set<UUID> mediaIds = new LinkedHashSet<>();
        collectIfValidOrRejectBase64(request.getPreviewImageUrl(), mediaIds);
        if (request.getEngraving() != null && request.getEngraving().getCustomImages() != null) {
            for (CustomEngravingImageDto img : request.getEngraving().getCustomImages()) {
                collectIfValidOrRejectBase64(img.getImageUrl(), mediaIds);
                collectIfValidOrRejectBase64(img.getPreviewDataUrl(), mediaIds);
                collectIfValidOrRejectBase64(img.getImageReference(), mediaIds);
                collectIfValidOrRejectBase64(img.getProcessedPreviewReference(), mediaIds);
            }
        }
        String ownerRef = DESIGN_REF_PREFIX + designReference;
        for (UUID mediaId : mediaIds) {
            try {
                sharedMediaFacade.attachOwned(actorId, OWNER_MODULE, ownerRef, mediaId);
            } catch (SharedMediaException ex) {
                throw mapMediaException(ex);
            }
        }
    }

    public SharedMediaFacade.Content openDesignMedia(UUID mediaId, CurrentAccountActor actor) {
        if (actor == null) {
            throw RingDesignException.unauthorized("DESIGN_NOT_AUTHORIZED",
                    "Yêu cầu đăng nhập để xem ảnh thiết kế.");
        }
        if (mediaId == null) {
            throw RingDesignException.badRequest("DESIGN_INPUT_INVALID", "Mã ảnh thiết kế không hợp lệ.");
        }
        if (actor.role() == ActorRole.MEMBER) {
            String actorId = String.valueOf(actor.accountId());
            try {
                return sharedMediaFacade.open(OWNER_MODULE, STAGING_REF_PREFIX + actorId, mediaId);
            } catch (SharedMediaException ex) {
                if (ex.reason() == SharedMediaException.Reason.DEPENDENCY_UNAVAILABLE) {
                    throw mapMediaException(ex);
                }
            }
        } else if (actor.role() != ActorRole.STAFF && actor.role() != ActorRole.MANAGER) {
            throw RingDesignException.accessDenied("Bạn không có quyền truy cập ảnh thiết kế này.");
        }

        List<String> refs = designRepository.findDesignReferencesReferencingMedia(mediaId.toString());
        for (String ref : refs) {
            RingDesign latest = designRepository.findLatestByDesignReference(ref).orElse(null);
            if (latest == null) continue;
            if (actor.role() == ActorRole.MEMBER) {
                boolean isOwner = latest.getOwnerType() == RingDesignOwnerType.MEMBER
                        && String.valueOf(actor.accountId()).equals(latest.getOwnerReference());
                if (!isOwner) continue;
            }
            try {
                return sharedMediaFacade.open(OWNER_MODULE, DESIGN_REF_PREFIX + ref, mediaId);
            } catch (SharedMediaException ex) {
                if (ex.reason() == SharedMediaException.Reason.DEPENDENCY_UNAVAILABLE) {
                    throw mapMediaException(ex);
                }
            }
        }

        if (!refs.isEmpty() && actor.role() == ActorRole.MEMBER) {
            throw RingDesignException.accessDenied("Bạn không có quyền truy cập ảnh thiết kế này.");
        }
        throw RingDesignException.notFound("Không tìm thấy ảnh thiết kế.");
    }

    private static void collectIfValidOrRejectBase64(String raw, Set<UUID> out) {
        if (raw == null || raw.isBlank()) return;
        String trimmed = raw.trim();
        if (trimmed.startsWith("data:image/")) {
            throw RingDesignException.badRequest("DESIGN_MEDIA_BASE64_NOT_ALLOWED",
                    "Ảnh thiết kế và ảnh khắc laser phải được tải lên Cloudinary qua /api/v1/workshop-designs/media trước khi lưu.");
        }
        UUID mediaId = extractMediaId(trimmed);
        if (mediaId != null) {
            out.add(mediaId);
        }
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

    private static RingDesignException mapMediaException(SharedMediaException ex) {
        return switch (ex.reason()) {
            case DEPENDENCY_UNAVAILABLE -> new RingDesignException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "DESIGN_IMAGE_STORAGE_UNAVAILABLE",
                    "Dịch vụ lưu trữ ảnh thiết kế tạm thời không khả dụng. Vui lòng thử lại sau.");
            case MEDIA_TOO_LARGE -> new RingDesignException(
                    HttpStatus.PAYLOAD_TOO_LARGE,
                    "DESIGN_MEDIA_TOO_LARGE",
                    "Dung lượng ảnh vượt quá giới hạn cho phép.");
            case INVALID_MEDIA -> RingDesignException.badRequest(
                    "DESIGN_MEDIA_INVALID",
                    "Định dạng ảnh không hợp lệ (chỉ hỗ trợ JPEG, PNG, WebP).");
            case IDEMPOTENCY_CONFLICT -> RingDesignException.conflict(
                    "DESIGN_MEDIA_IDEMPOTENCY_CONFLICT",
                    "Khóa Idempotency-Key đã được dùng cho một tệp ảnh khác.");
            case NOT_FOUND -> RingDesignException.notFound(
                    "Không tìm thấy ảnh thiết kế hoặc ảnh không thuộc quyền sở hữu của bạn.");
        };
    }
}
