package edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.controller;

import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorContext;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.SharedMediaFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.domain.TargetType;
import edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.dto.CreateReviewRequest;
import edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.dto.EditReviewRequest;
import edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.dto.PublicReviewPageDto;
import edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.dto.PublicReviewQuery;
import edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.dto.ReviewDto;
import edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.dto.ReviewMediaUploadResponse;
import edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.service.ReviewApplicationService;
import edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.service.ReviewManagementException;
import edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.service.ReviewMediaService;
import edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.service.ReviewPublicReadFacade;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.InputStreamResource;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/reviews")
public class ReviewController {

    private final ReviewApplicationService applicationService;
    private final ReviewPublicReadFacade publicReadFacade;
    private final ReviewMediaService reviewMediaService;

    public ReviewController(ReviewApplicationService applicationService, ReviewPublicReadFacade publicReadFacade) {
        this(applicationService, publicReadFacade, null);
    }

    @Autowired
    public ReviewController(
            ReviewApplicationService applicationService,
            ReviewPublicReadFacade publicReadFacade,
            ReviewMediaService reviewMediaService) {
        this.applicationService = applicationService;
        this.publicReadFacade = publicReadFacade;
        this.reviewMediaService = reviewMediaService;
    }

    @PostMapping(value = "/media", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ReviewMediaUploadResponse> uploadReviewMedia(
            @RequestHeader("Idempotency-Key") String idempotencyKey,
            @RequestPart("file") MultipartFile file) throws IOException {
        UUID commandId;
        try {
            commandId = UUID.fromString(idempotencyKey.trim());
        } catch (Exception ex) {
            throw ReviewManagementException.badRequest("REVIEW_INPUT_INVALID", "Idempotency-Key phải là UUID hợp lệ.");
        }
        var actor = ActorContext.getCurrentActor().orElse(null);
        ReviewMediaUploadResponse res = reviewMediaService.uploadReviewMedia(
                actor, commandId, file.getContentType(), file.getBytes());
        return ResponseEntity.status(HttpStatus.CREATED).body(res);
    }

    @GetMapping("/media/{mediaId}")
    public ResponseEntity<InputStreamResource> getStagedReviewMedia(@PathVariable UUID mediaId) {
        SharedMediaFacade.Content content = reviewMediaService.openStagedReviewMedia(
                mediaId, ActorContext.getCurrentActor().orElse(null));
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(content.contentType()))
                .cacheControl(CacheControl.noStore())
                .header("X-Content-Type-Options", "nosniff")
                .body(new InputStreamResource(content.content()));
    }

    @GetMapping("/{reviewId}/media/{mediaId}")
    public ResponseEntity<InputStreamResource> getReviewMedia(
            @PathVariable String reviewId,
            @PathVariable UUID mediaId) {
        SharedMediaFacade.Content content = reviewMediaService.openReviewMedia(
                reviewId, mediaId, ActorContext.getCurrentActor().orElse(null));
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(content.contentType()))
                .cacheControl(CacheControl.noStore())
                .header("X-Content-Type-Options", "nosniff")
                .body(new InputStreamResource(content.content()));
    }

    @PostMapping
    public ResponseEntity<ReviewDto> createReview(
            @RequestHeader("Idempotency-Key") String idempotencyKey,
            @Valid @RequestBody CreateReviewRequest request) {
        var actor = ActorContext.getCurrentActor()
                .orElseThrow(() -> edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.service.ReviewManagementException
                        .unauthorized("REVIEW_NOT_AUTHORIZED", "Yêu cầu đăng nhập tài khoản hội viên để tạo đánh giá."));
        if (actor.status() != ActorStatus.ACTIVE || actor.role() != ActorRole.MEMBER) {
            throw edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.service.ReviewManagementException
                    .forbidden("REVIEW_NOT_AUTHORIZED", "Chỉ Member đang hoạt động mới được tạo review.");
        }
        Long memberAccountId = actor.accountId();
        ReviewDto dto = applicationService.createReview(request, memberAccountId, idempotencyKey);
        return ResponseEntity.status(HttpStatus.CREATED).body(dto);
    }

    /** Public reviews, newest first. Every filter is optional (contract GET /reviews); no filter lists them all. */
    @GetMapping
    public ResponseEntity<PublicReviewPageDto> getPublicReviews(
            @RequestParam(required = false) TargetType targetType,
            @RequestParam(required = false) String targetReference,
            @RequestParam(required = false) Long packageId,
            @RequestParam(required = false) Integer rating,
            @RequestParam(required = false) String cursor,
            @RequestParam(required = false) Integer limit,
            @RequestParam(required = false, defaultValue = "recent") String sort) {
        PublicReviewPageDto page = publicReadFacade.getPublicReviews(
                new PublicReviewQuery(targetType, targetReference, packageId, rating, cursor, limit, sort));
        return ResponseEntity.ok(page);
    }

    @GetMapping("/{reviewId}")
    public ResponseEntity<ReviewDto> getReviewDetail(@PathVariable String reviewId) {
        ReviewDto dto = applicationService.getReviewDetail(reviewId, ActorContext.getCurrentActor().orElse(null));
        return ResponseEntity.ok(dto);
    }

    @GetMapping("/{reviewId}/technical-projection")
    public ResponseEntity<edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.dto.ReviewTechnicalProjectionDto> getTechnicalProjection(
            @PathVariable String reviewId) {
        var actor = ActorContext.requireCurrentActor();
        if (actor.role() != ActorRole.ADMIN && actor.role() != ActorRole.MANAGER) {
            throw edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.service.ReviewManagementException
                    .forbidden("REVIEW_NOT_AUTHORIZED", "Chỉ Admin hoặc Manager mới có quyền xem technical projection của đánh giá.");
        }
        var dto = applicationService.getTechnicalProjection(reviewId);
        return ResponseEntity.ok(dto);
    }

    @PatchMapping("/{reviewId}")
    public ResponseEntity<ReviewDto> editReview(
            @PathVariable String reviewId,
            @RequestHeader("Idempotency-Key") String idempotencyKey,
            @RequestHeader("If-Match-Version") Long expectedVersion,
            @Valid @RequestBody EditReviewRequest request) {
        var actor = ActorContext.getCurrentActor()
                .orElseThrow(() -> edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.service.ReviewManagementException
                        .unauthorized("REVIEW_NOT_AUTHORIZED", "Yêu cầu đăng nhập tài khoản hội viên để chỉnh sửa đánh giá."));
        if (actor.status() != ActorStatus.ACTIVE || actor.role() != ActorRole.MEMBER) {
            throw edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.service.ReviewManagementException
                    .forbidden(
                            "REVIEW_NOT_AUTHORIZED", "Chỉ Member đang hoạt động mới được chỉnh sửa review sở hữu.");
        }
        Long memberAccountId = actor.accountId();
        ReviewDto dto = applicationService.editReview(reviewId, request, memberAccountId, null, expectedVersion,
                idempotencyKey);
        return ResponseEntity.ok(dto);
    }
}
