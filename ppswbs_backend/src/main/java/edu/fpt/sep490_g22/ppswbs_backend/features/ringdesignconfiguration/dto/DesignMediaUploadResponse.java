package edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.dto;

import java.util.UUID;

public record DesignMediaUploadResponse(
        UUID mediaId,
        String previewUrl,
        String contentType,
        long byteCount
) {
}
