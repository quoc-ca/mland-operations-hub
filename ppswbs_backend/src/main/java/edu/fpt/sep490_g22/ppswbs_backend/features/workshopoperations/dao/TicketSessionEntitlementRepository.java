package edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dao;

import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.AttendanceState;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.SessionState;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.TicketSessionEntitlement;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.TicketValidityState;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface TicketSessionEntitlementRepository extends JpaRepository<TicketSessionEntitlement, Long> {

    Optional<TicketSessionEntitlement> findByTicketIdAndSessionId(Long ticketId, Long sessionId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT tse FROM TicketSessionEntitlement tse WHERE tse.ticket.id = :ticketId AND tse.session.id = :sessionId")
    Optional<TicketSessionEntitlement> findByTicketIdAndSessionIdWithLock(@Param("ticketId") Long ticketId, @Param("sessionId") Long sessionId);

    List<TicketSessionEntitlement> findBySessionId(Long sessionId);

    List<TicketSessionEntitlement> findByTicketId(Long ticketId);

    @Query("SELECT tse FROM TicketSessionEntitlement tse WHERE tse.ticket.bookingReference = :bookingReference AND tse.ticket.validityState = 'ACTIVE'")
    List<TicketSessionEntitlement> findActiveByBookingReference(@Param("bookingReference") String bookingReference);

    /** The sessions the booking's tickets still hold, cancelled tickets included (003.3 settlement Staff scope). */
    @Query("SELECT DISTINCT tse.session.id FROM TicketSessionEntitlement tse WHERE tse.ticket.bookingReference = :bookingReference")
    List<Long> findSessionIdsByBookingReference(@Param("bookingReference") String bookingReference);

    /** The entitlements of one ticket, for the per-ticket attendance outcome of a booking group. */
    @Query("SELECT tse FROM TicketSessionEntitlement tse WHERE tse.ticket.reference = :ticketReference AND tse.ticket.validityState = 'ACTIVE'")
    List<TicketSessionEntitlement> findActiveByTicketReference(@Param("ticketReference") String ticketReference);

    /** The valid tickets of one session, grouped by booking, for the attendance roster. */
    @Query("SELECT tse FROM TicketSessionEntitlement tse WHERE tse.session.id = :sessionId AND tse.ticket.validityState = ACTIVE "
            + "ORDER BY tse.ticket.bookingReference, tse.ticket.ticketSequence, tse.id")
    List<TicketSessionEntitlement> findActiveBySessionIdOrdered(@Param("sessionId") Long sessionId);

    /** Tickets with active status whose attendance-finalization publication is not yet recorded. */
    @Query("SELECT DISTINCT tse.ticket.reference FROM TicketSessionEntitlement tse "
            + "WHERE tse.ticket.validityState = 'ACTIVE' AND NOT EXISTS ("
            + "SELECT 1 FROM TicketAttendanceFinalizationOutboxEvent o "
            + "WHERE o.ticketReference = tse.ticket.reference)")
    List<String> findDistinctActiveTicketReferences();

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT tse FROM TicketSessionEntitlement tse WHERE tse.ticket.bookingReference = :bookingReference AND tse.ticket.validityState = 'ACTIVE' ORDER BY tse.id")
    List<TicketSessionEntitlement> findActiveByBookingReferenceWithLock(@Param("bookingReference") String bookingReference);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT tse FROM TicketSessionEntitlement tse WHERE tse.ticket.id = :ticketId")
    List<TicketSessionEntitlement> findByTicketIdWithLock(@Param("ticketId") Long ticketId);

    @Query("SELECT COUNT(tse) FROM TicketSessionEntitlement tse WHERE tse.session.id = :sessionId AND tse.ticket.validityState = 'ACTIVE'")
    int countActiveConfirmedSeatsForSession(@Param("sessionId") Long sessionId);

    /** {@link #countActiveConfirmedSeatsForSession} for many sessions at once; a session without a ticket has no row. */
    @Query("SELECT tse.session.id AS sessionId, COUNT(tse) AS seats FROM TicketSessionEntitlement tse "
            + "WHERE tse.session.id IN :sessionIds AND tse.ticket.validityState = 'ACTIVE' GROUP BY tse.session.id")
    List<SessionSeatCount> countActiveConfirmedSeatsBySession(@Param("sessionIds") java.util.Collection<Long> sessionIds);

    /** Locking read of a session's entitlements on active tickets; see CapacityHoldRepository (003.2 FR-030 race). */
    @Lock(LockModeType.PESSIMISTIC_READ)
    @Query("SELECT tse FROM TicketSessionEntitlement tse JOIN tse.ticket t WHERE tse.session.id = :sessionId "
            + "AND t.validityState = 'ACTIVE'")
    List<TicketSessionEntitlement> findActiveSeatsForSessionForShare(@Param("sessionId") Long sessionId);

    List<TicketSessionEntitlement> findBySessionIdAndAttendanceState(Long sessionId, AttendanceState state);

    /**
     * T116: every entitlement of a booking in every session and location, whatever the ticket validity state. The booking
     * reference is a line reference (GRP-…-L2) or the group code (GRP-…), which covers every line of the group.
     */
    @Query("SELECT tse FROM TicketSessionEntitlement tse WHERE (tse.ticket.bookingReference = :bookingReference "
            + "OR tse.ticket.bookingReference LIKE CONCAT(:bookingReference, '-L%')) "
            + "ORDER BY tse.ticket.bookingReference, tse.ticket.ticketSequence, tse.id")
    List<TicketSessionEntitlement> findAllByBookingReferenceOrdered(@Param("bookingReference") String bookingReference);

    @Query("SELECT tse FROM TicketSessionEntitlement tse WHERE tse.session.id = :sessionId AND (tse.ticket.bookingReference = :bookingReference OR tse.ticket.bookingReference LIKE CONCAT(:bookingReference, '-L%')) AND tse.ticket.validityState = 'ACTIVE'")
    List<TicketSessionEntitlement> findActiveEntitlementsBySessionIdAndBookingReference(@Param("sessionId") Long sessionId, @Param("bookingReference") String bookingReference);

    /**
     * navigation shell and dashboard (014 R-1): people holding a valid (ACTIVE) ticket for the not-cancelled sessions of one day, i.e.
     * the roster size summed over those sessions. Pass a null {@code attendanceState} for everyone expected.
     */
    @Query("SELECT COUNT(tse) FROM TicketSessionEntitlement tse WHERE tse.session.workshopDate = :day "
            + "AND tse.session.state <> :cancelled AND tse.ticket.validityState = :active "
            + "AND (:locationId IS NULL OR tse.session.location.id = :locationId) "
            + "AND (:attendanceState IS NULL OR tse.attendanceState = :attendanceState)")
    long countRosterOfDay(@Param("day") java.time.LocalDate day, @Param("locationId") Long locationId,
                          @Param("cancelled") SessionState cancelled, @Param("active") TicketValidityState active,
                          @Param("attendanceState") AttendanceState attendanceState);
}
