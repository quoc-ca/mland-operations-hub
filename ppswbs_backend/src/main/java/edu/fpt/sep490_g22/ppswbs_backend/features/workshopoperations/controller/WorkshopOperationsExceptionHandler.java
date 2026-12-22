package edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.controller;

import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dto.ProblemDetailResponse;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.service.WorkshopCapacityConflictException;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.service.WorkshopDuplicateSessionException;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.service.WorkshopForbiddenException;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.service.WorkshopLifecycleException;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.service.WorkshopLocationScopeException;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.service.WorkshopNotFoundException;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.service.WorkshopSlotConflictException;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.service.WorkshopTicketConflictException;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.service.WorkshopUnauthorizedException;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.service.WorkshopValidationException;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.service.WorkshopIdempotencyConflictException;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.service.WorkshopIdempotencyInProgressException;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.service.WorkshopRateLimitException;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.service.WorkshopTicketResendRefusedException;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.service.WorkshopStaffNotEligibleException;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.service.WorkshopLastStaffAssignmentException;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.service.WorkshopDependencyUnavailableException;
import jakarta.persistence.OptimisticLockException;
import jakarta.servlet.http.HttpServletRequest;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import java.net.URI;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Global exception handler for Workshop Operations module.
 * Maps operational exceptions into typed RFC 7807 Problem Details
 * with correlation tracking, preventing entity leakage and PII disclosure.
 */
@Slf4j
@org.springframework.core.annotation.Order(org.springframework.core.Ordered.HIGHEST_PRECEDENCE)
@RestControllerAdvice(basePackages = {
    "edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations",
    "edu.fpt.sep490_g22.ppswbs_backend.workshopoperations"
})
public class WorkshopOperationsExceptionHandler {

    private static final String CORRELATION_ID_HEADER = "X-Correlation-Id";
    private static final String PROBLEM_BASE_URI = "urn:problem-type:workshop-operations:";

    @ExceptionHandler(WorkshopUnauthorizedException.class)
    public ResponseEntity<ProblemDetailResponse> handleUnauthorized(
            WorkshopUnauthorizedException ex, HttpServletRequest request) {
        String correlationId = resolveCorrelationId(request);
        log.warn("Workshop auth failure [correlationId={}]: {}", correlationId, ex.getMessage());
        return buildResponse(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Unauthorized", ex.getMessage(), correlationId);
    }

    @ExceptionHandler(WorkshopLocationScopeException.class)
    public ResponseEntity<ProblemDetailResponse> handleLocationScope(
            WorkshopLocationScopeException ex, HttpServletRequest request) {
        String correlationId = resolveCorrelationId(request);
        log.warn("Workshop location scope denial [correlationId={}]: {}", correlationId, ex.getMessage());
        return buildResponse(HttpStatus.FORBIDDEN, "LOCATION_SCOPE_DENIED", "Location Scope Denied", ex.getMessage(), correlationId);
    }

    @ExceptionHandler(WorkshopForbiddenException.class)
    public ResponseEntity<ProblemDetailResponse> handleForbidden(
            WorkshopForbiddenException ex, HttpServletRequest request) {
        String correlationId = resolveCorrelationId(request);
        log.warn("Workshop forbidden access [correlationId={}]: {}", correlationId, ex.getMessage());
        return buildResponse(HttpStatus.FORBIDDEN, "FORBIDDEN", "Forbidden", ex.getMessage(), correlationId, ex.getReason());
    }

    @ExceptionHandler(WorkshopNotFoundException.class)
    public ResponseEntity<ProblemDetailResponse> handleNotFound(
            WorkshopNotFoundException ex, HttpServletRequest request) {
        String correlationId = resolveCorrelationId(request);
        return buildResponse(HttpStatus.NOT_FOUND, "RESOURCE_NOT_FOUND", "Resource Not Found", ex.getMessage(), correlationId);
    }

    /** 003.2 FR-073: the chosen package cover image cannot be used; nothing changed. */
    @ExceptionHandler(edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.service.WorkshopPackageImageInvalidException.class)
    public ResponseEntity<ProblemDetailResponse> handlePackageImageInvalid(RuntimeException ex, HttpServletRequest request) {
        return buildResponse(HttpStatus.BAD_REQUEST, "PACKAGE_IMAGE_INVALID", "Package Image Invalid", ex.getMessage(),
                resolveCorrelationId(request));
    }

    @ExceptionHandler(edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.service.WorkshopPackageImageNotFoundException.class)
    public ResponseEntity<ProblemDetailResponse> handlePackageImageNotFound(RuntimeException ex, HttpServletRequest request) {
        return buildResponse(HttpStatus.NOT_FOUND, "WORKSHOP_PACKAGE_IMAGE_NOT_FOUND", "Image Not Found",
                ex.getMessage(), resolveCorrelationId(request));
    }

    @ExceptionHandler(WorkshopValidationException.class)
    public ResponseEntity<ProblemDetailResponse> handleValidation(
            WorkshopValidationException ex, HttpServletRequest request) {
        String correlationId = resolveCorrelationId(request);
        return buildResponse(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Validation Error", ex.getMessage(), correlationId);
    }

    @ExceptionHandler({WorkshopIdempotencyConflictException.class, WorkshopIdempotencyInProgressException.class})
    public ResponseEntity<ProblemDetailResponse> handleIdempotencyConflict(RuntimeException ex, HttpServletRequest request) {
        String correlationId = resolveCorrelationId(request);
        String code = ex instanceof WorkshopIdempotencyInProgressException ? "IDEMPOTENCY_IN_PROGRESS" : "IDEMPOTENCY_CONFLICT";
        return buildResponse(HttpStatus.CONFLICT, code, "Idempotency Conflict", ex.getMessage(), correlationId);
    }

    @ExceptionHandler(WorkshopRateLimitException.class)
    public ResponseEntity<ProblemDetailResponse> handleRateLimit(
            WorkshopRateLimitException ex, HttpServletRequest request) {
        String correlationId = resolveCorrelationId(request);
        ResponseEntity<ProblemDetailResponse> response = buildResponse(HttpStatus.TOO_MANY_REQUESTS,
                "REDELIVERY_THROTTLED", "Ticket Redelivery Throttled", ex.getMessage(), correlationId);
        if (ex.getRetryAfterSeconds() < 1) {
            return response;
        }
        return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                .header(org.springframework.http.HttpHeaders.RETRY_AFTER, Long.toString(ex.getRetryAfterSeconds()))
                .body(response.getBody());
    }

    /** T139: resend refused with a closed reason; never 400/404 so an unknown booking is not revealed. */
    @ExceptionHandler(WorkshopTicketResendRefusedException.class)
    public ResponseEntity<ProblemDetailResponse> handleTicketResendRefused(
            WorkshopTicketResendRefusedException ex, HttpServletRequest request) {
        String correlationId = resolveCorrelationId(request);
        return buildResponse(HttpStatus.CONFLICT, "INVALID_STATE", "Invalid Lifecycle State", ex.getMessage(),
                correlationId, ex.getReason().name());
    }

    /** T130: the Staff assignment target is not eligible; the closed reason tells the Manager why. */
    @ExceptionHandler(WorkshopStaffNotEligibleException.class)
    public ResponseEntity<ProblemDetailResponse> handleStaffNotEligible(
            WorkshopStaffNotEligibleException ex, HttpServletRequest request) {
        String correlationId = resolveCorrelationId(request);
        log.warn("Staff assignment refused [correlationId={}, reason={}]", correlationId, ex.getReason());
        return buildResponse(HttpStatus.CONFLICT, "STAFF_NOT_ELIGIBLE", "Staff Not Eligible", ex.getMessage(), correlationId, ex.getReason().name());
    }

    /** T115: removing the last Staff assignment after check-in opened needs confirmLastAssignmentRemoval=true. */
    @ExceptionHandler(WorkshopLastStaffAssignmentException.class)
    public ResponseEntity<ProblemDetailResponse> handleLastStaffAssignment(
            WorkshopLastStaffAssignmentException ex, HttpServletRequest request) {
        String correlationId = resolveCorrelationId(request);
        return buildResponse(HttpStatus.CONFLICT, "LAST_STAFF_ASSIGNMENT_CONFIRMATION_REQUIRED",
                "Last Staff Assignment Confirmation Required", ex.getMessage(), correlationId);
    }

    /** T128: a dependency failure fails closed (no cache, no fallback, no audit). */
    @ExceptionHandler(WorkshopDependencyUnavailableException.class)
    public ResponseEntity<ProblemDetailResponse> handleDependencyUnavailable(
            WorkshopDependencyUnavailableException ex, HttpServletRequest request) {
        String correlationId = resolveCorrelationId(request);
        log.error("Workshop dependency unavailable [correlationId={}]: {}", correlationId, ex.getMessage());
        return buildResponse(HttpStatus.SERVICE_UNAVAILABLE, "DEPENDENCY_UNAVAILABLE", "Dependency Unavailable",
                "A required service is temporarily unavailable. Please retry.", correlationId);
    }

    /** A missing required header is the caller's mistake (400), never a server error. */
    @ExceptionHandler(org.springframework.web.bind.MissingRequestHeaderException.class)
    public ResponseEntity<ProblemDetailResponse> handleMissingHeader(
            org.springframework.web.bind.MissingRequestHeaderException ex, HttpServletRequest request) {
        String correlationId = resolveCorrelationId(request);
        boolean idempotency = "Idempotency-Key".equalsIgnoreCase(ex.getHeaderName());
        return buildResponse(HttpStatus.BAD_REQUEST, idempotency ? "IDEMPOTENCY_KEY_REQUIRED" : "VALIDATION_ERROR",
                "Missing Request Header", "Required request header '" + ex.getHeaderName() + "' is missing", correlationId);
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ProblemDetailResponse> handleMethodArgumentNotValid(
            MethodArgumentNotValidException ex, HttpServletRequest request) {
        String correlationId = resolveCorrelationId(request);
        String details = ex.getBindingResult().getFieldErrors().stream()
                .map(FieldError::getDefaultMessage)
                .collect(Collectors.joining("; "));
        if (details.isBlank()) {
            details = "Request parameters failed validation constraints";
        }
        return buildResponse(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Validation Error", details, correlationId);
    }

    /** A body that cannot be read (bad JSON, or a number too large for its field) is a 400, not a 500. */
    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ProblemDetailResponse> handleUnreadable(
            HttpMessageNotReadableException ex, HttpServletRequest request) {
        String correlationId = resolveCorrelationId(request);
        return buildResponse(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Validation Error",
                "Request body is malformed or a value is out of range", correlationId);
    }

    /** A missing required query parameter is a 400, not a 500. */
    @ExceptionHandler(org.springframework.web.bind.MissingServletRequestParameterException.class)
    public ResponseEntity<ProblemDetailResponse> handleMissingParameter(
            org.springframework.web.bind.MissingServletRequestParameterException ex, HttpServletRequest request) {
        return buildResponse(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Validation Error",
                "Required request parameter '" + ex.getParameterName() + "' is missing", resolveCorrelationId(request));
    }

    /** A parameter or path value of the wrong type (for example an unknown state filter) is a 400, not a 500. */
    @ExceptionHandler(org.springframework.web.method.annotation.MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ProblemDetailResponse> handleTypeMismatch(
            org.springframework.web.method.annotation.MethodArgumentTypeMismatchException ex, HttpServletRequest request) {
        return buildResponse(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Validation Error",
                "Request value for '" + ex.getName() + "' is not valid", resolveCorrelationId(request));
    }

    @ExceptionHandler(WorkshopLifecycleException.class)
    public ResponseEntity<ProblemDetailResponse> handleLifecycle(
            WorkshopLifecycleException ex, HttpServletRequest request) {
        String correlationId = resolveCorrelationId(request);
        log.warn("Workshop lifecycle rejection [correlationId={}]: {}", correlationId, ex.getMessage());
        return buildResponse(HttpStatus.CONFLICT, "INVALID_STATE", "Invalid Lifecycle State", ex.getMessage(), correlationId, ex.getReason());
    }

    /** T126: normal check-in before checkInOpensAt; the body carries checkInOpensAt for the Staff screen. */
    @ExceptionHandler(edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.service.WorkshopCheckInNotOpenException.class)
    public ResponseEntity<ProblemDetailResponse> handleCheckInNotOpen(
            edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.service.WorkshopCheckInNotOpenException ex,
            HttpServletRequest request) {
        String correlationId = resolveCorrelationId(request);
        log.warn("Check-in not open [correlationId={}]: {}", correlationId, ex.getMessage());
        ProblemDetailResponse body = ProblemDetailResponse.builder()
                .type(URI.create(PROBLEM_BASE_URI + "check-in-not-open"))
                .title("Check-in Not Open")
                .status(HttpStatus.CONFLICT.value())
                .code("CHECK_IN_NOT_OPEN")
                .detail(ex.getMessage())
                .checkInOpensAt(ex.getCheckInOpensAt())
                .correlationId(correlationId)
                .build();
        return ResponseEntity.status(HttpStatus.CONFLICT).body(body);
    }

    @ExceptionHandler(WorkshopCapacityConflictException.class)
    public ResponseEntity<ProblemDetailResponse> handleCapacityConflict(
            WorkshopCapacityConflictException ex, HttpServletRequest request) {
        String correlationId = resolveCorrelationId(request);
        return buildResponse(HttpStatus.CONFLICT, "INSUFFICIENT_CAPACITY", "Insufficient Capacity", ex.getMessage(), correlationId);
    }

    @ExceptionHandler(WorkshopTicketConflictException.class)
    public ResponseEntity<ProblemDetailResponse> handleTicketConflict(
            WorkshopTicketConflictException ex, HttpServletRequest request) {
        String correlationId = resolveCorrelationId(request);
        return buildResponse(HttpStatus.CONFLICT, "TICKET_CONFLICT", "Ticket Conflict", ex.getMessage(), correlationId);
    }

    @ExceptionHandler(edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.service.WorkshopTicketQrRevokedException.class)
    public ResponseEntity<ProblemDetailResponse> handleTicketQrRevoked(
            edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.service.WorkshopTicketQrRevokedException ex,
            HttpServletRequest request) {
        String correlationId = resolveCorrelationId(request);
        return buildResponse(HttpStatus.CONFLICT, "TICKET_QR_REVOKED", "Ticket QR Revoked", ex.getMessage(), correlationId);
    }

    @ExceptionHandler(WorkshopSlotConflictException.class)
    public ResponseEntity<ProblemDetailResponse> handleSlotConflict(
            WorkshopSlotConflictException ex, HttpServletRequest request) {
        String correlationId = resolveCorrelationId(request);
        log.warn("Workshop slot conflict [correlationId={}]: {}", correlationId, ex.getMessage());
        return buildResponse(HttpStatus.CONFLICT, "SLOT_OVERLAP_CONFLICT", "Slot Overlap Conflict", ex.getMessage(), correlationId);
    }

    @ExceptionHandler(WorkshopDuplicateSessionException.class)
    public ResponseEntity<ProblemDetailResponse> handleDuplicateSession(
            WorkshopDuplicateSessionException ex, HttpServletRequest request) {
        String correlationId = resolveCorrelationId(request);
        log.warn("Workshop duplicate session [correlationId={}]: {}", correlationId, ex.getMessage());
        return buildResponse(HttpStatus.CONFLICT, "DUPLICATE_SESSION", "Duplicate Session Conflict", ex.getMessage(), correlationId);
    }

    /** 003.2 FR-075: stale version of the booking settings. */
    @ExceptionHandler(edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.service.WorkshopBookingSettingsConflictException.class)
    public ResponseEntity<ProblemDetailResponse> handleBookingSettingsConflict(RuntimeException ex, HttpServletRequest request) {
        return buildResponse(HttpStatus.CONFLICT, "BOOKING_SETTINGS_VERSION_CONFLICT", "Conflict", ex.getMessage(),
                resolveCorrelationId(request));
    }

    @ExceptionHandler({OptimisticLockException.class, ObjectOptimisticLockingFailureException.class})
    public ResponseEntity<ProblemDetailResponse> handleOptimisticLock(
            Exception ex, HttpServletRequest request) {
        String correlationId = resolveCorrelationId(request);
        log.warn("Optimistic lock conflict [correlationId={}]", correlationId);
        return buildResponse(HttpStatus.CONFLICT, "OPTIMISTIC_LOCK_CONFLICT", "Conflict", "The record was updated by another transaction. Please retry.", correlationId);
    }

    /** 003.2 FR-039: the Package is INACTIVE at the requested location; the page goes back to the location list. */
    @ExceptionHandler(edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.service.WorkshopPackageNotAvailableException.class)
    public ResponseEntity<ProblemDetailResponse> handlePackageNotAvailable(
            edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.service.WorkshopPackageNotAvailableException ex,
            HttpServletRequest request) {
        String correlationId = resolveCorrelationId(request);
        return buildResponse(HttpStatus.CONFLICT, "PACKAGE_NOT_AVAILABLE_AT_LOCATION", "Package Not Available At Location",
                "The Workshop Package is not sold at this location", correlationId);
    }

    @ExceptionHandler(IllegalStateException.class)
    public ResponseEntity<ProblemDetailResponse> handleIllegalState(
            IllegalStateException ex, HttpServletRequest request) {
        String correlationId = resolveCorrelationId(request);
        return buildResponse(HttpStatus.CONFLICT, "INVALID_STATE", "Invalid State", ex.getMessage(), correlationId);
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<ProblemDetailResponse> handleIllegalArgument(
            IllegalArgumentException ex, HttpServletRequest request) {
        String correlationId = resolveCorrelationId(request);
        return buildResponse(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Bad Request", ex.getMessage(), correlationId);
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ProblemDetailResponse> handleGenericException(
            Exception ex, HttpServletRequest request) {
        String correlationId = resolveCorrelationId(request);
        log.error("Unhandled error in workshop operations [correlationId={}]: {}", correlationId, ex.getMessage(), ex);
        return buildResponse(HttpStatus.INTERNAL_SERVER_ERROR, "INTERNAL_ERROR", "Internal Server Error",
                "An unexpected server error occurred. Correlation ID: " + correlationId, correlationId);
    }

    private String resolveCorrelationId(HttpServletRequest request) {
        if (request != null) {
            String headerVal = request.getHeader(CORRELATION_ID_HEADER);
            if (headerVal != null && !headerVal.isBlank()) {
                return headerVal;
            }
        }
        return UUID.randomUUID().toString();
    }

    private ResponseEntity<ProblemDetailResponse> buildResponse(
            HttpStatus status, String code, String title, String detail, String correlationId) {
        return buildResponse(status, code, title, detail, correlationId, null);
    }

    private ResponseEntity<ProblemDetailResponse> buildResponse(
            HttpStatus status, String code, String title, String detail, String correlationId, String reason) {
        ProblemDetailResponse body = ProblemDetailResponse.builder()
                .type(URI.create(PROBLEM_BASE_URI + code.toLowerCase().replace('_', '-')))
                .title(title)
                .status(status.value())
                .code(code)
                .detail(detail)
                .reason(reason)
                .correlationId(correlationId)
                .build();
        return ResponseEntity.status(status).body(body);
    }
}
