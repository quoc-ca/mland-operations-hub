package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao;

import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.OrderItem;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.PaymentState;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;

/**
 * JPQL reads behind {@code MemberRetailSignalFacade} (015 T008). Scalar projections only; no entity leaves FE-08.
 */
public interface MemberRetailSignalRepository extends Repository<OrderItem, String> {

    interface PaidLineView {
        Long getVariantId();

        Instant getPaidAt();
    }

    interface CartLineView {
        Long getVariantId();

        Instant getAddedAt();
    }

    interface VariantSalesView {
        Long getVariantId();

        Long getQuantity();
    }

    @Query("select i.variantId as variantId, o.paidAt as paidAt "
            + "from OrderItem i join i.retailOrder o join o.groupedCheckout c "
            + "where c.memberAccountId = :memberId and o.paymentState = :paid and o.cancelledAt is null "
            + "and o.paidAt is not null and o.paidAt >= :since "
            + "order by o.paidAt asc, i.variantId asc")
    List<PaidLineView> findPaidLines(@Param("memberId") Long memberId, @Param("paid") PaymentState paid,
                                     @Param("since") Instant since);

    /** Every size the Member ever bought: the paid filter of {@link #findPaidLines} with no time bound, distinct. */
    @Query("select distinct i.variantId "
            + "from OrderItem i join i.retailOrder o join o.groupedCheckout c "
            + "where c.memberAccountId = :memberId and o.paymentState = :paid and o.cancelledAt is null "
            + "order by i.variantId asc")
    List<Long> findPurchasedVariantIds(@Param("memberId") Long memberId, @Param("paid") PaymentState paid);

    @Query("select l.variantId as variantId, l.createdAt as addedAt "
            + "from CartLine l join l.cart c "
            + "where c.memberAccountId = :memberId "
            + "order by l.createdAt asc, l.variantId asc")
    List<CartLineView> findCartLines(@Param("memberId") Long memberId);

    @Query("select i.variantId as variantId, sum(i.quantity) as quantity "
            + "from OrderItem i join i.retailOrder o "
            + "where o.paymentState = :paid and o.cancelledAt is null and o.paidAt is not null and o.paidAt >= :since "
            + "group by i.variantId "
            + "order by sum(i.quantity) desc, i.variantId asc")
    List<VariantSalesView> findBestSelling(@Param("paid") PaymentState paid, @Param("since") Instant since,
                                           Pageable page);
}
