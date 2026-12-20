package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto;

import java.io.InputStream;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** Proof photos of shop delivery steps (Session 2026-12-19; OpenAPI ProofPhotoUploadResult, ProofPhoto, ProofPhotoList). */
public final class ProofPhotoDtos {
    private ProofPhotoDtos() {
    }

    /** A stored image not attached yet; its {@code mediaId} goes into {@code proofPhotoIds} of the step. */
    public record UploadResult(UUID mediaId, String contentType, long byteCount) { }

    /**
     * One photo with the overlay facts (FR-08-093): the screen shows "orderCode · <step> lúc recordedAt · Nhân viên
     * recordedByName"; recordedAt is when the step was recorded.
     */
    public record Photo(String id, String historyId, String action, String reason, int position, String orderCode,
                        Instant recordedAt, String recordedByName) { }

    public record PhotoList(List<Photo> photos) { }

    /** The image bytes; never logged. */
    public record Content(String contentType, InputStream content) { }
}
