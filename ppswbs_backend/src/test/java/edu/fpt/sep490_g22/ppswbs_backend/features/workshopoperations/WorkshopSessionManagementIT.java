package edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations;

import com.fasterxml.jackson.databind.ObjectMapper;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountSummary;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.service.TokenVerificationService;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.service.VerifiedIdentity;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dao.*;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dto.BulkSessionRequest;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dto.SessionRequest;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dto.SlotRequest;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import java.time.*;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * T019: Real MySQL integration tests for User Story 1 (Manager location, slot, and session management).
 * <p>
 * Verifies against MySQL persistence:
 * 1. Location scope denial across Managers.
 * 2. Slot overlap rejection against active slots only; inactive slots do not block (FR-001j).
 * 3. 365-day future limit on session creation and bulk generation (90 days until 2026-12-22).
 * 4. Bulk generation duplicate skip and report behavior without duplicate rows.
 * 5. Inherited schedule snapshot immutability (editing slot hours does not alter existing session snapshots).
 * 6. Audited preservation of Manager check_in_opens_at override.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestPropertySource(properties = {
        "workshop.operations.auth.allow-test-tokens=true"
})
public class WorkshopSessionManagementIT {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockBean
    private AccountFacade accountFacade;

    @MockBean
    private TokenVerificationService tokenVerificationService;

    @Autowired
    private WorkshopLocationRepository locationRepository;

    @Autowired
    private WorkshopSlotRepository slotRepository;

    @Autowired
    private WorkshopSessionRepository sessionRepository;

    @Autowired
    private OperationsAuditEventRepository auditEventRepository;

    @Autowired
    private org.springframework.jdbc.core.JdbcTemplate jdbcTemplate;

    private static final String MGR_A_TOKEN = "Bearer test-uid:mgr-a";
    private static final String MGR_B_TOKEN = "Bearer test-uid:mgr-b";
    private static final String ADMIN_TOKEN = "Bearer test-uid:admin";

    private WorkshopLocation locationA;
    private WorkshopLocation locationB;
    private WorkshopSlot slotMorning;

    @BeforeEach
    void setUp() {
        jdbcTemplate.execute("SET FOREIGN_KEY_CHECKS = 0");
        jdbcTemplate.execute("TRUNCATE TABLE attendance_actions");
        jdbcTemplate.execute("TRUNCATE TABLE ticket_session_entitlements");
        jdbcTemplate.execute("TRUNCATE TABLE attendance_tickets");
        jdbcTemplate.execute("TRUNCATE TABLE capacity_holds");
        jdbcTemplate.execute("TRUNCATE TABLE session_staff_assignments");
        jdbcTemplate.execute("TRUNCATE TABLE cancellation_handoffs");
        jdbcTemplate.execute("TRUNCATE TABLE operations_audit_events");
        jdbcTemplate.execute("TRUNCATE TABLE workshop_sessions");
        jdbcTemplate.execute("TRUNCATE TABLE workshop_slots");
        jdbcTemplate.execute("TRUNCATE TABLE workshop_locations");
        jdbcTemplate.execute("SET FOREIGN_KEY_CHECKS = 1");

        locationA = locationRepository.save(WorkshopLocation.builder()
                .code("LOC-HCM-01")
                .displayName("District 1 Workshop Location")
                .addressSnapshot("123 Le Loi, D1, HCMC")
                .active(true)
                .build());

        locationB = locationRepository.save(WorkshopLocation.builder()
                .code("LOC-HCM-02")
                .displayName("District 2 Workshop Location")
                .addressSnapshot("456 Thao Dien, D2, HCMC")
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

        // Setup AccountFacade mocks: Manager A has scope for Location A (id=locationA.getId())
        when(accountFacade.resolveAccount("mgr-a")).thenReturn(Optional.of(
                new AccountSummary(10L, ActorRole.MANAGER, ActorStatus.ACTIVE, "mgra@mland.vn", Instant.now(), Instant.now())));
        when(accountFacade.getLocationScope(10L)).thenReturn(List.of(locationA.getId()));

        // Manager B has scope for Location B
        when(accountFacade.resolveAccount("mgr-b")).thenReturn(Optional.of(
                new AccountSummary(20L, ActorRole.MANAGER, ActorStatus.ACTIVE, "mgrb@mland.vn", Instant.now(), Instant.now())));
        when(accountFacade.getLocationScope(20L)).thenReturn(List.of(locationB.getId()));

        // Admin has universal authority
        when(accountFacade.resolveAccount("admin")).thenReturn(Optional.of(
                new AccountSummary(99L, ActorRole.ADMIN, ActorStatus.ACTIVE, "admin@mland.vn", Instant.now(), Instant.now())));

        // Setup TokenVerificationService and AccountFacade.resolveActor for IdentityGateFilter
        when(tokenVerificationService.verify("test-uid:mgr-a")).thenReturn(
                new VerifiedIdentity("mgr-a", "mgra@mland.vn", true, Instant.now()));
        when(tokenVerificationService.verify("test-uid:mgr-b")).thenReturn(
                new VerifiedIdentity("mgr-b", "mgrb@mland.vn", true, Instant.now()));
        when(tokenVerificationService.verify("test-uid:admin")).thenReturn(
                new VerifiedIdentity("admin", "admin@mland.vn", true, Instant.now()));

        when(accountFacade.resolveActor("mgr-a", true)).thenReturn(Optional.of(
                new CurrentAccountActor(10L, ActorRole.MANAGER, ActorStatus.ACTIVE, true, List.of(locationA.getId()))));
        when(accountFacade.resolveActor("mgr-b", true)).thenReturn(Optional.of(
                new CurrentAccountActor(20L, ActorRole.MANAGER, ActorStatus.ACTIVE, true, List.of(locationB.getId()))));
        when(accountFacade.resolveActor("admin", true)).thenReturn(Optional.of(
                new CurrentAccountActor(99L, ActorRole.ADMIN, ActorStatus.ACTIVE, true, List.of())));
    }

    // =========================================================================
    // 1. Manager Global Location Authority
    // =========================================================================

    @Test
    @DisplayName("Manager A can access slots and configure sessions at Location B regardless of assigned locations")
    void managerCanOperateOnAnyLocation() throws Exception {
        // Manager A can list slots on Location B
        mockMvc.perform(get("/api/v1/workshop-locations/" + locationB.getId() + "/slots")
                        .header("Authorization", MGR_A_TOKEN))
                .andExpect(status().isOk());

        // Manager A can create a slot on Location B
        SlotRequest newSlot = SlotRequest.builder()
                .label("Unauthorized Slot")
                .startsAtLocal(LocalTime.of(13, 0))
                .endsAtLocal(LocalTime.of(16, 0))
                .active(true)
                .build();

        mockMvc.perform(post("/api/v1/workshop-locations/" + locationB.getId() + "/slots")
                .header("Idempotency-Key", java.util.UUID.randomUUID().toString())
                        .header("Authorization", MGR_A_TOKEN)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(newSlot)))
                .andExpect(status().isCreated());
    }

    // =========================================================================
    // 2. Slot Overlap Rejection Against Active Slots Only
    // =========================================================================

    @Test
    @DisplayName("Slot overlap is rejected (409) against active slots only; an inactive slot does not block")
    void slotOverlapRejectedAgainstActiveSlotsOnly() throws Exception {
        // 1. Attempt overlapping slot with active slotMorning (09:00-12:00): requested 10:00-13:00
        SlotRequest overlapping = SlotRequest.builder()
                .label("Overlapping Mid-Morning Slot")
                .startsAtLocal(LocalTime.of(10, 0))
                .endsAtLocal(LocalTime.of(13, 0))
                .active(true)
                .build();

        mockMvc.perform(post("/api/v1/workshop-locations/" + locationA.getId() + "/slots")
                .header("Idempotency-Key", java.util.UUID.randomUUID().toString())
                        .header("Authorization", MGR_A_TOKEN)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(overlapping)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("SLOT_OVERLAP_CONFLICT"));

        // 2. Deactivate slotMorning (active = false)
        slotMorning.setActive(false);
        slotRepository.save(slotMorning);

        // 3. Overlapping slot (11:00-14:00) with inactive slotMorning (09:00-12:00) is allowed
        SlotRequest overlapInactive = SlotRequest.builder()
                .label("Overlap Inactive Slot")
                .startsAtLocal(LocalTime.of(11, 0))
                .endsAtLocal(LocalTime.of(14, 0))
                .active(true)
                .build();

        mockMvc.perform(post("/api/v1/workshop-locations/" + locationA.getId() + "/slots")
                .header("Idempotency-Key", java.util.UUID.randomUUID().toString())
                        .header("Authorization", MGR_A_TOKEN)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(overlapInactive)))
                .andExpect(status().isCreated());

        // 4. Slot adjacent to the new 11:00-14:00 slot (14:00-16:00) succeeds; it overlaps no active slot
        SlotRequest nonOverlapping = SlotRequest.builder()
                .label("Afternoon Slot")
                .startsAtLocal(LocalTime.of(14, 0))
                .endsAtLocal(LocalTime.of(16, 0))
                .active(true)
                .build();

        mockMvc.perform(post("/api/v1/workshop-locations/" + locationA.getId() + "/slots")
                .header("Idempotency-Key", java.util.UUID.randomUUID().toString())
                        .header("Authorization", MGR_A_TOKEN)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(nonOverlapping)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.label").value("Afternoon Slot"));
    }

    // =========================================================================
    // 3. 365-Day Future Limit Enforcement (was 90 days until 2026-12-22)
    // =========================================================================

    @Test
    @DisplayName("Creating session beyond 365 days in the future is rejected with 400 VALIDATION_ERROR")
    void sessionBeyondCreationHorizonRejected() throws Exception {
        LocalDate dateBeyondHorizon = LocalDate.now().plusDays(370);

        SessionRequest request = SessionRequest.builder()
                .locationId(locationA.getId())
                .slotId(slotMorning.getReference())
                .workshopDate(dateBeyondHorizon)
                .capacity(20)
                .build();

        mockMvc.perform(post("/api/v1/workshop-sessions")
                .header("Idempotency-Key", java.util.UUID.randomUUID().toString())
                        .header("Authorization", MGR_A_TOKEN)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
    }

    @Test
    @DisplayName("Creating a session 120 days ahead, past the old 90-day limit, is accepted")
    void sessionBeyondOldNinetyDayLimitAccepted() throws Exception {
        SessionRequest request = SessionRequest.builder()
                .locationId(locationA.getId())
                .slotId(slotMorning.getReference())
                .workshopDate(LocalDate.now().plusDays(120))
                .capacity(20)
                .build();

        mockMvc.perform(post("/api/v1/workshop-sessions")
                .header("Idempotency-Key", java.util.UUID.randomUUID().toString())
                        .header("Authorization", MGR_A_TOKEN)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated());
    }

    @Test
    @DisplayName("An oversized number, or check-in after the start is a 400 VALIDATION_ERROR (no upper capacity limit, 2026-12-22)")
    void capacityAndCheckInLimitsRejected() throws Exception {
        LocalDate sessionDate = LocalDate.now().plusDays(12);
        Instant start = sessionDate.atTime(slotMorning.getStartTime()).atZone(ZoneId.of("Asia/Ho_Chi_Minh")).toInstant();

        String oversized = "{\"locationId\":" + locationA.getId() + ",\"slotId\":\"" + slotMorning.getReference()
                + "\",\"workshopDate\":\"" + sessionDate + "\",\"capacity\":100000000000000000000}";
        mockMvc.perform(post("/api/v1/workshop-sessions")
                        .header("Idempotency-Key", java.util.UUID.randomUUID().toString())
                        .header("Authorization", MGR_A_TOKEN)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(oversized))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));

        SessionRequest lateCheckIn = SessionRequest.builder().locationId(locationA.getId()).slotId(slotMorning.getReference())
                .workshopDate(sessionDate).capacity(100).checkInOpensAt(start.plusSeconds(60)).build();
        mockMvc.perform(post("/api/v1/workshop-sessions")
                        .header("Idempotency-Key", java.util.UUID.randomUUID().toString())
                        .header("Authorization", MGR_A_TOKEN)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(lateCheckIn)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
    }

    @Test
    @DisplayName("Creating session with past date or start time is rejected with 400 VALIDATION_ERROR")
    void sessionInPastRejected() throws Exception {
        LocalDate yesterday = LocalDate.now().minusDays(1);

        SessionRequest request = SessionRequest.builder()
                .locationId(locationA.getId())
                .slotId(slotMorning.getReference())
                .workshopDate(yesterday)
                .capacity(20)
                .build();

        mockMvc.perform(post("/api/v1/workshop-sessions")
                .header("Idempotency-Key", java.util.UUID.randomUUID().toString())
                        .header("Authorization", MGR_A_TOKEN)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
    }

    // =========================================================================
    // 4. Bulk Generation Duplicate Skip & Report Behavior
    // =========================================================================

    @Test
    @DisplayName("Bulk session generation creates sessions on first run, and skips duplicates on second run without error")
    void bulkGenerationDuplicateSkipAndReport() throws Exception {
        LocalDate from = LocalDate.now().plusDays(5);
        LocalDate to = LocalDate.now().plusDays(12);

        BulkSessionRequest bulkRequest = BulkSessionRequest.builder()
                .locationId(locationA.getId())
                .slotIds(List.of(slotMorning.getReference()))
                .from(from)
                .to(to)
                .weekdays(List.of(DayOfWeek.SATURDAY, DayOfWeek.SUNDAY))
                .capacity(10)
                .initialState(SessionState.DRAFT)
                .build();

        // Run 1: Creates new sessions
        String run1Result = mockMvc.perform(post("/api/v1/workshop-sessions/bulk")
                .header("Idempotency-Key", java.util.UUID.randomUUID().toString())
                        .header("Authorization", MGR_A_TOKEN)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(bulkRequest)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();

        assertThat(run1Result).contains("createdSessionIds");
        int countAfterRun1 = sessionRepository.findAll().size();
        assertThat(countAfterRun1).isGreaterThan(0);

        // Run 2: Exact same request skips existing duplicates
        mockMvc.perform(post("/api/v1/workshop-sessions/bulk")
                .header("Idempotency-Key", java.util.UUID.randomUUID().toString())
                        .header("Authorization", MGR_A_TOKEN)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(bulkRequest)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.createdSessionIds").isEmpty())
                .andExpect(jsonPath("$.skippedDuplicates").isNotEmpty());

        int countAfterRun2 = sessionRepository.findAll().size();
        assertThat(countAfterRun2).as("No duplicate rows should be inserted").isEqualTo(countAfterRun1);
    }

    // =========================================================================
    // 5. Inherited Schedule Snapshot Immutability
    // =========================================================================

    @Test
    @DisplayName("Updating a slot's hours later does NOT alter the scheduled start/end timestamps of existing sessions")
    void slotModificationDoesNotAlterExistingSessionSchedule() throws Exception {
        LocalDate sessionDate = LocalDate.now().plusDays(7);

        // 1. Create a session inheriting slotMorning (09:00 - 12:00)
        SessionRequest sessionReq = SessionRequest.builder()
                .locationId(locationA.getId())
                .slotId(slotMorning.getReference())
                .workshopDate(sessionDate)
                .capacity(20)
                .build();

        String sessionResponseStr = mockMvc.perform(post("/api/v1/workshop-sessions")
                .header("Idempotency-Key", java.util.UUID.randomUUID().toString())
                        .header("Authorization", MGR_A_TOKEN)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(sessionReq)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();

        String sessionReference = objectMapper.readTree(sessionResponseStr).get("id").asText();
        WorkshopSession createdSession = sessionRepository.findByReference(sessionReference).orElseThrow();
        Instant originalStart = createdSession.getScheduledStartAt();
        Instant originalEnd = createdSession.getScheduledEndAt();

        // 2. Update slotMorning hours to 08:30 - 11:30
        SlotRequest slotUpdate = SlotRequest.builder()
                .label("Early Morning Slot")
                .startsAtLocal(LocalTime.of(8, 30))
                .endsAtLocal(LocalTime.of(11, 30))
                .active(true)
                .build();

        mockMvc.perform(patch("/api/v1/workshop-slots/" + slotMorning.getReference())
                .header("Idempotency-Key", java.util.UUID.randomUUID().toString())
                        .header("Authorization", MGR_A_TOKEN)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(slotUpdate)))
                .andExpect(status().isOk());

        // 3. Verify slot in DB was updated
        WorkshopSlot updatedSlot = slotRepository.findById(slotMorning.getId()).orElseThrow();
        assertThat(updatedSlot.getStartTime()).isEqualTo(LocalTime.of(8, 30));

        // 4. Verify existing session in DB preserved its original scheduledStartAt and scheduledEndAt
        WorkshopSession sessionAfterSlotEdit = sessionRepository.findByReference(sessionReference).orElseThrow();
        assertThat(sessionAfterSlotEdit.getScheduledStartAt())
                .as("Existing session start must remain immutable")
                .isEqualTo(originalStart);
        assertThat(sessionAfterSlotEdit.getScheduledEndAt())
                .as("Existing session end must remain immutable")
                .isEqualTo(originalEnd);
    }

    // =========================================================================
    // 6. Audited Preservation of Manager Check-in Opening Override
    // =========================================================================

    @Test
    @DisplayName("Manager check_in_opens_at override is recorded with MANAGER_SET source and audited")
    void managerCheckInOpensAtOverrideAudited() throws Exception {
        LocalDate sessionDate = LocalDate.now().plusDays(10);
        ZonedDateTime sessionStart = sessionDate.atTime(slotMorning.getStartTime()).atZone(ZoneId.of("Asia/Ho_Chi_Minh"));
        Instant customCheckIn = sessionStart.minusSeconds(7200).toInstant(); // 2 hours before start instead of default 1 hour

        SessionRequest request = SessionRequest.builder()
                .locationId(locationA.getId())
                .slotId(slotMorning.getReference())
                .workshopDate(sessionDate)
                .capacity(15)
                .checkInOpensAt(customCheckIn)
                .build();

        mockMvc.perform(post("/api/v1/workshop-sessions")
                .header("Idempotency-Key", java.util.UUID.randomUUID().toString())
                        .header("Authorization", MGR_A_TOKEN)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.checkInOpeningSource").value("MANAGER_SET"))
                .andExpect(jsonPath("$.checkInOpensAt").value(customCheckIn.toString()));

        // Verify audit event in DB
        List<OperationsAuditEvent> auditEvents = auditEventRepository.findAll();
        assertThat(auditEvents.stream().anyMatch(e -> "CHECK_IN_OVERRIDE_CONFIGURED".equals(e.getAction()))).isTrue();
    }

    @Test
    @DisplayName("T111: a single session is DRAFT by default, PUBLISHED when asked, and CANCELLED is refused")
    void singleSessionInitialState() throws Exception {
        record Case(int daysAhead, SessionState initial, int expectedStatus, String expectedState) { }
        for (Case c : List.of(
                new Case(11, null, 201, "DRAFT"),
                new Case(12, SessionState.PUBLISHED, 201, "PUBLISHED"),
                new Case(13, SessionState.CANCELLED, 400, null))) {
            SessionRequest.SessionRequestBuilder builder = SessionRequest.builder()
                    .locationId(locationA.getId()).slotId(slotMorning.getReference())
                    .workshopDate(LocalDate.now().plusDays(c.daysAhead())).capacity(12);
            if (c.initial() != null) builder.initialState(c.initial());
            var result = mockMvc.perform(post("/api/v1/workshop-sessions")
                    .header("Idempotency-Key", java.util.UUID.randomUUID().toString())
                    .header("Authorization", MGR_A_TOKEN)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(objectMapper.writeValueAsString(builder.build())))
                    .andExpect(status().is(c.expectedStatus()));
            if (c.expectedState() != null) {
                result.andExpect(jsonPath("$.state").value(c.expectedState()));
            }
        }
    }

    @Test
    @DisplayName("T112: PATCH edits capacity, accepts the session's own slot/location/date, and refuses a move instead of ignoring it")
    void patchRefusesSlotLocationAndDateChanges() throws Exception {
        LocalDate date = LocalDate.now().plusDays(15);
        String created = mockMvc.perform(post("/api/v1/workshop-sessions")
                        .header("Idempotency-Key", java.util.UUID.randomUUID().toString())
                        .header("Authorization", MGR_A_TOKEN)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(SessionRequest.builder()
                                .locationId(locationA.getId()).slotId(slotMorning.getReference())
                                .workshopDate(date).capacity(12).build())))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        String id = objectMapper.readTree(created).get("id").asText();

        // Own slot, location and date echoed back: only the capacity changes.
        mockMvc.perform(patch("/api/v1/workshop-sessions/" + id)
                        .header("Idempotency-Key", java.util.UUID.randomUUID().toString())
                        .header("Authorization", MGR_A_TOKEN)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(SessionRequest.builder()
                                .locationId(locationA.getId()).slotId(slotMorning.getReference())
                                .workshopDate(date).capacity(14).build())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.capacity").value(14));

        // A different date is refused (400), and the capacity sent with it is not applied either.
        mockMvc.perform(patch("/api/v1/workshop-sessions/" + id)
                        .header("Idempotency-Key", java.util.UUID.randomUUID().toString())
                        .header("Authorization", MGR_A_TOKEN)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(SessionRequest.builder()
                                .locationId(locationA.getId()).slotId(slotMorning.getReference())
                                .workshopDate(date.plusDays(1)).capacity(20).build())))
                .andExpect(status().isBadRequest());
        mockMvc.perform(get("/api/v1/workshop-sessions/" + id).header("Authorization", MGR_A_TOKEN))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.capacity").value(14));
    }

    @Test
    @DisplayName("T112: PATCH returns version, applies a matching version and refuses a stale one with 409 before applying")
    void patchComparesVersionBeforeApplying() throws Exception {
        LocalDate date = LocalDate.now().plusDays(16);
        String created = mockMvc.perform(post("/api/v1/workshop-sessions")
                        .header("Idempotency-Key", java.util.UUID.randomUUID().toString())
                        .header("Authorization", MGR_A_TOKEN)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(SessionRequest.builder()
                                .locationId(locationA.getId()).slotId(slotMorning.getReference())
                                .workshopDate(date).capacity(12).build())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.version").isNumber())
                .andReturn().getResponse().getContentAsString();
        String id = objectMapper.readTree(created).get("id").asText();
        long version = objectMapper.readTree(created).get("version").asLong();

        String first = mockMvc.perform(patch("/api/v1/workshop-sessions/" + id)
                        .header("Idempotency-Key", java.util.UUID.randomUUID().toString())
                        .header("Authorization", MGR_A_TOKEN)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(SessionRequest.builder()
                                .locationId(locationA.getId()).slotId(slotMorning.getReference())
                                .workshopDate(date).capacity(13).version(version).build())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.capacity").value(13))
                .andReturn().getResponse().getContentAsString();
        long next = objectMapper.readTree(first).get("version").asLong();
        org.junit.jupiter.api.Assertions.assertTrue(next > version, "version must advance after an applied edit");

        // The old version is now stale: 409, and the capacity sent with it is not applied.
        mockMvc.perform(patch("/api/v1/workshop-sessions/" + id)
                        .header("Idempotency-Key", java.util.UUID.randomUUID().toString())
                        .header("Authorization", MGR_A_TOKEN)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(SessionRequest.builder()
                                .locationId(locationA.getId()).slotId(slotMorning.getReference())
                                .workshopDate(date).capacity(20).version(version).build())))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("OPTIMISTIC_LOCK_CONFLICT"));
        mockMvc.perform(get("/api/v1/workshop-sessions/" + id).header("Authorization", MGR_A_TOKEN))
                .andExpect(jsonPath("$.capacity").value(13))
                .andExpect(jsonPath("$.version").value(next));
    }
}
