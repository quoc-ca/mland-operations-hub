package edu.fpt.sep490_g22.ppswbs_backend.workshopoperations;

import edu.fpt.sep490_g22.ppswbs_backend.common.booking.BookingTicketRedeliveryPort;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dao.AttendanceTicketRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dao.OperationsAuditEventRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dao.TicketResendThrottleRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dao.WorkshopSessionRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dto.TicketResendRequest;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.SessionState;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.WorkshopSession;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.service.TicketResendService;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.service.WorkshopOperationsAuthorizationService;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.service.WorkshopTicketResendRefusedException;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** A resend covers the whole booking, whichever of its codes Staff typed (003.2 FR-003c). */
class TicketResendBookingCodeTest {

    @ParameterizedTest
    @CsvSource({
            "GRP-ABC123,       GRP-ABC123",
            "GRP-ABC123-L0,    GRP-ABC123",
            "GRP-ABC123-L2-T1, GRP-ABC123",
            "BOOK-RECOVERY,    BOOK-RECOVERY"
    })
    void looksUpTheWholeBooking(String typed, String bookingCode) {
        WorkshopSessionRepository sessions = mock(WorkshopSessionRepository.class);
        AttendanceTicketRepository tickets = mock(AttendanceTicketRepository.class);
        when(sessions.findByReference("S-1")).thenReturn(Optional.of(
                WorkshopSession.builder().state(SessionState.PUBLISHED).build()));
        when(tickets.findByBookingReferenceWithLock(bookingCode)).thenReturn(List.of());
        TicketResendService service = new TicketResendService(mock(WorkshopOperationsAuthorizationService.class),
                sessions, tickets, mock(TicketResendThrottleRepository.class),
                mock(OperationsAuditEventRepository.class), mock(BookingTicketRedeliveryPort.class));

        assertThatThrownBy(() -> service.requestResend("Bearer x", null, null, "S-1",
                TicketResendRequest.builder().bookingCode(typed).build()))
                .isInstanceOf(WorkshopTicketResendRefusedException.class);

        verify(tickets).findByBookingReferenceWithLock(bookingCode);
    }
}
