package edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.controller;

import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorContext;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.SharedMediaFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.dto.ManagerRingModelDtos.*;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.service.ManagerRingModelService;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.service.RingDesignException;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.service.RingModelSseService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.InputStreamResource;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.time.Duration;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class ManagerRingModelController {

    private static final CacheControl PUBLIC_MEDIA_CACHE = CacheControl.maxAge(Duration.ofDays(7)).cachePublic();

    private final ManagerRingModelService modelService;
    private final RingModelSseService sseService;

    @GetMapping("/workshop-design-models/{modelCode}/image")
    public ResponseEntity<InputStreamResource> getPublicRingModelImage(@PathVariable String modelCode) {
        SharedMediaFacade.Content content = modelService.openPublicModelImage(modelCode);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(content.contentType()))
                .cacheControl(PUBLIC_MEDIA_CACHE)
                .header("X-Content-Type-Options", "nosniff")
                .body(new InputStreamResource(content.content()));
    }

    @GetMapping("/catalogue-management/ring-models")
    public ResponseEntity<List<ManagerRingModelDto>> listManagerRingModels(
            @RequestParam(name = "renderMode", required = false) String renderMode) {
        return ResponseEntity.ok(modelService.listModels(currentActor(), renderMode));
    }

    @PostMapping("/catalogue-management/ring-models")
    public ResponseEntity<ManagerRingModelDto> createRingModel(
            @RequestHeader("Idempotency-Key") String idempotencyKey,
            @Valid @RequestBody CreateRingModelRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(modelService.createModel(currentActor(), idempotencyKey, request));
    }

    @GetMapping(value = "/catalogue-management/ring-models/events", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter streamRingModelLockEvents() {
        CurrentAccountActor actor = currentActor();
        if (actor == null || actor.status() != ActorStatus.ACTIVE || actor.role() != ActorRole.MANAGER) {
            throw RingDesignException.forbidden("DESIGN_MODEL_MANAGEMENT_DENIED",
                    "Active MANAGER role is required to subscribe to ring model events.");
        }
        return sseService.subscribe();
    }

    @PostMapping(value = "/catalogue-management/ring-models/media-uploads", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<RingModelMediaUploadResponse> uploadRingModelMedia(
            @RequestHeader("Idempotency-Key") UUID idempotencyKey,
            @RequestPart("file") MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new RingDesignException(HttpStatus.BAD_REQUEST, "DESIGN_MODEL_VALIDATION_FAILED",
                    "Uploaded image file must not be empty.");
        }
        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException ex) {
            throw new RingDesignException(HttpStatus.BAD_REQUEST, "DESIGN_MODEL_VALIDATION_FAILED",
                    "Unable to read uploaded image bytes.");
        }
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(modelService.uploadModelMedia(currentActor(), idempotencyKey, file.getContentType(), bytes));
    }

    @GetMapping("/catalogue-management/ring-models/media/{mediaId}")
    public ResponseEntity<InputStreamResource> previewRingModelMedia(@PathVariable UUID mediaId) {
        SharedMediaFacade.Content content = modelService.previewModelMedia(currentActor(), mediaId);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(content.contentType()))
                .cacheControl(CacheControl.noStore())
                .header("X-Content-Type-Options", "nosniff")
                .body(new InputStreamResource(content.content()));
    }

    @PostMapping("/catalogue-management/ring-models/{modelCode}/edit-lock")
    public ResponseEntity<ManagerRingModelDto> acquireRingModelEditLock(
            @PathVariable String modelCode,
            @RequestHeader("Idempotency-Key") String idempotencyKey) {
        return ResponseEntity.ok(modelService.acquireEditLock(currentActor(), modelCode, idempotencyKey));
    }

    @DeleteMapping("/catalogue-management/ring-models/{modelCode}/edit-lock")
    public ResponseEntity<ManagerRingModelDto> cancelRingModelEditLock(
            @PathVariable String modelCode,
            @RequestHeader("Idempotency-Key") String idempotencyKey) {
        return ResponseEntity.ok(modelService.cancelEditLock(currentActor(), modelCode, idempotencyKey));
    }

    @PutMapping("/catalogue-management/ring-models/{modelCode}/draft")
    public ResponseEntity<ManagerRingModelDto> saveRingModelWorkingDraft(
            @PathVariable String modelCode,
            @Valid @RequestBody UpdateRingModelRequest request) {
        return ResponseEntity.ok(modelService.saveWorkingDraft(currentActor(), modelCode, request));
    }

    @PutMapping("/catalogue-management/ring-models/{modelCode}")
    public ResponseEntity<ManagerRingModelDto> commitRingModelUpdate(
            @PathVariable String modelCode,
            @RequestHeader("Idempotency-Key") String idempotencyKey,
            @Valid @RequestBody UpdateRingModelRequest request) {
        return ResponseEntity.ok(modelService.commitUpdate(currentActor(), modelCode, idempotencyKey, request));
    }

    @DeleteMapping("/catalogue-management/ring-models/{modelCode}")
    public ResponseEntity<Void> hardDeleteRingModel(
            @PathVariable String modelCode,
            @RequestHeader("Idempotency-Key") String idempotencyKey) {
        modelService.hardDeleteModel(currentActor(), modelCode, idempotencyKey);
        return ResponseEntity.noContent().build();
    }

    private CurrentAccountActor currentActor() {
        return ActorContext.getCurrentActor().orElse(null);
    }
}
