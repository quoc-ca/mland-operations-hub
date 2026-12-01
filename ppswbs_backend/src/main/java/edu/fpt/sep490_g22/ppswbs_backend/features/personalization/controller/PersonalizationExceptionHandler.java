package edu.fpt.sep490_g22.ppswbs_backend.features.personalization.controller;

import com.fasterxml.jackson.databind.JsonMappingException;
import edu.fpt.sep490_g22.ppswbs_backend.common.CorrelationIdFilter;
import edu.fpt.sep490_g22.ppswbs_backend.common.ErrorResponse;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.service.PersonalizationErrorCode;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.service.PersonalizationException;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import java.time.Instant;
import java.util.List;
import java.util.stream.Collectors;

/**
 * Maps personalization failures to the shared {@link ErrorResponse} (015 T009, contract {@code ErrorResponse}).
 * Scoped to this module; never exposes the member, product IDs, request body or stack traces. Responses are not cached.
 */
// Ordered first: 001 registers an advice for the whole application package that would otherwise answer 500.
@Order(Ordered.HIGHEST_PRECEDENCE)
@RestControllerAdvice(basePackages = "edu.fpt.sep490_g22.ppswbs_backend.features.personalization")
public class PersonalizationExceptionHandler {

    @ExceptionHandler(PersonalizationException.class)
    ResponseEntity<ErrorResponse> handlePersonalization(PersonalizationException error, HttpServletRequest request) {
        return respond(error.code(), List.of(), request);
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    ResponseEntity<ErrorResponse> handleInvalidBody(MethodArgumentNotValidException error, HttpServletRequest request) {
        List<ErrorResponse.FieldError> fields = error.getBindingResult().getFieldErrors().stream()
                .map(field -> new ErrorResponse.FieldError(field.getField(), "This value is not valid."))
                .toList();
        return respond(PersonalizationErrorCode.VALIDATION_FAILED, fields, request);
    }

    /** Malformed JSON, a wrong type or an unknown enum value (for example state NOT_ANSWERED) is 400. */
    @ExceptionHandler(HttpMessageNotReadableException.class)
    ResponseEntity<ErrorResponse> handleUnreadable(HttpMessageNotReadableException error, HttpServletRequest request) {
        List<ErrorResponse.FieldError> fields = List.of();
        if (error.getMostSpecificCause() instanceof JsonMappingException mapping && !mapping.getPath().isEmpty()) {
            String path = mapping.getPath().stream()
                    .map(reference -> reference.getFieldName() != null
                            ? reference.getFieldName() : "[" + reference.getIndex() + "]")
                    .collect(Collectors.joining("."));
            fields = List.of(new ErrorResponse.FieldError(path, "This value is not valid."));
        }
        return respond(PersonalizationErrorCode.VALIDATION_FAILED, fields, request);
    }

    static HttpStatus status(PersonalizationErrorCode code) {
        return switch (code) {
            case PERSONALIZATION_MEMBER_REQUIRED -> HttpStatus.FORBIDDEN;
            case VALIDATION_FAILED -> HttpStatus.BAD_REQUEST;
        };
    }

    private static ResponseEntity<ErrorResponse> respond(PersonalizationErrorCode code,
                                                         List<ErrorResponse.FieldError> fields,
                                                         HttpServletRequest request) {
        ErrorResponse body = new ErrorResponse(code.name(), code.safeMessage(), CorrelationIdFilter.current(request),
                Instant.now(), fields);
        return ResponseEntity.status(status(code))
                .cacheControl(CacheControl.noStore())
                .contentType(MediaType.APPLICATION_JSON)
                .body(body);
    }
}
