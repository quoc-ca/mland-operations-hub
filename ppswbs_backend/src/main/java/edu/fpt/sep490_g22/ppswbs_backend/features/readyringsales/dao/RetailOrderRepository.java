package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao;

import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailOrder;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.data.jpa.repository.Lock;
import jakarta.persistence.LockModeType;

public interface RetailOrderRepository extends JpaRepository<RetailOrder, String> {
    @Transactional(readOnly = true)
    @Query("select distinct o from RetailOrder o join fetch o.groupedCheckout c left join fetch o.items "
        + "where c.memberAccountId = :memberId order by c.createdAt desc, o.id asc")
    List<RetailOrder> findOwnedOrders(@Param("memberId") Long memberId);

    @Transactional(readOnly = true)
    @Query("select distinct o from RetailOrder o join fetch o.groupedCheckout c left join fetch o.items "
        + "where c.memberAccountId = :memberId and o.id = :orderId")
    Optional<RetailOrder> findOwnedOrder(@Param("memberId") Long memberId, @Param("orderId") String orderId);

    /** Store-pickup orders (placed or switched, FR-08-068) of the given branches created since {@code since}, newest first (Staff pickup desk). */
    @Transactional(readOnly = true)
    @Query("select distinct o from RetailOrder o join fetch o.groupedCheckout c left join fetch o.items "
        + "where o.locationId in :locations and (o.fulfilmentMethod = 'PICKUP' or o.switchedToPickupAt is not null) and c.createdAt >= :since "
        + "order by c.createdAt desc, o.id asc")
    List<RetailOrder> findBranchPickupOrders(@Param("locations") List<Long> locations, @Param("since") java.time.Instant since);

    /** Number of branch orders created by one grouped checkout (shown so a split discount is not mistaken). */
    @Transactional(readOnly = true)
    @Query("select count(o) from RetailOrder o where o.groupedCheckout.id = :checkoutId")
    long countByCheckout(@Param("checkoutId") String checkoutId);

    /** FR-08-069: paid pickup orders still not handed over at their deadline, oldest deadline first. */
    @Transactional(readOnly = true)
    @Query("select o.id from RetailOrder o where o.pickupDeadline <= :now and o.cancelledAt is null "
        + "and o.paymentState = edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.PaymentState.PAID "
        + "and (o.fulfilmentState is null or o.fulfilmentState <> 'PICKED_UP') order by o.pickupDeadline asc")
    List<String> findPickupDeadlinePassed(@Param("now") java.time.Instant now, org.springframework.data.domain.Pageable page);

    /**
     * FR-08-074, T109: orders whose FE-06 earn or restoration is still PENDING, most recent first, so older checkouts
     * that must wait (several branch orders, no parts) never hold back new ones.
     */
    @Transactional(readOnly = true)
    @Query("select o.id from RetailOrder o where o.benefitEarnState = 'PENDING' or o.benefitRestorationState = 'PENDING' "
        + "order by coalesce(o.cancelledAt, o.completedAt) desc, o.id asc")
    List<String> findBenefitOutcomesPending(org.springframework.data.domain.Pageable page);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select o from RetailOrder o join fetch o.groupedCheckout where o.id = :orderId")
    Optional<RetailOrder> lockOrder(@Param("orderId") String orderId);
}
