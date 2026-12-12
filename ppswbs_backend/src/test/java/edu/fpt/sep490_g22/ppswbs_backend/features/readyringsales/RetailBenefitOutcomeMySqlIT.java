package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales;

import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.dao.AccountRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.entity.Account;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.dao.LoyaltyWalletRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.dao.PromotionProgramRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.dao.PromotionRevisionRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.dao.PromotionTargetRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.entity.LoyaltyWallet;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.entity.ProgramKind;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.entity.PromotionProgram;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.entity.PromotionRevision;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.entity.PromotionTarget;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.BenefitPartRef;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.BenefitResult;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.ComponentState;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.EarnState;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.LoyaltyFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.SourceKind;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.TargetDimension;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.TargetScope;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.service.LoyaltyCalculator.DiscountTerms;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.dao.ProductVariantRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.support.CatalogueFlowFixture;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.support.CatalogueTestSupport;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.GroupedCheckoutRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.RetailOrderRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto.CartDtos;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto.CheckoutDtos;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailRefundCause;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.CartService;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailBenefitOutcomeService;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailCheckoutAcceptanceService;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailCheckoutQuotePreviewService;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.SimulatedRetailPaymentOutcomeService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.math.BigInteger;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * FR-08-074, T109 on MySQL with the real FE-06 (D-016): a VNPay checkout is accepted with one part per branch order and
 * earns nothing at payment; the branch order earns when it is picked up, or gets its used points and voucher back
 * when it is cancelled after payment. Each outcome is sent in its own transaction, once.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.NONE, properties = {"retail.unstarted-expiry.enabled=false",
    "vnpay.enabled=false", "vnpay.hash-secret=test-retail-callback-secret", "retail.benefit-outcomes.enabled=false"})
@ActiveProfiles({CatalogueTestSupport.MYSQL_PROFILE, "retail-payment-sim"})
@Import(CatalogueFlowFixture.class)
class RetailBenefitOutcomeMySqlIT {
    @Autowired CatalogueFlowFixture fixture;
    @Autowired ProductVariantRepository variants;
    @Autowired AccountRepository accounts;
    @Autowired CartService cart;
    @Autowired TransactionTemplate transaction;
    @Autowired GroupedCheckoutRepository checkouts;
    @Autowired RetailOrderRepository orders;
    @Autowired RetailCheckoutQuotePreviewService quotePreview;
    @Autowired RetailCheckoutAcceptanceService acceptance;
    @Autowired SimulatedRetailPaymentOutcomeService simulatedPayments;
    @Autowired RetailBenefitOutcomeService outcomes;
    @Autowired PromotionProgramRepository programs;
    @Autowired PromotionRevisionRepository revisions;
    @Autowired PromotionTargetRepository targets;
    @Autowired LoyaltyWalletRepository wallets;
    @Autowired LoyaltyFacade loyalty;
    @Autowired JdbcTemplate jdbc;

    private record Paid(long member, String code, String checkoutId, String orderId) {
    }

    /** A Member with 500 points pays one pickup order by VNPay with a 10% voucher and 100 points. */
    private Paid paidWithVoucherAndPoints() {
        long product = fixture.publishedProduct(CatalogueTestSupport.STAFF, CatalogueTestSupport.MANAGER);
        long variant = variants.findByProductIdOrderByRingSizeAsc(product).getFirst().getId();
        String random = UUID.randomUUID().toString();
        long member = accounts.saveAndFlush(Account.builder().firebaseUid("fe08-t109-" + random)
            .loginEmail("fe08-t109-" + random + "@example.test").build()).getId();
        String code = "TE" + random.replace("-", "").substring(0, 10).toUpperCase();
        Instant now = Instant.now().truncatedTo(ChronoUnit.MICROS);
        transaction.executeWithoutResult(status -> {
            var program = programs.saveAndFlush(PromotionProgram.voucher(TargetScope.PRODUCT, code, code, 10, 2, now, 1L));
            var revision = revisions.saveAndFlush(PromotionRevision.create(program.getId(), 1, ProgramKind.VOUCHER,
                "FE08 T109", now.minus(1, ChronoUnit.DAYS), now.plus(1, ChronoUnit.DAYS),
                DiscountTerms.percent(BigDecimal.TEN, BigInteger.valueOf(50_000), BigInteger.ZERO), true, now, 1L));
            targets.save(PromotionTarget.create(revision.getId(), TargetScope.PRODUCT, TargetDimension.PRODUCT, Long.toString(product)));
            program.pointToRevision(revision.getId());
            var wallet = LoyaltyWallet.open(member);
            wallet.earn(BigInteger.valueOf(500));
            wallets.saveAndFlush(wallet);
        });
        cart.addLine(member, new CartDtos.AddCartLineRequest(variant, fixture.testBranch(), 1));
        var selection = new CheckoutDtos.BenefitSelection("VOUCHER", code, "100");
        var choices = List.of(new CheckoutDtos.BranchOrderCheckoutInput(fixture.testBranch(), "PICKUP", null));
        var preview = quotePreview.preview(member, new CheckoutDtos.BenefitPreviewRequest(selection, choices));
        var accepted = acceptance.accept(member, "t109-" + random,
            new CheckoutDtos.CreateGroupedCheckoutRequest(choices, preview.previewId(), selection, true));
        transaction.executeWithoutResult(status -> checkouts.lockOwned(accepted.id(), member).orElseThrow().beginPayment());
        simulatedPayments.simulateVerifiedPayment(member, accepted.id(), new BigDecimal(preview.payableAmount()), "VND", "t109-" + random);
        return new Paid(member, code, accepted.id(), accepted.branchOrders().getFirst().id());
    }

    private BenefitResult benefit(Paid paid) {
        return transaction.execute(status -> loyalty.findBenefitResult(SourceKind.RETAIL, paid.checkoutId()));
    }

    private BenefitPartRef part(Paid paid) {
        return benefit(paid).parts().stream().filter(part -> part.partRef().equals(paid.orderId())).findFirst().orElseThrow();
    }

    private BigInteger balance(long member) {
        return wallets.findById(member).orElseThrow().getBalancePoints();
    }

    private String column(String name, String orderId) {
        return jdbc.queryForObject("SELECT " + name + " FROM retail_orders WHERE id = ?", String.class, orderId);
    }

    @Test
    void aVnpayOrderEarnsOnlyWhenPickedUpAndOnce() {
        Paid paid = paidWithVoucherAndPoints();
        BenefitResult afterPayment = benefit(paid);
        assertThat(afterPayment.parts()).as("one part per branch order for VNPay too").hasSize(1);
        assertThat(afterPayment.earnState()).as("nothing earned at payment").isEqualTo(EarnState.PENDING);
        assertThat(afterPayment.pointsState()).isEqualTo(ComponentState.CONSUMED);
        assertThat(balance(paid.member())).isEqualTo(BigInteger.valueOf(400));
        BigInteger earn = part(paid).earnPoints();

        transaction.executeWithoutResult(status -> orders.lockOrder(paid.orderId()).orElseThrow().markPickedUp());
        assertThat(column("benefit_earn_state", paid.orderId())).isEqualTo("PENDING");

        assertThat(outcomes.process(paid.orderId())).isTrue();
        assertThat(outcomes.process(paid.orderId())).isTrue();

        assertThat(column("benefit_earn_state", paid.orderId())).isEqualTo("DONE");
        assertThat(part(paid).earnState()).isEqualTo(EarnState.GRANTED);
        assertThat(part(paid).closure()).isEqualTo("COMPLETED");
        assertThat(benefit(paid).earnState()).isEqualTo(EarnState.GRANTED);
        assertThat(balance(paid.member())).as("earned once").isEqualTo(BigInteger.valueOf(400).add(earn));
    }

    @Test
    void anOrderCancelledAfterPaymentGetsItsPointsAndVoucherBackAndEarnsNothing() {
        Paid paid = paidWithVoucherAndPoints();
        transaction.executeWithoutResult(status -> orders.lockOrder(paid.orderId()).orElseThrow()
            .cancelAfterPayment(RetailRefundCause.PICKUP_NOT_COLLECTED, Instant.now()));
        assertThat(column("benefit_restoration_state", paid.orderId())).isEqualTo("PENDING");

        assertThat(outcomes.process(paid.orderId())).isTrue();
        assertThat(outcomes.process(paid.orderId())).isTrue();

        assertThat(column("benefit_restoration_state", paid.orderId())).isEqualTo("DONE");
        assertThat(column("benefit_earn_state", paid.orderId())).isNull();
        BenefitPartRef part = part(paid);
        assertThat(part.closure()).isEqualTo("VALID_CANCELLATION");
        assertThat(part.pointsState()).isEqualTo(ComponentState.RESTORED);
        assertThat(part.earnState()).isEqualTo(EarnState.INELIGIBLE);
        assertThat(benefit(paid).voucherState()).isEqualTo(ComponentState.RESTORED);
        assertThat(balance(paid.member())).as("100 points back once").isEqualTo(BigInteger.valueOf(500));
    }
}
