package edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.controller;

import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dto.BookingSettingsDto;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.service.OperationsDeniedAttemptRecorder;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.service.OperationsRestIdempotencyService;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.service.WorkshopBookingSettingsService;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.service.WorkshopPackageAuthorizationService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** 003.2 FR-075: public read; only an active Manager replaces the settings. */
@RestController
@RequestMapping("/api/v1/workshop-booking-settings")
@RequiredArgsConstructor
public class WorkshopBookingSettingsController {

    private final WorkshopBookingSettingsService settingsService;
    private final WorkshopPackageAuthorizationService packageAuthorization;
    private final OperationsDeniedAttemptRecorder deniedAttemptRecorder;
    private final OperationsRestIdempotencyService restIdempotency;

    @GetMapping
    public BookingSettingsDto get() {
        return settingsService.read();
    }

    @PutMapping
    public BookingSettingsDto put(
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @RequestHeader(value = "X-Correlation-Id", required = false) String correlationReference,
            @RequestHeader(value = "Idempotency-Key", required = true) String idempotencyKey,
            @Valid @RequestBody BookingSettingsDto request) {
        Long actorId = deniedAttemptRecorder.guard(WorkshopBookingSettingsService.AUDIT_ACTION, null, authorization,
                correlationReference, () -> packageAuthorization.requireActiveManager(authorization));
        return restIdempotency.execute(OperationsRestIdempotencyService.AUTHORIZED_BY_CALLER, idempotencyKey,
                "REST:PUT:/api/v1/workshop-booking-settings", "workshop-booking-settings", request,
                BookingSettingsDto.class,
                () -> settingsService.update(actorId, request, correlationReference));
    }
}
