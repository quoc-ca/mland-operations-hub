package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao;

import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailRefundCause;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailRefundRequest;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailRefundState;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface RetailRefundRequestRepository extends JpaRepository<RetailRefundRequest, String> {

    boolean existsByBranchOrder_IdAndCause(String branchOrderId, RetailRefundCause cause);

    /** The refunds of one Member order, oldest first (FR-08-075). */
    List<RetailRefundRequest> findAllByBranchOrder_IdOrderByCreatedAtAsc(String branchOrderId);

    /** Manager list of the assigned branches in one state, with the order and checkout for the order code. */
    @Query(value = "select r from RetailRefundRequest r join fetch r.branchOrder o join fetch o.groupedCheckout "
        + "where r.locationId in :locationIds and r.state = :state",
        countQuery = "select count(r) from RetailRefundRequest r where r.locationId in :locationIds and r.state = :state")
    Page<RetailRefundRequest> findManagerRefunds(Collection<Long> locationIds, RetailRefundState state, Pageable pageable);

    long countByLocationIdInAndState(Collection<Long> locationIds, RetailRefundState state);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from RetailRefundRequest r join fetch r.branchOrder o join fetch o.groupedCheckout where r.id = :id")
    Optional<RetailRefundRequest> lockById(String id);
}
