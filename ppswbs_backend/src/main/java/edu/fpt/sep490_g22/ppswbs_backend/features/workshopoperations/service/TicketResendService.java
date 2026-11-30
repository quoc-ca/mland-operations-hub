package edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.service;

import edu.fpt.sep490_g22.ppswbs_backend.common.booking.BookingTicketRedeliveryPort;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountSummary;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dao.AttendanceTicketRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dao.OperationsAuditEventRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dao.TicketResendThrottleRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dao.WorkshopSessionRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dto.TicketResendRequest;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.AttendanceState;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.AttendanceTicket;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.OperationsAuditEvent;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.SessionState;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.TicketResendThrottle;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.WorkshopSession;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
public class TicketResendService {
    private static final int MAX_REQUESTS = 3;
    private static final Duration WINDOW = Duration.ofMinutes(15);
    private static final Pattern GROUP_PART_CODE = Pattern.compile("^(GRP-[^-]+)-L\\d+(-T\\d+)?$");

    private final WorkshopOperationsAuthorizationService authorizationService;
    private final WorkshopSessionRepository sessionRepository;
    private final AttendanceTicketRepository ticketRepository;
    private final TicketResendThrottleRepository throttleRepository;
    private final OperationsAuditEventRepository auditRepository;
    private final BookingTicketRedeliveryPort bookingTicketRedeliveryPort;

    @Transactional
    public BookingTicketRedeliveryPort.RedeliveryOutcome requestResend(String authHeader, String correlationReference,
                                                  String operationReference, String sessionReference,
                                                  TicketResendRequest request) {
        if (request == null || request.getBookingCode() == null || request.getBookingCode().isBlank()) {
            throw new WorkshopValidationException("bookingCode is required");
        }
        WorkshopSession session = sessionRepository.findByReference(sessionReference)
                .orElseThrow(() -> new WorkshopNotFoundException("Workshop session not found"));
        AccountSummary actor = authorizationService.requireStaffSessionAssignment(authHeader, session.getId());
        if (session.getState() != SessionState.PUBLISHED && session.getState() != SessionState.SALES_PAUSED
                && session.getState() != SessionState.IN_PROGRESS) {
            throw new WorkshopLifecycleException("Ticket resend is unavailable in session state " + session.getState());
        }

        // A resend covers the whole booking (FR-003c), so a line or ticket code is read as its group code.
        String bookingCode = bookingCodeOf(request.getBookingCode());

        List<AttendanceTicket> tickets = ticketRepository.findByBookingReferenceWithLock(bookingCode);
        List<String> eligibleReferences = tickets.stream()
                .filter(t -> t.getValidityState() != null && "ACTIVE".equals(t.getValidityState().name()))
                .filter(t -> t.getSessionEntitlements().stream().anyMatch(e -> e.getAttendanceState() == AttendanceState.NOT_CHECKED_IN))
                .map(AttendanceTicket::getReference).distinct().toList();
        if (eligibleReferences.isEmpty()) {
            throw new WorkshopTicketResendRefusedException(WorkshopTicketResendRefusedException.Reason.NO_ELIGIBLE_TICKET,
                    "No active unused tickets are eligible for redelivery");
        }

        Instant now = Instant.now();
        TicketResendThrottle throttle = throttleRepository.findByBookingReferenceWithLock(bookingCode)
                .orElseGet(() -> TicketResendThrottle.builder().bookingReference(bookingCode)
                        .windowStartedAt(now).requestCount(0).updatedAt(now).build());
        if (!now.isBefore(throttle.getWindowStartedAt().plus(WINDOW))) {
            throttle.setWindowStartedAt(now);
            throttle.setRequestCount(0);
        }
        if (throttle.getRequestCount() >= MAX_REQUESTS) {
            long retryAfter = Math.max(1, (long) Math.ceil(
                    Duration.between(now, throttle.getWindowStartedAt().plus(WINDOW)).toMillis() / 1000.0));
            throw new WorkshopRateLimitException(
                    "At most three ticket resend requests per booking are allowed in 15 minutes", retryAfter);
        }

        String correlation = correlationReference == null || correlationReference.isBlank()
                ? UUID.randomUUID().toString() : correlationReference;
        String operation = operationReference == null || operationReference.isBlank()
                ? UUID.randomUUID().toString() : operationReference;
        BookingTicketRedeliveryPort.RedeliveryOutcome outcome = bookingTicketRedeliveryPort.request(
                new BookingTicketRedeliveryPort.RedeliveryCommand(
                        bookingCode, eligibleReferences, operation, correlation));
        if (outcome.status() != BookingTicketRedeliveryPort.RedeliveryOutcome.Status.ACCEPTED) {
            // T139: a refused resend sends nothing and consumes no throttle slot.
            throw new WorkshopTicketResendRefusedException(
                    WorkshopTicketResendRefusedException.Reason.REDELIVERY_REJECTED_BY_BOOKING,
                    "Ticket redelivery was rejected by Booking");
        }
        // Only a request actually accepted by Booking counts toward the three-per-15-minutes limit.
        throttle.setRequestCount(throttle.getRequestCount() + 1);
        throttle.setUpdatedAt(now);
        throttleRepository.save(throttle);
        auditRepository.save(OperationsAuditEvent.builder().sessionId(session.getId()).actorId(actor.accountId())
                .action("TICKET_REDELIVERY_REQUESTED").outcome("SUCCESS")
                .correlationId(correlation)
                .metadata("{\"bookingReference\":\"" + bookingCode + "\",\"ticketCount\":" + eligibleReferences.size() + "}")
                .occurredAt(now).build());
        return outcome;
    }

    private static String bookingCodeOf(String code) {
        String trimmed = code.trim();
        var matcher = GROUP_PART_CODE.matcher(trimmed);
        return matcher.matches() ? matcher.group(1) : trimmed;
    }
}
