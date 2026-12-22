package edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.service;

import com.fasterxml.jackson.core.io.JsonStringEncoder;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountSummary;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dao.OperationsAuditEventRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dao.WorkshopSessionRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dto.*;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.ArrayList;
import java.util.List;

/**
 * Scoped Workshop Session management service adapting to canonical WorkshopLocation.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class WorkshopSessionService {

    private static final ZoneId WORKSHOP_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    /** How far ahead a session may be created (003.2 "Session creation horizon", decision 2026-12-22). */
    static final int MAX_CREATION_DAYS = 365;

    private final WorkshopSessionRepository sessionRepository;
    private final WorkshopLocationService locationService;
    private final WorkshopSlotService slotService;
    private final WorkshopOperationsAuthorizationService authorizationService;
    private final OperationsAuditEventRepository auditEventRepository;
    private final CapacityHoldService capacityHoldService;
    private final StaffAutoAssignmentService staffAutoAssignmentService;
    private final edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dao.SessionStaffAssignmentRepository staffAssignmentRepository;

    @Transactional
    public SessionResponse createSession(String authHeader, SessionRequest request) {
        AccountSummary actor = authorizationService.requireGlobalManager(authHeader);
        validateSessionRequest(request);

        WorkshopLocation location = locationService.requireLocationEntityInScope(authHeader, request.getLocationId());
        WorkshopSlot slot = slotService.requireSlotEntityInScope(authHeader, request.getSlotId());

        if (!slot.getLocation().getId().equals(location.getId())) {
            throw new WorkshopValidationException("Configured slot does not belong to the target location");
        }
        requireOpenForNewSessions(location, slot);

        ZonedDateTime now = Instant.now().atZone(WORKSHOP_ZONE);
        LocalDate today = now.toLocalDate();
        LocalDate workshopDate = request.getWorkshopDate();

        ZonedDateTime sessionStart = workshopDate.atTime(slot.getStartTime()).atZone(WORKSHOP_ZONE);
        if (!sessionStart.isAfter(now)) {
            throw new WorkshopValidationException("Workshop session start must be strictly in the future");
        }
        if (workshopDate.isAfter(today.plusDays(MAX_CREATION_DAYS))) {
            throw new WorkshopValidationException(
                    "Workshop session date cannot exceed " + MAX_CREATION_DAYS + " days in the future");
        }

        // Unique (location_id, workshop_date, slot_id)
        if (sessionRepository.existsByLocationIdAndWorkshopDateAndSlotId(location.getId(), workshopDate, slot.getId())) {
            log.warn("Duplicate session rejection: locationId={}, date={}, slotId={}", location.getId(), workshopDate, slot.getId());
            throw new WorkshopDuplicateSessionException("A session already exists for location " + location.getCode() +
                    ", date " + workshopDate + ", and slot " + slot.getLabel());
        }

        Instant scheduledStartAt = sessionStart.toInstant();
        Instant scheduledEndAt = workshopDate.atTime(slot.getEndTime()).atZone(WORKSHOP_ZONE).toInstant();

        int capacity = request.getCapacity() == null ? 0 : request.getCapacity();
        requireCapacityInRange(capacity);

        Instant checkInOpensAt;
        CheckInOpeningSource openingSource;
        if (request.getCheckInOpensAt() != null) {
            requireCheckInNotAfterStart(request.getCheckInOpensAt(), scheduledStartAt);
            checkInOpensAt = request.getCheckInOpensAt();
            openingSource = CheckInOpeningSource.MANAGER_SET;
        } else {
            checkInOpensAt = scheduledStartAt.minusSeconds(3600); // Default 60 minutes before start
            openingSource = CheckInOpeningSource.DEFAULT;
        }

        SessionState state = request.getInitialState() != null ? request.getInitialState() : SessionState.DRAFT;
        if (state != SessionState.DRAFT && state != SessionState.PUBLISHED) {
            throw new WorkshopValidationException("Initial state must be DRAFT or PUBLISHED");
        }

        WorkshopSession session = WorkshopSession.builder()
                .reference(UUID.randomUUID().toString())
                .location(location)
                .slot(slot)
                .workshopDate(workshopDate)
                .scheduledStartAt(scheduledStartAt)
                .scheduledEndAt(scheduledEndAt)
                .checkInOpensAt(checkInOpensAt)
                .checkInOpeningSource(openingSource)
                .capacity(capacity)
                .state(state)
                .build();

        WorkshopSession saved = sessionRepository.save(session);
        log.info("Created workshop session id={}, reference={}, state={}, location={}",
                saved.getId(), saved.getReference(), saved.getState(), location.getCode());

        recordSessionCreated(saved, actor.accountId());
        staffAutoAssignmentService.assignRosterToNewSession(saved, actor.accountId());
        if (openingSource == CheckInOpeningSource.MANAGER_SET) {
            recordAudit(saved.getId(), actor.accountId(), "CHECK_IN_OVERRIDE_CONFIGURED", "SUCCESS",
                    "{\"checkInOpensAt\":\"" + checkInOpensAt + "\"}");
        }
        return toSessionResponse(saved);
    }

    @Transactional
    public BulkGenerationResponse generateBulkSessions(String authHeader, BulkSessionRequest request) {
        AccountSummary actor = authorizationService.requireGlobalManager(authHeader);
        validateBulkRequest(request);

        ZonedDateTime now = Instant.now().atZone(WORKSHOP_ZONE);
        LocalDate today = now.toLocalDate();
        if (request.getTo().isAfter(today.plusDays(MAX_CREATION_DAYS))) {
            throw new WorkshopValidationException(
                    "Bulk generation range cannot exceed " + MAX_CREATION_DAYS + " days in the future");
        }

        SessionState initialState = request.getInitialState() != null ? request.getInitialState() : SessionState.DRAFT;
        if (initialState != SessionState.DRAFT && initialState != SessionState.PUBLISHED) {
            throw new WorkshopValidationException("Initial state must be DRAFT or PUBLISHED");
        }

        WorkshopLocation location = locationService.requireLocationEntityInScope(authHeader, request.getLocationId());
        List<WorkshopSlot> slots = request.getSlotIds().stream()
                .map(slotId -> slotService.requireSlotEntityInScope(authHeader, slotId))
                .toList();

        for (WorkshopSlot slot : slots) {
            if (!slot.getLocation().getId().equals(location.getId())) {
                throw new WorkshopValidationException("Slot " + slot.getReference() + " does not belong to location " + location.getCode());
            }
            requireOpenForNewSessions(location, slot);
        }

        List<String> createdSessionIds = new ArrayList<>();
        List<String> skippedDuplicates = new ArrayList<>();

        LocalDate current = request.getFrom();
        while (!current.isAfter(request.getTo())) {
            if (request.getWeekdays().contains(current.getDayOfWeek())) {
                for (WorkshopSlot slot : slots) {
                    ZonedDateTime sessionStart = current.atTime(slot.getStartTime()).atZone(WORKSHOP_ZONE);
                    if (!sessionStart.isAfter(now)) {
                        continue;
                    }

                    String duplicateKey = location.getCode() + "-" + current + "-" + slot.getLabel();
                    if (sessionRepository.existsByLocationIdAndWorkshopDateAndSlotId(location.getId(), current, slot.getId())) {
                        skippedDuplicates.add(duplicateKey);
                    } else {
                        Instant scheduledStartAt = sessionStart.toInstant();
                        Instant scheduledEndAt = current.atTime(slot.getEndTime()).atZone(WORKSHOP_ZONE).toInstant();
                        Instant checkInOpensAt = scheduledStartAt.minusSeconds(3600);

                        WorkshopSession session = WorkshopSession.builder()
                                .reference(UUID.randomUUID().toString())
                                .location(location)
                                .slot(slot)
                                .workshopDate(current)
                                .scheduledStartAt(scheduledStartAt)
                                .scheduledEndAt(scheduledEndAt)
                                .checkInOpensAt(checkInOpensAt)
                                .checkInOpeningSource(CheckInOpeningSource.DEFAULT)
                                .capacity(request.getCapacity())
                                .state(initialState)
                                .build();

                        WorkshopSession saved = sessionRepository.save(session);
                        recordSessionCreated(saved, actor.accountId());
                        staffAutoAssignmentService.assignRosterToNewSession(saved, actor.accountId());
                        createdSessionIds.add(saved.getReference());
                    }
                }
            }
            current = current.plusDays(1);
        }

        log.info("Bulk session generation completed: created={}, skippedDuplicates={}",
                createdSessionIds.size(), skippedDuplicates.size());

        return BulkGenerationResponse.builder()
                .createdSessionIds(createdSessionIds)
                .skippedDuplicates(skippedDuplicates)
                .build();
    }

    /** FR-001e, FR-012c: a stopped slot or a deactivated location takes no new session; existing ones are untouched. */
    private static void requireOpenForNewSessions(WorkshopLocation location, WorkshopSlot slot) {
        if (!location.isActive()) {
            throw new WorkshopValidationException("Location " + location.getCode() + " is inactive and takes no new session");
        }
        if (!slot.isActive()) {
            throw new WorkshopValidationException("Slot " + slot.getLabel() + " is inactive and takes no new session");
        }
    }

    @Transactional(readOnly = true)
    public List<SessionResponse> searchSessions(String authHeader, Long locationId,
                                                LocalDate from, LocalDate to, SessionState state) {
        AccountSummary actor = authorizationService.authenticate(authHeader);
        // Only a Manager or an assigned Staff reads sessions; an Admin (FR-012c) or any other role is refused, not shown an empty list.
        if (!authorizationService.isManager(actor) && !authorizationService.isStaff(actor)) {
            throw new WorkshopForbiddenException("Access denied: Actor cannot list workshop sessions");
        }

        List<Long> allowedLocationIds;
        if (locationId != null) {
            WorkshopLocation location = locationService.requireLocationEntityInScope(authHeader, locationId);
            allowedLocationIds = List.of(location.getId());
        } else {
            if (authorizationService.isManager(actor)) {
                allowedLocationIds = null;
            } else {
                allowedLocationIds = authorizationService.getLocationScope(actor.accountId());
                if (allowedLocationIds == null || allowedLocationIds.isEmpty()) {
                    return List.of();
                }
            }
        }

        // A Staff member sees only the sessions they are assigned to; Manager sees all in scope.
        java.util.Set<Long> assignedSessionIds = authorizationService.isGlobalWorkshopActor(actor) ? null
                : staffAssignmentRepository.findByAccountIdAndActiveTrue(actor.accountId()).stream()
                        .map(assignment -> assignment.getSession().getId())
                        .collect(java.util.stream.Collectors.toSet());

        List<WorkshopSession> found = sessionRepository.search(
                allowedLocationIds != null, allowedLocationIds == null ? List.of(-1L) : allowedLocationIds,
                assignedSessionIds != null,
                assignedSessionIds == null || assignedSessionIds.isEmpty() ? List.of(-1L) : assignedSessionIds,
                from, to, state);
        java.util.Map<Long, Integer> bookedSeats = capacityHoldService.confirmedSeatsBySession(
                found.stream().map(WorkshopSession::getId).toList());
        return found.stream().map(session -> toSessionResponse(session, bookedSeats)).toList();
    }

    @Transactional(readOnly = true)
    public SessionResponse getSessionByReference(String authHeader, String sessionReference) {
        WorkshopSession session = requireSessionEntityInScope(authHeader, sessionReference);
        return toSessionResponse(session);
    }

    @Transactional
    public SessionResponse updateSession(String authHeader, String sessionReference, SessionRequest request) {
        AccountSummary actor = authorizationService.requireGlobalManager(authHeader);
        WorkshopSession session = requireSessionEntityInScope(authHeader, sessionReference);

        if (request == null) {
            throw new WorkshopValidationException("Session update request must not be null");
        }

        // T112 (2026-11-15): compare the client's version with the stored one before applying anything.
        if (request.getVersion() != null && !request.getVersion().equals(session.getVersion())) {
            throw new org.springframework.orm.ObjectOptimisticLockingFailureException(
                    WorkshopSession.class, session.getReference());
        }

        // T112 (decided 2026-11-14): V1 edits only capacity and the check-in override. Moving a session to another
        // slot, location or date is refused, never silently ignored; echoing the current values is accepted.
        if ((request.getLocationId() != null && !request.getLocationId().equals(session.getLocation().getId()))
                || (request.getSlotId() != null && !request.getSlotId().equals(session.getSlot().getReference()))
                || (request.getWorkshopDate() != null && !request.getWorkshopDate().equals(session.getWorkshopDate()))) {
            throw new WorkshopValidationException(
                    "Slot, location and date of an existing session cannot be changed; create a new session instead");
        }

        // A session that is finished, cancelled or waiting for its cancellation keeps its capacity and check-in time.
        if ((request.getCapacity() != null || request.getCheckInOpensAt() != null)
                && (session.getState() == SessionState.ATTENDANCE_FINALIZED
                || session.getState() == SessionState.CANCELLED
                || session.getState() == SessionState.CANCELLATION_REQUESTED)) {
            throw new WorkshopValidationException(
                    "Capacity and check-in time cannot be changed once the session is finalized, cancelled or awaiting cancellation");
        }

        if (request.getCapacity() != null) {
            requireCapacityInRange(request.getCapacity());
            capacityHoldService.validateCapacityReduction(session.getId(), request.getCapacity());
            int priorCapacity = session.getCapacity();
            session.setCapacity(request.getCapacity());
            if (priorCapacity != request.getCapacity()) {
                recordAudit(session.getId(), actor.accountId(), "SESSION_CAPACITY_CHANGED", "SUCCESS",
                        "{\"priorCapacity\":" + priorCapacity + ",\"newCapacity\":" + request.getCapacity() + "}");
            }
        }

        if (request.getCheckInOpensAt() != null) {
            if (session.getState() == SessionState.IN_PROGRESS ||
                session.getState() == SessionState.ATTENDANCE_FINALIZED ||
                session.getState() == SessionState.CANCELLED) {
                throw new WorkshopValidationException("check_in_opens_at cannot be modified once session is IN_PROGRESS or finalized");
            }
            requireCheckInNotAfterStart(request.getCheckInOpensAt(), session.getScheduledStartAt());
            session.setCheckInOpensAt(request.getCheckInOpensAt());
            session.setCheckInOpeningSource(CheckInOpeningSource.MANAGER_SET);

            recordAudit(session.getId(), actor.accountId(), "CHECK_IN_OVERRIDE_UPDATED", "SUCCESS",
                    "{\"checkInOpensAt\":\"" + request.getCheckInOpensAt() + "\"}");
        }

        WorkshopSession updated = sessionRepository.saveAndFlush(session);
        return toSessionResponse(updated);
    }

    /**
     * 003.2 FR-035 / T095: a Manager sets this session's reschedule quota, or clears it (null) so the session
     * follows the default again. 0 closes the session to customer changes. The used count is never reset here,
     * because the tickets already moved in keep their seat.
     */
    @Transactional
    public SessionResponse setRescheduleQuota(String authHeader, String sessionReference,
                                              RescheduleQuotaRequest request) {
        AccountSummary actor = authorizationService.requireGlobalManager(authHeader);
        if (request == null || request.getReason() == null || request.getReason().isBlank()) {
            throw new WorkshopValidationException("A reason is required to change the reschedule quota");
        }
        if (request.getQuota() != null && request.getQuota() < 0) {
            throw new WorkshopValidationException("quota must not be negative");
        }
        WorkshopSession session = sessionRepository.findByReference(sessionReference)
                .orElseThrow(() -> new WorkshopNotFoundException(
                        "Workshop session not found with reference " + sessionReference));
        if (session.getState() == SessionState.ATTENDANCE_FINALIZED
                || session.getState() == SessionState.CANCELLED) {
            throw new WorkshopValidationException(
                    "The reschedule quota cannot be changed once the session is finalized or cancelled");
        }
        Integer priorQuota = session.getRescheduleQuotaOverride();
        session.setRescheduleQuotaOverride(request.getQuota());
        WorkshopSession saved = sessionRepository.save(session);
        recordAudit(saved.getId(), actor.accountId(), "RESCHEDULE_QUOTA_SET", "SUCCESS",
                "{\"priorQuota\":" + priorQuota + ",\"quota\":" + request.getQuota()
                        + ",\"effective\":" + saved.effectiveRescheduleQuota() + ",\"reason\":\""
                        + new String(JsonStringEncoder.getInstance().quoteAsString(request.getReason().trim())) + "\"}");
        return toSessionResponse(saved);
    }

    @Transactional(readOnly = true)
    public WorkshopSession requireSessionEntityInScope(String authHeader, String sessionReference) {
        WorkshopSession session = sessionRepository.findByReference(sessionReference)
                .orElseThrow(() -> new WorkshopNotFoundException("Workshop session not found with reference " + sessionReference));

        locationService.requireLocationEntityInScope(authHeader, session.getLocation().getId());
        // A Staff member may open a session only while assigned to it.
        AccountSummary actor = authorizationService.authenticate(authHeader);
        if (!authorizationService.isGlobalWorkshopActor(actor)) {
            authorizationService.requireAssignment(actor, session.getId());
        }
        return session;
    }

    private void validateSessionRequest(SessionRequest request) {
        if (request == null) {
            throw new WorkshopValidationException("Session request must not be null");
        }
        if (request.getLocationId() == null) {
            throw new WorkshopValidationException("Location ID is required");
        }
        if (request.getSlotId() == null || request.getSlotId().isBlank()) {
            throw new WorkshopValidationException("Slot ID is required");
        }
        if (request.getWorkshopDate() == null) {
            throw new WorkshopValidationException("Workshop date is required");
        }
        if (request.getCapacity() != null) {
            requireCapacityInRange(request.getCapacity());
        }
    }

    private static void requireCapacityInRange(int capacity) {
        if (capacity < 1) {
            throw new WorkshopValidationException("Session capacity must be at least 1");
        }
        // No upper limit (owner, 2026-12-22): a shop decides how large a session can grow.
    }

    /** Decided 2026-11-30 (003 owner): check-in opens at or before the scheduled start, never later. */
    private static void requireCheckInNotAfterStart(Instant checkInOpensAt, Instant scheduledStartAt) {
        if (scheduledStartAt != null && checkInOpensAt.isAfter(scheduledStartAt)) {
            throw new WorkshopValidationException("check_in_opens_at must be at or before the session start");
        }
    }

    private void validateBulkRequest(BulkSessionRequest request) {
        if (request == null) {
            throw new WorkshopValidationException("Bulk session request must not be null");
        }
        if (request.getLocationId() == null) {
            throw new WorkshopValidationException("Location ID is required");
        }
        if (request.getSlotIds() == null || request.getSlotIds().isEmpty()) {
            throw new WorkshopValidationException("At least one slot ID is required");
        }
        if (request.getFrom() == null || request.getTo() == null) {
            throw new WorkshopValidationException("From and To dates are required");
        }
        if (request.getFrom().isAfter(request.getTo())) {
            throw new WorkshopValidationException("From date cannot be after To date");
        }
        if (request.getWeekdays() == null || request.getWeekdays().isEmpty()) {
            throw new WorkshopValidationException("At least one weekday must be specified");
        }
        requireCapacityInRange(request.getCapacity() == null ? 0 : request.getCapacity());
    }

    /** FR-007c: one audit event per created session (single or bulk), with the values it was created with. */
    private void recordSessionCreated(WorkshopSession saved, Long actorId) {
        recordAudit(saved.getId(), actorId, "SESSION_CREATED", "SUCCESS",
                "{\"locationId\":" + saved.getLocation().getId() + ",\"slotReference\":\"" + saved.getSlot().getReference()
                        + "\",\"workshopDate\":\"" + saved.getWorkshopDate() + "\",\"capacity\":" + saved.getCapacity()
                        + ",\"state\":\"" + saved.getState() + "\"}");
    }

    private void recordAudit(Long sessionId, Long actorId, String action, String outcome, String metadata) {
        try {
            OperationsAuditEvent event = OperationsAuditEvent.builder()
                    .sessionId(sessionId)
                    .actorId(actorId)
                    .action(action)
                    .outcome(outcome)
                    .correlationId(UUID.randomUUID().toString())
                    .metadata(metadata)
                    .build();
            auditEventRepository.save(event);
        } catch (Exception e) {
            log.warn("Failed to record audit event: action={}, error={}", action, e.getMessage());
        }
    }

    private SessionResponse toSessionResponse(WorkshopSession session) {
        return toSessionResponse(session, capacityHoldService.confirmedSeatsBySession(List.of(session.getId())));
    }

    private SessionResponse toSessionResponse(WorkshopSession session, java.util.Map<Long, Integer> bookedSeats) {
        List<Long> assignedStaff = staffAssignmentRepository.findBySessionIdAndActiveTrue(session.getId()).stream().map(edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.SessionStaffAssignment::getAccountId).sorted().toList();
        return SessionResponse.builder()
                .id(session.getReference())
                .locationId(session.getLocation().getId())
                .locationName(session.getLocation().getDisplayName())
                .slotId(session.getSlot().getReference())
                .workshopDate(session.getWorkshopDate())
                .scheduledStartAt(session.getScheduledStartAt())
                .scheduledEndAt(session.getScheduledEndAt())
                .checkInOpensAt(session.getCheckInOpensAt())
                .checkInOpeningSource(session.getCheckInOpeningSource())
                .capacity(session.getCapacity())
                .bookedSeats(bookedSeats.getOrDefault(session.getId(), 0))
                .version(session.getVersion())
                .state(session.getState())
                .rescheduleQuota(session.effectiveRescheduleQuota())
                .rescheduleQuotaOverridden(session.getRescheduleQuotaOverride() != null)
                .rescheduleQuotaUsed(session.getRescheduleQuotaUsed() == null ? 0 : session.getRescheduleQuotaUsed())
                .assignedStaffAccountIds(assignedStaff)
                .missingStaff(WorkshopResponsibilityService.isMissingStaff(session, !assignedStaff.isEmpty(), java.time.Instant.now()))
                .build();
    }
}
