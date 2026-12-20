package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service;

import org.springframework.http.HttpStatus;

/**
 * A refused proof photo upload or read with its own HTTP status and code (Session 2026-12-19, FR-08-089): 400
 * RETAIL_PROOF_PHOTO_INVALID, 409 RETAIL_PROOF_PHOTO_IDEMPOTENCY_CONFLICT, 413 RETAIL_PROOF_PHOTO_TOO_LARGE and 503
 * RETAIL_PROOF_PHOTO_STORAGE_UNAVAILABLE. Step refusals stay {@link RetailConflictException}.
 */
public class RetailProofPhotoException extends RuntimeException {
    private final HttpStatus status;
    private final String code;

    public RetailProofPhotoException(HttpStatus status, String code, String message) {
        super(message);
        this.status = status;
        this.code = code;
    }

    public HttpStatus status() {
        return status;
    }

    public String code() {
        return code;
    }
}
