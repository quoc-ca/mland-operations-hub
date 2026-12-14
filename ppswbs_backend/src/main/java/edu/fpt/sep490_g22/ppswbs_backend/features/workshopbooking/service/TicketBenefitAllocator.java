package edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.entity.GroupPaymentMode;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.entity.TicketCollectionKind;

import java.math.BigInteger;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;

/**
 * Pure per-ticket money rules of the multi-ticket cart (003.1 FR-033..FR-036, decision 2026-11-12). Whole VND and
 * whole points only; no I/O. The caller (quote service) supplies the group discount and points already validated by
 * Loyalty (cap from the recorded FE-06 policy); this class only spreads them over tickets and decides what each
 * ticket and the whole group pay at booking time.
 */
public final class TicketBenefitAllocator {

    /** The VNPay minimum applies to the group collection, not to a ticket price (FR-036). */
    public static final long VNPAY_MINIMUM_VND = 5_000;

    private TicketBenefitAllocator() {
    }

    /**
     * One cart ticket: its package price and whether the voucher scope covers it. {@code autoShareVnd} and
     * {@code voucherShareVnd} are the ticket's own shares of the automatic discount and the voucher exactly as 006
     * split them (BenefitPreview.lineDiscounts); they are only read by {@link #allocateShares}.
     */
    public record TicketInput(long packagePriceVnd, boolean inVoucherScope, long autoShareVnd, long voucherShareVnd) {
        public TicketInput {
            if (packagePriceVnd < 0) throw new IllegalArgumentException("A ticket price cannot be negative");
            if (autoShareVnd < 0 || voucherShareVnd < 0) {
                throw new IllegalArgumentException("A ticket discount cannot be negative");
            }
        }

        /** A ticket whose programme discount is spread by {@link #allocate}, not given per ticket. */
        public TicketInput(long packagePriceVnd, boolean inVoucherScope) {
            this(packagePriceVnd, inVoucherScope, 0, 0);
        }
    }

    /**
     * Allocation and booking-time collection of one ticket. {@code voucherDiscountVnd} is the ticket's whole
     * programme discount (automatic + voucher), which is what is stored and settled; {@code autoDiscountVnd} is the
     * automatic part of it, so the voucher part is the difference.
     */
    public record TicketResult(long packagePriceVnd, long voucherDiscountVnd, long pointsUsed, long pointDiscountVnd,
                               long finalPriceVnd, long collectedAtBookingVnd, TicketCollectionKind collectionKind,
                               long remainingVnd, long autoDiscountVnd) {

        public long voucherOnlyDiscountVnd() {
            return voucherDiscountVnd - autoDiscountVnd;
        }
    }

    public record GroupResult(List<TicketResult> tickets, long groupCollectionVnd, GroupPaymentMode paymentMode) {
    }

    /**
     * @param voucherDiscountVnd total voucher discount of the group (0 when no voucher)
     * @param pointsUsed         total whole points applied to the cart after the voucher
     * @param pointValueVnd      VND value of one point in the recorded policy (positive when points are used)
     * @param depositVnd         the deposit per ticket in force (FR-069): a ticket collects min(final price, this)
     *                           at booking and the rest is its checkout balance (FR-035)
     */
    public static GroupResult allocate(List<TicketInput> tickets, long voucherDiscountVnd, long pointsUsed,
                                       long pointValueVnd, long depositVnd) {
        if (tickets == null || tickets.isEmpty()) throw new IllegalArgumentException("A cart needs a ticket");
        if (voucherDiscountVnd < 0 || pointsUsed < 0) throw new IllegalArgumentException("Benefits cannot be negative");
        int n = tickets.size();

        // FR-033: voucher over in-scope tickets by price, never above a ticket's price.
        long[] voucherWeights = new long[n];
        long[] voucherCaps = new long[n];
        for (int i = 0; i < n; i++) {
            long price = tickets.get(i).packagePriceVnd();
            voucherWeights[i] = tickets.get(i).inVoucherScope() ? price : 0;
            voucherCaps[i] = voucherWeights[i];
        }
        long[] voucher = spread(voucherDiscountVnd, voucherWeights, voucherCaps);
        return collect(tickets, new long[n], voucher, pointsUsed, pointValueVnd, depositVnd);
    }

    /**
     * Same as {@link #allocate} when 006 already split the programme discount per ticket (Session 2026-11-22): a
     * ticket pays price - its automatic share - its voucher share, and only then are the points spread. Nothing is
     * split again here, so quote, booking and settlement all see 006's numbers.
     */
    public static GroupResult allocateShares(List<TicketInput> tickets, long pointsUsed, long pointValueVnd,
                                             long depositVnd) {
        if (tickets == null || tickets.isEmpty()) throw new IllegalArgumentException("A cart needs a ticket");
        int n = tickets.size();
        long[] auto = new long[n];
        long[] voucher = new long[n];
        for (int i = 0; i < n; i++) {
            TicketInput t = tickets.get(i);
            if (t.autoShareVnd() + t.voucherShareVnd() > t.packagePriceVnd()) {
                throw new IllegalArgumentException("The discount of a ticket cannot exceed its price");
            }
            auto[i] = t.autoShareVnd();
            voucher[i] = t.voucherShareVnd();
        }
        return collect(tickets, auto, voucher, pointsUsed, pointValueVnd, depositVnd);
    }

    private static GroupResult collect(List<TicketInput> tickets, long[] auto, long[] voucherOnly, long pointsUsed,
                                       long pointValueVnd, long depositVnd) {
        if (depositVnd <= 0) throw new IllegalArgumentException("The deposit must be positive");
        if (pointsUsed < 0) throw new IllegalArgumentException("Benefits cannot be negative");
        if (pointsUsed > 0 && pointValueVnd <= 0) throw new IllegalArgumentException("A point needs a positive value");
        int n = tickets.size();
        long[] voucher = new long[n];
        for (int i = 0; i < n; i++) voucher[i] = auto[i] + voucherOnly[i];

        // FR-034: whole points by post-voucher price; a ticket at 0 gets none; a ticket never spends more than it costs.
        long[] pointWeights = new long[n];
        long[] pointCaps = new long[n];
        for (int i = 0; i < n; i++) {
            pointWeights[i] = tickets.get(i).packagePriceVnd() - voucher[i];
            pointCaps[i] = pointsUsed == 0 ? 0 : pointWeights[i] / pointValueVnd;
        }
        long[] points = spread(pointsUsed, pointWeights, pointCaps);

        // FR-035: per-ticket collection, then FR-036 group mode.
        List<TicketResult> results = new ArrayList<>();
        long groupCollection = 0;
        for (int i = 0; i < n; i++) {
            long price = tickets.get(i).packagePriceVnd();
            long pointDiscount = points[i] * pointValueVnd;
            long finalPrice = price - voucher[i] - pointDiscount;
            long collected;
            TicketCollectionKind kind;
            if (finalPrice == 0) {
                collected = 0;
                kind = TicketCollectionKind.FREE;
            } else if (finalPrice <= depositVnd) {
                collected = finalPrice;
                kind = TicketCollectionKind.FULL;
            } else {
                collected = depositVnd;
                kind = TicketCollectionKind.DEPOSIT;
            }
            groupCollection += collected;
            results.add(new TicketResult(price, voucher[i], points[i], pointDiscount, finalPrice, collected, kind,
                    finalPrice - collected, auto[i]));
        }

        if (groupCollection == 0) {
            return new GroupResult(results, 0, GroupPaymentMode.INTERNAL_FREE);
        }
        if (groupCollection < VNPAY_MINIMUM_VND) {
            // Deferred to checkout: every paying ticket collects nothing now and keeps its whole price as balance.
            List<TicketResult> deferred = new ArrayList<>();
            for (TicketResult t : results) {
                deferred.add(t.finalPriceVnd() == 0 ? t : new TicketResult(t.packagePriceVnd(), t.voucherDiscountVnd(),
                        t.pointsUsed(), t.pointDiscountVnd(), t.finalPriceVnd(), 0,
                        TicketCollectionKind.DEFERRED_BELOW_VNPAY_MINIMUM, t.finalPriceVnd(), t.autoDiscountVnd()));
            }
            return new GroupResult(deferred, 0, GroupPaymentMode.INTERNAL_DEFERRED);
        }
        return new GroupResult(results, groupCollection, GroupPaymentMode.VNPAY);
    }

    /**
     * Largest-remainder split of {@code total} over {@code weights}, never above {@code caps}. Ties go to the larger
     * weight, then the earlier cart position. A ticket that hits its cap is fixed and the rest is re-spread over the
     * others. Throws when {@code total} cannot be placed within the caps.
     */
    public static long[] spread(long total, long[] weights, long[] caps) {
        int n = weights.length;
        long[] result = new long[n];
        if (total == 0) return result;
        boolean[] active = new boolean[n];
        long remaining = total;
        for (int i = 0; i < n; i++) active[i] = weights[i] > 0 && caps[i] > 0;

        while (remaining > 0) {
            BigInteger weightSum = BigInteger.ZERO;
            for (int i = 0; i < n; i++) if (active[i]) weightSum = weightSum.add(BigInteger.valueOf(weights[i]));
            if (weightSum.signum() == 0) {
                throw new IllegalArgumentException("The benefit of " + total + " cannot be placed on these tickets");
            }
            long[] share = new long[n];
            BigInteger[] remainder = new BigInteger[n];
            long placed = 0;
            for (int i = 0; i < n; i++) {
                if (!active[i]) continue;
                BigInteger[] qr = BigInteger.valueOf(remaining).multiply(BigInteger.valueOf(weights[i]))
                        .divideAndRemainder(weightSum);
                share[i] = qr[0].longValueExact();
                remainder[i] = qr[1];
                placed += share[i];
            }
            long leftover = remaining - placed;
            List<Integer> order = new ArrayList<>();
            for (int i = 0; i < n; i++) if (active[i]) order.add(i);
            order.sort(Comparator.<Integer, BigInteger>comparing(i -> remainder[i]).reversed()
                    .thenComparing(i -> weights[i], Comparator.reverseOrder())
                    .thenComparing(i -> i));
            for (int k = 0; k < leftover; k++) share[order.get(k)]++;

            boolean capped = false;
            for (int i = 0; i < n; i++) {
                if (active[i] && result[i] + share[i] > caps[i]) {
                    remaining -= caps[i] - result[i];
                    result[i] = caps[i];
                    active[i] = false;
                    capped = true;
                }
            }
            if (!capped) {
                for (int i = 0; i < n; i++) result[i] += share[i];
                remaining = 0;
            }
        }
        return result;
    }

    /** Convenience for tests and callers that need the allocated total. */
    public static long sum(long[] values) {
        return Arrays.stream(values).sum();
    }
}
