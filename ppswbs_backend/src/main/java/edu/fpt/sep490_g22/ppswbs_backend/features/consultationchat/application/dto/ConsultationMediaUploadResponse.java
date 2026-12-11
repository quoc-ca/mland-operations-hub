package edu.fpt.sep490_g22.ppswbs_backend.features.consultationchat.application.dto;

import java.util.UUID;

public record ConsultationMediaUploadResponse(
        UUID mediaId,
        String previewUrl,
        String contentType,
        long byteCount
) {
}
