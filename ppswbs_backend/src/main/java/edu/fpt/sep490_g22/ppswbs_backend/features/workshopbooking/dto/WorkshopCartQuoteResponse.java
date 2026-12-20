package edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.dto;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * Per-ticket breakdown of a quoted cart (003.1 FR-033..FR-037). Amounts are whole VND. The group collection
 * is what one payment collects at booking; {@code paymentMode} says how that payment is made (FR-036).
 *
 * <p>{@code maxPoints}, {@code minRedeemPoints} and {@code pointValueVnd} are the FE-06 point limits 006 reported
 * for this cart (FR-034), so the screen can show the cap before the Member chooses anything; a Member cart always
 * carries them and a Guest cart, which has no points, reports zeros. {@code reasons} is 006's text for every
 * voucher or point reason, so a refused voucher or a refused point amount says why instead of leaving the customer
 * to guess: the evaluator refuses a requested amount outside [minRedeemPoints, maxPoints] rather than trimming it.
 *
 * <p>Session 2026-11-22 (006 FR-015): every cart gets the best automatic workshop discount (Guest included) and a
 * Member may add one voucher on top. {@code autoDiscountVnd} and {@code voucherDiscountVnd} (cart and ticket) are the
 * two parts, split per ticket exactly as 006 gave them; a ticket pays price - both - points. {@code appliedDiscount}
 * is kept for older screens: {@code VOUCHER} when a voucher is part of the price, {@code AUTO} when only the
 * automatic discount is, {@code NONE} when no programme discounts the cart. {@code autoProgramId} is the public ID of
 * the automatic discount in the price, so the screen can name it; null when there is none.
 */
public record WorkshopCartQuoteResponse(
        String quoteRef,
        Instant expiresAt,
        List<QuotedLine> lines,
        long grossVnd,
        long voucherDiscountVnd,
        long pointsUsed,
        long pointDiscountVnd,
        long finalTotalVnd,
        long maxPoints,
        long minRedeemPoints,
        long pointValueVnd,
        long groupCollectionVnd,
        long remainingAtCheckoutVnd,
        String paymentMode,
        List<String> reasons,
        String appliedDiscount,
        long autoDiscountVnd,
        List<edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.BenefitReason> reasonDetails,
        Long autoProgramId) {

    /** The one programme discount a cart may carry (006 FR-015). */
    public enum AppliedDiscount { NONE, AUTO, VOUCHER }

    public record QuotedLine(
            int lineIndex,
            Long packageId,
            String packageName,
            long pricePerParticipantVnd,
            int participantCount,
            List<QuotedSession> sessions,
            List<QuotedTicket> tickets) {
    }

    public record QuotedSession(
            UUID sessionReference,
            Long locationReference,
            int ordinal,
            Instant scheduledStart,
            Instant scheduledEnd) {
    }

    public record QuotedTicket(
            int participantOrdinal,
            long packagePriceVnd,
            long voucherDiscountVnd,
            long pointsUsed,
            long pointDiscountVnd,
            long finalPriceVnd,
            long collectedAtBookingVnd,
            String collectionKind,
            long remainingVnd,
            long autoDiscountVnd) {
    }
}
