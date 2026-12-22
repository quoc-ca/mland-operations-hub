package edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dao.SessionStaffAssignmentRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dao.WorkshopSessionRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dao.OperationsAuditEventRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dto.SessionRequest;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.SessionState;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.WorkshopLocation;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.WorkshopSession;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.WorkshopSlot;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** T112: capacity and check-in time of a finished, cancelled or cancelling session cannot be edited. */
@ExtendWith(MockitoExtension.class)
class WorkshopSessionServiceUpdateGuardTest {

    @Mock private WorkshopSessionRepository sessionRepository;
    @Mock private WorkshopLocationService locationService;
    @Mock private WorkshopSlotService slotService;
    @Mock private WorkshopOperationsAuthorizationService authorizationService;
    @Mock private OperationsAuditEventRepository auditEventRepository;
    @Mock private CapacityHoldService capacityHoldService;
    @Mock private StaffAutoAssignmentService staffAutoAssignmentService;
    @Mock private SessionStaffAssignmentRepository staffAssignmentRepository;
    @InjectMocks private WorkshopSessionService service;

    private WorkshopSession session(SessionState state) {
        WorkshopLocation location = new WorkshopLocation();
        location.setId(1L);
        WorkshopSlot slot = new WorkshopSlot();
        slot.setReference("slot-1");
        WorkshopSession session = WorkshopSession.builder().id(9L).reference("ses-1").location(location).slot(slot)
                .capacity(10).state(state).version(0L).build();
        lenient().when(sessionRepository.findByReference("ses-1")).thenReturn(Optional.of(session));
        return session;
    }

    @ParameterizedTest
    @EnumSource(value = SessionState.class, names = {"ATTENDANCE_FINALIZED", "CANCELLED", "CANCELLATION_REQUESTED"})
    @DisplayName("Capacity of a finalized, cancelled or cancelling session is refused")
    void capacityIsRefusedOnAClosedSession(SessionState state) {
        session(state);
        SessionRequest request = SessionRequest.builder().capacity(20).build();

        assertThatThrownBy(() -> service.updateSession("Bearer x", "ses-1", request))
                .isInstanceOf(WorkshopValidationException.class)
                .hasMessageContaining("cannot be changed");
        verify(sessionRepository, never()).save(any());
    }

    @ParameterizedTest
    @EnumSource(value = SessionState.class, names = {"ATTENDANCE_FINALIZED", "CANCELLED", "CANCELLATION_REQUESTED"})
    @DisplayName("The check-in time of a finalized, cancelled or cancelling session is refused")
    void checkInTimeIsRefusedOnAClosedSession(SessionState state) {
        session(state);
        SessionRequest request = SessionRequest.builder().checkInOpensAt(java.time.Instant.now()).build();

        assertThatThrownBy(() -> service.updateSession("Bearer x", "ses-1", request))
                .isInstanceOf(WorkshopValidationException.class)
                .hasMessageContaining("cannot be changed");
    }
}
