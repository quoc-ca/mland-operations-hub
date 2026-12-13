package edu.fpt.sep490_g22.ppswbs_backend.features.consultationchat.application;

import edu.fpt.sep490_g22.ppswbs_backend.features.consultationchat.application.dto.ConsultationMediaUploadResponse;
import edu.fpt.sep490_g22.ppswbs_backend.features.consultationchat.domain.AccountActorPort;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.SharedMediaException;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.SharedMediaFacade;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Cloudinary-backed consultation chat image storage via {@link SharedMediaFacade}
 * (Feature-013 / Feature-004 policy sync).
 */
@Service
@RequiredArgsConstructor
public class ConsultationMediaService {

    public static final String OWNER_MODULE = "consultationchat";
    public static final int MAX_IMAGES_PER_MESSAGE = 3;
    public static final long MAX_TOTAL_BYTES_PER_MESSAGE = 10L * 1024 * 1024;
    private static final String CONV_REF_PREFIX = "conv:";
    private static final String STAGING_REF_PREFIX = "conv-staging:";
    private static final Pattern MEDIA_URL_PATTERN = Pattern.compile(
            "^/api/v1/consultations/([^/]+)/media/([0-9a-fA-F-]{36})$");

    private final SharedMediaFacade sharedMediaFacade;
    private final TransactionTemplate transactionTemplate;

    public ConsultationMediaUploadResponse uploadChatMedia(
            String conversationReference,
            AccountActorPort.CallerActor caller,
            UUID commandId,
            String contentType,
            byte[] bytes) {
        if (commandId == null) {
            throw ConsultationException.badRequest("CHAT_MEDIA_INVALID", "Idempotency-Key phải là UUID hợp lệ.");
        }
        if (bytes == null || bytes.length == 0) {
            throw ConsultationException.badRequest("CHAT_MEDIA_INVALID", "Tệp ảnh không được để trống.");
        }
        String actorId = String.valueOf(caller.accountId());
        SharedMediaFacade.UploadResult uploaded;
        try {
            uploaded = sharedMediaFacade.upload(actorId, commandId, contentType, bytes);
        } catch (SharedMediaException ex) {
            throw mapMediaException(ex);
        }
        String stagingRef = STAGING_REF_PREFIX + conversationReference + ":" + actorId;
        transactionTemplate.executeWithoutResult(status -> {
            try {
                sharedMediaFacade.attachOwned(actorId, OWNER_MODULE, stagingRef, uploaded.mediaId());
            } catch (SharedMediaException ex) {
                throw mapMediaException(ex);
            }
        });
        return new ConsultationMediaUploadResponse(
                uploaded.mediaId(),
                "/api/v1/consultations/" + conversationReference + "/media/" + uploaded.mediaId(),
                uploaded.contentType(),
                uploaded.byteCount());
    }

    public List<String> attachMessageImages(
            String conversationReference,
            String actorId,
            List<String> requestedUrls) {
        if (requestedUrls == null || requestedUrls.isEmpty()) {
            return List.of();
        }
        if (requestedUrls.size() > MAX_IMAGES_PER_MESSAGE) {
            throw ConsultationException.badRequest("CHAT_MEDIA_LIMIT_EXCEEDED",
                    "Mỗi tin nhắn chỉ được đính kèm tối đa 3 ảnh.");
        }
        List<String> normalized = new ArrayList<>();
        Set<UUID> mediaIds = new LinkedHashSet<>();
        long totalBytes = 0L;
        for (String raw : requestedUrls) {
            if (raw == null || raw.isBlank()) continue;
            String trimmed = raw.trim();
            if (trimmed.startsWith("data:image/")) {
                throw ConsultationException.badRequest("CHAT_IMAGE_BASE64_NOT_ALLOWED",
                        "Ảnh tin nhắn phải được tải lên Cloudinary qua /api/v1/consultations/{ref}/media trước khi gửi.");
            }
            Matcher matcher = MEDIA_URL_PATTERN.matcher(trimmed);
            if (!matcher.matches() || !conversationReference.equals(matcher.group(1))) {
                throw ConsultationException.badRequest("CHAT_MEDIA_INVALID",
                        "Tham chiếu ảnh tin nhắn không hợp lệ.");
            }
            UUID mediaId = UUID.fromString(matcher.group(2));
            if (mediaIds.add(mediaId)) {
                totalBytes += sharedMediaFacade.findByteCount(mediaId).orElse(0L);
            }
            normalized.add("/api/v1/consultations/" + conversationReference + "/media/" + mediaId);
        }
        if (mediaIds.size() > MAX_IMAGES_PER_MESSAGE) {
            throw ConsultationException.badRequest("CHAT_MEDIA_LIMIT_EXCEEDED",
                    "Mỗi tin nhắn chỉ được đính kèm tối đa 3 ảnh.");
        }
        if (totalBytes > MAX_TOTAL_BYTES_PER_MESSAGE) {
            throw ConsultationException.badRequest("CHAT_MEDIA_TOO_LARGE",
                    "Tổng dung lượng ảnh đính kèm trong một tin nhắn không được vượt quá 10 MB.");
        }
        String ownerRef = CONV_REF_PREFIX + conversationReference;
        for (UUID mediaId : mediaIds) {
            try {
                sharedMediaFacade.attachOwned(actorId, OWNER_MODULE, ownerRef, mediaId);
            } catch (SharedMediaException ex) {
                throw mapMediaException(ex);
            }
        }
        return normalized;
    }

    public SharedMediaFacade.Content openChatMedia(
            String conversationReference,
            UUID mediaId,
            AccountActorPort.CallerActor caller) {
        if (mediaId == null) {
            throw ConsultationException.badRequest("CHAT_MEDIA_INVALID", "Mã ảnh không hợp lệ.");
        }
        try {
            return sharedMediaFacade.open(OWNER_MODULE, CONV_REF_PREFIX + conversationReference, mediaId);
        } catch (SharedMediaException ex) {
            if (ex.reason() == SharedMediaException.Reason.DEPENDENCY_UNAVAILABLE) {
                throw mapMediaException(ex);
            }
        }
        String stagingRef = STAGING_REF_PREFIX + conversationReference + ":" + caller.accountId();
        try {
            return sharedMediaFacade.open(OWNER_MODULE, stagingRef, mediaId);
        } catch (SharedMediaException ex) {
            throw mapMediaException(ex);
        }
    }

    private static ConsultationException mapMediaException(SharedMediaException ex) {
        return switch (ex.reason()) {
            case DEPENDENCY_UNAVAILABLE -> ConsultationException.unavailable(
                    "CHAT_IMAGE_STORAGE_UNAVAILABLE",
                    "Dịch vụ lưu trữ ảnh trò chuyện tạm thời không khả dụng. Vui lòng thử lại sau.");
            case MEDIA_TOO_LARGE -> ConsultationException.badRequest(
                    "CHAT_MEDIA_TOO_LARGE",
                    "Dung lượng ảnh vượt quá giới hạn cho phép.");
            case INVALID_MEDIA -> ConsultationException.badRequest(
                    "CHAT_MEDIA_INVALID",
                    "Định dạng ảnh không hợp lệ (chỉ hỗ trợ JPEG, PNG, WebP).");
            case IDEMPOTENCY_CONFLICT -> ConsultationException.conflict(
                    "CHAT_MEDIA_IDEMPOTENCY_CONFLICT",
                    "Khóa Idempotency-Key đã được dùng cho một tệp ảnh khác.");
            case NOT_FOUND -> ConsultationException.notFound(
                    "CHAT_MEDIA_NOT_FOUND",
                    "Không tìm thấy ảnh trò chuyện.");
        };
    }
}
