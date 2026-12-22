package edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dao;

import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.TicketEntitlementRelease;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface TicketEntitlementReleaseRepository extends JpaRepository<TicketEntitlementRelease, Long> {

    List<TicketEntitlementRelease> findByTicketIdOrderByIdAsc(Long ticketId);

    /** The sessions a cancellation gave back from the booking's tickets (their entitlement rows are deleted). */
    @Query("SELECT DISTINCT r.session.id FROM TicketEntitlementRelease r WHERE r.ticket.bookingReference = :bookingReference")
    List<Long> findReleasedSessionIdsByBookingReference(@Param("bookingReference") String bookingReference);
}
