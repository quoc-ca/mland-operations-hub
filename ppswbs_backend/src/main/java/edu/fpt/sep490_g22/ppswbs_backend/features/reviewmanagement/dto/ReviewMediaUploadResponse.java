package edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.dto;

import java.util.UUID;

public record ReviewMediaUploadResponse(
        UUID mediaId,
        String previewUrl,
        String contentType,
        long byteCount
) {
}
