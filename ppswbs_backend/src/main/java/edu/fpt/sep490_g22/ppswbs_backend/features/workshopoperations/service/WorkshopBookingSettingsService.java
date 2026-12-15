package edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dao.OperationsAuditEventRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dao.WorkshopBookingSettingsRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dto.BookingSettingsDto;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.OperationsAuditEvent;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.WorkshopBookingSettings;
import lombok.RequiredArgsConstructor;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

/** 003.2 FR-075: the only reader and writer of the booking settings. No cache. */
@Service
@RequiredArgsConstructor
public class WorkshopBookingSettingsService {

    public static final String AUDIT_ACTION = "WORKSHOP_BOOKING_SETTINGS_CHANGED";

    private final WorkshopBookingSettingsRepository repository;
    private final OperationsAuditEventRepository auditRepository;
    private final ObjectMapper objectMapper;

    @Transactional(readOnly = true)
    public BookingSettingsDto read() {
        return toDto(current());
    }

    /** All three values are replaced; one audit event per changed value, none when nothing changes. */
    @Transactional
    public BookingSettingsDto update(Long actorId, BookingSettingsDto request, String correlationReference) {
        WorkshopBookingSettings row = current();
        if (request.version() != row.getVersion().longValue()) {
            throw new WorkshopBookingSettingsConflictException();
        }
        Map<String, long[]> changes = new LinkedHashMap<>();
        track(changes, "lateBookingLimitMinutes", row.getLateBookingLimitMinutes(), request.lateBookingLimitMinutes());
        track(changes, "furthestBookingDays", row.getFurthestBookingDays(), request.furthestBookingDays());
        track(changes, "depositPerTicketVnd", row.getDepositPerTicketVnd(), request.depositPerTicketVnd());
        if (changes.isEmpty()) {
            return toDto(row);
        }
        row.setLateBookingLimitMinutes(request.lateBookingLimitMinutes());
        row.setFurthestBookingDays(request.furthestBookingDays());
        row.setDepositPerTicketVnd(request.depositPerTicketVnd());
        try {
            row = repository.saveAndFlush(row);
        } catch (ObjectOptimisticLockingFailureException stale) {
            throw new WorkshopBookingSettingsConflictException();
        }
        String correlationId = correlationReference == null || correlationReference.isBlank()
                ? UUID.randomUUID().toString() : correlationReference;
        changes.forEach((name, values) -> recordAudit(actorId, name, values[0], values[1], correlationId));
        return toDto(row);
    }

    private WorkshopBookingSettings current() {
        return repository.findById(WorkshopBookingSettings.SINGLETON_ID)
                .orElseThrow(() -> new IllegalStateException("Workshop booking settings are not seeded"));
    }

    private static void track(Map<String, long[]> changes, String name, long from, long to) {
        if (from != to) {
            changes.put(name, new long[] { from, to });
        }
    }

    private void recordAudit(Long actorId, String name, long from, long to, String correlationId) {
        Map<String, Object> metadata = new LinkedHashMap<>();
        metadata.put("settingName", name);
        metadata.put("oldValue", from);
        metadata.put("newValue", to);
        try {
            auditRepository.save(OperationsAuditEvent.builder()
                    .actorId(actorId)
                    .action(AUDIT_ACTION)
                    .outcome("SUCCESS")
                    .correlationId(correlationId)
                    .metadata(objectMapper.writeValueAsString(metadata))
                    .build());
        } catch (JsonProcessingException exception) {
            throw new IllegalStateException("Could not serialize safe settings audit metadata", exception);
        }
    }

    private static BookingSettingsDto toDto(WorkshopBookingSettings row) {
        return new BookingSettingsDto(row.getLateBookingLimitMinutes(), row.getFurthestBookingDays(),
                row.getDepositPerTicketVnd(), row.getVersion());
    }
}
