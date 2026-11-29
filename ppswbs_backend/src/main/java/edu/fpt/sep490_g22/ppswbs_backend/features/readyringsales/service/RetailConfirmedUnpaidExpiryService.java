package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service;

import edu.fpt.sep490_g22.ppswbs_backend.common.payment.*;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.*;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.*;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.*;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.*;
import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Releases a started VNPay checkout on a verified terminal failure, or once {@link #PAYMENT_GRACE} has passed after the
 * hold deadline without a verified success (Session 2026-11-29). A success arriving after the deadline is never applied
 * to the order; it goes to the Manager reconciliation queue and the Member contacts the shop.
 */
@Service @Profile("!local") @RequiredArgsConstructor
public class RetailConfirmedUnpaidExpiryService {
    /** Wait after the hold deadline for a slow VNPay result before releasing the checkout. */
    static final Duration PAYMENT_GRACE = Duration.ofMinutes(5);

    private final PaymentOwnerRegistrationPort owners;
    private final PaymentIngressOutcomeQueryPort outcomes;
    private final VerifiedQueryOutcomePort queries;
    private final RetailCartRepository carts;
    private final GroupedCheckoutRepository checkouts;
    private final RetailVariantHoldRepository holdRepository;
    private final RetailVariantHoldLifecycleService holds;
    private final CatalogueSalesFacade catalogue;
    private final AvailabilityGuardPort guard;
    private final LoyaltyFacade loyalty;
    private final RetailPaymentReconciliationRepository reconciliations;

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public boolean expire(Long memberId, String checkoutId, String merchantReference) {
        return expire(memberId, checkoutId, merchantReference, null);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public boolean expire(Long memberId, String checkoutId, String merchantReference, String queryReference) {
        var owner = owners.lockRetailPayment(merchantReference).orElse(null);
        if (owner == null || !owner.checkoutReference().equals(checkoutId) || !"VND".equals(owner.currencyCode())) return false;
        var evidence = outcomes.findVerifiedTerminalOutcome(merchantReference).orElse(null);
        String proof;
        if (evidence != null) {
            if (!"02".equals(evidence.transactionStatus()) || !"VND".equals(evidence.currencyCode())
                    || evidence.amountVnd() != owner.amountVnd() || evidence.evidenceReference() == null
                    || evidence.evidenceReference().isBlank()) return false;
            proof = evidence.evidenceReference();
        } else {
            if (queryReference == null) return false;
            var query = queries.findVerifiedQuery(queryReference).orElse(null);
            if (query == null || !query.responseSignatureVerified() || !"00".equals(query.providerResponseCode())
                    || !"02".equals(query.transactionStatus()) || !merchantReference.equals(query.merchantReference())
                    || query.amountVnd() == null || query.amountVnd() != owner.amountVnd()) return false;
            proof = "QDR-" + queryReference;
        }
        return release(memberId, checkoutId, owner.amountVnd(), proof, Duration.ZERO);
    }

    /**
     * Releases a started checkout whose hold deadline plus {@link #PAYMENT_GRACE} has passed while it is still unpaid.
     * Any verified success, even a late one already parked for reconciliation, keeps the checkout for the Manager.
     */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public boolean expireAfterGrace(Long memberId, String checkoutId, String merchantReference) {
        var owner = owners.lockRetailPayment(merchantReference).orElse(null);
        if (owner == null || !owner.checkoutReference().equals(checkoutId) || !"VND".equals(owner.currencyCode())) return false;
        var evidence = outcomes.findVerifiedTerminalOutcome(merchantReference).orElse(null);
        if (evidence != null && !"02".equals(evidence.transactionStatus())) return false;
        if (reconciliations.findByMerchantReference(merchantReference)
                .filter(row -> row.getProviderTransaction() != null).isPresent()) return false;
        return release(memberId, checkoutId, owner.amountVnd(), "GRACE-" + checkoutId, PAYMENT_GRACE);
    }

    private boolean release(Long memberId, String checkoutId, long amountVnd, String proof, Duration grace) {
        var cart = carts.findLockedByMemberAccountId(memberId)
                .orElseThrow(() -> new RetailNotFoundException("Retail cart does not exist"));
        var checkout = checkouts.lockOwned(checkoutId, memberId)
                .orElseThrow(() -> new RetailNotFoundException("Checkout does not exist"));
        if (checkout.getPaymentState() != PaymentState.PAYMENT_INITIATED || checkout.getPaymentInitiatedAt() == null
                || checkout.getPayableAmount().compareTo(BigDecimal.valueOf(amountVnd)) != 0) return false;
        var quantities = RetailBranchOrderKeys.quantities(checkout);
        List<BranchVariant> branchKeys = quantities.keySet().stream().sorted().toList();
        List<Long> ids = RetailBranchOrderKeys.variantIds(quantities);
        if (ids.isEmpty()) throw new RetailConflictException("Checkout has no items");
        return catalogue.withLockedHistoricalBranchContext(checkoutId, branchKeys, context ->
                guard.withBranchGuard(branchKeys, context.asOf(), snapshots -> {
                    var current = holds.requireBranchHolds(checkoutId, branchKeys);
                    Instant deadline = current.getFirst().getExpiresAt();
                    if (current.stream().anyMatch(h -> !deadline.equals(h.getExpiresAt()) || h.getStatus() != RetailVariantHoldStatus.HELD))
                        throw new RetailConflictException("Checkout inventory holds are inconsistent");
                    Instant now = Instant.now();
                    if (now.isBefore(deadline.plus(grace))) return false;
                    current.forEach(holds::expire);
                    RetailCartRestoration.restore(cart, checkout);
                    checkout.expireUnpaid();
                    checkouts.saveAndFlush(checkout);
                    var outcome = new AuthoritativeOutcome(SourceKind.RETAIL, checkoutId, "readyringsales", "expiry-" + checkoutId,
                            checkout.getVersion(), OutcomeKind.UNPAID_EXPIRY_CONFIRMED, now, deadline, checkoutId, true, proof);
                    loyalty.releaseHeldBenefits(outcome);
                    loyalty.finishIneligibleEarn(outcome);
                    return true;
                }));
    }
}
