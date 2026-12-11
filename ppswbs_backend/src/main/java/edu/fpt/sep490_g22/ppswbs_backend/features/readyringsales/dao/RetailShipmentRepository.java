package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao;

import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailShipment;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailShipmentStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import jakarta.persistence.LockModeType;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface RetailShipmentRepository extends JpaRepository<RetailShipment, String> {

    Optional<RetailShipment> findByBranchOrder_Id(String branchOrderId);

    /** The shipment with its history for the Member order view, which runs without an open session (FR-08-075). */
    @Query("select distinct s from RetailShipment s left join fetch s.history where s.branchOrder.id = :branchOrderId")
    Optional<RetailShipment> findWithHistoryByBranchOrderId(String branchOrderId);

    /** The shipment of a branch order, locked, with its order and checkout (Member switch to pickup, FR-08-068). */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from RetailShipment s join fetch s.branchOrder join fetch s.groupedCheckout where s.branchOrder.id = :branchOrderId")
    Optional<RetailShipment> lockByBranchOrderId(String branchOrderId);

    /** Live GHTK shipments the status job reads, least recently read first (FR-08-084). */
    @Query("select s.id from RetailShipment s where s.carrierMode = 'GHTK' and (s.status in :followed"
        + " or (s.status = :preparing and s.ghtkCreationState = 'UNKNOWN')) order by s.ghtkSyncedAt asc nulls first, s.id asc")
    List<String> findLiveGhtkToRead(Collection<RetailShipmentStatus> followed, RetailShipmentStatus preparing, Pageable pageable);

    @Query("select s.id from RetailShipment s where s.ghtkLabel = :label")
    Optional<String> findIdByGhtkLabel(String label);

    @Query("select s.id from RetailShipment s where s.ghtkPartnerOrderId = :partnerOrderId")
    Optional<String> findIdByGhtkPartnerOrderId(String partnerOrderId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from RetailShipment s where s.id = :id")
    Optional<RetailShipment> lockById(String id);

    List<RetailShipment> findAllByStatusOrderByCreatedAtAsc(
        edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailShipmentStatus status);

    List<RetailShipment> findAllByOrderByCreatedAtDesc();

    /** Staff/Manager list, bounded to the actor's assigned branch locations and an optional status filter. */
    @Query("select s from RetailShipment s where s.locationId in :locationIds "
        + "and (:status is null or s.status = :status)")
    Page<RetailShipment> findStaffShipments(Collection<Long> locationIds, RetailShipmentStatus status, Pageable pageable);

    /** Staff/Manager detail, bounded to the actor's assigned branch locations. */
    Optional<RetailShipment> findByIdAndLocationIdIn(String id, Collection<Long> locationIds);

    boolean existsByMockTrackingNumber(String mockTrackingNumber);

    /** GHTK partner list (Session 2026-11-20): GHTK shipments of every branch (never a shop delivery), optional status. */
    @Query("select s from RetailShipment s where s.fulfilmentMethod = 'GHTK' and (:status is null or s.status = :status)")
    Page<RetailShipment> findCarrierShipments(RetailShipmentStatus status, Pageable pageable);
}
