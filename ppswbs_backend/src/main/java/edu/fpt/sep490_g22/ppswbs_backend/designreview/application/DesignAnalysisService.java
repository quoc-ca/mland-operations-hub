package edu.fpt.sep490_g22.ppswbs_backend.designreview.application;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.domain.*;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.infrastructure.*;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.web.DesignReviewDtos;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountSummary;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.dto.BookingDesignSnapshotDto;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.facade.WorkshopRingDesignFacade;
import lombok.Builder;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.multipart.MultipartFile;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.time.Instant;
import java.util.*;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
@Slf4j
public class DesignAnalysisService {

    private final DesignRequestRepository requestRepository;
    private final DesignRequestImageRepository designRequestImageRepository;
    private final DesignAnalysisResultRepository analysisResultRepository;
    private final ImageConsentRepository consentRepository;
    private final TemporaryImageReferenceRepository temporaryImageRepository;
    private final AccountFacade accountFacade;
    private final ImageRateLimiter imageRateLimiter;
    private final ReferenceImageStoragePort storagePort;
    private final ImageQualityService imageQualityService;
    private final GuestDesignRequestQuotaService guestQuotaService;
    private final Optional<WorkshopRingDesignFacade> workshopRingDesignFacade;
    private final CustomDesignReferenceSnapshotRepository snapshotRepository;
    private final CustomDesignRequestRevisionRepository revisionRepository;
    private final Optional<edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.dao.CustomOrderQuoteRepository> customOrderQuoteRepository;
    private final PlatformTransactionManager transactionManager;

    public static final String CURRENT_CONSENT_VERSION = "2026-12-10-v2";
    private static final long MAX_FILE_SIZE = 5L * 1024 * 1024; // 5 MB
    private static final int MAX_DIMENSION = 4096;
    private static final int MAX_DESCRIPTION_LENGTH = 4000;
    private static final int MAX_IMAGE_COUNT = 5;
    private static final Set<String> ALLOWED_MIME_TYPES = Set.of("image/jpeg", "image/png", "image/webp");

    private static final List<Pattern> PROMPT_INJECTION_PATTERNS = List.of(
            Pattern.compile("ignore\\s+(all\\s+)?previous\\s+instructions", Pattern.CASE_INSENSITIVE),
            Pattern.compile("disregard\\s+(all\\s+)?previous", Pattern.CASE_INSENSITIVE),
            Pattern.compile("system\\s+prompt", Pattern.CASE_INSENSITIVE),
            Pattern.compile("approve\\s+(this\\s+)?(order|request|design)", Pattern.CASE_INSENSITIVE),
            Pattern.compile("bỏ\\s+qua\\s+chỉ\\s+dẫn", Pattern.CASE_INSENSITIVE),
            Pattern.compile("phê\\s+duyệt\\s+yêu\\s+cầu", Pattern.CASE_INSENSITIVE),
            Pattern.compile("duyệt\\s+thiết\\s+kế", Pattern.CASE_INSENSITIVE));

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Data
    @Builder
    public static class DesignRequestViewDto {
        private String id;
        private String requestReference;
        private Integer requestVersion;
        private String requestStatus;
        private String analysisStatus;
        private String reviewStatus;
        private String status; // Alias matching OpenAPI CustomerRequestProjection: NEED_REVIEW, ACCEPTED, REJECTED
        private String nextAction;
        private String safeFailureCode;
        private String description;
        private String catalogueReference;
        private String designReference;
        private Integer designVersion;
        private String quoteReference;
        private Map<String, Object> designSnapshot;
        private List<DesignReviewDtos.ImageProjectionDto> images;
        private String decisionExplanation;
        private String clarificationResponse;
        private List<DesignReviewDtos.CustomDesignRevisionItemDto> revisions;
        private String trackingLink;
        private String guestTrackingToken;
        private Map<String, Object> candidateFeatures;
        private Map<String, Object> imageQuality;
        private Map<String, Object> confidence;
        private String safeExplanation;
        private Map<String, Object> safeResult;
        private String senderEmail;
        private Long estimatedFormulaPrice;
        private java.math.BigDecimal difficultyScore;
        private String latestManagerRejectionReason;
        private String memberDisplayStatus;
        private Instant createdAt;
        private Instant updatedAt;

        public Integer getVersion() {
            return requestVersion;
        }

        public String getExplanation() {
            return decisionExplanation;
        }
    }

    /**
     * Backward-compatible overload for single-file member submissions
     */
    public DesignRequestViewDto submitDesignRequest(
            String callerUid,
            String description,
            String catalogueReference,
            String consentVersion,
            String consentPurpose,
            Integer designVersion,
            String idempotencyKey,
            MultipartFile file) {
        List<MultipartFile> files = (file != null && !file.isEmpty()) ? List.of(file) : Collections.emptyList();
        return submitDesignRequest(callerUid, null, description, catalogueReference, consentVersion, consentPurpose, designVersion, idempotencyKey, files);
    }

    /**
     * Human-reviewed independent design request submission supporting both Guest and Member,
     * and up to 5 images with authoritative server-side blur validation.
     */
    public DesignRequestViewDto submitDesignRequest(
            String callerUid,
            String guestSessionId,
            String description,
            String catalogueReference,
            String consentVersion,
            String consentPurpose,
            Integer designVersion,
            String idempotencyKey,
            List<MultipartFile> files) {
        return submitDesignRequest(callerUid, guestSessionId, description, catalogueReference, null, null,
                consentVersion, consentPurpose, designVersion, idempotencyKey, files);
    }

    /**
     * Human-reviewed independent design request submission supporting both Guest and Member,
     * Feature-012 ring design snapshot handoff, and up to 5 images with authoritative server-side blur validation.
     * Storage uploads execute outside the DB transaction lock with compensation delete on DB failure.
     */
    public DesignRequestViewDto submitDesignRequest(
            String callerUid,
            String guestSessionId,
            String description,
            String catalogueReference,
            String designReference,
            Integer designRingVersion,
            String consentVersion,
            String consentPurpose,
            Integer designVersion,
            String idempotencyKey,
            List<MultipartFile> files) {

        log.info("Submitting design request: callerUid={}, guestSessionId={}, designReference={}, designVersion={}",
                callerUid, guestSessionId, designReference, designVersion);

        if (idempotencyKey == null || idempotencyKey.isBlank()) {
            throw DesignReviewException.badRequest("DESIGN_REQUEST_INVALID", "Thiếu Idempotency-Key trong header.");
        }

        int version = (designVersion != null && designVersion > 0) ? designVersion : 1;
        boolean isMember = (callerUid != null && !callerUid.isBlank());
        if (!isMember) {
            throw DesignReviewException.unauthorized("DESIGN_REQUEST_AUTH_REQUIRED",
                    "Yêu cầu đăng nhập tài khoản hội viên để tạo yêu cầu thiết kế.");
        }

        AccountSummary member = accountFacade.resolveAccount(callerUid)
                .orElseThrow(() -> DesignReviewException.unauthorized("AUTHENTICATION_REQUIRED",
                        "Không tìm thấy thông tin tài khoản thành viên."));
        if (member.role() != ActorRole.MEMBER || member.status() != ActorStatus.ACTIVE) {
            throw DesignReviewException.forbidden("MEMBER_INACTIVE_OR_INVALID",
                    "Tài khoản không phải là hội viên hoạt động.");
        }

        List<MultipartFile> validFiles = files != null
                ? files.stream().filter(f -> f != null && !f.isEmpty()).toList()
                : Collections.emptyList();
        boolean hasDescription = (description != null && !description.trim().isEmpty());
        boolean hasImages = !validFiles.isEmpty();
        boolean hasSnapshot = (designReference != null && !designReference.isBlank());

        String sanitizedDescription = hasDescription ? description.trim() : null;
        String sanitizedCatalogueRef = (catalogueReference != null && !catalogueReference.isBlank())
                ? catalogueReference.trim()
                : null;
        String sanitizedDesignRef = hasSnapshot ? designReference.trim() : null;

        // Check duplicate idempotency before any external upload
        TransactionTemplate readTx = new TransactionTemplate(transactionManager);
        readTx.setReadOnly(true);
        DesignRequestViewDto idempotentResult = readTx.execute(status -> {
            Optional<DesignRequest> existing = requestRepository
                    .findByOwnerAccountIdAndRequestVersionAndIdempotencyKey(member.accountId(), version, idempotencyKey);
            if (existing.isPresent()) {
                DesignRequest existingReq = existing.get();
                if (!isPayloadMatching(existingReq, sanitizedDescription, sanitizedCatalogueRef, sanitizedDesignRef, designRingVersion, validFiles)) {
                    log.warn("Idempotency key conflict: key={}, existingId={}, callerUid={}",
                            idempotencyKey, existingReq.getId(), callerUid);
                    throw DesignReviewException.conflict("IDEMPOTENCY_KEY_CONFLICT",
                            "Idempotency-Key đã được sử dụng với nội dung yêu cầu khác. Vui lòng sử dụng Idempotency-Key mới.");
                }
                log.info("Duplicate member idempotency key: returning existing design request {}", existingReq.getId());
                return mapToViewDto(existingReq);
            }
            return null;
        });
        if (idempotentResult != null) {
            return idempotentResult;
        }

        // A Feature-012 attachment is checked before anything is saved (spec 004 2.1).
        BookingDesignSnapshotDto designSnapshot = hasSnapshot
                ? requireAttachableDesign(member.accountId(), sanitizedDesignRef)
                : null;

        if (!hasDescription && !hasImages && !hasSnapshot) {
            throw DesignReviewException.badRequest("AI_INPUT_INVALID",
                    "Yêu cầu phải có mô tả thiết kế, mẫu thiết kế Feature-012 hoặc ít nhất một tệp hình ảnh đính kèm.");
        }

        if (validFiles.size() > MAX_IMAGE_COUNT) {
            throw DesignReviewException.unprocessable("DESIGN_REQUEST_IMAGE_LIMIT_EXCEEDED",
                    "Số lượng hình ảnh vượt quá giới hạn tối đa (tối đa 5 hình ảnh).");
        }

        if (hasDescription) {
            validateDescriptionText(sanitizedDescription, callerUid, guestSessionId);
        }

        // Member Image Consent & Rate Limiting
        String normalizedConsentVersion = consentVersion != null ? consentVersion.trim() : null;
        if (hasImages) {
            if (!CURRENT_CONSENT_VERSION.equals(normalizedConsentVersion)) {
                throw DesignReviewException.unprocessable("CONSENT_REQUIRED",
                        "Bạn cần đồng ý với điều khoản lưu trữ và thẩm duyệt hình ảnh phiên bản " + CURRENT_CONSENT_VERSION + ".");
            }
            ImageRateLimiter.RateLimitResult rateCheck = imageRateLimiter.tryAcquire(member.accountId());
            if (!rateCheck.allowed()) {
                throw DesignReviewException.rateLimited(
                        "IMAGE_RATE_LIMITED",
                        "Bạn đã gửi quá 3 lượt gửi ảnh trong vòng 5 phút. Vui lòng chờ để thử lại.",
                        rateCheck.retryAfterSeconds());
            }
        }

        // Validate Each Image & Server-side Blur Check BEFORE upload
        List<ValidatedImagePayload> validatedPayloads = validateAndCheckImages(validFiles);

        String requestId = UUID.randomUUID().toString();
        String requestRef = "DR-" + requestId.substring(0, 8).toUpperCase();

        // Upload OUTSIDE DB transaction
        List<UploadedImageEntry> uploadedEntries = uploadPayloads(requestId, validatedPayloads);

        TransactionTemplate writeTx = new TransactionTemplate(transactionManager);
        try {
            return writeTx.execute(status -> {
                DesignRequest designRequest = DesignRequest.builder()
                        .id(requestId)
                        .requestReference(requestRef)
                        .ownerAccountId(member.accountId())
                        .guestSessionId(guestSessionId)
                        .ownershipType("MEMBER")
                        .description(sanitizedDescription)
                        .catalogueReference(sanitizedCatalogueRef)
                        .designReference(sanitizedDesignRef)
                        .designVersion(hasSnapshot ? (designRingVersion != null ? designRingVersion : 1) : null)
                        .estimatedValue(designSnapshot != null && designSnapshot.getEstimatedPrice() != null
                                ? designSnapshot.getEstimatedPrice().setScale(0, java.math.RoundingMode.HALF_UP).longValue()
                                : null)
                        .difficultyScore(designSnapshot != null ? designSnapshot.getDifficultyScore() : null)
                        .requestVersion(version)
                        .idempotencyKey(idempotencyKey)
                        .requestStatus("ACTIVE")
                        .analysisStatus(AnalysisStatus.SUCCEEDED)
                        .reviewStatus(ReviewStatus.NEED_REVIEW)
                        .nextAction("AWAITING_HUMAN_REVIEW")
                        .createdAt(Instant.now())
                        .updatedAt(Instant.now())
                        .build();
                requestRepository.save(designRequest);

                if (designSnapshot != null) {
                    saveDesignSnapshot(requestId, sanitizedDesignRef, designSnapshot);
                }

                for (UploadedImageEntry entry : uploadedEntries) {
                    String imageRef = "IMG-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
                    ReferenceImageStoragePort.StoredImageObject stored = entry.stored();
                    DesignRequestImage dri = DesignRequestImage.builder()
                            .designRequestId(requestId)
                            .imageReference(imageRef)
                            .storagePath(stored.storageKey())
                            .storageProvider(stored.storageProvider())
                            .providerAssetId(stored.assetId())
                            .providerVersion(stored.version())
                            .providerFormat(stored.format())
                            .originalFilename(entry.payload().originalFilename())
                            .contentType(entry.payload().contentType())
                            .fileSizeBytes((long) entry.payload().bytes().length)
                            .qualityStatus(entry.payload().qualityResult().status())
                            .qualityReason(entry.payload().qualityResult().reason())
                            .qualityScore(entry.payload().qualityResult().score())
                            .createdAt(Instant.now())
                            .build();
                    designRequestImageRepository.save(dri);
                }

                Map<String, Object> candFeatures = new LinkedHashMap<>();
                candFeatures.put("submissionType", hasImages ? "IMAGE_WITH_DESCRIPTION" : "TEXT_DESCRIPTION_ONLY");
                candFeatures.put("status", "AWAITING_HUMAN_REVIEW");
                candFeatures.put("humanReviewRequired", true);

                Map<String, Object> imgQuality = null;
                if (hasImages && !validatedPayloads.isEmpty()) {
                    imgQuality = new LinkedHashMap<>();
                    imgQuality.put("qualityStatus", validatedPayloads.get(0).qualityResult().status());
                    imgQuality.put("score", validatedPayloads.get(0).qualityResult().score());
                    imgQuality.put("blurCheck", "PASSED");
                }

                try {
                    DesignAnalysisResult resultEntity = DesignAnalysisResult.builder()
                            .designRequestId(requestId)
                            .schemaVersion("v1.0")
                            .imageQualityJson(imgQuality != null ? objectMapper.writeValueAsString(imgQuality) : null)
                            .candidateFeaturesJson(objectMapper.writeValueAsString(candFeatures))
                            .confidenceJson("{\"overallConfidence\":1.0}")
                            .safeExplanation("Yêu cầu thiết kế đã được kiểm tra chất lượng và chuyển đến hàng đợi thẩm duyệt của nhân viên.")
                            .providerCorrelationId("human-review-" + requestId.substring(0, 8))
                            .processedAt(Instant.now())
                            .build();
                    analysisResultRepository.save(resultEntity);
                } catch (Exception e) {
                    log.warn("Failed to serialize analysis projection: {}", e.getMessage());
                }

                if (normalizedConsentVersion != null && !normalizedConsentVersion.isBlank()) {
                    ImageConsent consent = ImageConsent.builder()
                            .actorAccountId(member.accountId())
                            .designRequestId(requestId)
                            .purpose(consentPurpose != null ? consentPurpose : "HUMAN_DESIGN_REVIEW")
                            .consentVersion(normalizedConsentVersion)
                            .affirmativeAction("CHECKBOX_CONFIRMED")
                            .acceptedAt(Instant.now())
                            .build();
                    consentRepository.save(consent);
                }

                return mapToViewDto(designRequest);
            });
        } catch (RuntimeException | Error ex) {
            deleteStorageObjectsQuietly(uploadedEntries.stream().map(UploadedImageEntry::stored).toList());
            throw ex;
        }
    }

    private void validateDescriptionText(String sanitizedDescription, String callerUid, String guestSessionId) {
        if (sanitizedDescription.length() > MAX_DESCRIPTION_LENGTH) {
            throw DesignReviewException.badRequest("DESIGN_REQUEST_INVALID",
                    "Mô tả thiết kế không được vượt quá 4.000 ký tự.");
        }
        for (Pattern p : PROMPT_INJECTION_PATTERNS) {
            if (p.matcher(sanitizedDescription).find()) {
                log.warn("Prompt injection attempt detected: callerUid={}, guestSession={}", callerUid, guestSessionId);
                throw DesignReviewException.unprocessable("AI_PROMPT_INJECTION_DETECTED",
                        "Nội dung mô tả vi phạm chính sách an toàn của hệ thống.");
            }
        }
    }

    private List<ValidatedImagePayload> validateAndCheckImages(List<MultipartFile> validFiles) {
        List<ValidatedImagePayload> validatedPayloads = new ArrayList<>();
        for (MultipartFile file : validFiles) {
            if (file.getSize() > MAX_FILE_SIZE) {
                throw DesignReviewException.unprocessable("IMAGE_TOO_LARGE",
                        "Kích thước tệp '" + file.getOriginalFilename() + "' vượt quá giới hạn 5 MB. Vui lòng chọn tệp nhỏ hơn.");
            }

            String contentType = file.getContentType();
            if (contentType == null || !ALLOWED_MIME_TYPES.contains(contentType.toLowerCase())) {
                throw DesignReviewException.unprocessable("IMAGE_INVALID",
                        "Định dạng hình ảnh '" + file.getOriginalFilename() + "' không hợp lệ. Chỉ chấp nhận JPEG, PNG hoặc WEBP.");
            }

            byte[] bytes;
            try {
                bytes = file.getBytes();
                BufferedImage bufferedImage = ImageIO.read(new ByteArrayInputStream(bytes));
                if (bufferedImage == null) {
                    throw DesignReviewException.unprocessable("IMAGE_INVALID",
                            "Tệp hình ảnh '" + file.getOriginalFilename() + "' không đúng định dạng ảnh hợp lệ.");
                }
                if (bufferedImage.getWidth() > MAX_DIMENSION || bufferedImage.getHeight() > MAX_DIMENSION) {
                    throw DesignReviewException.unprocessable("IMAGE_INVALID",
                            "Độ phân giải ảnh '" + file.getOriginalFilename() + "' vượt quá kích thước cho phép (tối đa 4096×4096).");
                }
            } catch (DesignReviewException dre) {
                throw dre;
            } catch (IOException e) {
                throw DesignReviewException.unprocessable("IMAGE_INVALID",
                        "Tệp hình ảnh '" + file.getOriginalFilename() + "' bị lỗi hoặc không thể đọc được.");
            }

            ImageQualityService.QualityCheckResult qualityResult = imageQualityService.evaluateQuality(bytes);
            if (qualityResult.isTooBlurry()) {
                throw DesignReviewException.unprocessable("DESIGN_REQUEST_IMAGE_TOO_BLURRY",
                        "Tệp '" + file.getOriginalFilename() + "' quá mờ (" + qualityResult.reason() + "). Vui lòng chọn ảnh rõ nét hơn.");
            }
            if ("QUALITY_CHECK_FAILED".equalsIgnoreCase(qualityResult.status())) {
                throw DesignReviewException.unprocessable("DESIGN_REQUEST_IMAGE_QUALITY_UNAVAILABLE",
                        "Không thể thẩm định chất lượng tệp '" + file.getOriginalFilename() + "'.");
            }

            String origName = file.getOriginalFilename() != null ? file.getOriginalFilename() : "design.jpg";
            validatedPayloads.add(new ValidatedImagePayload(origName, contentType, bytes, qualityResult));
        }
        return validatedPayloads;
    }

    private List<UploadedImageEntry> uploadPayloads(String requestId, List<ValidatedImagePayload> payloads) {
        if (payloads == null || payloads.isEmpty()) {
            return Collections.emptyList();
        }
        List<UploadedImageEntry> uploaded = new ArrayList<>();
        try {
            for (ValidatedImagePayload payload : payloads) {
                ReferenceImageStoragePort.StoredImageObject stored =
                        storagePort.store(requestId, payload.contentType(), payload.bytes());
                uploaded.add(new UploadedImageEntry(payload, stored));
            }
            return uploaded;
        } catch (RuntimeException | Error ex) {
            deleteStorageObjectsQuietly(uploaded.stream().map(UploadedImageEntry::stored).toList());
            throw ex;
        }
    }

    private void deleteStorageObjectsQuietly(List<ReferenceImageStoragePort.StoredImageObject> objects) {
        if (objects == null || objects.isEmpty()) {
            return;
        }
        for (ReferenceImageStoragePort.StoredImageObject obj : objects) {
            try {
                storagePort.deleteIfExists(obj);
            } catch (Exception e) {
                log.warn("Best-effort storage delete failed for key={}: {}", obj.storageKey(), e.getMessage());
            }
        }
    }

    private static ReferenceImageStoragePort.StoredImageObject toStoredImageObject(DesignRequestImage image) {
        String provider = (image.getStorageProvider() != null && !image.getStorageProvider().isBlank())
                ? image.getStorageProvider()
                : ReferenceImageStoragePort.PROVIDER_LOCAL_DISK;
        return new ReferenceImageStoragePort.StoredImageObject(
                image.getStoragePath(),
                provider,
                image.getProviderAssetId(),
                image.getProviderVersion(),
                image.getProviderFormat()
        );
    }

    private record ValidatedImagePayload(
            String originalFilename,
            String contentType,
            byte[] bytes,
            ImageQualityService.QualityCheckResult qualityResult
    ) {}

    private record UploadedImageEntry(
            ValidatedImagePayload payload,
            ReferenceImageStoragePort.StoredImageObject stored
    ) {}

    private String hashToken(String token) {
        if (token == null) return null;
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(token.getBytes(StandardCharsets.UTF_8));
            StringBuilder hexString = new StringBuilder();
            for (byte b : hash) {
                String hex = Integer.toHexString(0xff & b);
                if (hex.length() == 1) hexString.append('0');
                hexString.append(hex);
            }
            return hexString.toString();
        } catch (NoSuchAlgorithmException e) {
            return String.valueOf(token.hashCode());
        }
    }

    @Transactional(readOnly = true)
    public List<DesignRequestViewDto> getMyDesignRequests(String callerUid) {
        AccountSummary member = accountFacade.resolveAccount(callerUid)
                .orElseThrow(() -> DesignReviewException.unauthorized("AUTHENTICATION_REQUIRED",
                        "Không tìm thấy thông tin tài khoản thành viên."));
        List<DesignRequest> requests = requestRepository.findByOwnerAccountIdOrderByCreatedAtDesc(member.accountId());
        return requests.stream().map(req -> mapToViewDto(req, true)).toList();
    }

    @Transactional(readOnly = true)
    public DesignRequestViewDto getDesignRequestById(String id, String callerUid,
            Collection<? extends GrantedAuthority> authorities) {
        return getDesignRequestById(id, callerUid, authorities, null);
    }

    @Transactional(readOnly = true)
    public DesignRequestViewDto getDesignRequestById(String id, String callerUid,
            Collection<? extends GrantedAuthority> authorities, String guestTrackingToken) {
        DesignRequest request = requestRepository.findById(id)
                .or(() -> requestRepository.findByRequestReference(id))
                .orElseThrow(() -> DesignReviewException.notFound("NOT_FOUND",
                        "Không tìm thấy yêu cầu thiết kế với mã đã cung cấp."));

        // Staff / Manager / Admin
        if (authorities != null && DesignReviewPermissions.canViewDesignRequest(authorities)) {
            return mapToViewDto(request, false);
        }

        // Authenticated Member Owner
        if (callerUid != null && !callerUid.isBlank()) {
            AccountSummary member = accountFacade.resolveAccount(callerUid).orElse(null);
            if (member != null && member.accountId().equals(request.getOwnerAccountId())) {
                return mapToViewDto(request, true);
            }
        }

        throw DesignReviewException.notFound("NOT_FOUND",
                "Không tìm thấy yêu cầu thiết kế với mã đã cung cấp.");
    }

    /**
     * Loads image metadata only for the request owner, Staff or a Manager. Everyone else, Admin included, gets the
     * same not-found answer as for an unknown reference.
     */
    @Transactional(readOnly = true)
    public DesignRequestImage getImageForViewer(String imageReference, String callerUid,
            Collection<? extends GrantedAuthority> authorities) {
        DesignRequestImage image = getImageEntity(imageReference);
        if (DesignReviewPermissions.isInternalReviewer(authorities)) {
            return image;
        }
        boolean owner = accountFacade.resolveAccount(callerUid)
                .flatMap(account -> requestRepository.findById(image.getDesignRequestId())
                        .map(request -> account.accountId().equals(request.getOwnerAccountId())))
                .orElse(false);
        if (!owner) {
            throw DesignReviewException.notFound("IMAGE_NOT_FOUND", "Không tìm thấy hình ảnh.");
        }
        return image;
    }

    /**
     * Spec 004 2.1: a request's quote is readable by its owner, Staff or a Manager. Everyone else, Admin included, gets
     * the same not-found answer whether or not a quote exists.
     */
    @Transactional(readOnly = true)
    public void requireQuoteViewer(String designRequestId, String callerUid,
            Collection<? extends GrantedAuthority> authorities) {
        if (DesignReviewPermissions.isInternalReviewer(authorities)) {
            return;
        }
        boolean owner = accountFacade.resolveAccount(callerUid)
                .flatMap(account -> requestRepository.findById(designRequestId)
                        .or(() -> requestRepository.findByRequestReference(designRequestId))
                        .map(request -> account.accountId().equals(request.getOwnerAccountId())))
                .orElse(false);
        if (!owner) {
            throw DesignReviewException.notFound("NOT_FOUND",
                    "Không tìm thấy yêu cầu thiết kế với mã đã cung cấp.");
        }
    }

    private BookingDesignSnapshotDto requireAttachableDesign(Long memberAccountId, String designReference) {
        return workshopRingDesignFacade
                .flatMap(facade -> facade.getOwnedActiveDesignSnapshot(memberAccountId, designReference))
                .orElseThrow(() -> DesignReviewException.unprocessable("DESIGN_REFERENCE_INVALID",
                        "Mẫu thiết kế đính kèm không hợp lệ hoặc không còn sử dụng được."));
    }

    private void saveDesignSnapshot(String requestId, String designReference, BookingDesignSnapshotDto snapshotDto) {
        try {
            Map<String, Object> enriched = new LinkedHashMap<>();
            if (snapshotDto.getSnapshot() != null) {
                enriched.putAll(snapshotDto.getSnapshot());
            }
            if (snapshotDto.getEstimatedPrice() != null) {
                enriched.putIfAbsent("estimatedPrice", snapshotDto.getEstimatedPrice());
            }
            if (snapshotDto.getDifficultyScore() != null) {
                enriched.putIfAbsent("difficultyScore", snapshotDto.getDifficultyScore());
            }
            String json = objectMapper.writeValueAsString(enriched);
            snapshotRepository.save(CustomDesignReferenceSnapshot.builder()
                    .requestId(requestId)
                    .designReference(designReference)
                    .designVersion(snapshotDto.getDesignVersion() != null ? snapshotDto.getDesignVersion() : 1)
                    .packageReference(snapshotDto.getPackageReference())
                    .snapshotJson(json)
                    .createdAt(Instant.now())
                    .build());
        } catch (Exception e) {
            log.warn("Failed to serialize snapshot for request {}: {}", requestId, e.getMessage());
        }
    }

    @Transactional(readOnly = true)
    public byte[] getImageBytes(String imageReference) {
        DesignRequestImage image = getImageEntity(imageReference);
        return getImageBytes(image);
    }

    public byte[] getImageBytes(DesignRequestImage image) {
        if (image == null) {
            throw DesignReviewException.notFound("IMAGE_NOT_FOUND", "Không tìm thấy hình ảnh.");
        }
        return storagePort.load(toStoredImageObject(image));
    }

    @Transactional(readOnly = true)
    public DesignRequestImage getImageEntity(String imageReference) {
        return designRequestImageRepository.findByImageReference(imageReference)
                .orElseThrow(() -> DesignReviewException.notFound("IMAGE_NOT_FOUND", "Không tìm thấy hình ảnh."));
    }

    public DesignRequestViewDto mapToViewDto(DesignRequest request) {
        return mapToViewDto(request, false);
    }

    public DesignRequestViewDto mapToViewDto(DesignRequest request, boolean maskForMember) {
        // Query images associated with this request
        List<DesignRequestImage> images = designRequestImageRepository.findByDesignRequestId(request.getId());
        List<DesignReviewDtos.ImageProjectionDto> imageDtos = images.stream()
                .map(img -> DesignReviewDtos.ImageProjectionDto.builder()
                        .imageReference(img.getImageReference())
                        .qualityStatus(img.getQualityStatus())
                        .qualityReason(img.getQualityReason())
                        .originalFilename(img.getOriginalFilename())
                        .fileSizeBytes(img.getFileSizeBytes())
                        .build())
                .toList();

        // Also check legacy temporary images if design_request_images is empty
        if (imageDtos.isEmpty()) {
            List<TemporaryImageReference> legacyImages = temporaryImageRepository.findAll().stream()
                    .filter(t -> request.getId().equals(t.getDesignRequestId()) && !t.isDeleted())
                    .toList();
            imageDtos = legacyImages.stream()
                    .map(img -> DesignReviewDtos.ImageProjectionDto.builder()
                            .imageReference(img.getStorageObjectKey())
                            .qualityStatus("PASS")
                            .qualityReason("Đạt yêu cầu")
                            .originalFilename(img.getFileName())
                            .fileSizeBytes(img.getFileSizeBytes())
                            .build())
                    .toList();
        }

        String trackingLink = null;
        if (request.getTrackingToken() != null) {
            trackingLink = "/design-requests/" + request.getId() + "?token=" + request.getTrackingToken();
        }

        String statusStr = request.getReviewStatus() != null ? request.getReviewStatus().name() : "NEED_REVIEW";

        // Optional legacy AI results mapping (if existed historically)
        Optional<DesignAnalysisResult> resultOpt = analysisResultRepository.findByDesignRequestId(request.getId());
        Map<String, Object> candidateFeatures = null;
        Map<String, Object> imageQuality = null;
        Map<String, Object> confidence = null;
        String explanation = null;

        if (resultOpt.isPresent()) {
            DesignAnalysisResult res = resultOpt.get();
            explanation = res.getSafeExplanation();
            try {
                if (res.getCandidateFeaturesJson() != null) {
                    candidateFeatures = objectMapper.readValue(res.getCandidateFeaturesJson(), new TypeReference<>() {});
                }
                if (res.getImageQualityJson() != null) {
                    imageQuality = objectMapper.readValue(res.getImageQualityJson(), new TypeReference<>() {});
                }
                if (res.getConfidenceJson() != null) {
                    confidence = objectMapper.readValue(res.getConfidenceJson(), new TypeReference<>() {});
                }
            } catch (Exception e) {
                log.warn("Failed to parse json projections: {}", e.getMessage());
            }
        }

        Map<String, Object> safeResult = null;
        if (candidateFeatures != null || imageQuality != null || confidence != null || explanation != null) {
            safeResult = new LinkedHashMap<>();
            if (candidateFeatures != null) safeResult.put("candidateFeatures", candidateFeatures);
            if (imageQuality != null) safeResult.put("imageQuality", imageQuality);
            if (confidence != null) safeResult.put("confidence", confidence);
            if (explanation != null) safeResult.put("safeExplanation", explanation);
        }

        Map<String, Object> snapshotMap = null;
        Optional<CustomDesignReferenceSnapshot> snapshotOpt = snapshotRepository.findTopByRequestIdOrderByCreatedAtDesc(request.getId());
        if (snapshotOpt.isPresent()) {
            try {
                snapshotMap = objectMapper.readValue(snapshotOpt.get().getSnapshotJson(), new TypeReference<Map<String, Object>>() {});
            } catch (Exception e) {
                log.warn("Failed to parse design snapshot json: {}", e.getMessage());
            }
        }
        if (snapshotMap == null && request.getDesignReference() != null && !request.getDesignReference().isBlank()
                && request.getOwnerAccountId() != null && workshopRingDesignFacade.isPresent()) {
            try {
                BookingDesignSnapshotDto liveSnapshot = workshopRingDesignFacade.get()
                        .getOwnedActiveDesignSnapshot(request.getOwnerAccountId(), request.getDesignReference().trim())
                        .orElse(null);
                if (liveSnapshot != null && liveSnapshot.getSnapshot() != null) {
                    snapshotMap = liveSnapshot.getSnapshot();
                }
            } catch (Exception e) {
                log.warn("Fallback getOwnedActiveDesignSnapshot failed for designRef {}: {}", request.getDesignReference(), e.getMessage());
            }
        }

        String senderEmail = null;
        if (request.getOwnerAccountId() != null) {
            senderEmail = accountFacade.findAccountEmail(request.getOwnerAccountId()).orElse(null);
        }

        List<CustomDesignRequestRevision> revisions = revisionRepository.findByRequestIdOrderByRevisionNumberAsc(request.getId());
        String clarificationResponse = null;
        List<DesignReviewDtos.CustomDesignRevisionItemDto> revisionDtos = Collections.emptyList();
        if (revisions != null && !revisions.isEmpty()) {
            clarificationResponse = revisions.get(revisions.size() - 1).getClarificationResponse();
            revisionDtos = revisions.stream()
                    .map(rev -> {
                        List<String> imgRefs = Collections.emptyList();
                        if (rev.getImageReferencesJson() != null) {
                            try {
                                imgRefs = objectMapper.readValue(rev.getImageReferencesJson(), new TypeReference<>() {});
                            } catch (Exception ignored) {}
                        }
                        return DesignReviewDtos.CustomDesignRevisionItemDto.builder()
                                .revisionNumber(rev.getRevisionNumber())
                                .description(rev.getDescription())
                                .designReference(rev.getDesignReference())
                                .designVersion(rev.getDesignVersion())
                                .clarificationResponse(rev.getClarificationResponse())
                                .imageReferences(imgRefs)
                                .createdAt(rev.getCreatedAt())
                                .build();
                    })
                    .toList();
        }

        boolean isInternalLoopMasked = maskForMember
                && (request.getReviewStatus() == ReviewStatus.NEED_REVIEW
                || request.getReviewStatus() == ReviewStatus.QUOTE_PENDING);
        String exposedStatus = isInternalLoopMasked ? "PROCESSING" : statusStr;
        String exposedQuoteRef = isInternalLoopMasked ? null : request.getQuoteReference();
        String exposedExplanation = isInternalLoopMasked ? null : request.getDecisionExplanation();

        String latestManagerRejectionReason = null;
        if (!maskForMember && customOrderQuoteRepository != null && customOrderQuoteRepository.isPresent()) {
            latestManagerRejectionReason = customOrderQuoteRepository.get()
                    .findTopByDesignRequestIdOrderByQuoteGenerationDesc(request.getId())
                    .filter(q -> "REJECTED_BY_MANAGER".equalsIgnoreCase(q.getStatus()))
                    .map(q -> q.getManagerReason())
                    .orElse(null);
        }

        return DesignRequestViewDto.builder()
                .id(request.getId())
                .requestReference(request.getRequestReference())
                .requestVersion(request.getRequestVersion())
                .requestStatus(request.getRequestStatus())
                .analysisStatus(request.getAnalysisStatus() != null ? request.getAnalysisStatus().name() : "SUCCEEDED")
                .reviewStatus(exposedStatus)
                .status(exposedStatus)
                .memberDisplayStatus(exposedStatus)
                .nextAction(isInternalLoopMasked ? "PROCESSING" : request.getNextAction())
                .safeFailureCode(request.getSafeFailureCode())
                .description(request.getDescription())
                .catalogueReference(request.getCatalogueReference())
                .designReference(request.getDesignReference())
                .designVersion(request.getDesignVersion())
                .quoteReference(exposedQuoteRef)
                .designSnapshot(snapshotMap)
                .images(imageDtos)
                .decisionExplanation(exposedExplanation)
                .clarificationResponse(clarificationResponse)
                .revisions(revisionDtos)
                .trackingLink(trackingLink)
                .guestTrackingToken(request.getTrackingToken())
                .candidateFeatures(candidateFeatures)
                .imageQuality(imageQuality)
                .confidence(confidence)
                .safeExplanation(explanation)
                .safeResult(safeResult)
                .senderEmail(senderEmail)
                .estimatedFormulaPrice(request.getEstimatedValue())
                .difficultyScore(request.getDifficultyScore())
                .latestManagerRejectionReason(latestManagerRejectionReason)
                .createdAt(request.getCreatedAt())
                .updatedAt(request.getUpdatedAt())
                .build();
    }

    public DesignRequestViewDto reviseDesignRequest(
            String requestId,
            String description,
            String designReference,
            Integer designRingVersion,
            String clarificationResponse,
            String callerUid,
            String guestTrackingToken,
            Integer ifMatchVersion,
            List<MultipartFile> files
    ) {
        return reviseDesignRequest(
                requestId,
                description,
                designReference,
                designRingVersion,
                clarificationResponse,
                null,
                Collections.emptyList(),
                callerUid,
                guestTrackingToken,
                ifMatchVersion,
                files);
    }

    /**
     * Revises a design request in {@code CLARIFICATION_REQUIRED} state.
     * Enforces mandatory {@code If-Match-Version}, full image/blur/rate-limit/consent validation,
     * outside-transaction storage upload, pessimistic row lock on {@code DesignRequest},
     * active image count {@code <= 5}, compensation delete on DB failure, and {@code afterCommit}
     * hard-delete for removed images.
     */
    public DesignRequestViewDto reviseDesignRequest(
            String requestId,
            String description,
            String designReference,
            Integer designRingVersion,
            String clarificationResponse,
            String consentVersion,
            List<String> removedImageReferences,
            String callerUid,
            String guestTrackingToken,
            Integer ifMatchVersion,
            List<MultipartFile> files
    ) {
        log.info("Submitting revision for design request: id={}, callerUid={}, version={}",
                requestId, callerUid, ifMatchVersion);

        if (ifMatchVersion == null) {
            throw DesignReviewException.badRequest("DESIGN_REQUEST_INVALID",
                    "Header If-Match-Version là bắt buộc khi chỉnh sửa yêu cầu thiết kế.");
        }

        if (callerUid == null || callerUid.isBlank()) {
            throw DesignReviewException.unauthorized("AUTHENTICATION_REQUIRED", "Yêu cầu đăng nhập tài khoản hội viên.");
        }

        AccountSummary member = accountFacade.resolveAccount(callerUid)
                .orElseThrow(() -> DesignReviewException.unauthorized("AUTHENTICATION_REQUIRED", "Không tìm thấy tài khoản."));

        List<String> normalizedRemovedRefs = removedImageReferences == null
                ? Collections.emptyList()
                : removedImageReferences.stream()
                        .filter(Objects::nonNull)
                        .map(String::trim)
                        .filter(s -> !s.isEmpty())
                        .distinct()
                        .toList();

        List<MultipartFile> validFiles = files != null
                ? files.stream().filter(f -> f != null && !f.isEmpty()).toList()
                : Collections.emptyList();

        String sanitizedDescription = (description != null && !description.trim().isEmpty()) ? description.trim() : null;
        if (sanitizedDescription != null) {
            validateDescriptionText(sanitizedDescription, callerUid, null);
        }

        String sanitizedDesignRef = (designReference != null && !designReference.isBlank()) ? designReference.trim() : null;
        BookingDesignSnapshotDto designSnapshot = sanitizedDesignRef != null
                ? requireAttachableDesign(member.accountId(), sanitizedDesignRef)
                : null;

        String normalizedConsentVersion = consentVersion != null ? consentVersion.trim() : null;

        // Pre-validate state, version, removedImageReferences, active image count, consent & rate-limit before external upload
        TransactionTemplate readTx = new TransactionTemplate(transactionManager);
        readTx.setReadOnly(true);
        boolean needsConsentRecord = Boolean.TRUE.equals(readTx.execute(status -> {
            DesignRequest request = requestRepository.findById(requestId)
                    .or(() -> requestRepository.findByRequestReference(requestId))
                    .orElseThrow(() -> DesignReviewException.notFound("NOT_FOUND", "Không tìm thấy yêu cầu thiết kế."));

            if (!member.accountId().equals(request.getOwnerAccountId())) {
                throw DesignReviewException.forbidden("ACCESS_DENIED", "Bạn không có quyền chỉnh sửa yêu cầu này.");
            }
            if (request.getReviewStatus() != ReviewStatus.CLARIFICATION_REQUIRED) {
                throw DesignReviewException.conflict("DESIGN_REQUEST_STATE_CONFLICT",
                        "Yêu cầu không ở trạng thái yêu cầu làm rõ (CLARIFICATION_REQUIRED).");
            }
            if (!ifMatchVersion.equals(request.getRequestVersion())) {
                throw DesignReviewException.conflict("DESIGN_REQUEST_STATE_CONFLICT",
                        "Phiên bản yêu cầu đã thay đổi, vui lòng tải lại trang.");
            }

            List<DesignRequestImage> existingImages = designRequestImageRepository.findByDesignRequestId(request.getId());
            Set<String> existingRefSet = existingImages.stream()
                    .map(DesignRequestImage::getImageReference)
                    .collect(java.util.stream.Collectors.toSet());
            for (String refToRemove : normalizedRemovedRefs) {
                if (!existingRefSet.contains(refToRemove)) {
                    throw DesignReviewException.unprocessable("IMAGE_INVALID",
                            "Mã hình ảnh '" + refToRemove + "' không thuộc yêu cầu thiết kế này.");
                }
            }

            int remainingAfterRemoval = existingImages.size() - normalizedRemovedRefs.size();
            if (remainingAfterRemoval + validFiles.size() > MAX_IMAGE_COUNT) {
                throw DesignReviewException.unprocessable("DESIGN_REQUEST_IMAGE_LIMIT_EXCEEDED",
                        "Tổng số hình ảnh đang gắn không được vượt quá tối đa 5 hình ảnh.");
            }

            boolean hasEffectiveDesc = sanitizedDescription != null
                    || (request.getDescription() != null && !request.getDescription().isBlank());
            boolean hasEffectiveDesignRef = sanitizedDesignRef != null
                    || (request.getDesignReference() != null && !request.getDesignReference().isBlank());
            if (!hasEffectiveDesc && !hasEffectiveDesignRef && (remainingAfterRemoval + validFiles.size()) <= 0) {
                throw DesignReviewException.badRequest("AI_INPUT_INVALID",
                        "Yêu cầu phải có ít nhất mô tả, mẫu thiết kế hoặc một hình ảnh đính kèm.");
            }

            if (!validFiles.isEmpty()) {
                boolean hasValidConsent = consentRepository.existsByActorAccountIdAndDesignRequestIdAndConsentVersion(
                        member.accountId(), request.getId(), CURRENT_CONSENT_VERSION);
                if (!hasValidConsent && !CURRENT_CONSENT_VERSION.equals(normalizedConsentVersion)) {
                    throw DesignReviewException.unprocessable("CONSENT_REQUIRED",
                            "Bạn cần đồng ý với điều khoản lưu trữ và thẩm duyệt hình ảnh phiên bản " + CURRENT_CONSENT_VERSION + ".");
                }
                return !hasValidConsent;
            }
            return false;
        }));

        if (!validFiles.isEmpty()) {
            ImageRateLimiter.RateLimitResult rateCheck = imageRateLimiter.tryAcquire(member.accountId());
            if (!rateCheck.allowed()) {
                throw DesignReviewException.rateLimited(
                        "IMAGE_RATE_LIMITED",
                        "Bạn đã gửi quá 3 lượt gửi ảnh trong vòng 5 phút. Vui lòng chờ để thử lại.",
                        rateCheck.retryAfterSeconds());
            }
        }

        // Full MIME/size/dimension/blur validation BEFORE external upload (never swallow exceptions)
        List<ValidatedImagePayload> validatedPayloads = validateAndCheckImages(validFiles);

        // Upload new images OUTSIDE DB transaction
        List<UploadedImageEntry> uploadedEntries = uploadPayloads(requestId, validatedPayloads);

        TransactionTemplate writeTx = new TransactionTemplate(transactionManager);
        try {
            return writeTx.execute(status -> {
                DesignRequest request = requestRepository.findByIdForUpdate(requestId)
                        .or(() -> requestRepository.findByRequestReferenceForUpdate(requestId))
                        .orElseThrow(() -> DesignReviewException.notFound("NOT_FOUND", "Không tìm thấy yêu cầu thiết kế."));

                if (!member.accountId().equals(request.getOwnerAccountId())) {
                    throw DesignReviewException.forbidden("ACCESS_DENIED", "Bạn không có quyền chỉnh sửa yêu cầu này.");
                }
                if (request.getReviewStatus() != ReviewStatus.CLARIFICATION_REQUIRED) {
                    throw DesignReviewException.conflict("DESIGN_REQUEST_STATE_CONFLICT",
                            "Yêu cầu không ở trạng thái yêu cầu làm rõ (CLARIFICATION_REQUIRED).");
                }
                if (!ifMatchVersion.equals(request.getRequestVersion())) {
                    throw DesignReviewException.conflict("DESIGN_REQUEST_STATE_CONFLICT",
                            "Phiên bản yêu cầu đã thay đổi, vui lòng tải lại trang.");
                }

                List<DesignRequestImage> existingImages = designRequestImageRepository.findByDesignRequestId(request.getId());
                Map<String, DesignRequestImage> byRef = new LinkedHashMap<>();
                for (DesignRequestImage img : existingImages) {
                    byRef.put(img.getImageReference(), img);
                }

                List<DesignRequestImage> toRemove = new ArrayList<>();
                for (String refToRemove : normalizedRemovedRefs) {
                    DesignRequestImage found = byRef.get(refToRemove);
                    if (found == null) {
                        throw DesignReviewException.unprocessable("IMAGE_INVALID",
                                "Mã hình ảnh '" + refToRemove + "' không thuộc yêu cầu thiết kế này.");
                    }
                    toRemove.add(found);
                }

                int remainingCount = existingImages.size() - toRemove.size();
                if (remainingCount + uploadedEntries.size() > MAX_IMAGE_COUNT) {
                    throw DesignReviewException.unprocessable("DESIGN_REQUEST_IMAGE_LIMIT_EXCEEDED",
                            "Tổng số hình ảnh đang gắn không được vượt quá tối đa 5 hình ảnh.");
                }

                boolean hasEffectiveDesc = sanitizedDescription != null
                        || (request.getDescription() != null && !request.getDescription().isBlank());
                boolean hasEffectiveDesignRef = sanitizedDesignRef != null
                        || (request.getDesignReference() != null && !request.getDesignReference().isBlank());
                if (!hasEffectiveDesc && !hasEffectiveDesignRef && (remainingCount + uploadedEntries.size()) <= 0) {
                    throw DesignReviewException.badRequest("AI_INPUT_INVALID",
                            "Yêu cầu phải có ít nhất mô tả, mẫu thiết kế hoặc một hình ảnh đính kèm.");
                }

                List<ReferenceImageStoragePort.StoredImageObject> removedStorageObjects = toRemove.stream()
                        .map(DesignAnalysisService::toStoredImageObject)
                        .toList();

                if (!toRemove.isEmpty()) {
                    designRequestImageRepository.deleteAll(toRemove);
                    designRequestImageRepository.flush();
                }

                int newVersion = request.getRequestVersion() + 1;
                List<String> newImageRefs = new ArrayList<>();
                for (UploadedImageEntry entry : uploadedEntries) {
                    String imageRef = "IMG-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
                    ReferenceImageStoragePort.StoredImageObject stored = entry.stored();
                    DesignRequestImage dri = DesignRequestImage.builder()
                            .designRequestId(request.getId())
                            .imageReference(imageRef)
                            .storagePath(stored.storageKey())
                            .storageProvider(stored.storageProvider())
                            .providerAssetId(stored.assetId())
                            .providerVersion(stored.version())
                            .providerFormat(stored.format())
                            .originalFilename(entry.payload().originalFilename())
                            .contentType(entry.payload().contentType())
                            .fileSizeBytes((long) entry.payload().bytes().length)
                            .qualityStatus(entry.payload().qualityResult().status())
                            .qualityReason(entry.payload().qualityResult().reason())
                            .qualityScore(entry.payload().qualityResult().score())
                            .createdAt(Instant.now())
                            .build();
                    designRequestImageRepository.save(dri);
                    newImageRefs.add(imageRef);
                }

                if (needsConsentRecord && CURRENT_CONSENT_VERSION.equals(normalizedConsentVersion)) {
                    ImageConsent consent = ImageConsent.builder()
                            .actorAccountId(member.accountId())
                            .designRequestId(request.getId())
                            .purpose("HUMAN_DESIGN_REVIEW")
                            .consentVersion(CURRENT_CONSENT_VERSION)
                            .affirmativeAction("CHECKBOX_CONFIRMED")
                            .acceptedAt(Instant.now())
                            .build();
                    consentRepository.save(consent);
                }

                String imageRefsJson = null;
                if (!newImageRefs.isEmpty()) {
                    try {
                        imageRefsJson = objectMapper.writeValueAsString(newImageRefs);
                    } catch (Exception ignored) {}
                }

                CustomDesignRequestRevision revision = CustomDesignRequestRevision.builder()
                        .requestId(request.getId())
                        .revisionNumber(newVersion)
                        .description(sanitizedDescription != null ? sanitizedDescription : request.getDescription())
                        .designReference(sanitizedDesignRef != null ? sanitizedDesignRef : request.getDesignReference())
                        .designVersion(designRingVersion != null ? designRingVersion : request.getDesignVersion())
                        .clarificationResponse(clarificationResponse != null ? clarificationResponse.trim() : description)
                        .imageReferencesJson(imageRefsJson)
                        .createdAt(Instant.now())
                        .build();
                revisionRepository.save(revision);

                if (sanitizedDescription != null) {
                    request.setDescription(sanitizedDescription);
                }
                if (sanitizedDesignRef != null) {
                    request.setDesignReference(sanitizedDesignRef);
                    request.setDesignVersion(designRingVersion != null ? designRingVersion : 1);
                    if (designSnapshot != null) {
                        request.setEstimatedValue(designSnapshot.getEstimatedPrice() != null
                                ? designSnapshot.getEstimatedPrice().setScale(0, java.math.RoundingMode.HALF_UP).longValue()
                                : null);
                        request.setDifficultyScore(designSnapshot.getDifficultyScore());
                    }
                    saveDesignSnapshot(request.getId(), sanitizedDesignRef, designSnapshot);
                }

                request.setRequestVersion(newVersion);
                request.setReviewStatus(ReviewStatus.NEED_REVIEW);
                request.setNextAction("AWAITING_HUMAN_REVIEW");
                request.setUpdatedAt(Instant.now());
                requestRepository.save(request);

                if (!removedStorageObjects.isEmpty() && TransactionSynchronizationManager.isSynchronizationActive()) {
                    TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                        @Override
                        public void afterCommit() {
                            deleteStorageObjectsQuietly(removedStorageObjects);
                        }
                    });
                }

                return mapToViewDto(request);
            });
        } catch (RuntimeException | Error ex) {
            deleteStorageObjectsQuietly(uploadedEntries.stream().map(UploadedImageEntry::stored).toList());
            throw ex;
        }
    }

    private boolean isPayloadMatching(DesignRequest existing,
                                       String incomingDescription,
                                       String incomingCatalogueRef,
                                       String incomingDesignRef,
                                       Integer incomingDesignRingVersion,
                                       List<MultipartFile> validFiles) {
        if (!Objects.equals(incomingDescription, existing.getDescription())) {
            return false;
        }

        if (!Objects.equals(incomingCatalogueRef, existing.getCatalogueReference())) {
            return false;
        }

        if (!Objects.equals(incomingDesignRef, existing.getDesignReference())) {
            return false;
        }

        Integer expectedDesignVersion = (incomingDesignRef != null)
                ? (incomingDesignRingVersion != null ? incomingDesignRingVersion : 1)
                : null;
        if (!Objects.equals(expectedDesignVersion, existing.getDesignVersion())) {
            return false;
        }

        List<DesignRequestImage> existingImages = designRequestImageRepository.findByDesignRequestId(existing.getId());
        if (validFiles.size() != existingImages.size()) {
            return false;
        }

        if (!validFiles.isEmpty()) {
            List<String> incomingNames = validFiles.stream()
                    .map(MultipartFile::getOriginalFilename)
                    .filter(Objects::nonNull)
                    .sorted()
                    .toList();
            List<String> existingNames = existingImages.stream()
                    .map(DesignRequestImage::getOriginalFilename)
                    .filter(Objects::nonNull)
                    .sorted()
                    .toList();
            if (!incomingNames.equals(existingNames)) {
                return false;
            }
        }

        return true;
    }
}
