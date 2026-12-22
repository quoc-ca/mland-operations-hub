package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.AuthoritativeOutcome;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.BenefitResult;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.LoyaltyFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.OutcomeKind;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.SourceKind;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.RetailOrderRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.RetailVariantHoldRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.GroupedCheckout;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailOrder;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;

/**
 * FR-08-074, T109 (FE-06 D-016): the FE-06 outcomes of a paid branch order once it is done. A delivered or picked-up
 * order earns its points ({@code RETAIL_BRANCH_COMPLETED}); an order cancelled after payment gets its used points and
 * voucher back ({@code RETAIL_BRANCH_CANCELLED_AFTER_PAYMENT}). Earned points are never taken back.
 * <p>
 * Each order is handled in its own transaction after the handover or cancellation has committed, so an FE-06 failure
 * never undoes them: the order stays PENDING and {@link RetailBenefitOutcomeJob} tries again.
 * <p>
 * Checkouts accepted before every checkout had parts earned at payment and have no part for the order: nothing is
 * earned at handover, and a cancellation gives benefits back as a whole only when the checkout has one branch order.
 * With several branch orders it stays PENDING (006 cannot split it).
 */
@Service
@RequiredArgsConstructor
public class RetailBenefitOutcomeService {
    private static final String OWNER = "readyringsales";

    private final RetailOrderRepository orders;
    private final RetailVariantHoldRepository holds;
    private final LoyaltyFacade loyalty;

    /**
     * True when a single payment must also earn the whole checkout now: only a checkout accepted without parts
     * (before T109). With parts each branch order earns when it is handed over.
     */
    public static boolean earnsAtPayment(BenefitResult settled) {
        return settled == null || settled.parts() == null || settled.parts().isEmpty();
    }

    /** Sends the order's pending FE-06 outcomes; false when something is still pending afterwards. */
    @Transactional(propagation = Propagation.REQUIRES_NEW, isolation = Isolation.READ_COMMITTED)
    public boolean process(String orderId) {
        RetailOrder order = orders.lockOrder(orderId).orElse(null);
        if (order == null || (!order.isBenefitEarnPending() && !order.isBenefitRestorationPending())) return true;
        GroupedCheckout checkout = order.getGroupedCheckout();
        if (holds.findByGroupedCheckoutId(checkout.getId()).isEmpty()) {
            // Accepted without inventory holds (local/demo acceptance): FE-06 never reserved anything for it.
            order.finishBenefitEarn(false);
            order.finishBenefitRestoration(false);
            return true;
        }
        BenefitResult current = loyalty.findBenefitResult(SourceKind.RETAIL, checkout.getId());
        boolean ownPart = current.parts().stream().anyMatch(part -> order.getId().equals(part.partRef()));
        Instant now = Instant.now();
        if (order.isBenefitEarnPending()) {
            if (ownPart) {
                // A cash order that earned when its cash was collected is a no-op in FE-06.
                loyalty.grantEarnedPoints(outcome(checkout, order, OutcomeKind.RETAIL_BRANCH_COMPLETED, "complete-", now, true));
            }
            order.finishBenefitEarn(ownPart);
        }
        if (order.isBenefitRestorationPending()) {
            if (ownPart) {
                loyalty.restoreCancelledRetailBenefits(
                    outcome(checkout, order, OutcomeKind.RETAIL_BRANCH_CANCELLED_AFTER_PAYMENT, "cancel-paid-", now, true));
                order.finishBenefitRestoration(true);
            } else if (current.parts().isEmpty() && checkout.getOrders().size() == 1) {
                loyalty.restoreCancelledRetailBenefits(
                    outcome(checkout, order, OutcomeKind.RETAIL_CANCELLED_AFTER_PAYMENT, "cancel-paid-", now, false));
                order.finishBenefitRestoration(true);
            }
        }
        return !order.isBenefitEarnPending() && !order.isBenefitRestorationPending();
    }

    private static AuthoritativeOutcome outcome(GroupedCheckout checkout, RetailOrder order, OutcomeKind kind, String prefix,
                                                Instant now, boolean part) {
        String key = prefix + order.getId();
        return new AuthoritativeOutcome(SourceKind.RETAIL, checkout.getId(), OWNER, key, checkout.getVersion(), kind,
            now, now, checkout.getId(), true, key, part ? order.getId() : null);
    }
}
