package edu.fpt.sep490_g22.ppswbs_backend.features.reporting.source;

import java.math.BigInteger;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Map;

/**
 * Read-only aggregates FE-10 needs from the source owners, one call per source so one failing source never hides
 * the others. Every period is the half-open interval {@code [from, to)}.
 */
public interface ReportingSourcePort {

    /**
     * FE-08: branch orders that became PAID in the period and were not cancelled after payment; revenue is product
     * value after discount, no shipping. Refunds are the FE-08 refund requests created in the period (FR-08-078).
     */
    List<RetailBranchRevenue> retailRevenue(Collection<Long> locationIds, Instant from, Instant to);

    /** FE-03: folios that became FINALIZED (fully paid) in the period, by the branch of the booked session. */
    WorkshopRevenue workshopRevenue(Collection<Long> locationIds, Instant from, Instant to);

    /**
     * FE-04 custom-made ring orders (Session 2026-12-22, FR-039): orders whose one full VNPay payment became PAID in the
     * period and that were not cancelled afterwards; revenue is the paid amount without the delivery fee, by the
     * order's branch. Refunds are the custom-order refund requests created in the period.
     */
    CustomOrderRevenue customOrderRevenue(Collection<Long> locationIds, Instant from, Instant to);

    /** FE-03: sessions with attendance finalized whose scheduled start is in the period, with their check-ins. */
    List<SessionCapacity> completedSessions(Collection<Long> locationIds, Instant from, Instant to);

    /** Display names of branches; a name is presentation only. */
    Map<Long, String> branchNames(Collection<Long> locationIds);

    record RetailBranchRevenue(long locationId, String currency, BigInteger revenue, long paidOrderCount,
                               BigInteger refundAmount, long refundCount) {
        public RetailBranchRevenue(long locationId, String currency, BigInteger revenue, long paidOrderCount) {
            this(locationId, currency, revenue, paidOrderCount, BigInteger.ZERO, 0);
        }

        public RetailBranchRevenue withRefunds(BigInteger amount, long count) {
            return new RetailBranchRevenue(locationId, currency, revenue, paidOrderCount, amount, count);
        }
    }

    /**
     * @param branches         VND revenue of folios whose branch is in scope
     * @param unresolvedFolios finalized folios in the period whose session branch could not be found
     * @param nonVndFolios     finalized folios in scope that are not in VND and were left out
     */
    record WorkshopRevenue(List<WorkshopBranchRevenue> branches, long unresolvedFolios, long nonVndFolios) { }

    record WorkshopBranchRevenue(long locationId, BigInteger revenue, long folioCount) { }

    /**
     * @param branches         VND revenue, paid-order count and refund requests of branches in scope
     * @param unresolvedOrders paid orders in the period without a branch (paid before V236)
     * @param nonVndOrders     paid orders in scope that are not in VND and were left out
     */
    record CustomOrderRevenue(List<CustomOrderBranchRevenue> branches, long unresolvedOrders, long nonVndOrders) { }

    record CustomOrderBranchRevenue(long locationId, BigInteger revenue, long paidOrderCount,
                                    BigInteger refundAmount, long refundCount) { }

    record SessionCapacity(long locationId, long completedSessions, long capacity, long checkedIn) { }
}
