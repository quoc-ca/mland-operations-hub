package edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations;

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
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountSummary;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.AttendanceState;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.AttendanceTicket;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.OperationsAuditEvent;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.TicketSessionEntitlement;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.mockito.ArgumentCaptor;
import org.junit.jupiter.params.provider.CsvSource;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.RETURNS_DEEP_STUBS;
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

    @Test
    void anAcceptedResendIsAuditedWithItsActorAndSuccess() {
        WorkshopSessionRepository sessions = mock(WorkshopSessionRepository.class);
        AttendanceTicketRepository tickets = mock(AttendanceTicketRepository.class);
        WorkshopOperationsAuthorizationService authorization = mock(WorkshopOperationsAuthorizationService.class);
        OperationsAuditEventRepository audits = mock(OperationsAuditEventRepository.class);
        BookingTicketRedeliveryPort port = mock(BookingTicketRedeliveryPort.class);
        when(sessions.findByReference("S-1")).thenReturn(Optional.of(
                WorkshopSession.builder().id(5L).state(SessionState.PUBLISHED).build()));
        when(authorization.requireStaffSessionAssignment("Bearer x", 5L)).thenReturn(
                new AccountSummary(33L, ActorRole.STAFF, ActorStatus.ACTIVE, "s@mland.test", Instant.now(), Instant.now()));
        AttendanceTicket ticket = mock(AttendanceTicket.class, RETURNS_DEEP_STUBS);
        when(ticket.getValidityState().name()).thenReturn("ACTIVE");
        TicketSessionEntitlement entitlement = mock(TicketSessionEntitlement.class);
        when(entitlement.getAttendanceState()).thenReturn(AttendanceState.NOT_CHECKED_IN);
        when(ticket.getSessionEntitlements()).thenReturn(List.of(entitlement));
        when(ticket.getReference()).thenReturn("T-1");
        when(tickets.findByBookingReferenceWithLock("GRP-A")).thenReturn(List.of(ticket));
        BookingTicketRedeliveryPort.RedeliveryOutcome accepted = mock(BookingTicketRedeliveryPort.RedeliveryOutcome.class);
        when(accepted.status()).thenReturn(BookingTicketRedeliveryPort.RedeliveryOutcome.Status.ACCEPTED);
        when(port.request(any())).thenReturn(accepted);
        TicketResendThrottleRepository throttles = mock(TicketResendThrottleRepository.class);

        new TicketResendService(authorization, sessions, tickets, throttles, audits, port)
                .requestResend("Bearer x", "corr", "op", "S-1", TicketResendRequest.builder().bookingCode("GRP-A").build());

        ArgumentCaptor<OperationsAuditEvent> event = ArgumentCaptor.forClass(OperationsAuditEvent.class);
        verify(audits).save(event.capture());
        assertThat(event.getValue().getActorId()).isEqualTo(33L);
        assertThat(event.getValue().getOutcome()).isEqualTo("SUCCESS");
    }
}
