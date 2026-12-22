package edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations;

import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountSummary;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.service.TokenVerificationService;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.service.VerifiedIdentity;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.facade.BookingSettingsSnapshot;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.facade.WorkshopOperationsFacade;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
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
import org.springframework.test.web.servlet.ResultActions;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 003.2 FR-075 on MySQL (V217): seed, CHECK ranges, public read and the Manager-only write. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("workshopoperations-mysql-test")
@TestPropertySource(properties = {"workshop.operations.auth.allow-test-tokens=true"})
class WorkshopBookingSettingsMySqlIT {

    private static final String PATH = "/api/v1/workshop-booking-settings";

    @Autowired private MockMvc mockMvc;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private WorkshopOperationsFacade facade;
    @MockBean private AccountFacade accountFacade;
    @MockBean private TokenVerificationService tokenVerificationService;

    @BeforeEach
    void setUp() {
        restoreSeed();
        actor("bs-manager", 17501L, ActorRole.MANAGER);
        actor("bs-staff", 17502L, ActorRole.STAFF);
        actor("bs-admin", 17503L, ActorRole.ADMIN);
    }

    @AfterEach
    void restoreSeed() {
        jdbc.update("update workshop_booking_settings set late_booking_limit_minutes = 20, "
                + "furthest_booking_days = 90, deposit_per_ticket_vnd = 200000, version = 0 where id = 1");
    }

    @Test
    void seededValuesAreReadByAnyoneAndByTheFacade() throws Exception {
        mockMvc.perform(get(PATH)).andExpect(status().isOk())
                .andExpect(jsonPath("$.lateBookingLimitMinutes").value(20))
                .andExpect(jsonPath("$.furthestBookingDays").value(90))
                .andExpect(jsonPath("$.depositPerTicketVnd").value(200000))
                .andExpect(jsonPath("$.version").value(0));
        assertThat(facade.getBookingSettings()).isEqualTo(new BookingSettingsSnapshot(20, 90, 200_000L));
    }

    @Test
    void theDatabaseRefusesValuesOutsideTheRanges() {
        for (String assignment : List.of("late_booking_limit_minutes = -1", "late_booking_limit_minutes = 121",
                "furthest_booking_days = 0", "furthest_booking_days = 366",
                "deposit_per_ticket_vnd = 4999", "deposit_per_ticket_vnd = 10000001")) {
            assertThatThrownBy(() -> jdbc.update("update workshop_booking_settings set " + assignment))
                    .as(assignment).hasMessageContaining("ck_wbs");
        }
        assertThatThrownBy(() -> jdbc.update("insert into workshop_booking_settings values (2, 20, 90, 200000, 0)"))
                .hasMessageContaining("ck_wbs_single");
    }

    @Test
    void onlyAManagerMayWriteAndRangesAreChecked() throws Exception {
        for (String uid : List.of("bs-staff", "bs-admin")) {
            write(uid, body(30, 90, 200_000, 0)).andExpect(status().isForbidden());
        }
        mockMvc.perform(put(PATH).header("Idempotency-Key", key()).contentType(MediaType.APPLICATION_JSON)
                .content(body(30, 90, 200_000, 0))).andExpect(status().isUnauthorized());
        for (String invalid : List.of(body(121, 90, 200_000, 0), body(20, 366, 200_000, 0), body(20, 90, 4_999, 0),
                body(20, 90, 10_000_001, 0), "{\"version\":0}")) {
            write("bs-manager", invalid).andExpect(status().isBadRequest());
        }
        assertThat(facade.getBookingSettings()).isEqualTo(new BookingSettingsSnapshot(20, 90, 200_000L));
    }

    @Test
    void eachChangedValueIsAuditedAStaleVersionIsRefusedAndANoOpWritesNothing() throws Exception {
        int before = auditRows();
        write("bs-manager", body(30, 90, 300_000, 0)).andExpect(status().isOk())
                .andExpect(jsonPath("$.version").value(1));
        assertThat(auditRows()).isEqualTo(before + 2);
        assertThat(jdbc.queryForObject("select count(*) from operations_audit_events where action = "
                + "'WORKSHOP_BOOKING_SETTINGS_CHANGED' and actor_id = 17501 "
                + "and json_unquote(json_extract(metadata, '$.settingName')) = 'depositPerTicketVnd' "
                + "and json_extract(metadata, '$.oldValue') = 200000 "
                + "and json_extract(metadata, '$.newValue') = 300000", Integer.class)).isPositive();

        write("bs-manager", body(40, 90, 300_000, 0)).andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("BOOKING_SETTINGS_VERSION_CONFLICT"));
        write("bs-manager", body(30, 90, 300_000, 1)).andExpect(status().isOk())
                .andExpect(jsonPath("$.version").value(1));
        assertThat(auditRows()).isEqualTo(before + 2);
        assertThat(facade.getBookingSettings()).isEqualTo(new BookingSettingsSnapshot(30, 90, 300_000L));
    }

    private int auditRows() {
        return jdbc.queryForObject("select count(*) from operations_audit_events where action = "
                + "'WORKSHOP_BOOKING_SETTINGS_CHANGED' and outcome = 'SUCCESS'", Integer.class);
    }

    private ResultActions write(String uid, String body) throws Exception {
        return mockMvc.perform(put(PATH).header("Authorization", "Bearer test-uid:" + uid)
                .header("Idempotency-Key", key()).contentType(MediaType.APPLICATION_JSON).content(body));
    }

    private static String body(int late, int days, long deposit, long version) {
        return "{\"lateBookingLimitMinutes\":" + late + ",\"furthestBookingDays\":" + days
                + ",\"depositPerTicketVnd\":" + deposit + ",\"version\":" + version + "}";
    }

    private static String key() {
        return "bs-" + UUID.randomUUID();
    }

    private void actor(String uid, long id, ActorRole role) {
        when(tokenVerificationService.verify("test-uid:" + uid))
                .thenReturn(new VerifiedIdentity(uid, uid + "@example.invalid", true, Instant.now()));
        when(accountFacade.resolveActor(uid, true)).thenReturn(Optional.of(
                new CurrentAccountActor(id, role, ActorStatus.ACTIVE, true, List.of())));
        when(accountFacade.resolveAccount(uid)).thenReturn(Optional.of(
                new AccountSummary(id, role, ActorStatus.ACTIVE, uid + "@example.invalid", Instant.now(), Instant.now())));
        when(accountFacade.getAccountStatus(id)).thenReturn(Optional.of(ActorStatus.ACTIVE));
    }
}
