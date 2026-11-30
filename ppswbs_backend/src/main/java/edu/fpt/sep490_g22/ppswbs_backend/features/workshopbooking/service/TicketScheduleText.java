package edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.entity.BookingGroupLine;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.entity.BookingGroupLineSession;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.entity.TicketBooking;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.facade.WorkshopOperationsAdapter;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.facade.DeliverySafeTicket;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.facade.DeliverySafeTicketSet;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.facade.SessionEntitlementProjection;

import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

/**
 * The schedule line printed in a ticket email (003.1 FR-053, T-B0 2026-11-30). A confirmed ticket shows its CURRENT
 * sessions in Workshop Operations, so a ticket moved to another session is mailed with its new time; the booking-time
 * copy on the line is used only when there is no ACTIVE Operations ticket to read. Operations unavailable fails closed
 * (503 {@code DEPENDENCY_UNAVAILABLE} through {@link DependencyGuard}): no email is queued with a wrong date.
 */
final class TicketScheduleText {

    private static final DateTimeFormatter FORMAT = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm")
            .withZone(ZoneId.of("Asia/Ho_Chi_Minh"));

    private TicketScheduleText() {
    }

    /** The current session starts of every ACTIVE ticket of the line, keyed by Operations ticket reference. */
    static Map<String, List<Instant>> currentStarts(WorkshopOperationsAdapter operations, BookingGroupLine line) {
        Map<String, List<Instant>> result = new HashMap<>();
        if (line == null || line.getLineReference() == null) {
            return result;
        }
        DeliverySafeTicketSet set = DependencyGuard.call("Workshop Operations",
                () -> operations.getBookingTicketProjection(line.getLineReference()));
        if (set == null || set.tickets() == null) {
            return result;
        }
        for (DeliverySafeTicket ticket : set.tickets()) {
            if (ticket == null || ticket.ticketReference() == null || ticket.sessionEntitlements() == null) {
                continue;
            }
            List<Instant> starts = ticket.sessionEntitlements().stream()
                    .map(SessionEntitlementProjection::scheduledStart)
                    .filter(Objects::nonNull)
                    .sorted()
                    .toList();
            if (!starts.isEmpty()) {
                result.put(ticket.ticketReference().toString(), starts);
            }
        }
        return result;
    }

    /** Current starts of this ticket when Operations holds it, the booking-time copy of the line otherwise. */
    static String of(TicketBooking ticket, BookingGroupLine line, Map<String, List<Instant>> currentStarts) {
        List<Instant> current = ticket.getOperationsTicketReference() == null ? null
                : currentStarts.get(ticket.getOperationsTicketReference());
        if (current != null) {
            return String.join("; ", current.stream().map(FORMAT::format).toList());
        }
        if (line == null) {
            return "";
        }
        return String.join("; ", line.getSessions().stream()
                .sorted(Comparator.comparingInt(BookingGroupLineSession::getOrdinal))
                .map(s -> s.getScheduledStart() == null ? "" : FORMAT.format(s.getScheduledStart()))
                .toList());
    }

    /** One ticket: reads Operations for its line, then formats. */
    static String current(WorkshopOperationsAdapter operations, TicketBooking ticket, BookingGroupLine line) {
        return of(ticket, line, ticket.getOperationsTicketReference() == null ? Map.of() : currentStarts(operations, line));
    }
}
