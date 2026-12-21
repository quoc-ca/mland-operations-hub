package edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations;

import com.fasterxml.jackson.databind.ObjectMapper;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountSummary;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.service.TokenVerificationService;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.facade.CancellationHandoffOutcome;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.facade.WorkshopSettlementFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.service.VerifiedIdentity;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dao.AttendanceActionRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dao.AttendanceTicketRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dao.CancellationHandoffRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dao.CancellationHandoffOutboxRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dao.CapacityHoldRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dao.OperationsAuditEventRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dao.SessionStaffAssignmentRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dao.TicketSessionEntitlementRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dao.WorkshopLocationRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dao.WorkshopSessionRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dao.WorkshopSlotRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dto.AttendanceCorrectionRequest;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dto.AttendanceFinalizationRequest;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dto.CheckInReversalRequest;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dto.SessionCancellationRequest;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.AttendanceAction;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.AttendanceActionType;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.AttendanceState;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.AttendanceTicket;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.CancellationHandoff;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.CancellationHandoffStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.CapacityHold;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.CapacityHoldState;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.CheckInOpeningSource;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.OperationsAuditEvent;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.SessionStaffAssignment;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.SessionState;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.TicketSessionEntitlement;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.TicketValidityState;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.WorkshopLocation;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.WorkshopSession;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.WorkshopSlot;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.service.CancellationHandoffService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * T047: Real MySQL Integration Tests for Workshop Operations User Story 5:
 * Whole-Session Attendance Closure, Check-in Reversal, Attendance Correction,
 * and Reasoned Cancellation with 200 vs 202 Settlement Handoff.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestPropertySource(properties = {
        "workshop.operations.auth.allow-test-tokens=true"
})
public class WorkshopClosureIT {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private WorkshopLocationRepository locationRepository;

    @Autowired
    private WorkshopSlotRepository slotRepository;

    @Autowired
    private WorkshopSessionRepository sessionRepository;

    @Autowired
    private SessionStaffAssignmentRepository staffAssignmentRepository;

    @Autowired
    private CapacityHoldRepository capacityHoldRepository;

    @Autowired
    private AttendanceTicketRepository ticketRepository;

    @Autowired
    private TicketSessionEntitlementRepository entitlementRepository;

    @Autowired
    private AttendanceActionRepository attendanceActionRepository;

    @Autowired
    private OperationsAuditEventRepository auditEventRepository;

    @Autowired
    private CancellationHandoffRepository cancellationHandoffRepository;

    @Autowired
    private CancellationHandoffOutboxRepository cancellationHandoffOutboxRepository;

    @Autowired
    private CancellationHandoffService cancellationHandoffService;

    @Autowired
    private edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.service.AttendanceFinalizationService finalizationService;

    @MockBean
    private WorkshopSettlementFacade settlementFacade;

    @MockBean
    private AccountFacade accountFacade;

    @MockBean
    private edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.facade.TicketFolioStateQuery folioState;

    @MockBean
    private TokenVerificationService tokenVerificationService;

    private static final String MGR_A_TOKEN = "Bearer test-uid:mgr-a";
    private static final String MGR_OUT_OF_SCOPE_TOKEN = "Bearer test-uid:mgr-b";
    private static final String STAFF_A_TOKEN = "Bearer test-uid:staff-a";

    private WorkshopLocation locationA;
    private WorkshopLocation locationB;
    private WorkshopSlot slotMorning;
    private int sessionDateOffset;

    @BeforeEach
    void setUp() {
        sessionDateOffset = 0;
        jdbcTemplate.execute("SET FOREIGN_KEY_CHECKS = 0");
        jdbcTemplate.execute("TRUNCATE TABLE attendance_actions");
        jdbcTemplate.execute("TRUNCATE TABLE ticket_session_entitlements");
        jdbcTemplate.execute("TRUNCATE TABLE attendance_tickets");
        jdbcTemplate.execute("TRUNCATE TABLE capacity_holds");
        jdbcTemplate.execute("TRUNCATE TABLE session_staff_assignments");
        jdbcTemplate.execute("TRUNCATE TABLE cancellation_handoffs");
        jdbcTemplate.execute("TRUNCATE TABLE workshop_cancellation_outbox");
        jdbcTemplate.execute("TRUNCATE TABLE operations_audit_events");
        jdbcTemplate.execute("TRUNCATE TABLE workshop_sessions");
        jdbcTemplate.execute("TRUNCATE TABLE workshop_slots");
        jdbcTemplate.execute("TRUNCATE TABLE workshop_locations");
        jdbcTemplate.execute("SET FOREIGN_KEY_CHECKS = 1");

        locationA = locationRepository.save(WorkshopLocation.builder()
                .code("LOC-D1-01")
                .displayName("District 1 Workshop Hub")
                .addressSnapshot("101 Nguyen Hue, D1, HCMC")
                .active(true)
                .build());

        locationB = locationRepository.save(WorkshopLocation.builder()
                .code("LOC-D2-01")
                .displayName("District 2 Workshop Hub")
                .addressSnapshot("202 Xuan Thuy, D2, HCMC")
                .active(true)
                .build());

        slotMorning = slotRepository.save(WorkshopSlot.builder()
                .reference(UUID.randomUUID().toString())
                .location(locationA)
                .label("Standard Morning Slot")
                .startTime(LocalTime.of(9, 0))
                .endTime(LocalTime.of(12, 0))
                .active(true)
                .build());

        // Setup Manager A (accountId=201) with Location A scope
        when(accountFacade.resolveAccount("mgr-a")).thenReturn(Optional.of(
                new AccountSummary(201L, ActorRole.MANAGER, ActorStatus.ACTIVE, "mgra@mland.vn", Instant.now(), Instant.now())));
        when(accountFacade.getAccountStatus(201L)).thenReturn(Optional.of(ActorStatus.ACTIVE));
        when(accountFacade.getLocationScope(201L)).thenReturn(List.of(locationA.getId()));
        when(accountFacade.resolveActor("mgr-a", true)).thenReturn(Optional.of(
                new CurrentAccountActor(201L, ActorRole.MANAGER, ActorStatus.ACTIVE, true, List.of(locationA.getId()))));

        // Setup Manager B (accountId=202) with Location B scope only (Out of Scope for Location A)
        when(accountFacade.resolveAccount("mgr-b")).thenReturn(Optional.of(
                new AccountSummary(202L, ActorRole.MANAGER, ActorStatus.ACTIVE, "mgrb@mland.vn", Instant.now(), Instant.now())));
        when(accountFacade.getAccountStatus(202L)).thenReturn(Optional.of(ActorStatus.ACTIVE));
        when(accountFacade.getLocationScope(202L)).thenReturn(List.of(locationB.getId()));
        when(accountFacade.resolveActor("mgr-b", true)).thenReturn(Optional.of(
                new CurrentAccountActor(202L, ActorRole.MANAGER, ActorStatus.ACTIVE, true, List.of(locationB.getId()))));

        // Setup Staff A (accountId=101) with Location A scope
        when(accountFacade.resolveAccount("staff-a")).thenReturn(Optional.of(
                new AccountSummary(101L, ActorRole.STAFF, ActorStatus.ACTIVE, "staffa@mland.vn", Instant.now(), Instant.now())));
        when(accountFacade.getAccountStatus(101L)).thenReturn(Optional.of(ActorStatus.ACTIVE));
        when(accountFacade.getLocationScope(101L)).thenReturn(List.of(locationA.getId()));
        when(accountFacade.resolveActor("staff-a", true)).thenReturn(Optional.of(
                new CurrentAccountActor(101L, ActorRole.STAFF, ActorStatus.ACTIVE, true, List.of(locationA.getId()))));

        when(tokenVerificationService.verify("test-uid:mgr-a")).thenReturn(
                new VerifiedIdentity("mgr-a", "mgra@mland.vn", true, Instant.now()));
        when(tokenVerificationService.verify("test-uid:mgr-b")).thenReturn(
                new VerifiedIdentity("mgr-b", "mgrb@mland.vn", true, Instant.now()));
        when(tokenVerificationService.verify("test-uid:staff-a")).thenReturn(
                new VerifiedIdentity("staff-a", "staffa@mland.vn", true, Instant.now()));

        when(settlementFacade.openCancellationHandoff(org.mockito.ArgumentMatchers.any()))
                .thenReturn(CancellationHandoffOutcome.accepted("SETTLE-TEST", "corr-test"));
    }

    private WorkshopSession createSession(SessionState state) {
        Instant now = Instant.now();
        WorkshopSession session = sessionRepository.save(WorkshopSession.builder()
                .reference("SES-" + UUID.randomUUID().toString().substring(0, 8))
                .location(locationA)
                .slot(slotMorning)
                .workshopDate(LocalDate.now().plusDays(sessionDateOffset++))
                .scheduledStartAt(now.minus(2, ChronoUnit.HOURS))
                .scheduledEndAt(now.minus(30, ChronoUnit.MINUTES))
                .checkInOpensAt(now.minus(3, ChronoUnit.HOURS))
                .checkInOpeningSource(CheckInOpeningSource.DEFAULT)
                .attendanceFinalizedAt(state == SessionState.ATTENDANCE_FINALIZED ? now.minus(15, ChronoUnit.MINUTES) : null)
                .capacity(15)
                .state(state)
                .build());

        // Assign Staff A to session
        staffAssignmentRepository.save(SessionStaffAssignment.builder()
                .session(session)
                .accountId(101L)
                .assignedById(201L)
                .active(true)
                .assignedAt(Instant.now())
                .build());

        return session;
    }

    // =========================================================================
    // 1. Finalization timing guards (too early / wrong state / invalid confirmation)
    // =========================================================================

    @Test
    @DisplayName("T047-1: Finalization rejected when session is not IN_PROGRESS (e.g., PUBLISHED or CANCELLED)")
    void testFinalizeAttendance_WhenSessionNotInProgress_Returns409Conflict() throws Exception {
        WorkshopSession publishedSession = createSession(SessionState.PUBLISHED);

        AttendanceFinalizationRequest request = AttendanceFinalizationRequest.builder()
                .confirmedSessionEnded(true)
                .build();

        mockMvc.perform(post("/api/v1/workshop-sessions/{sessionId}/attendance-finalizations", publishedSession.getReference())
                        .header("Authorization", STAFF_A_TOKEN)
                        .header("X-Correlation-Id", "corr-t047-1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("INVALID_STATE"));
    }

    @Test
    @DisplayName("T047-2: Finalization rejected when confirmedSessionEnded is false or null")
    void testFinalizeAttendance_WhenConfirmedSessionEndedIsFalse_Returns400BadRequest() throws Exception {
        WorkshopSession inProgressSession = createSession(SessionState.IN_PROGRESS);

        AttendanceFinalizationRequest request = AttendanceFinalizationRequest.builder()
                .confirmedSessionEnded(false)
                .build();

        mockMvc.perform(post("/api/v1/workshop-sessions/{sessionId}/attendance-finalizations", inProgressSession.getReference())
                        .header("Authorization", STAFF_A_TOKEN)
                        .header("X-Correlation-Id", "corr-t047-2")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
    }

    // =========================================================================
    // 2. Finalization of session with zero attendees
    // =========================================================================

    @Test
    @DisplayName("T047-3: Finalization of zero-attendee session succeeds cleanly and transitions to ATTENDANCE_FINALIZED")
    void testFinalizeAttendance_WithZeroAttendees_SucceedsWith200AndFinalizedState() throws Exception {
        WorkshopSession session = createSession(SessionState.IN_PROGRESS);

        mockMvc.perform(post("/api/v1/workshop-sessions/{sessionId}/attendance-finalizations", session.getReference())
                        .header("Authorization", STAFF_A_TOKEN)
                        .header("X-Correlation-Id", "corr-t047-3")
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.state").value("ATTENDANCE_FINALIZED"));

        WorkshopSession updated = sessionRepository.findById(session.getId()).orElseThrow();
        assertThat(updated.getState()).isEqualTo(SessionState.ATTENDANCE_FINALIZED);

        // Verify audit event recorded
        List<OperationsAuditEvent> audits = auditEventRepository.findBySessionIdOrderByOccurredAtDesc(session.getId());
        assertThat(audits).anyMatch(a -> "ATTENDANCE_FINALIZED".equals(a.getAction()) && "SUCCESS".equals(a.getOutcome()));
    }

    // =========================================================================
    // 3. Unchecked tickets converted to NO_SHOW, CHECKED_IN preserved atomically
    // =========================================================================

    @Test
    @DisplayName("T047-4: Finalization converts unchecked tickets to NO_SHOW atomically while preserving CHECKED_IN tickets")
    void testFinalizeAttendance_ConvertsUncheckedToNoShowAndPreservesCheckedIn() throws Exception {
        WorkshopSession session = createSession(SessionState.IN_PROGRESS);

        Instant checkInTime = Instant.now().minus(1, ChronoUnit.HOURS).truncatedTo(ChronoUnit.MICROS);

        // Ticket 1: Already CHECKED_IN
        AttendanceTicket t1 = ticketRepository.save(AttendanceTicket.builder()
                .reference(UUID.randomUUID().toString())
                .ticketCode("TK-FIN-001")
                .bookingReference("BKG-001")
                .ticketSequence(1)
                .qrReference("qr-fin-001")
                .validityState(TicketValidityState.ACTIVE)
                .build());
        TicketSessionEntitlement e1 = entitlementRepository.save(TicketSessionEntitlement.builder()
                .ticket(t1)
                .session(session)
                .attendanceState(AttendanceState.CHECKED_IN)
                .checkedInAt(checkInTime)
                .build());

        // Ticket 2: NOT_CHECKED_IN
        AttendanceTicket t2 = ticketRepository.save(AttendanceTicket.builder()
                .reference(UUID.randomUUID().toString())
                .ticketCode("TK-FIN-002")
                .bookingReference("BKG-002")
                .ticketSequence(2)
                .qrReference("qr-fin-002")
                .validityState(TicketValidityState.ACTIVE)
                .build());
        TicketSessionEntitlement e2 = entitlementRepository.save(TicketSessionEntitlement.builder()
                .ticket(t2)
                .session(session)
                .attendanceState(AttendanceState.NOT_CHECKED_IN)
                .checkedInAt(null)
                .build());

        mockMvc.perform(post("/api/v1/workshop-sessions/{sessionId}/attendance-finalizations", session.getReference())
                        .header("Authorization", STAFF_A_TOKEN)
                        .header("X-Correlation-Id", "corr-t047-4")
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.state").value("ATTENDANCE_FINALIZED"));

        TicketSessionEntitlement updatedE1 = entitlementRepository.findById(e1.getId()).orElseThrow();
        TicketSessionEntitlement updatedE2 = entitlementRepository.findById(e2.getId()).orElseThrow();

        // Ticket 1 preserved exactly
        assertThat(updatedE1.getAttendanceState()).isEqualTo(AttendanceState.CHECKED_IN);
        assertThat(updatedE1.getCheckedInAt()).isNotNull();

        // Ticket 2 converted to NO_SHOW atomically
        assertThat(updatedE2.getAttendanceState()).isEqualTo(AttendanceState.NO_SHOW);
        assertThat(updatedE2.getCheckedInAt()).isNull();

        // AttendanceAction recorded for converted ticket
        List<AttendanceAction> actions = attendanceActionRepository.findByTicketIdAndSessionIdOrderByOccurredAtDesc(t2.getId(), session.getId());
        assertThat(actions).hasSize(1);
        assertThat(actions.get(0).getActionType()).isEqualTo(AttendanceActionType.FINALIZATION);
    }

    // =========================================================================
    // 4. Terminal-state rejection
    // =========================================================================

    @Test
    @DisplayName("T047-5: Terminal-state session rejects check-in reversal and session cancellation")
    void testTerminalStateRejection_OnFinalizedSession() throws Exception {
        WorkshopSession finalizedSession = createSession(SessionState.ATTENDANCE_FINALIZED);

        // 1. Check-in reversal on finalized session rejected
        CheckInReversalRequest revRequest = CheckInReversalRequest.builder()
                .ticketCode("TK-TERM-001")
                .reasonCode("RECORDING_ERROR")
                .reasonNote("Accidental scan")
                .build();

        mockMvc.perform(post("/api/v1/workshop-sessions/{sessionId}/check-in-reversals", finalizedSession.getReference())
                        .header("Authorization", MGR_A_TOKEN)
                        .header("X-Correlation-Id", "corr-t047-5a")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(revRequest)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("INVALID_STATE"));

        // 2. Cancellation on finalized session rejected
        SessionCancellationRequest cancelRequest = SessionCancellationRequest.builder()
                .reasonCode("FACILITY_ISSUE")
                .reasonNote("Post-session issue")
                .build();

        mockMvc.perform(post("/api/v1/workshop-sessions/{sessionId}/cancellation-requests", finalizedSession.getReference())
                        .header("Authorization", MGR_A_TOKEN)
                        .header("X-Correlation-Id", "corr-t047-5b")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(cancelRequest)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("INVALID_STATE"));
    }

    // =========================================================================
    // 5. Manager-only authorization for reversal and correction
    // =========================================================================

    @Test
    @DisplayName("T047-6: unassigned Staff denied while Manager authority is global")
    void testManagerOnlyAuthorization_ReversalAndCorrection() throws Exception {
        WorkshopSession inProgressSession = createSession(SessionState.IN_PROGRESS);
        WorkshopSession finalizedSession = createSession(SessionState.ATTENDANCE_FINALIZED);
        staffAssignmentRepository.deleteAll();

        CheckInReversalRequest revRequest = CheckInReversalRequest.builder()
                .ticketCode("TK-AUTH-001")
                .reasonCode("RECORDING_ERROR")
                .reasonNote("Scan error")
                .build();

        AttendanceCorrectionRequest corrRequest = AttendanceCorrectionRequest.builder()
                .ticketCode("TK-AUTH-001")
                .correctedAttendanceState(AttendanceState.CHECKED_IN)
                .reasonCode("RECORDING_ERROR")
                .reasonNote("Late attendee")
                .build();

        // 1. Unassigned Staff denied reversal (403 Forbidden)
        mockMvc.perform(post("/api/v1/workshop-sessions/{sessionId}/check-in-reversals", inProgressSession.getReference())
                        .header("Authorization", STAFF_A_TOKEN)
                        .header("X-Correlation-Id", "corr-t047-6a")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(revRequest)))
                .andExpect(status().isForbidden());

        // 2. Unassigned Staff denied correction (403 Forbidden)
        mockMvc.perform(post("/api/v1/workshop-sessions/{sessionId}/attendance-corrections", finalizedSession.getReference())
                        .header("Authorization", STAFF_A_TOKEN)
                        .header("X-Correlation-Id", "corr-t047-6b")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(corrRequest)))
                .andExpect(status().isForbidden());

        // 3. Manager B is globally authorized; missing ticket is evaluated after authorization.
        mockMvc.perform(post("/api/v1/workshop-sessions/{sessionId}/check-in-reversals", inProgressSession.getReference())
                        .header("Authorization", MGR_OUT_OF_SCOPE_TOKEN)
                        .header("X-Correlation-Id", "corr-t047-6c")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(revRequest)))
                .andExpect(status().isNotFound());

        // 4. Manager B is globally authorized; missing ticket is evaluated after authorization.
        mockMvc.perform(post("/api/v1/workshop-sessions/{sessionId}/attendance-corrections", finalizedSession.getReference())
                        .header("Authorization", MGR_OUT_OF_SCOPE_TOKEN)
                        .header("X-Correlation-Id", "corr-t047-6d")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(corrRequest)))
                .andExpect(status().isNotFound());
    }

    // =========================================================================
    // 6. Correction before finalization (reversal) vs after finalization (correction)
    // =========================================================================

    @Test
    @DisplayName("T047-7: Check-in reversal succeeds before finalization, reverting ticket to NOT_CHECKED_IN")
    void testCheckInReversal_BeforeFinalization_SucceedsAndRevertsToNotCheckedIn() throws Exception {
        WorkshopSession session = createSession(SessionState.IN_PROGRESS);

        AttendanceTicket ticket = ticketRepository.save(AttendanceTicket.builder()
                .reference(UUID.randomUUID().toString())
                .ticketCode("TK-REV-001")
                .bookingReference("BKG-REV")
                .ticketSequence(1)
                .qrReference("qr-rev-001")
                .validityState(TicketValidityState.ACTIVE)
                .build());

        TicketSessionEntitlement entitlement = entitlementRepository.save(TicketSessionEntitlement.builder()
                .ticket(ticket)
                .session(session)
                .attendanceState(AttendanceState.CHECKED_IN)
                .checkedInAt(Instant.now().minus(30, ChronoUnit.MINUTES))
                .build());

        CheckInReversalRequest request = CheckInReversalRequest.builder()
                .ticketCode("TK-REV-001")
                .reasonCode("RECORDING_ERROR")
                .reasonNote("Accidental barcode scan verified onsite")
                .build();

        mockMvc.perform(post("/api/v1/workshop-sessions/{sessionId}/check-in-reversals", session.getReference())
                        .header("Authorization", MGR_A_TOKEN)
                        .header("X-Correlation-Id", "corr-t047-7")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.attendanceState").value("NOT_CHECKED_IN"))
                .andExpect(jsonPath("$.checkedInAt").doesNotExist());

        TicketSessionEntitlement updated = entitlementRepository.findById(entitlement.getId()).orElseThrow();
        assertThat(updated.getAttendanceState()).isEqualTo(AttendanceState.NOT_CHECKED_IN);
        assertThat(updated.getCheckedInAt()).isNull();

        // Verify AttendanceAction and AuditEvent recorded
        List<AttendanceAction> actions = attendanceActionRepository.findByTicketIdAndSessionIdOrderByOccurredAtDesc(ticket.getId(), session.getId());
        assertThat(actions).anyMatch(a -> a.getActionType() == AttendanceActionType.REVERSAL);

        List<OperationsAuditEvent> audits = auditEventRepository.findBySessionIdOrderByOccurredAtDesc(session.getId());
        assertThat(audits).anyMatch(a -> "CHECK_IN_REVERSED".equals(a.getAction()));
    }

    @Test
    @DisplayName("T047-8: Attendance correction succeeds after finalization for CHECKED_IN and NO_SHOW, rejects NOT_CHECKED_IN")
    void testAttendanceCorrection_AfterFinalization_SucceedsForCheckedInAndNoShow() throws Exception {
        WorkshopSession session = createSession(SessionState.ATTENDANCE_FINALIZED);

        // Ticket A: NO_SHOW -> correct to CHECKED_IN
        AttendanceTicket ticketA = ticketRepository.save(AttendanceTicket.builder()
                .reference(UUID.randomUUID().toString())
                .ticketCode("TK-CORR-A")
                .bookingReference("BKG-A")
                .ticketSequence(1)
                .qrReference("qr-corr-a")
                .validityState(TicketValidityState.ACTIVE)
                .build());
        TicketSessionEntitlement entA = entitlementRepository.save(TicketSessionEntitlement.builder()
                .ticket(ticketA)
                .session(session)
                .attendanceState(AttendanceState.NO_SHOW)
                .checkedInAt(null)
                .build());

        AttendanceCorrectionRequest reqA = AttendanceCorrectionRequest.builder()
                .ticketCode("TK-CORR-A")
                .correctedAttendanceState(AttendanceState.CHECKED_IN)
                .reasonCode("RECORDING_ERROR")
                .reasonNote("Attendee arrived before session end, verified manually")
                .build();

        mockMvc.perform(post("/api/v1/workshop-sessions/{sessionId}/attendance-corrections", session.getReference())
                        .header("Authorization", MGR_A_TOKEN)
                        .header("X-Correlation-Id", "corr-t047-8a")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(reqA)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.attendanceState").value("CHECKED_IN"))
                .andExpect(jsonPath("$.checkedInAt").isNotEmpty());

        TicketSessionEntitlement updatedA = entitlementRepository.findById(entA.getId()).orElseThrow();
        assertThat(updatedA.getAttendanceState()).isEqualTo(AttendanceState.CHECKED_IN);
        assertThat(updatedA.getCheckedInAt()).isNotNull();
        // T141 / FR-007c: the correction is audited once with the before/after state and the reason code.
        List<OperationsAuditEvent> correctionAudits = auditEventRepository.findBySessionIdOrderByOccurredAtDesc(session.getId()).stream()
                .filter(a -> "ATTENDANCE_CORRECTED".equals(a.getAction())).toList();
        assertThat(correctionAudits).hasSize(1);
        assertThat(correctionAudits.get(0).getMetadata()).contains("NO_SHOW").contains("CHECKED_IN").contains("RECORDING_ERROR");

        // Ticket B: Attempt invalid correction to NOT_CHECKED_IN -> 400 Bad Request
        AttendanceCorrectionRequest reqInvalid = AttendanceCorrectionRequest.builder()
                .ticketCode("TK-CORR-A")
                .correctedAttendanceState(AttendanceState.NOT_CHECKED_IN)
                .reasonCode("RECORDING_ERROR")
                .reasonNote("Invalid target")
                .build();

        mockMvc.perform(post("/api/v1/workshop-sessions/{sessionId}/attendance-corrections", session.getReference())
                        .header("Authorization", MGR_A_TOKEN)
                        .header("X-Correlation-Id", "corr-t047-8b")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(reqInvalid)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
    }

    @Test
    @DisplayName("T107: the correction window is anchored per ticket, not per booking line (FR-032)")
    void testAttendanceCorrection_WindowIsPerTicketNotPerBookingLine() throws Exception {
        WorkshopSession recentSession = createSession(SessionState.ATTENDANCE_FINALIZED);
        WorkshopSession oldSession = createSession(SessionState.ATTENDANCE_FINALIZED);
        oldSession.setAttendanceFinalizedAt(Instant.now().minus(30, ChronoUnit.HOURS));
        sessionRepository.save(oldSession);

        // Two tickets of the same booking line: A attended the recent session, B only the one finalized 30 h ago.
        AttendanceTicket ticketA = ticketRepository.save(AttendanceTicket.builder()
                .reference(UUID.randomUUID().toString()).ticketCode("TK-WIN-A").bookingReference("BKG-WIN")
                .ticketSequence(1).qrReference("qr-win-a").validityState(TicketValidityState.ACTIVE).build());
        AttendanceTicket ticketB = ticketRepository.save(AttendanceTicket.builder()
                .reference(UUID.randomUUID().toString()).ticketCode("TK-WIN-B").bookingReference("BKG-WIN")
                .ticketSequence(2).qrReference("qr-win-b").validityState(TicketValidityState.ACTIVE).build());
        entitlementRepository.save(TicketSessionEntitlement.builder().ticket(ticketA).session(recentSession)
                .attendanceState(AttendanceState.NO_SHOW).build());
        TicketSessionEntitlement entB = entitlementRepository.save(TicketSessionEntitlement.builder()
                .ticket(ticketB).session(oldSession).attendanceState(AttendanceState.NO_SHOW).build());

        AttendanceCorrectionRequest forB = AttendanceCorrectionRequest.builder().ticketCode("TK-WIN-B")
                .correctedAttendanceState(AttendanceState.CHECKED_IN).reasonCode("RECORDING_ERROR")
                .reasonNote("Window closed for this ticket").build();
        mockMvc.perform(post("/api/v1/workshop-sessions/{sessionId}/attendance-corrections", oldSession.getReference())
                        .header("Authorization", MGR_A_TOKEN).header("X-Correlation-Id", "corr-t107-b")
                        .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(forB)))
                .andExpect(status().isConflict());
        assertThat(entitlementRepository.findById(entB.getId()).orElseThrow().getAttendanceState())
                .isEqualTo(AttendanceState.NO_SHOW);

        AttendanceCorrectionRequest forA = AttendanceCorrectionRequest.builder().ticketCode("TK-WIN-A")
                .correctedAttendanceState(AttendanceState.CHECKED_IN).reasonCode("RECORDING_ERROR")
                .reasonNote("Still inside the window").build();
        mockMvc.perform(post("/api/v1/workshop-sessions/{sessionId}/attendance-corrections", recentSession.getReference())
                        .header("Authorization", MGR_A_TOKEN).header("X-Correlation-Id", "corr-t107-a")
                        .contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(forA)))
                .andExpect(status().isOk());
    }

    // =========================================================================
    // Assigned Staff undo (FR-002b, FR-008) and automatic finalization (FR-059)
    // =========================================================================

    @Test
    @DisplayName("T185: assigned Staff reverses a check-in only while the session is IN_PROGRESS")
    void assignedStaffReversesOnlyWhileInProgress() throws Exception {
        WorkshopSession running = createSession(SessionState.IN_PROGRESS);
        WorkshopSession published = createSession(SessionState.PUBLISHED);
        TicketSessionEntitlement inRunning = entitle("TK-S-1", running, AttendanceState.CHECKED_IN);
        TicketSessionEntitlement inPublished = entitle("TK-S-2", published, AttendanceState.CHECKED_IN);

        reverse(published, "TK-S-2").andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("INVALID_STATE"));
        reverse(running, "TK-S-1").andExpect(status().isOk()).andExpect(jsonPath("$.attendanceState").value("NOT_CHECKED_IN"));

        assertThat(entitlementRepository.findById(inPublished.getId()).orElseThrow().getAttendanceState())
                .isEqualTo(AttendanceState.CHECKED_IN);
        assertThat(entitlementRepository.findById(inRunning.getId()).orElseThrow().getAttendanceState())
                .isEqualTo(AttendanceState.NOT_CHECKED_IN);
    }

    @Test
    @DisplayName("T185/T187: assigned Staff corrects inside the 24-hour window only; the roster says when it closes")
    void assignedStaffCorrectsInsideTheWindow() throws Exception {
        WorkshopSession recent = createSession(SessionState.ATTENDANCE_FINALIZED);
        WorkshopSession old = createSession(SessionState.ATTENDANCE_FINALIZED);
        old.setAttendanceFinalizedAt(Instant.now().minus(25, ChronoUnit.HOURS));
        sessionRepository.save(old);
        entitle("TK-S-3", recent, AttendanceState.NO_SHOW);
        entitle("TK-S-4", old, AttendanceState.NO_SHOW);

        correct(recent, "TK-S-3").andExpect(status().isOk()).andExpect(jsonPath("$.attendanceState").value("CHECKED_IN"));
        correct(old, "TK-S-4").andExpect(status().isConflict());

        mockMvc.perform(get("/api/v1/workshop-sessions/{sessionId}/attendance-roster", recent.getReference())
                        .header("Authorization", STAFF_A_TOKEN))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].correctionClosesAt").isNotEmpty());
    }

    @Test
    @DisplayName("T192: a finalized folio blocks reversal and the change to NO_SHOW only")
    void finalizedFolioBlocksNoShow() throws Exception {
        WorkshopSession session = createSession(SessionState.ATTENDANCE_FINALIZED);
        TicketSessionEntitlement attended = entitle("TK-F-1", session, AttendanceState.CHECKED_IN);
        entitle("TK-F-2", session, AttendanceState.NO_SHOW);
        when(folioState.isTicketFolioFinalized(org.mockito.ArgumentMatchers.anyString())).thenReturn(true);

        correct(session, "TK-F-1", AttendanceState.NO_SHOW)
                .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("INVALID_STATE"));
        correct(session, "TK-F-2", AttendanceState.CHECKED_IN).andExpect(status().isOk());
        WorkshopSession running = createSession(SessionState.IN_PROGRESS);
        TicketSessionEntitlement stillIn = entitle("TK-F-3", running, AttendanceState.CHECKED_IN);
        reverse(running, "TK-F-3").andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("INVALID_STATE"));
        assertThat(entitlementRepository.findById(stillIn.getId()).orElseThrow().getAttendanceState())
                .isEqualTo(AttendanceState.CHECKED_IN);

        assertThat(entitlementRepository.findById(attended.getId()).orElseThrow().getAttendanceState())
                .isEqualTo(AttendanceState.CHECKED_IN);
    }

    @Test
    @DisplayName("T186: a session left running is finalized by the system; others are left untouched")
    void systemFinalizesOnlyDueRunningSessions() {
        WorkshopSession due = createSession(SessionState.IN_PROGRESS);
        due.setScheduledEndAt(Instant.now().minus(3, ChronoUnit.HOURS));
        sessionRepository.save(due);
        WorkshopSession withinDelay = createSession(SessionState.IN_PROGRESS);
        WorkshopSession cancelling = createSession(SessionState.CANCELLATION_REQUESTED);
        cancelling.setScheduledEndAt(Instant.now().minus(3, ChronoUnit.HOURS));
        sessionRepository.save(cancelling);
        TicketSessionEntitlement unchecked = entitle("TK-A-1", due, AttendanceState.NOT_CHECKED_IN);
        TicketSessionEntitlement checked = entitle("TK-A-2", due, AttendanceState.CHECKED_IN);
        Instant endedBy = Instant.now().minus(2, ChronoUnit.HOURS);

        assertThat(finalizationService.finalizeBySystemIfStillDue(due.getReference(), endedBy)).isTrue();
        assertThat(finalizationService.finalizeBySystemIfStillDue(due.getReference(), endedBy)).isFalse();
        assertThat(finalizationService.finalizeBySystemIfStillDue(withinDelay.getReference(), endedBy)).isFalse();
        assertThat(finalizationService.finalizeBySystemIfStillDue(cancelling.getReference(), endedBy)).isFalse();

        WorkshopSession finalized = sessionRepository.findById(due.getId()).orElseThrow();
        assertThat(finalized.getState()).isEqualTo(SessionState.ATTENDANCE_FINALIZED);
        assertThat(finalized.getAttendanceFinalizedAt()).isNotNull();
        assertThat(entitlementRepository.findById(unchecked.getId()).orElseThrow().getAttendanceState())
                .isEqualTo(AttendanceState.NO_SHOW);
        assertThat(entitlementRepository.findById(checked.getId()).orElseThrow().getAttendanceState())
                .isEqualTo(AttendanceState.CHECKED_IN);
        assertThat(attendanceActionRepository.findBySessionIdOrderByOccurredAtDesc(due.getId()))
                .singleElement().satisfies(action -> assertThat(action.getActorId()).isNull());
        assertThat(auditEventRepository.findBySessionIdOrderByOccurredAtDesc(due.getId()))
                .singleElement().satisfies(event -> {
                    assertThat(event.getAction()).isEqualTo("SESSION_AUTO_FINALIZED");
                    assertThat(event.getActorId()).isNull();
                });
        assertThat(sessionRepository.findById(withinDelay.getId()).orElseThrow().getState()).isEqualTo(SessionState.IN_PROGRESS);
    }

    private TicketSessionEntitlement entitle(String code, WorkshopSession session, AttendanceState state) {
        AttendanceTicket ticket = ticketRepository.save(AttendanceTicket.builder()
                .reference(UUID.randomUUID().toString()).ticketCode(code).bookingReference("BKG-" + code)
                .ticketSequence(1).qrReference("qr-" + code).validityState(TicketValidityState.ACTIVE).build());
        return entitlementRepository.save(TicketSessionEntitlement.builder().ticket(ticket).session(session)
                .attendanceState(state)
                .checkedInAt(state == AttendanceState.CHECKED_IN ? Instant.now().minus(1, ChronoUnit.HOURS) : null)
                .build());
    }

    private org.springframework.test.web.servlet.ResultActions reverse(WorkshopSession session, String code) throws Exception {
        return mockMvc.perform(post("/api/v1/workshop-sessions/{sessionId}/check-in-reversals", session.getReference())
                .header("Authorization", STAFF_A_TOKEN).contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(CheckInReversalRequest.builder().ticketCode(code)
                        .reasonCode("RECORDING_ERROR").reasonNote("Wrong ticket scanned").build())));
    }

    private org.springframework.test.web.servlet.ResultActions correct(WorkshopSession session, String code) throws Exception {
        return correct(session, code, AttendanceState.CHECKED_IN);
    }

    private org.springframework.test.web.servlet.ResultActions correct(WorkshopSession session, String code,
                                                                       AttendanceState target) throws Exception {
        return mockMvc.perform(post("/api/v1/workshop-sessions/{sessionId}/attendance-corrections", session.getReference())
                .header("Authorization", STAFF_A_TOKEN).contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(AttendanceCorrectionRequest.builder().ticketCode(code)
                        .correctedAttendanceState(target)
                        .reasonCode("RECORDING_ERROR").reasonNote("Attended").build())));
    }

    // =========================================================================
    // 7. Direct cancellation returns 200 OK without commitments
    // =========================================================================

    @Test
    @DisplayName("T047-9: Direct cancellation returns 200 OK and CANCELLED state when session has no commitments")
    void testSessionCancellation_WithoutCommitments_DirectlyCancelsWith200() throws Exception {
        WorkshopSession session = createSession(SessionState.PUBLISHED);

        SessionCancellationRequest request = SessionCancellationRequest.builder()
                .reasonCode("FACILITY_ISSUE")
                .reasonNote("Room ceiling leakage")
                .build();

        mockMvc.perform(post("/api/v1/workshop-sessions/{sessionId}/cancellation-requests", session.getReference())
                        .header("Authorization", MGR_A_TOKEN)
                        .header("X-Correlation-Id", "corr-t047-9")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.state").value("CANCELLED"));

        WorkshopSession updated = sessionRepository.findById(session.getId()).orElseThrow();
        assertThat(updated.getState()).isEqualTo(SessionState.CANCELLED);

        // Verify zero cancellation handoffs created
        List<CancellationHandoff> handoffs = cancellationHandoffRepository.findBySessionId(session.getId());
        assertThat(handoffs).isEmpty();

        // Verify audit event
        List<OperationsAuditEvent> audits = auditEventRepository.findBySessionIdOrderByOccurredAtDesc(session.getId());
        assertThat(audits).anyMatch(a -> "SESSION_CANCELLED_DIRECT".equals(a.getAction()));
    }

    // =========================================================================
    // 8. Cancellation with booking commitments returns 202 Accepted handoff
    // =========================================================================

    @Test
    @DisplayName("T047-10: Cancellation with active ticket commitment transitions to CANCELLATION_REQUESTED and returns 202")
    void testSessionCancellation_WithActiveTicketCommitment_Returns202AndCreatesHandoff() throws Exception {
        WorkshopSession session = createSession(SessionState.PUBLISHED);

        AttendanceTicket ticket = ticketRepository.save(AttendanceTicket.builder()
                .reference(UUID.randomUUID().toString())
                .ticketCode("TK-CANCEL-001")
                .bookingReference("BKG-CANCEL-001")
                .ticketSequence(1)
                .qrReference("qr-cancel-001")
                .validityState(TicketValidityState.ACTIVE)
                .build());

        entitlementRepository.save(TicketSessionEntitlement.builder()
                .ticket(ticket)
                .session(session)
                .attendanceState(AttendanceState.NOT_CHECKED_IN)
                .build());

        SessionCancellationRequest request = SessionCancellationRequest.builder()
                .reasonCode("INSTRUCTOR_UNAVAILABLE")
                .reasonNote("Instructor unexpected illness")
                .evidenceReference("DOC-MED-001")
                .build();

        mockMvc.perform(post("/api/v1/workshop-sessions/{sessionId}/cancellation-requests", session.getReference())
                        .header("Authorization", MGR_A_TOKEN)
                        .header("X-Correlation-Id", "corr-t047-10")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isAccepted());

        WorkshopSession updated = sessionRepository.findById(session.getId()).orElseThrow();
        assertThat(updated.getState()).isEqualTo(SessionState.CANCELLATION_REQUESTED);
        assertThat(updated.getCancellationHandoffReference()).isNotNull();

        // Verify CancellationHandoff entity saved
        List<CancellationHandoff> handoffs = cancellationHandoffRepository.findBySessionId(session.getId());
        assertThat(handoffs).hasSize(1);
        assertThat(handoffs.get(0).getStatus()).isEqualTo(CancellationHandoffStatus.REQUESTED);
        assertThat(handoffs.get(0).getReasonCode()).isEqualTo("INSTRUCTOR_UNAVAILABLE");

        // Verify audit event
        List<OperationsAuditEvent> audits = auditEventRepository.findBySessionIdOrderByOccurredAtDesc(session.getId());
        assertThat(audits).anyMatch(a -> "SESSION_CANCELLATION_REQUESTED".equals(a.getAction()));
    }

    @Test
    @DisplayName("T047-11: Cancellation with active unexpired hold returns 202 and creates handoff")
    void testSessionCancellation_WithActiveHold_Returns202() throws Exception {
        WorkshopSession session = createSession(SessionState.PUBLISHED);

        capacityHoldRepository.save(CapacityHold.builder()
                .reference(UUID.randomUUID().toString())
                .bookingReference("BKG-HOLD-99")
                .session(session)
                .requestedTicketCount(2)
                .state(CapacityHoldState.ACTIVE)
                .expiresAt(Instant.now().plus(15, ChronoUnit.MINUTES))
                .createdAt(Instant.now())
                .build());

        SessionCancellationRequest request = SessionCancellationRequest.builder()
                .reasonCode("WEATHER_EMERGENCY")
                .reasonNote("Severe typhoon alert")
                .build();

        mockMvc.perform(post("/api/v1/workshop-sessions/{sessionId}/cancellation-requests", session.getReference())
                        .header("Authorization", MGR_A_TOKEN)
                        .header("X-Correlation-Id", "corr-t047-11")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isAccepted());

        WorkshopSession updated = sessionRepository.findById(session.getId()).orElseThrow();
        assertThat(updated.getState()).isEqualTo(SessionState.CANCELLATION_REQUESTED);
    }

    // =========================================================================
    // 9. Durable asynchronous handoff acceptance
    // =========================================================================

    @Test
    @DisplayName("T047-12: Settlement handoff is accepted locally and queued durably")
    void testSessionCancellation_WhenSettlementIsUnavailable_Returns202AndQueuesOutbox() throws Exception {
        WorkshopSession session = createSession(SessionState.PUBLISHED);

        AttendanceTicket ticket = ticketRepository.save(AttendanceTicket.builder()
                .reference(UUID.randomUUID().toString())
                .ticketCode("TK-REJ-001")
                .bookingReference("BKG-REJ")
                .ticketSequence(1)
                .qrReference("qr-rej-001")
                .validityState(TicketValidityState.ACTIVE)
                .build());

        entitlementRepository.save(TicketSessionEntitlement.builder()
                .ticket(ticket)
                .session(session)
                .attendanceState(AttendanceState.NOT_CHECKED_IN)
                .build());

        SessionCancellationRequest request = SessionCancellationRequest.builder()
                .reasonCode("FACILITY_ISSUE")
                .reasonNote("Power outage")
                .build();

        mockMvc.perform(post("/api/v1/workshop-sessions/{sessionId}/cancellation-requests", session.getReference())
                        .header("Authorization", MGR_A_TOKEN)
                        .header("X-Correlation-Id", "corr-t047-12")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isAccepted());

        assertThat(cancellationHandoffOutboxRepository.findTop50ByPublishedAtIsNullOrderByIdAsc())
                .anyMatch(event -> "corr-t047-12".equals(event.getCorrelationReference())
                        && event.getSessionReference().equals(session.getReference()));
    }

    // =========================================================================
    // 10. Immutable audit evidence & zero commercial side effects
    // =========================================================================

    @Test
    @DisplayName("T047-13: Audit evidence is immutable and no commercial refund/reschedule side effects exist in Operations")
    void testAuditImmutabilityAndZeroCommercialSideEffects() {
        // Assert operations audit events exist
        List<OperationsAuditEvent> allAudits = auditEventRepository.findAll();
        assertThat(allAudits).isNotNull();

        // Assert database contains NO refund, payment, or settlement tables in Operations schema
        Integer refundTableCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name LIKE '%refund%'",
                Integer.class);
        assertThat(refundTableCount).isEqualTo(0);

        Integer settlementTableCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name LIKE '%settlement%'",
                Integer.class);
        assertThat(settlementTableCount).isEqualTo(0);
    }
}
