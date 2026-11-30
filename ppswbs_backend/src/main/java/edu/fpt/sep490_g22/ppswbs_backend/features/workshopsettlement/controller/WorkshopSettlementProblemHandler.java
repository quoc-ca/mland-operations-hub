package edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.controller;

import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.service.*;
import edu.fpt.sep490_g22.ppswbs_backend.common.CorrelationIdFilter;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.ConstraintViolationException;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.HttpMediaTypeNotAcceptableException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.MissingRequestHeaderException;
import org.springframework.web.multipart.support.MissingServletRequestPartException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.service.receipt.SettlementReceiptException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import java.util.List;

/** Highest precedence like the other feature handlers, or the application-wide catch-all turns these into 500s. */
@org.springframework.core.annotation.Order(org.springframework.core.Ordered.HIGHEST_PRECEDENCE)
@RestControllerAdvice(basePackageClasses = WorkshopSettlementProblemHandler.class)
public class WorkshopSettlementProblemHandler {
    @ExceptionHandler(MethodArgumentNotValidException.class)
    ResponseEntity<SettlementProblem> validation(MethodArgumentNotValidException error, HttpServletRequest request) {
        List<SettlementProblem.FieldError> fields = error.getBindingResult().getFieldErrors().stream()
                .map(field -> new SettlementProblem.FieldError(field.getField(), safe(field.getDefaultMessage())))
                .toList();
        return respond(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", fields, request);
    }

    @ExceptionHandler(ConstraintViolationException.class)
    ResponseEntity<SettlementProblem> constraintViolation(ConstraintViolationException error,
                                                            HttpServletRequest request) {
        List<SettlementProblem.FieldError> fields = error.getConstraintViolations().stream()
                .map(violation -> new SettlementProblem.FieldError(
                        violation.getPropertyPath().toString(), safe(violation.getMessage())))
                .toList();
        return respond(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", fields, request);
    }

    @ExceptionHandler(HandlerMethodValidationException.class)
    ResponseEntity<SettlementProblem> methodValidation(HandlerMethodValidationException error,
                                                        HttpServletRequest request) {
        return respond(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", List.of(), request);
    }

    @ExceptionHandler({HttpMessageNotReadableException.class, MissingRequestHeaderException.class, MissingServletRequestPartException.class,
            MissingServletRequestParameterException.class, MethodArgumentTypeMismatchException.class})
    ResponseEntity<SettlementProblem> malformedRequest(Exception error, HttpServletRequest request) {
        return respond(HttpStatus.BAD_REQUEST, "INVALID_REQUEST", List.of(), request);
    }

    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    ResponseEntity<SettlementProblem> methodNotAllowed(HttpRequestMethodNotSupportedException error,
                                                        HttpServletRequest request) {
        return respond(HttpStatus.METHOD_NOT_ALLOWED, "METHOD_NOT_ALLOWED", List.of(), request);
    }

    @ExceptionHandler(HttpMediaTypeNotSupportedException.class)
    ResponseEntity<SettlementProblem> unsupportedMediaType(HttpMediaTypeNotSupportedException error,
                                                             HttpServletRequest request) {
        return respond(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "UNSUPPORTED_MEDIA_TYPE", List.of(), request);
    }

    @ExceptionHandler(HttpMediaTypeNotAcceptableException.class)
    ResponseEntity<SettlementProblem> notAcceptable(HttpMediaTypeNotAcceptableException error,
                                                     HttpServletRequest request) {
        return respond(HttpStatus.NOT_ACCEPTABLE, "NOT_ACCEPTABLE", List.of(), request);
    }

    @ExceptionHandler(WorkshopSettlementAuthorizationException.class)
    ResponseEntity<SettlementProblem> authorization(WorkshopSettlementAuthorizationException error, HttpServletRequest request) {
        return respond(HttpStatus.FORBIDDEN, error.getMessage(), List.of(), request);
    }

    @ExceptionHandler(WorkshopSettlementNotFoundException.class)
    ResponseEntity<SettlementProblem> notFound(WorkshopSettlementNotFoundException error, HttpServletRequest request) {
        return respond(HttpStatus.NOT_FOUND, "RESOURCE_NOT_FOUND", List.of(), request);
    }

    @ExceptionHandler(WorkshopSettlementConflictException.class)
    ResponseEntity<SettlementProblem> conflict(WorkshopSettlementConflictException error, HttpServletRequest request) {
        return respond(HttpStatus.CONFLICT, error.getMessage(), List.of(), request);
    }

    @ExceptionHandler(GroupCancellationConflictException.class)
    ResponseEntity<edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.dto.TicketCancellationDtos.GroupCancellationProblemDto> groupCancellationConflict(
            GroupCancellationConflictException error, HttpServletRequest request) {
        String correlation = CorrelationIdFilter.current(request);
        return ResponseEntity.status(HttpStatus.CONFLICT).body(
                new edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.dto.TicketCancellationDtos.GroupCancellationProblemDto(
                        error.getCode(), correlation, error.getMessage(), error.getFailingTicketCodes()));
    }

    @ExceptionHandler(SettlementUnprocessableException.class)
    ResponseEntity<SettlementProblem> namedUnprocessable(SettlementUnprocessableException error,
                                                         HttpServletRequest request) {
        return respond(HttpStatus.UNPROCESSABLE_ENTITY, error.getMessage(), List.of(), request);
    }

    /** T154: a refused or unavailable receipt image keeps its own named code (415, 413, 503). */
    @ExceptionHandler(SettlementReceiptException.class)
    ResponseEntity<SettlementProblem> receiptImage(SettlementReceiptException error, HttpServletRequest request) {
        return respond(HttpStatus.valueOf(error.failure().httpStatus()), error.failure().code(), List.of(), request);
    }

    /** T154: a file over the multipart limit; only the receipt-image route takes uploads in 003.3. */
    @ExceptionHandler(MaxUploadSizeExceededException.class)
    ResponseEntity<SettlementProblem> uploadTooLarge(MaxUploadSizeExceededException error, HttpServletRequest request) {
        return respond(HttpStatus.PAYLOAD_TOO_LARGE, SettlementReceiptException.Failure.TOO_LARGE.code(),
                List.of(), request);
    }

    @ExceptionHandler(ReconciliationSourceUnavailableException.class)
    ResponseEntity<SettlementProblem> reconciliationSourceUnavailable(ReconciliationSourceUnavailableException error,
                                                                      HttpServletRequest request) {
        return respond(HttpStatus.SERVICE_UNAVAILABLE, "RECONCILIATION_SOURCE_UNAVAILABLE", List.of(), request);
    }

    /** Audit review (003.2 FR-049/FR-050): a malformed filter, cursor or limit is a plain 400 VALIDATION_ERROR. */
    @ExceptionHandler(SettlementAuditQueryException.class)
    ResponseEntity<SettlementProblem> auditQuery(SettlementAuditQueryException error, HttpServletRequest request) {
        return respond(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR",
                List.of(new SettlementProblem.FieldError(error.getField(), safe(error.getMessage()))), request);
    }

    @ExceptionHandler(WorkshopSettlementValidationException.class)
    ResponseEntity<SettlementProblem> businessValidation(WorkshopSettlementValidationException error, HttpServletRequest request) {
        // A named refusal keeps its own code so the screen can say what to fix; free text stays behind the generic one.
        String message = error.getMessage();
        String code = message != null && message.matches("[A-Z][A-Z0-9_]+") ? message : "SETTLEMENT_VALIDATION_ERROR";
        return respond(HttpStatus.UNPROCESSABLE_ENTITY, code, List.of(), request);
    }

    private static ResponseEntity<SettlementProblem> respond(HttpStatus status, String code,
                                                               List<SettlementProblem.FieldError> fields,
                                                               HttpServletRequest request) {
        String correlation = CorrelationIdFilter.current(request);
        return ResponseEntity.status(status).body(new SettlementProblem(code, correlation, fields));
    }

    private static String safe(String value) { return value == null || value.isBlank() ? "invalid value" : value; }
}
