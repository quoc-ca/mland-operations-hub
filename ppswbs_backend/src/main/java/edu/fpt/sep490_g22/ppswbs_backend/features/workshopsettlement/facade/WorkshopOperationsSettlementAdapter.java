package edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.facade;

import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.facade.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/** Settlement's only Operations dependency; it exposes typed outcomes, never Operations persistence. */
@Component
@RequiredArgsConstructor
public class WorkshopOperationsSettlementAdapter {
    private final WorkshopOperationsFacade operations;

    /**
     * Whether the Staff member is actively assigned to a session this booking's tickets hold or held: a cancelled
     * ticket still has a refund and a folio for that Staff to serve at the counter (owner decision 2026-12-22).
     */
    public boolean staffAssignedToBooking(Long staffAccountId, String bookingReference) {
        return operations.isStaffAssignedToBookingSessions(new StaffBookingAssignmentQuery(staffAccountId, bookingReference));
    }

    /** FR-066a: the display name of a location, or null when it is unknown. */
    public String locationName(Long locationId) {
        if (locationId == null) return null;
        return operations.findLocationById(locationId).map(WorkshopLocationSnapshot::displayName).orElse(null);
    }

    /** FR-066a: the active locations, for the Manager's location filter. */
    public java.util.List<WorkshopLocationSnapshot> activeLocations() {
        return operations.listActiveLocations();
    }

    public boolean serviceStarted(String bookingReference) {
        return operations.hasBookingServiceStarted(new BookingSettlementReadinessQuery(bookingReference));
    }

    /** The terminal attendance outcome of one ticket of a booking group (003.3 FR-030, 003.2 T092). */
    public TicketAttendanceOutcome ticketAttendanceOutcome(String ticketReference) {
        return operations.getTicketAttendanceOutcome(
                new edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.facade.TicketAttendanceOutcomeQuery(
                        ticketReference));
    }

    /**
     * FR-067: whether the ticket is checked in to at least one of its sessions. A check-in corrected to no-show no
     * longer counts; a ticket Operations does not know is not checked in.
     */
    public boolean ticketCheckedIn(String ticketReference) {
        TicketAttendanceOutcome attendance = ticketAttendanceOutcome(ticketReference);
        if (attendance == null) return false;
        return attendance.live() == TicketAttendanceOutcome.Live.CHECKED_IN
                || attendance.live() == TicketAttendanceOutcome.Live.ATTENDED
                || attendance.outcome() == TicketAttendanceOutcome.Outcome.ATTENDED
                || attendance.outcome() == TicketAttendanceOutcome.Outcome.PARTIAL;
    }

    public java.util.List<WorkshopAddOnPriceSnapshot> listAddOns(String packageReference, Long locationReference) {
        return operations.listWorkshopAddOns(new WorkshopAddOnListQuery(packageReference, locationReference));
    }

    /** The location a catalogue add-on belongs to, or null when unknown (T187). */
    public Long addOnLocation(String addOnReference) {
        return operations.getWorkshopAddOnLocation(addOnReference);
    }

    public WorkshopAddOnPriceSnapshot addOnPrice(String packageReference, Long locationReference, String addOnReference) {
        return operations.getWorkshopAddOnPrice(new WorkshopAddOnPriceQuery(packageReference, locationReference, addOnReference));
    }

    public CancellationCompletionOutcome completeCancellation(String sessionReference,
            String cancellationCaseReference, String operationReference, String correlationReference) {
        return operations.completeCancellationHandoff(new CompleteCancellationHandoffCommand(
                java.util.UUID.fromString(sessionReference), cancellationCaseReference, operationReference, correlationReference));
    }

    public TicketCancellationOutcome cancelTicket(java.util.UUID ticketReference,
            String cancellationCaseReference, String operationReference, String correlationReference) {
        return operations.cancelTicket(new CancelTicketCommand(
                ticketReference, cancellationCaseReference, operationReference, correlationReference));
    }

    public TicketSessionReplacementOutcome replaceTicketSessions(ReplaceTicketSessionsCommand command) {
        return operations.replaceTicketSessions(command);
    }

    /** The active tickets of one 003.2 booking line with their sessions (T112 maps a cancelled session to tickets). */
    public DeliverySafeTicketSet ticketProjection(String bookingReference) {
        return operations.getBookingTicketProjection(new BookingTicketProjectionQuery(bookingReference));
    }

    /** Every valid equivalent replacement for one cancelled session of a ticket, read only (T112, FR-043). */
    public EquivalentReplacementSessions equivalentReplacementSessions(java.util.UUID ticketReference,
            java.util.UUID cancelledSessionReference) {
        return operations.findEquivalentReplacementSessions(
                new FindEquivalentReplacementSessionsQuery(ticketReference, cancelledSessionReference));
    }

    /** The sessions a ticket may move to by 003.2's own rules; read only and advisory (FR-044a, T176). */
    public TicketChangeOptions ticketChangeOptions(java.util.UUID ticketReference, TicketReplacementType type,
            java.util.List<java.util.UUID> fromSessionReferences) {
        return operations.listTicketChangeOptions(
                new ListTicketChangeOptionsQuery(ticketReference, type, fromSessionReferences));
    }

    public SaleEligibilitySnapshot saleEligibility(java.util.UUID sessionReference) {
        return operations.getSaleEligibility(new SaleEligibilityQuery(sessionReference));
    }
}
