package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.controller;

import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto.RetailErrorResponse;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailAccessDeniedException;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailConflictException;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailIntegrationUnavailableException;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailNotFoundException;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailProofPhotoException;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailUnauthorizedException;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.multipart.MaxUploadSizeExceededException;

import java.util.UUID;

/**
 * Feature-scoped advice for readyringsales.
 *
 * <p>{@code AccountExceptionHandler} is a catch-all advice registered for the whole application and it
 * handles {@link Exception}, so it would otherwise swallow retail failures and turn a typed conflict into
 * a generic 500. The explicit {@link Order} keeps the more specific retail advice ahead of it; the
 * {@code basePackages} restriction keeps every other feature on its own handler.
 */
@Order(Ordered.HIGHEST_PRECEDENCE)
@RestControllerAdvice(basePackages = "edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales")
public class RetailExceptionHandler {
    private static final org.slf4j.Logger log = org.slf4j.LoggerFactory.getLogger(RetailExceptionHandler.class);

    @ExceptionHandler(RetailUnauthorizedException.class)
    ResponseEntity<RetailErrorResponse> unauthorized(RetailUnauthorizedException exception, HttpServletRequest request) {
        return response(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Retail authentication is required", request);
    }

    @ExceptionHandler(RetailAccessDeniedException.class)
    ResponseEntity<RetailErrorResponse> forbidden(RetailAccessDeniedException exception, HttpServletRequest request) {
        String code = exception.code();
        String message = "EMAIL_NOT_VERIFIED".equals(code)
            ? exception.getMessage()
            : "The account cannot perform this retail action";
        return response(HttpStatus.FORBIDDEN, code, message, request);
    }

    @ExceptionHandler(RetailNotFoundException.class)
    ResponseEntity<RetailErrorResponse> notFound(RetailNotFoundException exception, HttpServletRequest request) {
        return response(HttpStatus.NOT_FOUND, "NOT_FOUND", "The requested retail resource was not found", request);
    }

    @ExceptionHandler(RetailConflictException.class)
    ResponseEntity<RetailErrorResponse> conflict(RetailConflictException exception, HttpServletRequest request) {
        log.warn("Retail conflict on {} {}: {}", request.getMethod(), request.getRequestURI(), exception.getMessage());
        return response(HttpStatus.CONFLICT, exception.code(), exception.getMessage(), request);
    }

    @ExceptionHandler(OptimisticLockingFailureException.class)
    ResponseEntity<RetailErrorResponse> staleWrite(OptimisticLockingFailureException exception, HttpServletRequest request) {
        return response(HttpStatus.CONFLICT, "RETAIL_CONFLICT", "The cart changed; refresh before retrying", request);
    }

    @ExceptionHandler(RetailIntegrationUnavailableException.class)
    ResponseEntity<RetailErrorResponse> unavailable(RetailIntegrationUnavailableException exception, HttpServletRequest request) {
        // The client gets a generic message; the reason stays in the server log for diagnosis.
        log.warn("Retail integration unavailable on {} {}: {}", request.getMethod(), request.getRequestURI(), exception.getMessage());
        return response(HttpStatus.SERVICE_UNAVAILABLE, "RETAIL_INTEGRATION_UNAVAILABLE", "Retail integration is unavailable", request);
    }

    /** Session 2026-12-19 (FR-08-089): a refused proof photo with its own status and code. */
    @ExceptionHandler(RetailProofPhotoException.class)
    ResponseEntity<RetailErrorResponse> proofPhoto(RetailProofPhotoException exception, HttpServletRequest request) {
        return response(exception.status(), exception.code(), exception.getMessage(), request);
    }

    /** A proof photo over the multipart limit (5,000,000 bytes) never reaches the service. */
    @ExceptionHandler(MaxUploadSizeExceededException.class)
    ResponseEntity<RetailErrorResponse> tooLarge(MaxUploadSizeExceededException exception, HttpServletRequest request) {
        return response(HttpStatus.PAYLOAD_TOO_LARGE, "RETAIL_PROOF_PHOTO_TOO_LARGE", "Ảnh vượt quá 5 MB.", request);
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    ResponseEntity<RetailErrorResponse> validation(MethodArgumentNotValidException exception, HttpServletRequest request) {
        FieldError error = exception.getBindingResult().getFieldError();
        String message = error == null ? "Request validation failed" : error.getField() + " is invalid";
        return response(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", message, request);
    }

    private ResponseEntity<RetailErrorResponse> response(
        HttpStatus status,
        String code,
        String message,
        HttpServletRequest request
    ) {
        String correlationId = request.getHeader("X-Correlation-Id");
        if (correlationId == null || correlationId.isBlank()) {
            correlationId = UUID.randomUUID().toString();
        }
        return ResponseEntity.status(status).body(new RetailErrorResponse(code, message, correlationId));
    }
}
