package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.controller;

import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto.ProofPhotoDtos;
import org.springframework.core.io.InputStreamResource;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;

/** The image of a proof photo, never cached by a shared cache (FR-08-092). */
final class ProofPhotoResponses {
    private ProofPhotoResponses() {
    }

    static ResponseEntity<InputStreamResource> image(ProofPhotoDtos.Content content) {
        return ResponseEntity.ok()
            .cacheControl(CacheControl.noStore().cachePrivate())
            .contentType(content.contentType() == null || content.contentType().isBlank()
                ? MediaType.APPLICATION_OCTET_STREAM : MediaType.parseMediaType(content.contentType()))
            .body(new InputStreamResource(content.content()));
    }
}
