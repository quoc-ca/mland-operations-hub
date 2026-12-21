package edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations;

import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountSummary;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dao.WorkshopSessionRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dto.BulkSessionRequest;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dto.SessionRequest;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.WorkshopLocation;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.WorkshopSlot;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.service.WorkshopLocationService;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.service.WorkshopOperationsAuthorizationService;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.service.WorkshopSessionService;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.service.WorkshopSlotService;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.service.WorkshopValidationException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/** FR-001e, FR-012c: a stopped slot or a deactivated location takes no new session, single or bulk. */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class WorkshopSessionStoppedSlotTest {

    private static final String AUTH = "Bearer t";
    private static final LocalDate DAY = LocalDate.now().plusDays(7);

    @Mock private WorkshopSessionRepository sessionRepository;
    @Mock private WorkshopLocationService locationService;
    @Mock private WorkshopSlotService slotService;
    @Mock private WorkshopOperationsAuthorizationService authorizationService;
    @InjectMocks private WorkshopSessionService service;

    @BeforeEach
    void setUp() {
        when(authorizationService.requireGlobalManager(AUTH)).thenReturn(mock(AccountSummary.class));
    }

    private void given(boolean locationActive, boolean slotActive) {
        WorkshopLocation location = WorkshopLocation.builder().id(1L).code("LOC1").active(locationActive).build();
        when(locationService.requireLocationEntityInScope(any(), any())).thenReturn(location);
        when(slotService.requireSlotEntityInScope(AUTH, "slot-1")).thenReturn(WorkshopSlot.builder().id(2L)
                .reference("slot-1").location(location).label("Morning").startTime(LocalTime.of(9, 0))
                .endTime(LocalTime.of(12, 0)).active(slotActive).build());
    }

    private void assertBothRefused() {
        SessionRequest single = SessionRequest.builder().locationId(1L).slotId("slot-1").workshopDate(DAY)
                .capacity(10).build();
        BulkSessionRequest bulk = BulkSessionRequest.builder().locationId(1L).slotIds(List.of("slot-1")).from(DAY)
                .to(DAY).weekdays(List.of(DayOfWeek.values())).capacity(10).build();

        assertThatThrownBy(() -> service.createSession(AUTH, single))
                .isInstanceOf(WorkshopValidationException.class).hasMessageContaining("inactive");
        assertThatThrownBy(() -> service.generateBulkSessions(AUTH, bulk))
                .isInstanceOf(WorkshopValidationException.class).hasMessageContaining("inactive");
        verify(sessionRepository, never()).save(any());
    }

    @Test
    void aStoppedSlotTakesNoNewSession() {
        given(true, false);
        assertBothRefused();
    }

    @Test
    void aDeactivatedLocationTakesNoNewSession() {
        given(false, true);
        assertBothRefused();
    }
}
