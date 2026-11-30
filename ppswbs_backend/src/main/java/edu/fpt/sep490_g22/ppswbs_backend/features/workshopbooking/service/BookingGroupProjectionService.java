package edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.service;

import edu.fpt.sep490_g22.ppswbs_backend.common.settlement.TicketBalancePort;
import edu.fpt.sep490_g22.ppswbs_backend.common.settlement.TicketRemedyPendingPort;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.dao.BookingGroupLineRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.dao.TicketBookingRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.dao.TicketPriceSnapshotRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.dao.TicketRecipientRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.dto.BookingGroupResponse;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.dto.BookingGroupView;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.entity.BookingGroup;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.entity.BookingGroupLine;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.entity.BookingGroupLineSession;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.entity.BookingStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.entity.TicketBooking;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.entity.TicketPriceSnapshot;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.entity.TicketRecipient;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.facade.WorkshopOperationsAdapter;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.facade.TicketAttendanceOutcome;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.facade.DeliverySafeTicket;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.facade.DeliverySafeTicketSet;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.facade.SessionEntitlementProjection;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * Builds the buyer's view of a booking group (003.1 FR-042, FR-049). The current schedule of a confirmed ticket comes
 * from Workshop Operations, so a replaced session shows its new time; before confirmation, or when Operations cannot
 * answer, the booking-time schedule of the line is shown instead. Attendance is read per ticket.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class BookingGroupProjectionService {

    private final BookingGroupLineRepository lines;
    private final TicketBookingRepository tickets;
    private final TicketPriceSnapshotRepository snapshots;
    private final TicketRecipientRepository recipients;
    private final WorkshopOperationsAdapter operations;
    private final TicketRemedyPendingPort remedyPending;
    private final TicketBalancePort balancePort;
    private final edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.dao.GroupPaymentAttemptRepository attempts;

    /** @param forOwningMember adds each ticket's opaque reference; only the owning Member may receive it. */
    @Transactional(readOnly = true)
    public BookingGroupView project(BookingGroup group, boolean forOwningMember) {
        List<BookingGroupLine> groupLines = lines.findByGroupIdOrderByLineIndexAsc(group.getId());
        List<BookingGroupResponse.GroupLine> lineViews = new ArrayList<>();
        Map<Integer, BookingGroupLine> lineByIndex = new HashMap<>();
        Map<String, DeliverySafeTicket> currentByTicketReference = new HashMap<>();
        for (BookingGroupLine line : groupLines) {
            lineByIndex.put(line.getLineIndex(), line);
            lineViews.add(new BookingGroupResponse.GroupLine(line.getLineIndex(), line.getPackageId(),
                    line.getPackageNameSnapshot(), line.getPricePerParticipantVnd(), line.getTicketCount(),
                    orderedSessions(line).stream().map(s -> uuid(s.getSessionReference())).toList()));
            if (group.getGroupStatus() == BookingStatus.CONFIRMED) {
                currentByTicketReference.putAll(currentTickets(line));
            }
        }

        List<TicketBooking> groupTickets = tickets.findByGroupIdOrderByLineIndexAscParticipantOrdinalAsc(group.getId());
        Set<String> pendingRemedies = forOwningMember ? pendingRemedies(groupTickets) : Set.of();
        Map<String, TicketBalancePort.TicketBalance> balances = currentBalances(groupTickets);
        List<BookingGroupView.TicketView> ticketViews = new ArrayList<>();
        for (TicketBooking ticket : groupTickets) {
            TicketPriceSnapshot snapshot = snapshots.findByTicketId(ticket.getId()).orElse(null);
            TicketRecipient recipient = recipients.findByTicketId(ticket.getId()).orElse(null);
            // A revoked row (NULL email, V214) is no recipient; FR-049 Q2: the QR only while there is no recipient.
            boolean sent = recipient != null && recipient.hasRecipient();
            boolean confirmed = ticket.getTicketStatus() == BookingStatus.CONFIRMED;
            TicketBalancePort.TicketBalance balance = balances.get(ticket.getTicketCode());
            DeliverySafeTicket current = ticket.getOperationsTicketReference() == null ? null
                    : currentByTicketReference.get(ticket.getOperationsTicketReference());
            ticketViews.add(new BookingGroupView.TicketView(
                    ticket.getTicketCode(),
                    ticket.getLineIndex(),
                    ticket.getParticipantOrdinal(),
                    ticket.getPackageId(),
                    ticket.getPackageNameSnapshot(),
                    ticket.getTicketStatus() == null ? null : ticket.getTicketStatus().name(),
                    ticket.getFinancialStatus() == null ? null : ticket.getFinancialStatus().name(),
                    snapshot == null ? 0 : snapshot.getFinalPriceVnd(),
                    snapshot == null ? 0 : snapshot.getCollectedAtBookingVnd(),
                    snapshot == null || snapshot.getCollectionKind() == null ? null : snapshot.getCollectionKind().name(),
                    snapshot == null ? 0 : snapshot.getRemainingVnd(),
                    sent ? EmailMasking.mask(recipient.getRecipientEmail()) : null,
                    confirmed ? Math.max(0, TicketRecipientService.MAX_ONLINE_CHANGES
                            - (recipient == null ? 0 : recipient.getChangeCount())) : null,
                    confirmed ? attendance(ticket) : null,
                    confirmed && !sent ? ticket.getQrReference() : null,
                    forOwningMember && confirmed ? ticket.getOperationsTicketReference() : null,
                    sessions(ticket.getTicketStatus() == BookingStatus.CANCELLED ? cancelledSessions(ticket)
                            : current == null ? List.of() : current.sessionEntitlements(),
                            lineByIndex.get(ticket.getLineIndex())),
                    confirmed && pendingRemedies.contains(ticket.getTicketCode()),
                    balance == null ? null : balance.totalVnd(),
                    balance == null ? null : balance.addOnVnd(),
                    balance == null ? null : balance.paidVnd(),
                    balance == null ? null : balance.balanceDueVnd()));
        }
        return new BookingGroupView(group.getGroupCode(), group.getGroupStatus().name(),
                group.getPaymentMode() == null ? null : group.getPaymentMode().name(), group.getGroupCollectionVnd(),
                group.getHoldExpiresAt(), group.getPaymentDeadlineAt(), group.getCreatedAt(), group.getConfirmedAt(), hasLiveAttempt(group),
                List.copyOf(lineViews), List.copyOf(ticketViews));
    }

    private boolean hasLiveAttempt(BookingGroup group) {
        return group.getId() != null && attempts.existsByGroupIdAndAttemptStatusIn(group.getId(),
                List.of(edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.entity.PaymentAttemptStatus.INITIATED,
                        edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.entity.PaymentAttemptStatus.PENDING));
    }

    /** Display hint only: when Settlement cannot answer, no ticket is flagged and the buyer still has the e-mail link. */
    private Set<String> pendingRemedies(List<TicketBooking> groupTickets) {
        try {
            return remedyPending.pendingTicketCodes(groupTickets.stream().map(TicketBooking::getTicketCode).toList());
        } catch (RuntimeException failure) {
            log.warn("Pending Mland remedy hint unavailable: {}", failure.getMessage());
            return Set.of();
        }
    }

    /** Display figures only: when Settlement cannot answer, the booking-time figures stay on screen. */
    private Map<String, TicketBalancePort.TicketBalance> currentBalances(List<TicketBooking> groupTickets) {
        try {
            return balancePort.balancesOf(groupTickets.stream().map(TicketBooking::getTicketCode).toList());
        } catch (RuntimeException failure) {
            log.warn("Current ticket balances unavailable: {}", failure.getClass().getSimpleName());
            return Map.of();
        }
    }

    private Map<String, DeliverySafeTicket> currentTickets(BookingGroupLine line) {
        Map<String, DeliverySafeTicket> result = new HashMap<>();
        try {
            DeliverySafeTicketSet set = operations.getCurrentEntitlementProjection(line.getLineReference());
            if (set == null || set.tickets() == null) return result;
            for (DeliverySafeTicket ticket : set.tickets()) {
                if (ticket != null && ticket.ticketReference() != null) {
                    result.put(ticket.ticketReference().toString(), ticket);
                }
            }
        } catch (RuntimeException failure) {
            log.warn("Current schedule unavailable for group line {}: {}", line.getLineReference(),
                    failure.getClass().getSimpleName());
        }
        return result;
    }

    /** ATTENDED, NO_SHOW or PARTIAL once final; CHECKED_IN, ATTENDED or NO_SHOW_PENDING while it can still change; null before any record. */
    private String attendance(TicketBooking ticket) {
        if (ticket.getOperationsTicketReference() == null) return null;
        try {
            TicketAttendanceOutcome outcome = operations.getTicketAttendanceOutcome(ticket.getOperationsTicketReference());
            if (outcome == null) return null;
            if (outcome.terminal() && outcome.outcome() != null) return outcome.outcome().name();
            return outcome.live() == null ? null : outcome.live().name();
        } catch (RuntimeException failure) {
            log.warn("Attendance unavailable for ticket {}: {}", ticket.getTicketCode(), failure.getClass().getSimpleName());
            return null;
        }
    }

    /** A cancelled ticket holds no current entitlement; Operations still knows what it gave back. */
    private List<SessionEntitlementProjection> cancelledSessions(TicketBooking ticket) {
        if (ticket.getOperationsTicketReference() == null) return List.of();
        try {
            return operations.getCancelledTicketSessions(ticket.getOperationsTicketReference());
        } catch (RuntimeException failure) {
            log.warn("Cancelled schedule unavailable for ticket {}: {}", ticket.getTicketCode(),
                    failure.getClass().getSimpleName());
            return List.of();
        }
    }

    private static List<BookingGroupView.SessionView> sessions(List<SessionEntitlementProjection> held,
                                                               BookingGroupLine line) {
        if (held != null && !held.isEmpty()) {
            List<SessionEntitlementProjection> ordered = new ArrayList<>(held);
            ordered.sort(Comparator.comparing(SessionEntitlementProjection::scheduledStart,
                    Comparator.nullsLast(Comparator.naturalOrder())));
            List<BookingGroupView.SessionView> result = new ArrayList<>();
            for (int i = 0; i < ordered.size(); i++) {
                SessionEntitlementProjection s = ordered.get(i);
                result.add(new BookingGroupView.SessionView(s.sessionReference(), s.locationReference(), i + 1,
                        s.scheduledStart(), s.scheduledEnd(), s.locationName()));
            }
            return List.copyOf(result);
        }
        if (line == null) return List.of();
        return orderedSessions(line).stream()
                .map(s -> new BookingGroupView.SessionView(uuid(s.getSessionReference()), s.getLocationReference(),
                        s.getOrdinal(), s.getScheduledStart(), null, null))
                .toList();
    }

    private static List<BookingGroupLineSession> orderedSessions(BookingGroupLine line) {
        return line.getSessions().stream().sorted(Comparator.comparingInt(BookingGroupLineSession::getOrdinal)).toList();
    }

    private static UUID uuid(String value) {
        try {
            return value == null ? null : UUID.fromString(value);
        } catch (IllegalArgumentException invalid) {
            return null;
        }
    }
}
