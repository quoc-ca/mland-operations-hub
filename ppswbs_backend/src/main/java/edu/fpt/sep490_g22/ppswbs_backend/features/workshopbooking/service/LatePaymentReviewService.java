package edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.BenefitSelection;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.SelectionChoice;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.dao.*;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.entity.*;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.facade.LatePaymentRefundPort;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.facade.LatePaymentRefundPort.LatePaymentRefundOutcome;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.facade.LatePaymentRefundPort.OpenLatePaymentRefundCommand;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.facade.WorkshopOperationsAdapter;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.facade.GroupCapacityOutcome;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.facade.OutcomeStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.facade.PublishedPackageSelectionSnapshot;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.facade.ReserveGroupCapacityCommand;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.facade.SaleEligibilitySnapshot;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigInteger;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.*;

/**
 * 003.1 FR-040 (changed 2026-12-09). A verified group payment that lands after the hold gets one review record per
 * payment (the attempt's merchant reference, shared by IPN and QueryDR). When all five conditions hold the group is
 * re-confirmed as a new acceptance, all or none; otherwise a 100% bank refund is opened at once through
 * {@link LatePaymentRefundPort} in the same transaction, with no Manager decision. Money is never moved to another
 * booking.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class LatePaymentReviewService {

    public static final String CAPACITY = "CAPACITY";
    public static final String START_TIME = "START_TIME";
    public static final String AMOUNT = "AMOUNT";
    public static final String ARRIVAL_WINDOW = "ARRIVAL_WINDOW";
    public static final String DUPLICATE_BOOKING = "DUPLICATE_BOOKING";
    private static final List<String> ORDER = List.of(CAPACITY, START_TIME, AMOUNT, ARRIVAL_WINDOW, DUPLICATE_BOOKING);

    static final Duration ARRIVAL_LIMIT = Duration.ofMinutes(60);
    static final Duration RESULT_LIMIT = Duration.ofHours(24);

    private final BookingGroupRepository groups;
    private final BookingGroupLineRepository lines;
    private final TicketBookingRepository tickets;
    private final TicketPriceSnapshotRepository snapshots;
    private final LatePaymentReviewRepository reviews;
    private final BookingAuditEvidenceRepository auditEvidence;
    private final GroupConfirmationService confirmation;
    private final WorkshopOperationsAdapter operations;
    private final GroupNotificationService notifications;
    private final LatePaymentRefundPort refunds;
    private final ObjectMapper mapper;
    private final WorkshopCartQuoteRepository quotes;
    private final WorkshopCartBenefitService benefits;

    /** Is this group past its hold, so that a verified payment for it is a late payment? Caller holds the lock. */
    public boolean isLate(BookingGroup group, Instant now) {
        if (group.getGroupStatus() == BookingStatus.CANCELLED || group.getGroupStatus() == BookingStatus.EXPIRED) {
            return true; // released: verified money is FR-040 evidence even before holdExpiresAt (FR-032 late success)
        }
        return group.getGroupStatus() != BookingStatus.CONFIRMED
                && (group.getHoldExpiresAt() == null || !group.getHoldExpiresAt().isAfter(now));
    }

    /** Records (once) and evaluates a verified late payment. Idempotent per merchant reference. */
    @Transactional(propagation = Propagation.MANDATORY)
    public LatePaymentReview receive(String groupCode, String merchantReference, long amountVnd,
                                     String correlationReference) {
        return receive(groupCode, merchantReference, amountVnd, null, correlationReference);
    }

    /**
     * Same, with the time Mland received the evidence (T145: a held-back confirmation keeps its real arrival time, so
     * the FR-040 arrival condition is judged on it); null means now.
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public LatePaymentReview receive(String groupCode, String merchantReference, long amountVnd,
                                     Instant evidenceReceivedAt, String correlationReference) {
        BookingGroup group = groups.findByGroupCodeForUpdate(groupCode)
                .orElseThrow(() -> new BookingNotFoundException("Booking group " + groupCode + " was not found"));
        Optional<LatePaymentReview> existing = reviews.findByVerifiedEvidenceReference(merchantReference);
        if (existing.isPresent()) {
            return existing.get();
        }
        Instant now = Instant.now().truncatedTo(ChronoUnit.MICROS);
        Instant arrivedAt = evidenceReceivedAt == null ? now : evidenceReceivedAt.truncatedTo(ChronoUnit.MICROS);
        if (group.getGroupStatus() == BookingStatus.PENDING_PAYMENT) {
            // The sweep has not run yet: release the whole stale hold first so capacity is counted once.
            confirmation.releaseExpiredGroup(groupCode, "LATE-" + groupCode, correlationReference);
        }
        List<BookingGroupLine> groupLines = lines.findByGroupIdOrderByLineIndexAsc(group.getId());
        Evaluation evaluation = evaluate(group, groupLines, amountVnd, arrivedAt, now);

        LatePaymentReview review = reviews.save(LatePaymentReview.builder()
                .reviewReference(UUID.randomUUID().toString())
                .group(group)
                .verifiedEvidenceReference(merchantReference)
                .amountVnd(amountVnd)
                .arrivedAt(arrivedAt)
                .outcome(LatePaymentReview.PENDING_MANAGER)
                .earliestSessionAt(evaluation.earliestSessionAt())
                .resultDueAt(resultDue(arrivedAt, evaluation.earliestSessionAt()))
                .correlationReference(correlationReference)
                .build());

        Set<String> failed = new LinkedHashSet<>(evaluation.failed());
        if (failed.isEmpty()) {
            if (reheldAndConfirmed(group, groupLines, review, "LATE_PAYMENT_RECONFIRMED", correlationReference)) {
                review.setOutcome(LatePaymentReview.AUTO_RECONFIRMED);
                review.setDecidedAt(now);
                reviews.save(review);
                audit(group, groupLines, "SYSTEM", null, "LATE_PAYMENT_RECONFIRMED", correlationReference, null);
                log.info("Late payment for group {} re-confirmed automatically", groupCode);
                return review;
            }
            failed.add(CAPACITY);
        }
        review.setFailedConditions(join(failed));
        reviews.save(review);
        openRefund(group, review, correlationReference);
        audit(group, groupLines, "SYSTEM", null, "LATE_PAYMENT_REFUND", correlationReference, review.getFailedConditions());
        notifications.queue(group, null, GroupNotificationService.KIND_LATE_PAYMENT_PENDING, group.getContactEmail(),
                "MLAND – Thanh toán cho đơn " + group.getGroupCode() + " đến sau thời hạn",
                refundBody(group, amountVnd), List.of(), null, correlationReference);
        log.info("Late payment for group {} is being refunded: {}", groupCode, review.getFailedConditions());
        return review;
    }

    /** A refusal throws, so the evidence is not consumed and the provider notification or QueryDR retries it. */
    private void openRefund(BookingGroup group, LatePaymentReview review, String correlationReference) {
        LatePaymentRefundOutcome outcome = refunds.openLatePaymentRefund(new OpenLatePaymentRefundCommand(
                group.getGroupCode(), review.getReviewReference(), review.getVerifiedEvidenceReference(),
                review.getAmountVnd(), "LPR-REFUND-" + review.getReviewReference(), correlationReference));
        if (outcome == null || !outcome.opened() || outcome.refundRequestReference() == null) {
            throw new IllegalStateException("Late-payment refund was not opened: "
                    + (outcome == null || outcome.reason() == null ? "UNKNOWN" : outcome.reason()));
        }
        review.setOutcome(LatePaymentReview.REFUND_REQUESTED);
        review.setRefundRequestReference(outcome.refundRequestReference());
        review.setDecidedAt(Instant.now().truncatedTo(ChronoUnit.MICROS));
        reviews.save(review);
    }

    // ---------------------------------------------------------------- conditions

    record Evaluation(Set<String> failed, Instant earliestSessionAt) { }

    /**
     * The five conditions of FR-040. Capacity is checked read-only here (remaining seats per session against the
     * whole group's demand); the binding all-or-none hold is taken only when confirming.
     */
    private Evaluation evaluate(BookingGroup group, List<BookingGroupLine> groupLines, long amountVnd,
                                Instant arrivedAt, Instant now) {
        Set<String> failed = new LinkedHashSet<>();
        Map<String, Integer> demand = new LinkedHashMap<>();
        Instant earliest = null;
        for (BookingGroupLine line : groupLines) {
            for (BookingGroupLineSession session : line.getSessions()) {
                demand.merge(session.getSessionReference(), line.getTicketCount(), Integer::sum);
            }
        }
        if (demand.isEmpty()) {
            failed.add(CAPACITY);
        }
        // FR-068: a session may still be confirmed up to its start plus the late booking limit.
        Duration lateLimit = Duration.ofMinutes(operations.getBookingSettings().lateBookingLimitMinutes());
        for (Map.Entry<String, Integer> entry : demand.entrySet()) {
            SaleEligibilitySnapshot snapshot;
            try {
                snapshot = operations.getSaleEligibility(UUID.fromString(entry.getKey()));
            } catch (IllegalArgumentException ex) {
                snapshot = null;
            }
            if (snapshot == null) {
                failed.add(CAPACITY);
                failed.add(START_TIME);
                continue;
            }
            if (snapshot.remainingCapacity() < entry.getValue()) {
                failed.add(CAPACITY);
            }
            Instant start = snapshot.scheduledStart();
            if (start == null || now.isAfter(start.plus(lateLimit))) {
                failed.add(START_TIME);
            }
            if (start != null && (earliest == null || start.isBefore(earliest))) {
                earliest = start;
            }
        }
        if (!amountMatches(group, groupLines, amountVnd)) {
            failed.add(AMOUNT);
        }
        if (group.getHoldExpiresAt() == null || arrivedAt.isAfter(group.getHoldExpiresAt().plus(ARRIVAL_LIMIT))) {
            failed.add(ARRIVAL_WINDOW);
        }
        long duplicates = groups.countActiveSameBuyerOnSessions(group.getId(), demand.keySet(),
                group.getBuyerMemberAccountId(), EmailMasking.normalize(group.getContactEmail()), now);
        if (duplicates > 0) {
            failed.add(DUPLICATE_BOOKING);
        }
        Set<String> ordered = new LinkedHashSet<>();
        ORDER.stream().filter(failed::contains).forEach(ordered::add);
        return new Evaluation(ordered, earliest);
    }

    /**
     * Condition 3 (decision 2026-11-14): recomputes the automatic workshop discount. Condition 3 passes when:
     * (1) the recalculated automatic discount equals the snapshot discount,
     * (2) every ticket/package price is unchanged,
     * (3) and the collected amount matches the expected amount.
     * Vouchers and points still fail condition 3 (decision 2026-11-13).
     */
    private boolean amountMatches(BookingGroup group, List<BookingGroupLine> groupLines, long amountVnd) {
        if (amountVnd != group.getGroupCollectionVnd()) {
            return false;
        }

        List<TicketBooking> groupTickets = tickets.findByGroupIdOrderByLineIndexAscParticipantOrdinalAsc(group.getId());
        if (groupTickets.isEmpty() || groupLines == null || groupLines.isEmpty()) {
            return false;
        }

        long collected = 0;
        long snapshotDiscountTotal = 0;
        for (TicketBooking ticket : groupTickets) {
            TicketPriceSnapshot snapshot = snapshots.findByTicketId(ticket.getId()).orElse(null);
            if (snapshot == null || snapshot.getPointsUsed() != 0 || snapshot.getPointDiscountVnd() != 0) {
                return false;
            }
            collected = Math.addExact(collected, snapshot.getCollectedAtBookingVnd());
            snapshotDiscountTotal = Math.addExact(snapshotDiscountTotal, snapshot.getVoucherDiscountVnd());
        }

        if (collected != amountVnd) {
            return false;
        }

        // Voucher check: a group that used a voucher still fails condition 3 (decision 2026-11-13)
        Optional<WorkshopCartQuote> quoteOpt = quotes.findByAcceptedGroupCode(group.getGroupCode());
        if (quoteOpt.isPresent()) {
            WorkshopCartQuote quote = quoteOpt.get();
            if (quote.getPointsUsed() != 0 || quote.getPointDiscountVnd() != 0) {
                return false;
            }
            if (quote.getBenefitSelectionJson() != null) {
                BenefitSelection selection = readSelection(quote.getBenefitSelectionJson());
                if (selection != null) {
                    if (selection.choice() == SelectionChoice.VOUCHER
                            || selection.voucherCode() != null
                            || (selection.requestedPoints() != null && selection.requestedPoints().signum() > 0)) {
                        return false;
                    }
                }
            }
            if (quote.getVoucherDiscountVnd() != snapshotDiscountTotal) {
                return false;
            }
        } else if (group.getVoucherUseReference() != null) {
            // Cannot verify whether voucherUseReference was a voucher or auto-discount without the quote
            return false;
        }

        // Check package / ticket prices unchanged
        List<WorkshopCartPricingService.PricedLine> pricedLines = new ArrayList<>();
        for (BookingGroupLine line : groupLines) {
            PublishedPackageSelectionSnapshot pkg;
            try {
                pkg = operations.getPublishedPackageSelection(Long.toString(line.getPackageId()));
            } catch (RuntimeException ex) {
                log.warn("Could not read published package {} for group {}: {}", line.getPackageId(), group.getGroupCode(), ex.getMessage());
                return false;
            }
            if (pkg == null || pkg.publicPerParticipantPrice() != line.getPricePerParticipantVnd()) {
                return false;
            }

            List<WorkshopCartPricingService.PricedSession> pricedSessions = new ArrayList<>();
            List<BookingGroupLineSession> orderedSessions = line.getSessions().stream()
                    .sorted(Comparator.comparingInt(BookingGroupLineSession::getOrdinal)).toList();
            for (BookingGroupLineSession session : orderedSessions) {
                UUID sessionRef;
                try {
                    sessionRef = UUID.fromString(session.getSessionReference());
                } catch (IllegalArgumentException ex) {
                    return false;
                }
                SaleEligibilitySnapshot sale;
                try {
                    sale = operations.getSaleEligibility(sessionRef);
                } catch (RuntimeException ex) {
                    sale = null;
                }
                LocalDate workshopDate = sale != null && sale.workshopDate() != null
                        ? sale.workshopDate()
                        : (session.getScheduledStart() != null
                                ? session.getScheduledStart().atZone(ZoneId.of("Asia/Ho_Chi_Minh")).toLocalDate()
                                : null);
                Long locationRef = session.getLocationReference() != null
                        ? session.getLocationReference()
                        : (sale != null ? sale.locationReference() : null);
                if (locationRef == null || locationRef <= 0 || workshopDate == null) {
                    return false;
                }
                pricedSessions.add(new WorkshopCartPricingService.PricedSession(
                        sessionRef, locationRef, session.getOrdinal(), session.getScheduledStart(),
                        sale != null ? sale.scheduledEnd() : null, workshopDate));
            }
            pricedLines.add(new WorkshopCartPricingService.PricedLine(
                    line.getLineIndex(), line.getPackageId(), line.getPackageNameSnapshot(),
                    line.getPricePerParticipantVnd(), line.getTicketCount(), pricedSessions));
        }

        // Check each ticket's packagePriceVnd matches the line price
        for (TicketBooking ticket : groupTickets) {
            TicketPriceSnapshot snapshot = snapshots.findByTicketId(ticket.getId()).orElse(null);
            BookingGroupLine line = groupLines.stream().filter(l -> l.getLineIndex() == ticket.getLineIndex()).findFirst().orElse(null);
            if (snapshot == null || line == null || snapshot.getPackagePriceVnd() != line.getPricePerParticipantVnd()) {
                return false;
            }
        }

        // Recalculate automatic discount as of review time
        WorkshopCartPricingService.PricedCart cart = new WorkshopCartPricingService.PricedCart(pricedLines, null, 0L,
                0L);
        long recalculatedDiscount;
        try {
            WorkshopCartBenefitService.CartBenefits recalculated = benefits.preview(
                    group.getBuyerMemberAccountId(), cart,
                    new BenefitSelection(SelectionChoice.AUTO, null, BigInteger.ZERO));
            recalculatedDiscount = recalculated.programDiscountVnd();
        } catch (RuntimeException ex) {
            log.warn("Could not recalculate automatic discount for group {}: {}", group.getGroupCode(), ex.getMessage());
            return false;
        }

        return recalculatedDiscount == snapshotDiscountTotal;
    }

    private BenefitSelection readSelection(String json) {
        if (json == null || json.isBlank()) {
            return null;
        }
        try {
            return mapper.readValue(json, BenefitSelection.class);
        } catch (JsonProcessingException ex) {
            log.warn("Could not read benefit selection json: {}", ex.getMessage());
            return null;
        }
    }

    /** Holds fresh capacity for every line (all or none), then confirms the group as a new acceptance. */
    private boolean reheldAndConfirmed(BookingGroup group, List<BookingGroupLine> groupLines, LatePaymentReview review,
                                       String auditAction, String correlationReference) {
        List<ReserveGroupCapacityCommand.Line> commandLines = new ArrayList<>();
        for (BookingGroupLine line : groupLines) {
            commandLines.add(new ReserveGroupCapacityCommand.Line(line.getLineReference(),
                    Long.toString(line.getPackageId()),
                    line.getSessions().stream().sorted(Comparator.comparingInt(BookingGroupLineSession::getOrdinal))
                            .map(s -> UUID.fromString(s.getSessionReference())).toList(),
                    line.getTicketCount()));
        }
        // Short references: Operations keeps operation references within 64 characters, line suffix included.
        String operation = "LPR-" + review.getId() + "-A";
        GroupCapacityOutcome outcome = operations.reserveGroupCapacity(group.getGroupCode(), commandLines,
                operation, correlationReference);
        if (outcome == null || outcome.status() != OutcomeStatus.ACCEPTED
                || outcome.lineHoldReferences() == null || outcome.lineHoldReferences().size() != groupLines.size()) {
            return false;
        }
        for (int i = 0; i < groupLines.size(); i++) {
            BookingGroupLine line = groupLines.get(i);
            List<UUID> holds = outcome.lineHoldReferences().get(i);
            List<BookingGroupLineSession> ordered = line.getSessions().stream()
                    .sorted(Comparator.comparingInt(BookingGroupLineSession::getOrdinal)).toList();
            if (holds.size() != ordered.size()) {
                throw new BookingConflictException("Workshop Operations returned an incomplete group hold outcome");
            }
            for (int j = 0; j < ordered.size(); j++) {
                ordered.get(j).setHoldReference(holds.get(j).toString());
                ordered.get(j).setHoldStatus(LineHoldStatus.RESERVED);
            }
            lines.save(line);
        }
        group.setGroupStatus(BookingStatus.PENDING_PAYMENT);
        group.setHoldExpiresAt(outcome.expiresAt());
        groups.save(group);
        for (TicketBooking ticket : tickets.findByGroupIdOrderByLineIndexAscParticipantOrdinalAsc(group.getId())) {
            ticket.setTicketStatus(BookingStatus.PENDING_PAYMENT);
            tickets.save(ticket);
        }
        confirmation.confirmReheldLateGroup(group.getGroupCode(), review.getAmountVnd(),
                review.getVerifiedEvidenceReference(), auditAction, operation + "C", correlationReference);
        return true;
    }

    // ---------------------------------------------------------------- helpers

    static Instant resultDue(Instant arrivedAt, Instant earliestSessionAt) {
        Instant byDay = arrivedAt.plus(RESULT_LIMIT);
        // FR-040a (T128): a session that already started bounds nothing, the limit is then 24 hours after the evidence.
        return earliestSessionAt != null && earliestSessionAt.isAfter(arrivedAt) && earliestSessionAt.isBefore(byDay)
                ? earliestSessionAt : byDay;
    }

    private static String join(Set<String> failed) {
        return failed.isEmpty() ? null : String.join(",", failed);
    }

    private void audit(BookingGroup group, List<BookingGroupLine> groupLines, String actorType, Long actorId,
                       String action, String correlation, String reason) {
        Long locationId = groupLines.stream().flatMap(l -> l.getSessions().stream())
                .map(BookingGroupLineSession::getLocationReference).filter(Objects::nonNull).findFirst().orElse(0L);
        auditEvidence.save(BookingAuditEvidence.builder()
                .bookingCode(group.getGroupCode())
                .locationId(locationId)
                .actorType(actorType)
                .actorId(actorId)
                .action(action)
                .outcome("ACCEPTED")
                .correlationReference(correlation)
                .actionReason(reason)
                .occurredAt(Instant.now())
                .build());
    }

    private static String refundBody(BookingGroup group, long amountVnd) {
        return "Chúng tôi đã nhận " + String.format(Locale.ROOT, "%,d", amountVnd).replace(',', '.') + " VND cho đơn "
                + group.getGroupCode() + " sau khi thời gian giữ chỗ kết thúc nên không thể giữ chỗ cho bạn. MLAND sẽ "
                + "hoàn lại toàn bộ số tiền qua chuyển khoản ngân hàng. Vui lòng mở email yêu cầu tài khoản nhận hoàn "
                + "tiền và điền thông tin theo liên kết trong đó. Bạn không cần thanh toán lại.";
    }
}
