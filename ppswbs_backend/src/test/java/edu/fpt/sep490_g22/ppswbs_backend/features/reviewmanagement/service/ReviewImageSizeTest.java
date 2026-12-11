package edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.service;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.util.List;
import org.junit.jupiter.api.Test;

class ReviewImageSizeTest {

    @Test
    void acceptsCanonicalMediaUrlsAndPreservedLegacyImages() {
        assertDoesNotThrow(() -> ReviewApplicationService.rejectNewInlineBase64Images(null, List.of()));
        assertDoesNotThrow(() -> ReviewApplicationService.rejectNewInlineBase64Images(List.of(), List.of()));
        assertDoesNotThrow(() -> ReviewApplicationService.rejectNewInlineBase64Images(
                List.of("/api/v1/reviews/media/00000000-0000-0000-0000-000000000001"), List.of()));
        assertDoesNotThrow(() -> ReviewApplicationService.rejectNewInlineBase64Images(
                List.of("data:image/jpeg;base64,LEGACY"), List.of("data:image/jpeg;base64,LEGACY")));
    }

    @Test
    void rejectsNewInlineBase64AsBadRequest() {
        ReviewManagementException ex = assertThrows(ReviewManagementException.class,
                () -> ReviewApplicationService.rejectNewInlineBase64Images(
                        List.of("data:image/jpeg;base64,NEWDATA"), List.of()));
        assertEquals("REVIEW_IMAGE_BASE64_NOT_ALLOWED", ex.getCode());
    }
}
