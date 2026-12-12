package edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.entity.AcceptedBenefit;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.entity.AcceptedBenefitPart;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.entity.LedgerEntryKind;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.entity.LoyaltyWallet;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.entity.PointLedger;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.dao.PointLedgerRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.AuthoritativeOutcome;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.BenefitResult;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.ComponentState;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.LoyaltyErrorCode;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.LoyaltyException;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.OutcomeKind;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigInteger;
import java.util.List;
import java.util.Set;

/**
 * Settle, earn and release one settlement part of a retail checkout (Session 2026-11-12, D-011): FE-08 branch orders
 * paid in cash at the counter, cancelled or expired one by one. Same lock order and MANDATORY transaction as the
 * whole-transaction effects; the parent benefit row lock serialises every part of a checkout.
 *
 * <ul>
 *   <li>Paid ({@code RETAIL_BRANCH_PAID}): the part's held points are debited; the voucher use is consumed when the
 *       first part that carries a share of the voucher discount is paid. Earn grants the part's own earn points.</li>
 *   <li>Cancelled or expired unpaid: the part's held points go back and its earn closes. The voucher use goes back
 *       once every part carrying a voucher share ended unpaid (even if a part without a share was paid).</li>
 *   <li>Handed over ({@code RETAIL_BRANCH_COMPLETED}, Session 2026-12-12, D-016): a paid part earns its points, also
 *       after the whole checkout was paid at once.</li>
 *   <li>Cancelled after payment ({@code RETAIL_BRANCH_CANCELLED_AFTER_PAYMENT}, D-016): the part's used points are
 *       restored and its earn closes. The voucher use comes back once every part carrying a share of it ended unpaid
 *       or cancelled, and only while the voucher is still valid.</li>
 * </ul>
 * When no part carries a programme discount, every part counts as carrying the voucher. The same outcome key on a part
 * replays as a no-op; another outcome on a decided part is a conflict.
 */
@Service
public class LoyaltyPartLifecycleService {

    private static final Set<OutcomeKind> RELEASING = Set.of(OutcomeKind.RETAIL_BRANCH_CANCELLED_BEFORE_PAYMENT,
            OutcomeKind.RETAIL_BRANCH_UNPAID_EXPIRY);

    private final BenefitEffectSupport effects;
    private final BenefitPartSupport partSupport;
    private final PointLedgerRepository ledger;
    private final LoyaltyLockCoordinator locks;
    private final LoyaltyAuditService audit;
    private final VoucherValidity validity;

    public LoyaltyPartLifecycleService(BenefitEffectSupport effects, BenefitPartSupport partSupport,
                                       PointLedgerRepository ledger, LoyaltyLockCoordinator locks,
                                       LoyaltyAuditService audit, VoucherValidity validity) {
        this.effects = effects;
        this.partSupport = partSupport;
        this.ledger = ledger;
        this.locks = locks;
        this.audit = audit;
        this.validity = validity;
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public BenefitResult settlePart(AuthoritativeOutcome outcome) {
        require(outcome, OutcomeKind.RETAIL_BRANCH_PAID == outcome.outcome(), "This outcome does not settle a branch order.");
        // The earn follows in the same transaction: lock the wallet now, in order.
        BenefitEffectSupport.Locked locked = effects.lockFor(outcome, true);
        AcceptedBenefit benefit = locked.benefit();
        List<AcceptedBenefitPart> parts = partsFor(benefit);
        AcceptedBenefitPart part = find(parts, outcome.partRef());
        boolean first = !part.isPaid();
        if (part.settle(outcome.sourceOutcomeKey(), outcome.decisionAt())) {
            LoyaltyWallet wallet = locked.wallet();
            wallet.consume(part.getPoints());
            post(LedgerEntryKind.CONSUME, benefit, part, wallet, outcome);
        }
        if (benefit.settlePart(isVoucherPart(part, parts), outcome.decisionAt())) {
            effects.consumeVoucher(locked);
        }
        benefit.refreshFromParts(parts, outcome.decisionAt());
        if (first) {
            audit(outcome, "benefit.part-settle", benefit, part);
        }
        return BenefitPartSupport.result(benefit, parts);
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public BenefitResult grantPart(AuthoritativeOutcome outcome) {
        require(outcome, OutcomeKind.RETAIL_BRANCH_PAID == outcome.outcome(), "This outcome does not earn points.");
        BenefitEffectSupport.Locked locked = effects.lockFor(outcome, true);
        AcceptedBenefit benefit = locked.benefit();
        List<AcceptedBenefitPart> parts = partsFor(benefit);
        AcceptedBenefitPart part = find(parts, outcome.partRef());
        if (isVoucherPart(part, parts) && benefit.getVoucherState() == ComponentState.HELD) {
            throw new LoyaltyException(LoyaltyErrorCode.BENEFIT_STATE_CONFLICT,
                    "Points cannot be earned while the voucher of this branch order is still held.");
        }
        if (part.grantEarn(outcome.sourceOutcomeKey())) {
            BigInteger earned = part.getEarnPoints();
            if (earned.signum() > 0) {
                LoyaltyWallet wallet = locked.wallet();
                wallet.earn(earned);
                post(LedgerEntryKind.EARN, benefit, part, wallet, outcome);
            }
            audit(outcome, "benefit.part-earn", benefit, part);
        }
        benefit.refreshFromParts(parts, outcome.decisionAt());
        return BenefitPartSupport.result(benefit, parts);
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public BenefitResult releasePart(AuthoritativeOutcome outcome) {
        require(outcome, RELEASING.contains(outcome.outcome()), "This outcome does not release a branch order.");
        BenefitEffectSupport.Locked locked = effects.lockFor(outcome);
        AcceptedBenefit benefit = locked.benefit();
        List<AcceptedBenefitPart> parts = partsFor(benefit);
        AcceptedBenefitPart part = find(parts, outcome.partRef());
        boolean first = !part.isReleased();
        if (part.release(outcome.sourceOutcomeKey(), outcome.decisionAt())) {
            LoyaltyWallet wallet = locked.wallet();
            wallet.release(part.getPoints());
            post(LedgerEntryKind.RELEASE, benefit, part, wallet, outcome);
        }
        giveBackRetailVoucher(outcome, locked, parts);
        benefit.refreshFromParts(parts, outcome.decisionAt());
        if (first) {
            audit(outcome, "benefit.part-release", benefit, part);
        }
        return BenefitPartSupport.result(benefit, parts);
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public BenefitResult finishIneligiblePart(AuthoritativeOutcome outcome) {
        require(outcome, RELEASING.contains(outcome.outcome()), "This outcome does not close the earn.");
        locks.readRegistry();
        AcceptedBenefit benefit = locks.lockBenefit(outcome.sourceKind(), outcome.sourceRef())
                .orElseThrow(() -> new LoyaltyException(LoyaltyErrorCode.BENEFIT_STATE_CONFLICT,
                        "No accepted benefit exists for this source transaction."));
        List<AcceptedBenefitPart> parts = partsFor(benefit);
        find(parts, outcome.partRef()).finishIneligibleEarn(outcome.sourceOutcomeKey(), outcome.decisionAt());
        benefit.refreshFromParts(parts, outcome.decisionAt());
        return BenefitPartSupport.result(benefit, parts);
    }

    /** A paid branch order handed over to the customer earns its share once (Session 2026-12-12, D-016). */
    @Transactional(propagation = Propagation.MANDATORY)
    public BenefitResult completeBranchOrder(AuthoritativeOutcome outcome) {
        require(outcome, outcome.outcome() == OutcomeKind.RETAIL_BRANCH_COMPLETED,
                "This outcome does not complete a branch order.");
        BenefitEffectSupport.Locked locked = effects.lockFor(outcome, true);
        AcceptedBenefit benefit = locked.benefit();
        List<AcceptedBenefitPart> parts = openPartsFor(benefit);
        AcceptedBenefitPart part = find(parts, outcome.partRef());
        if (part.completeBranchOrder(outcome.sourceOutcomeKey())) {
            if (part.getEarnPoints().signum() > 0) {
                LoyaltyWallet wallet = locked.wallet();
                wallet.earn(part.getEarnPoints());
                post(LedgerEntryKind.EARN, benefit, part, wallet, outcome);
            }
            audit(outcome, "benefit.part-complete", benefit, part);
        }
        benefit.refreshFromParts(parts, outcome.decisionAt());
        return BenefitPartSupport.result(benefit, parts);
    }

    /**
     * A paid branch order cancelled before handover (Session 2026-12-12, D-016, 008 FR-08-074): its used points are
     * restored in the original amount and its earn closes; see {@link #giveBackRetailVoucher} for the voucher.
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public BenefitResult cancelPaidBranchOrder(AuthoritativeOutcome outcome) {
        require(outcome, outcome.outcome() == OutcomeKind.RETAIL_BRANCH_CANCELLED_AFTER_PAYMENT,
                "This outcome does not cancel a paid branch order.");
        BenefitEffectSupport.Locked locked = effects.lockFor(outcome);
        AcceptedBenefit benefit = locked.benefit();
        List<AcceptedBenefitPart> parts = openPartsFor(benefit);
        AcceptedBenefitPart part = find(parts, outcome.partRef());
        if (outcome.sourceOutcomeKey().equals(part.getReleaseOutcomeKey())) {
            return BenefitPartSupport.result(benefit, parts);
        }
        AcceptedBenefitPart.TicketPoints points = part.cancelPaidBranchOrder(outcome.sourceOutcomeKey(),
                outcome.decisionAt());
        if (points == AcceptedBenefitPart.TicketPoints.RESTORED) {
            LoyaltyWallet wallet = locked.wallet();
            wallet.restore(part.getPoints());
            ledger.save(PointLedger.partRestore(benefit.getMemberId(), benefit.getId(), part.getPartSeq(),
                    part.getPoints(), wallet.getBalancePoints(), wallet.getHeldPoints(), outcome.decisionAt(),
                    originalDebit(benefit, part).getId()));
        }
        giveBackRetailVoucher(outcome, locked, parts);
        benefit.refreshFromParts(parts, outcome.decisionAt());
        audit(outcome, "benefit.part-cancel-paid", benefit, part);
        return BenefitPartSupport.result(benefit, parts);
    }

    /**
     * The checkout's voucher use comes back once every branch order that carries a share of it ended unpaid or
     * cancelled after payment: a held use is released, a used one is restored only while the voucher is still valid
     * at this decision (FR-035).
     */
    private void giveBackRetailVoucher(AuthoritativeOutcome outcome, BenefitEffectSupport.Locked locked,
                                       List<AcceptedBenefitPart> parts) {
        AcceptedBenefit benefit = locked.benefit();
        boolean ended = parts.stream().filter(p -> isVoucherPart(p, parts)).allMatch(AcceptedBenefitPart::isReleased);
        if (!ended || validity.consumedAndEnded(benefit, outcome.decisionAt())) {
            return;
        }
        ComponentState voucher = benefit.giveBackVoucherForParts(outcome.decisionAt());
        if (voucher == ComponentState.RESTORED) {
            effects.restoreVoucher(locked);
        } else if (voucher == ComponentState.RELEASED) {
            effects.releaseVoucher(locked);
        }
    }

    /** The debit of a part: its own (paid per branch order) or the whole checkout's (paid at once). */
    private PointLedger originalDebit(AcceptedBenefit benefit, AcceptedBenefitPart part) {
        return ledger.findByAcceptedBenefitIdOrderByIdAsc(benefit.getId()).stream()
                .filter(row -> row.getEntryKind() == LedgerEntryKind.CONSUME
                        && (row.getPartSeq() == 0 || row.getPartSeq() == part.getPartSeq()))
                .findFirst()
                .orElseThrow(() -> new LoyaltyException(LoyaltyErrorCode.BENEFIT_STATE_CONFLICT,
                        "The original point debit is missing."));
    }

    // ---- workshop tickets (Session 2026-11-12, D-012, 003.3 FR-030/FR-042/FR-043) ----

    /** A ticket checked out and fully paid: earns the ticket's share once, after the group deposit settled. */
    @Transactional(propagation = Propagation.MANDATORY)
    public BenefitResult grantTicket(AuthoritativeOutcome outcome) {
        require(outcome, outcome.outcome() == OutcomeKind.WORKSHOP_TICKET_COMPLETED_AND_FULLY_PAID,
                "This outcome does not earn points for a ticket.");
        BenefitEffectSupport.Locked locked = effects.lockFor(outcome, true);
        AcceptedBenefit benefit = locked.benefit();
        List<AcceptedBenefitPart> parts = openPartsFor(benefit);
        AcceptedBenefitPart part = find(parts, outcome.partRef());
        boolean settled = benefit.isSettled() && benefit.getVoucherState() != ComponentState.HELD;
        if (part.grantTicketEarn(outcome.sourceOutcomeKey(), settled)) {
            if (part.getEarnPoints().signum() > 0) {
                LoyaltyWallet wallet = locked.wallet();
                wallet.earn(part.getEarnPoints());
                post(LedgerEntryKind.EARN, benefit, part, wallet, outcome);
            }
            audit(outcome, "benefit.ticket-earn", benefit, part);
        }
        benefit.refreshFromParts(parts, outcome.decisionAt());
        return BenefitPartSupport.result(benefit, parts);
    }

    /**
     * A ticket validly cancelled (>= 24 h before its first session) or cancelled by Mland: the ticket's used points
     * come back (held → released, consumed → restored in the original amount) and its earn closes. The group's voucher
     * use comes back once: on a Mland cancellation at once, on a valid cancellation when every ticket ended by a valid
     * or Mland cancellation; in both cases only while the voucher is still valid at that decision (FR-035, T118).
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public BenefitResult cancelTicket(AuthoritativeOutcome outcome) {
        boolean mland = outcome.outcome() == OutcomeKind.WORKSHOP_TICKET_MLAND_CANCELLATION;
        require(outcome, mland || outcome.outcome() == OutcomeKind.WORKSHOP_TICKET_VALID_CANCELLATION,
                "This outcome does not cancel a ticket.");
        BenefitEffectSupport.Locked locked = effects.lockFor(outcome);
        return cancelTicket(outcome, locked, !validity.consumedAndEnded(locked.benefit(), outcome.decisionAt()));
    }

    /** The group voucher states around one Mland ticket cancellation (006 T110). */
    public record TicketRestoration(ComponentState voucherBefore, ComponentState voucherAfter, boolean expired) {
    }

    /**
     * 006 T110: the Mland cancellation of one ticket, decided by the group code and ticket code alone. The version and
     * references of the outcome come from the locked benefit itself, so a concurrent outcome never makes this call
     * look stale. {@code voucherExpired} is asked only while the voucher is CONSUMED: an expired voucher is not
     * given back, a held one is always released.
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public TicketRestoration cancelTicketByMland(String groupCode, String ticketCode, String partRef,
                                                 java.time.Instant now,
                                                 java.util.function.Predicate<AcceptedBenefit> voucherExpired) {
        AuthoritativeOutcome probe = ticketMlandOutcome(groupCode, ticketCode, partRef, now, 0, "restore");
        BenefitEffectSupport.Locked locked = effects.lockFor(probe);
        AcceptedBenefit benefit = locked.benefit();
        AuthoritativeOutcome outcome = ticketMlandOutcome(groupCode, ticketCode, partRef, now,
                benefit.getSourceOutcomeVersion(), benefit.getAcceptedTermsDigest());
        ComponentState before = benefit.getVoucherState();
        boolean expired = before == ComponentState.CONSUMED && voucherExpired.test(benefit);
        cancelTicket(outcome, locked, !expired);
        return new TicketRestoration(before, benefit.getVoucherState(), expired);
    }

    private static AuthoritativeOutcome ticketMlandOutcome(String groupCode, String ticketCode, String partRef,
                                                           java.time.Instant now, long version, String snapshotRef) {
        return new AuthoritativeOutcome(edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.SourceKind.WORKSHOP,
                groupCode, "workshopsettlement", "mland-cancel-" + ticketCode, version,
                OutcomeKind.WORKSHOP_TICKET_MLAND_CANCELLATION, now, null,
                snapshotRef == null || snapshotRef.isBlank() ? "restore" : snapshotRef, true,
                "cancellation:" + ticketCode, partRef);
    }

    private BenefitResult cancelTicket(AuthoritativeOutcome outcome, BenefitEffectSupport.Locked locked,
                                       boolean voucherMayComeBack) {
        boolean mland = outcome.outcome() == OutcomeKind.WORKSHOP_TICKET_MLAND_CANCELLATION;
        AcceptedBenefit benefit = locked.benefit();
        List<AcceptedBenefitPart> parts = openPartsFor(benefit);
        AcceptedBenefitPart part = find(parts, outcome.partRef());
        boolean first = part.getClosure() == null;
        AcceptedBenefitPart.TicketPoints points = part.cancelTicket(outcome.sourceOutcomeKey(),
                mland ? AcceptedBenefitPart.MLAND_CANCELLATION : AcceptedBenefitPart.VALID_CANCELLATION,
                outcome.decisionAt());
        if (points != AcceptedBenefitPart.TicketPoints.NONE && part.getPoints().signum() > 0) {
            LoyaltyWallet wallet = locked.wallet();
            if (points == AcceptedBenefitPart.TicketPoints.RELEASED) {
                wallet.release(part.getPoints());
                post(LedgerEntryKind.RELEASE, benefit, part, wallet, outcome);
            } else {
                PointLedger debit = ledger.findByAcceptedBenefitIdAndEntryKind(benefit.getId(), LedgerEntryKind.CONSUME)
                        .orElseThrow(() -> new LoyaltyException(LoyaltyErrorCode.BENEFIT_STATE_CONFLICT,
                                "The original point debit is missing."));
                wallet.restore(part.getPoints());
                ledger.save(PointLedger.partRestore(benefit.getMemberId(), benefit.getId(), part.getPartSeq(),
                        part.getPoints(), wallet.getBalancePoints(), wallet.getHeldPoints(), outcome.decisionAt(),
                        debit.getId()));
            }
        }
        boolean voucherBack = voucherMayComeBack
                && (mland || parts.stream().allMatch(AcceptedBenefitPart::isCancelledForVoucher));
        if (voucherBack) {
            ComponentState voucher = benefit.giveBackVoucherForParts(outcome.decisionAt());
            if (voucher == ComponentState.RESTORED) {
                effects.restoreVoucher(locked);
            } else if (voucher == ComponentState.RELEASED) {
                effects.releaseVoucher(locked);
            }
        }
        benefit.refreshFromParts(parts, outcome.decisionAt());
        if (first) {
            audit(outcome, "benefit.ticket-cancel", benefit, part);
        }
        return BenefitPartSupport.result(benefit, parts);
    }

    /** A ticket's final no-show or late cancellation: nothing comes back and the ticket earns nothing. */
    @Transactional(propagation = Propagation.MANDATORY)
    public BenefitResult noShowTicket(AuthoritativeOutcome outcome) {
        require(outcome, outcome.outcome() == OutcomeKind.WORKSHOP_TICKET_NO_SHOW_FINAL,
                "This outcome does not close a ticket.");
        locks.readRegistry();
        AcceptedBenefit benefit = locks.lockBenefit(outcome.sourceKind(), outcome.sourceRef())
                .orElseThrow(() -> new LoyaltyException(LoyaltyErrorCode.BENEFIT_STATE_CONFLICT,
                        "No accepted benefit exists for this source transaction."));
        List<AcceptedBenefitPart> parts = openPartsFor(benefit);
        AcceptedBenefitPart part = find(parts, outcome.partRef());
        if (part.noShowTicket(outcome.sourceOutcomeKey(), outcome.decisionAt())) {
            audit(outcome, "benefit.ticket-no-show", benefit, part);
        }
        benefit.refreshFromParts(parts, outcome.decisionAt());
        return BenefitPartSupport.result(benefit, parts);
    }

    /**
     * Tickets of a workshop cart, or branch orders of a paid retail checkout (D-016): the settlement of the whole
     * transaction may come first, terminal whole outcomes may not.
     */
    private List<AcceptedBenefitPart> openPartsFor(AcceptedBenefit benefit) {
        if (benefit.hasWholeTerminalOutcome()) {
            throw new LoyaltyException(LoyaltyErrorCode.BENEFIT_STATE_CONFLICT,
                    "This transaction already has a final outcome as a whole.");
        }
        List<AcceptedBenefitPart> parts = partSupport.partsOf(benefit);
        if (parts.isEmpty()) {
            throw new LoyaltyException(LoyaltyErrorCode.BENEFIT_STATE_CONFLICT,
                    "This transaction was accepted without parts.");
        }
        return parts;
    }

    /**
     * A part carries the voucher when it has a share of the voucher discount, or when no part has one. Since
     * Session 2026-11-22 the automatic share does not count (FR-047).
     */
    static boolean isVoucherPart(AcceptedBenefitPart part, List<AcceptedBenefitPart> parts) {
        boolean anyShare = parts.stream().anyMatch(p -> p.getVoucherDiscount().signum() > 0);
        return !anyShare || part.getVoucherDiscount().signum() > 0;
    }

    private List<AcceptedBenefitPart> partsFor(AcceptedBenefit benefit) {
        if (benefit.hasWholeOutcome()) {
            throw new LoyaltyException(LoyaltyErrorCode.BENEFIT_STATE_CONFLICT,
                    "This checkout already has an outcome for the whole transaction.");
        }
        List<AcceptedBenefitPart> parts = partSupport.partsOf(benefit);
        if (parts.isEmpty()) {
            throw new LoyaltyException(LoyaltyErrorCode.BENEFIT_STATE_CONFLICT,
                    "This checkout was accepted without branch orders.");
        }
        return parts;
    }

    private static AcceptedBenefitPart find(List<AcceptedBenefitPart> parts, String partRef) {
        return parts.stream().filter(p -> p.getPartRef().equals(partRef)).findFirst()
                .orElseThrow(() -> new LoyaltyException(LoyaltyErrorCode.BENEFIT_STATE_CONFLICT,
                        "This branch order is not part of the accepted checkout."));
    }

    private static void require(AuthoritativeOutcome outcome, boolean allowed, String message) {
        if (!allowed || !outcome.outcome().isPartOutcome()) {
            throw new LoyaltyException(LoyaltyErrorCode.BENEFIT_STATE_CONFLICT, message);
        }
    }

    private void post(LedgerEntryKind kind, AcceptedBenefit benefit, AcceptedBenefitPart part, LoyaltyWallet wallet,
                      AuthoritativeOutcome outcome) {
        BigInteger amount = kind == LedgerEntryKind.EARN ? part.getEarnPoints() : part.getPoints();
        if (amount.signum() > 0) {
            ledger.save(PointLedger.partEntry(kind, benefit.getMemberId(), benefit.getId(), part.getPartSeq(), amount,
                    wallet.getBalancePoints(), wallet.getHeldPoints(), outcome.decisionAt()));
        }
    }

    private void audit(AuthoritativeOutcome outcome, String action, AcceptedBenefit benefit, AcceptedBenefitPart part) {
        audit.record(outcome.ownerModule(), action, "benefit:" + benefit.getId(),
                "{\"outcome\":\"" + outcome.outcome() + "\",\"part\":" + part.getPartSeq() + ",\"points\":\""
                        + part.getPointsState() + "\",\"voucher\":\"" + benefit.getVoucherState() + "\",\"earn\":\""
                        + part.getEarnState() + "\"}");
    }
}
