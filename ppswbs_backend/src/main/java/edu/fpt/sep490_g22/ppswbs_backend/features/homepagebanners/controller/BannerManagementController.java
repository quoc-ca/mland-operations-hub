package edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.controller;

import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorContext;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.dto.BannerStudioDtos.BannerMediaUploadResponse;
import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.dto.BannerStudioDtos.BannerStudioStateResponse;
import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.dto.BannerStudioDtos.SaveBannerDraftRequest;
import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.service.BannerStudioService;
import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.service.HomepageBannerErrorCode;
import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.service.HomepageBannerException;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.SharedMediaFacade;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.InputStreamResource;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/banner-management")
@RequiredArgsConstructor
public class BannerManagementController {

    private final BannerStudioService bannerStudioService;

    @GetMapping("/studio")
    public ResponseEntity<BannerStudioStateResponse> getBannerStudioState() {
        return ResponseEntity.ok(bannerStudioService.loadStudio(currentActor()));
    }

    @PostMapping(value = "/media-uploads", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<BannerMediaUploadResponse> uploadBannerMedia(
            @RequestHeader("Idempotency-Key") UUID idempotencyKey,
            @RequestPart("file") MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new HomepageBannerException(HomepageBannerErrorCode.BANNER_MEDIA_INVALID,
                    "Uploaded image file must not be empty.");
        }
        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException ex) {
            throw new HomepageBannerException(HomepageBannerErrorCode.BANNER_MEDIA_INVALID,
                    "Unable to read uploaded image bytes.");
        }
        BannerMediaUploadResponse response = bannerStudioService.uploadDraftMedia(
                currentActor(),
                idempotencyKey,
                file.getContentType(),
                bytes);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping("/media/{mediaId}")
    public ResponseEntity<InputStreamResource> previewBannerMedia(@PathVariable UUID mediaId) {
        SharedMediaFacade.Content content = bannerStudioService.openStudioMedia(currentActor(), mediaId);
        MediaType mediaType = MediaType.parseMediaType(content.contentType());
        return ResponseEntity.ok()
                .contentType(mediaType)
                .cacheControl(CacheControl.noStore())
                .header("X-Content-Type-Options", "nosniff")
                .body(new InputStreamResource(content.content()));
    }

    @PutMapping("/draft")
    public ResponseEntity<BannerStudioStateResponse> saveBannerDraft(
            @RequestHeader("Idempotency-Key") String idempotencyKey,
            @RequestHeader("If-Match-Version") long expectedVersion,
            @Valid @RequestBody SaveBannerDraftRequest request) {
        return ResponseEntity.ok(bannerStudioService.saveDraft(
                currentActor(),
                idempotencyKey,
                expectedVersion,
                request));
    }

    @DeleteMapping("/draft")
    public ResponseEntity<BannerStudioStateResponse> discardBannerDraft(
            @RequestHeader("Idempotency-Key") String idempotencyKey,
            @RequestHeader("If-Match-Version") long expectedVersion) {
        return ResponseEntity.ok(bannerStudioService.discardDraft(
                currentActor(),
                idempotencyKey,
                expectedVersion));
    }

    @PostMapping("/draft/publish")
    public ResponseEntity<BannerStudioStateResponse> publishBannerDraft(
            @RequestHeader("Idempotency-Key") String idempotencyKey,
            @RequestHeader("If-Match-Version") long expectedVersion) {
        return ResponseEntity.ok(bannerStudioService.publishDraft(
                currentActor(),
                idempotencyKey,
                expectedVersion));
    }

    private CurrentAccountActor currentActor() {
        return ActorContext.getCurrentActor().orElse(null);
    }
}
