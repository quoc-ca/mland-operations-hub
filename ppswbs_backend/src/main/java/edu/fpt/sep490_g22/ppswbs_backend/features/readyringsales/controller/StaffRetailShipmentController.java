package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.controller;

import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto.ProofPhotoDtos;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto.StaffRetailShipmentSummary;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto.StaffRetailShipmentTransitionResult;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto.StaffRetailShipmentView;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailShipmentStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailProofPhotoService;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.StaffRetailShipmentService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.InputStreamResource;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;

/**
 * Staff/Manager endpoints for the fictional GHTK shipments (FE-08 mock-shipment slice).
 *
 * <p>No shipment is ever created here; the mock tracking number and status already exist by the
 * time Staff sees it (created at payment-confirmation time by {@code RetailShipmentCreationService}).
 * This controller only reads the branch-scoped list/detail and records hand-driven transitions.
 */
@RestController
@RequestMapping(value = "/api/v1/staff/retail-shipments", produces = MediaType.APPLICATION_JSON_VALUE)
@RequiredArgsConstructor
public class StaffRetailShipmentController {

    private final StaffRetailShipmentService service;
    private final edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.StaffShopDeliveryService shopDelivery;
    private final RetailProofPhotoService proofPhotos;

    @GetMapping
    public StaffRetailShipmentSummary.Page list(HttpServletRequest request,
                                              @RequestParam(defaultValue = "0") int page,
                                              @RequestParam(defaultValue = "20") int size,
                                              @RequestParam(required = false) RetailShipmentStatus status,
                                              @RequestParam(required = false) Long locationId) {
        var query = new StaffRetailShipmentSummary.ListQuery(page, size, status, locationId);
        return service.list(actor(request), query);
    }

    @GetMapping("/{id}")
    public StaffRetailShipmentView detail(HttpServletRequest request, @PathVariable String id) {
        return service.detail(actor(request), id);
    }

    @PostMapping("/{id}/transitions")
    public StaffRetailShipmentTransitionResult transition(HttpServletRequest request, @PathVariable String id,
                                                         @Valid @RequestBody StaffRetailShipmentSummary.TransitionRequest body) {
        // Session 2026-12-09: a step by action (packing, shop delivery); the GHTK packing by nextStatus still works.
        if (body.action() != null && !body.action().isBlank()) {
            return shopDelivery.act(actor(request), id, body);
        }
        // FR-08-088: photos belong only to the shop delivery steps above; refused here rather than silently dropped.
        RetailProofPhotoService.requireCount("", false, false, body.proofPhotoIds());
        return service.transition(actor(request), id, body.nextStatus(), body.expectedVersion(), body.note());
    }


    /** Session 2026-12-19 (FR-08-089): one proof photo, stored and not attached yet. */
    @PostMapping(value = "/{id}/proof-photos", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ProofPhotoDtos.UploadResult> uploadProofPhoto(
            HttpServletRequest request, @PathVariable String id,
            @RequestHeader(value = "Idempotency-Key", required = false) String idempotencyKey,
            @RequestPart(value = "file", required = false) MultipartFile file) throws IOException {
        byte[] bytes = file == null ? null : file.getBytes();
        String contentType = file == null ? null : file.getContentType();
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(proofPhotos.upload(actor(request), id, idempotencyKey, contentType, bytes));
    }

    /** FR-08-092: the proof photos of a shipment for Staff or a Manager of its branch. */
    @GetMapping("/{id}/proof-photos")
    public ProofPhotoDtos.PhotoList proofPhotos(HttpServletRequest request, @PathVariable String id) {
        return proofPhotos.listForStaff(actor(request), id);
    }

    @GetMapping(value = "/{id}/proof-photos/{photoId}/content", produces = MediaType.ALL_VALUE)
    public ResponseEntity<InputStreamResource> proofPhotoContent(HttpServletRequest request, @PathVariable String id,
                                                                @PathVariable String photoId) {
        return ProofPhotoResponses.image(proofPhotos.openForStaff(actor(request), id, photoId));
    }

    private CurrentAccountActor actor(HttpServletRequest request) {
        Object value = request.getAttribute("currentAccountActor");
        return value instanceof CurrentAccountActor actor ? actor : null;
    }
}
