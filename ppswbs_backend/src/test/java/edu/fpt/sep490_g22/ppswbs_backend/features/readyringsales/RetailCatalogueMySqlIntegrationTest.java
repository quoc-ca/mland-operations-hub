package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales;

import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.dao.AccountRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.entity.Account;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.fulfilment.service.PickupOperationsService;
import org.springframework.web.server.ResponseStatusException;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.dao.AcceptedBenefitRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.dao.LoyaltyWalletRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.dao.PromotionProgramRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.dao.PromotionRevisionRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.dao.PromotionTargetRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.entity.LoyaltyWallet;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.entity.PromotionProgram;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.entity.PromotionRevision;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.entity.PromotionTarget;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.entity.ProgramKind;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.ComponentState;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.EarnState;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.SourceKind;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.TargetDimension;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.TargetScope;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.LoyaltyFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.service.LoyaltyCalculator.DiscountTerms;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.dao.ProductVariantRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.CatalogueSalesFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.AvailabilityGuardPort;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.support.CatalogueFlowFixture;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.support.CatalogueTestSupport;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto.CartDtos;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto.CheckoutDtos;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.CartService;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailConflictException;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailVariantHoldLifecycleService;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailCheckoutQuotePreviewService;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailCheckoutAcceptanceService;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailCheckoutCancellationService;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailOrderQueryService;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailNotFoundException;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.SimulatedRetailPaymentOutcomeService;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.GroupedCheckoutRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.RetailCheckoutQuoteRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.RetailCartRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.RetailVariantHoldRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailVariantHoldStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.PaymentState;
import org.springframework.data.domain.PageRequest;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.GroupedCheckout;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailCheckoutQuote;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailCheckoutQuoteBranch;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailCheckoutQuoteItem;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.jdbc.core.JdbcTemplate;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.controller.CheckoutController;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.controller.RetailExceptionHandler;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailActorResolver;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailCheckoutService;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailMemberActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailPaymentService;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailUnstartedExpiryService;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailUnstartedExpiryJob;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import javax.sql.DataSource;
import java.util.UUID;
import java.util.List;
import java.math.BigInteger;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.mockito.Mockito.doThrow;
import static org.mockito.AdditionalAnswers.delegatesTo;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.NONE, properties = {"retail.unstarted-expiry.enabled=false", "vnpay.enabled=false", "vnpay.hash-secret=test-retail-callback-secret"})
@ActiveProfiles({CatalogueTestSupport.MYSQL_PROFILE, "retail-payment-sim"})
@Import(CatalogueFlowFixture.class)
class RetailCatalogueMySqlIntegrationTest {
    @Autowired DataSource dataSource;
    @Autowired CatalogueFlowFixture fixture;
    @Autowired ProductVariantRepository variants;
    @Autowired AccountRepository accounts;
    @Autowired CartService cart;
    @Autowired CatalogueSalesFacade sales;
    @Autowired AvailabilityGuardPort guard;
    @Autowired TransactionTemplate transaction;
    @Autowired GroupedCheckoutRepository checkouts;
    @Autowired RetailVariantHoldLifecycleService holds;
    @Autowired PlatformTransactionManager transactionManager;
    @Autowired RetailCheckoutQuoteRepository quotes;
    @Autowired RetailCartRepository carts;
    @Autowired RetailCheckoutQuotePreviewService quotePreview;
    @Autowired RetailCheckoutAcceptanceService acceptance;
    @Autowired RetailCheckoutCancellationService cancellation;
    @Autowired edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailBranchPartService branchParts;
    @Autowired RetailOrderQueryService orderQueries;
    @Autowired SimulatedRetailPaymentOutcomeService simulatedPayments;
    @Autowired JdbcTemplate jdbc;
    @Autowired PromotionProgramRepository programs;
    @Autowired PromotionRevisionRepository revisions;
    @Autowired PromotionTargetRepository targets;
    @Autowired LoyaltyWalletRepository wallets;
    @Autowired AcceptedBenefitRepository benefits;
    @Autowired PickupOperationsService pickupOperations;
    @Autowired RetailUnstartedExpiryService expiry;
    @Autowired RetailPaymentService paymentService;
    @Autowired RetailVariantHoldRepository holdRepository;
    @Autowired LoyaltyFacade loyalty;
    @Autowired edu.fpt.sep490_g22.ppswbs_backend.features.paymentintegration.facade.PaymentOwnerRegistry paymentOwners;
    @Autowired edu.fpt.sep490_g22.ppswbs_backend.features.paymentintegration.service.PaymentIngressService paymentIngress;
    @Autowired edu.fpt.sep490_g22.ppswbs_backend.features.paymentintegration.service.VnpayChecksumService paymentChecksum;
    @Autowired edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.RetailPaymentReconciliationRepository paymentReconciliation;
    @Autowired edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailConfirmedUnpaidExpiryService confirmedExpiry;
    @Autowired edu.fpt.sep490_g22.ppswbs_backend.common.payment.PaymentIngressOutcomeQueryPort paymentOutcomes;
    @Autowired edu.fpt.sep490_g22.ppswbs_backend.features.paymentintegration.dao.VnpayMerchantOperationRepository merchantOperations;
    @Autowired edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.facade.RetailPaymentEvidenceFacade paymentEvidence;

    @Test
    void verifiedQueryDrFailureReleasesStartedCheckoutWithRealMySqlState() {
        var order = retailCallbackFixture(true, true);
        Instant deadline = holdRepository.findByGroupedCheckoutId(order.checkout()).getFirst().getExpiresAt();
        var merchant = mock(edu.fpt.sep490_g22.ppswbs_backend.common.payment.VnpayMerchantOperationsPort.class);
        when(merchant.queryTransaction(any())).thenAnswer(invocation -> {
            var command = (edu.fpt.sep490_g22.ppswbs_backend.common.payment.VnpayQueryDrCommand) invocation.getArgument(0);
            merchantOperations.saveAndFlush(edu.fpt.sep490_g22.ppswbs_backend.features.paymentintegration.entity.VnpayMerchantOperation.builder()
                    .operationReference(command.operationReference()).requestFingerprint("a".repeat(64))
                    .operationKind("QUERYDR").providerRequestId(UUID.randomUUID().toString().replace("-", ""))
                    .merchantReference(order.merchant()).operationStatus("RECONCILED").providerResponseCode("00")
                    .providerTransactionStatus("02").amountVnd(150000L).build());
            return new edu.fpt.sep490_g22.ppswbs_backend.common.payment.VnpayMerchantOperationResult(command.operationReference(),
                    "QUERYDR", "RECONCILED", "00", "01", "02", null, order.merchant(), 150000L, true);
        });
        var service = new edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailQueryReconciliationService(
                paymentOwners, paymentOutcomes, merchant, checkouts, holdRepository, paymentReconciliation,
                confirmedExpiry, paymentEvidence, transactionManager, "127.0.0.1", true);
        service.reconcile(order.member(), order.checkout(), deadline.plusSeconds(301));
        assertThat(checkouts.findById(order.checkout()).orElseThrow().getPaymentState()).isEqualTo(PaymentState.EXPIRED);
        assertThat(benefits.findBySourceKindAndSourceRef(SourceKind.RETAIL, order.checkout()).orElseThrow().getEarnState()).isEqualTo(EarnState.INELIGIBLE);
        assertThat(variants.findById(order.variant()).orElseThrow().getRemainingUnsold()).isEqualTo(BigInteger.valueOf(3));
    }

    @Test
    void lateCallbackDuringQueryDrFailureDoesNotReleaseBenefits() throws Exception {
        var order = retailCallbackFixture(true, true);
        Instant deadline = holdRepository.findByGroupedCheckoutId(order.checkout()).getFirst().getExpiresAt();
        var started = new CountDownLatch(1);
        var finishQuery = new CountDownLatch(1);
        var merchant = mock(edu.fpt.sep490_g22.ppswbs_backend.common.payment.VnpayMerchantOperationsPort.class);
        when(merchant.queryTransaction(any())).thenAnswer(invocation -> {
            var command = (edu.fpt.sep490_g22.ppswbs_backend.common.payment.VnpayQueryDrCommand) invocation.getArgument(0);
            started.countDown();
            if (!finishQuery.await(30, TimeUnit.SECONDS)) throw new IllegalStateException("callback timeout");
            merchantOperations.saveAndFlush(edu.fpt.sep490_g22.ppswbs_backend.features.paymentintegration.entity.VnpayMerchantOperation.builder()
                    .operationReference(command.operationReference()).requestFingerprint("b".repeat(64))
                    .operationKind("QUERYDR").providerRequestId(UUID.randomUUID().toString().replace("-", ""))
                    .merchantReference(order.merchant()).operationStatus("RECONCILED").providerResponseCode("00")
                    .providerTransactionStatus("02").amountVnd(150000L).build());
            return new edu.fpt.sep490_g22.ppswbs_backend.common.payment.VnpayMerchantOperationResult(command.operationReference(),
                    "QUERYDR", "RECONCILED", "00", "01", "02", null, order.merchant(), 150000L, true);
        });
        var service = new edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailQueryReconciliationService(
                paymentOwners, paymentOutcomes, merchant, checkouts, holdRepository, paymentReconciliation,
                confirmedExpiry, paymentEvidence, transactionManager, "127.0.0.1", true);
        try (var executor = Executors.newSingleThreadExecutor()) {
            var future = executor.submit(() -> service.reconcile(order.member(), order.checkout(), deadline.plusSeconds(301)));
            assertThat(started.await(30, TimeUnit.SECONDS)).isTrue();
            try {
                assertThat(paymentIngress.receive(signedRetailCallback(order.merchant(), "15000000", randomProviderTransaction())).message()).isEqualTo("OK");
            } finally { finishQuery.countDown(); }
            future.get(30, TimeUnit.SECONDS);
        }
        assertThat(checkouts.findById(order.checkout()).orElseThrow().getPaymentState()).isEqualTo(PaymentState.PAYMENT_INITIATED);
        assertThat(paymentReconciliation.findByMerchantReference(order.merchant())).isPresent();
        assertThat(benefits.findBySourceKindAndSourceRef(SourceKind.RETAIL, order.checkout()).orElseThrow().getEarnState()).isNotEqualTo(EarnState.INELIGIBLE);
        assertThat(variants.findById(order.variant()).orElseThrow().getRemainingUnsold()).isEqualTo(BigInteger.valueOf(3));
    }

    @Test
    void startedExpiryRequiresVerifiedFailureBeforeReleasing() {
        var order = retailCallbackFixture(true);
        assertThat(confirmedExpiry.expire(order.member(), order.checkout(), order.merchant())).isFalse();
        assertThat(checkouts.findById(order.checkout()).orElseThrow().getPaymentState()).isEqualTo(PaymentState.PAYMENT_INITIATED);
        var failure = signedRetailCallback(order.merchant(), "15000000", randomProviderTransaction());
        failure.remove("vnp_SecureHash");
        failure.put("vnp_ResponseCode", "24");
        failure.put("vnp_TransactionStatus", "02");
        failure.put("vnp_SecureHash", paymentChecksum.sign(failure));
        assertThat(paymentIngress.receive(failure).message()).isEqualTo("OK");
        assertThat(confirmedExpiry.expire(order.member(), order.checkout(), order.merchant())).isTrue();
        assertThat(confirmedExpiry.expire(order.member(), order.checkout(), order.merchant())).isFalse();
        assertThat(checkouts.findById(order.checkout()).orElseThrow().getPaymentState()).isEqualTo(PaymentState.EXPIRED);
        assertThat(variants.findById(order.variant()).orElseThrow().getRemainingUnsold()).isEqualTo(BigInteger.valueOf(3));
        BigInteger held = transaction.execute(status -> guard.readSnapshots(List.of(order.variant()), Instant.now()).get(order.variant()).heldQuantity());
        assertThat(held).isZero();
        assertThat(benefits.findBySourceKindAndSourceRef(SourceKind.RETAIL, order.checkout()).orElseThrow().getEarnState()).isEqualTo(EarnState.INELIGIBLE);
    }

    @Test
    void startedCheckoutWithoutVerifiedResultIsReleasedAfterGrace() {
        var order = retailCallbackFixture(true);
        assertThat(confirmedExpiry.expireAfterGrace(order.member(), order.checkout(), order.merchant())).isTrue();
        assertThat(confirmedExpiry.expireAfterGrace(order.member(), order.checkout(), order.merchant())).isFalse();
        assertThat(checkouts.findById(order.checkout()).orElseThrow().getPaymentState()).isEqualTo(PaymentState.EXPIRED);
        assertThat(variants.findById(order.variant()).orElseThrow().getRemainingUnsold()).isEqualTo(BigInteger.valueOf(3));
        BigInteger held = transaction.execute(status -> guard.readSnapshots(List.of(order.variant()), Instant.now()).get(order.variant()).heldQuantity());
        assertThat(held).isZero();
        assertThat(benefits.findBySourceKindAndSourceRef(SourceKind.RETAIL, order.checkout()).orElseThrow().getEarnState()).isEqualTo(EarnState.INELIGIBLE);
    }

    @Test
    void startedCheckoutIsNotReleasedBeforeItsDeadline() {
        var order = retailCallbackFixture(false);
        assertThat(confirmedExpiry.expireAfterGrace(order.member(), order.checkout(), order.merchant())).isFalse();
        assertThat(checkouts.findById(order.checkout()).orElseThrow().getPaymentState()).isEqualTo(PaymentState.PAYMENT_INITIATED);
    }

    @Test
    void successArrivingAfterGraceReleaseGoesToReconciliationAndNeverMarksPaid() {
        var order = retailCallbackFixture(true);
        assertThat(confirmedExpiry.expireAfterGrace(order.member(), order.checkout(), order.merchant())).isTrue();
        var late = signedRetailCallback(order.merchant(), "15000000", randomProviderTransaction());
        assertThat(paymentIngress.receive(late).message()).isEqualTo("OK");
        assertThat(checkouts.findById(order.checkout()).orElseThrow().getPaymentState()).isEqualTo(PaymentState.EXPIRED);
        assertThat(paymentReconciliation.findByMerchantReference(order.merchant())).isPresent();
    }

    @Test
    void startedExpiryRacingLateSuccessRetainsEvidenceAndNeverMarksPaid() throws Exception {
        var order = retailCallbackFixture(true);
        var failure = signedRetailCallback(order.merchant(), "15000000", randomProviderTransaction());
        failure.remove("vnp_SecureHash");
        failure.put("vnp_ResponseCode", "24");
        failure.put("vnp_TransactionStatus", "02");
        failure.put("vnp_SecureHash", paymentChecksum.sign(failure));
        assertThat(paymentIngress.receive(failure).message()).isEqualTo("OK");
        var late = signedRetailCallback(order.merchant(), "15000000", randomProviderTransaction());
        var start = new CountDownLatch(1);
        try (var executor = Executors.newFixedThreadPool(2)) {
            var payment = executor.submit(() -> { start.await(); return paymentIngress.receive(late); });
            var expired = executor.submit(() -> { start.await(); return confirmedExpiry.expire(order.member(), order.checkout(), order.merchant()); });
            start.countDown();
            assertThat(payment.get(30, TimeUnit.SECONDS).message()).isEqualTo("OK");
            expired.get(30, TimeUnit.SECONDS);
        }
        assertThat(checkouts.findById(order.checkout()).orElseThrow().getPaymentState()).isNotEqualTo(PaymentState.PAID);
        assertThat(variants.findById(order.variant()).orElseThrow().getRemainingUnsold()).isEqualTo(BigInteger.valueOf(3));
        assertThat(paymentReconciliation.findByMerchantReference(order.merchant())).isPresent();
    }

    @Test
    void verifiedRetailCallbackSettlesOnceAndRejectsWrongAmount() {
        var order = retailCallbackFixture(false);
        var invalid = signedRetailCallback(order.merchant(), "14999900", "1234567891");
        assertThat(paymentIngress.receive(invalid).message()).isEqualTo("AMOUNT_CURRENCY_MISMATCH");
        assertThat(checkouts.findById(order.checkout()).orElseThrow().getPaymentState()).isEqualTo(PaymentState.PAYMENT_INITIATED);
        var valid = signedRetailCallback(order.merchant(), "15000000", "1234567891");
        assertThat(paymentIngress.receive(valid).message()).isEqualTo("OK");
        assertThat(paymentIngress.receive(valid).message()).isEqualTo("Already received");
        assertThat(checkouts.findById(order.checkout()).orElseThrow().getPaymentState()).isEqualTo(PaymentState.PAID);
        assertThat(variants.findById(order.variant()).orElseThrow().getRemainingUnsold()).isEqualTo(BigInteger.valueOf(2));
        assertThat(benefits.findBySourceKindAndSourceRef(SourceKind.RETAIL, order.checkout()).orElseThrow().getEarnState())
            .as("earned per branch order when handed over (T109)").isEqualTo(EarnState.PENDING);
        assertThat(paymentReconciliation.findByMerchantReference(order.merchant())).isEmpty();
    }

    @Test
    void verifiedLateRetailCallbackRecordsOneReconciliationWithoutSettling() {
        var order = retailCallbackFixture(true);
        var valid = signedRetailCallback(order.merchant(), "15000000", randomProviderTransaction());
        assertThat(paymentIngress.receive(valid).message()).isEqualTo("OK");
        assertThat(paymentIngress.receive(valid).message()).isEqualTo("Already received");
        assertThat(checkouts.findById(order.checkout()).orElseThrow().getPaymentState()).isEqualTo(PaymentState.PAYMENT_INITIATED);
        assertThat(variants.findById(order.variant()).orElseThrow().getRemainingUnsold()).isEqualTo(BigInteger.valueOf(3));
        assertThat(paymentReconciliation.findByMerchantReference(order.merchant())).isPresent();
        assertThat(benefits.findBySourceKindAndSourceRef(SourceKind.RETAIL, order.checkout()).orElseThrow().getEarnState()).isNotEqualTo(EarnState.GRANTED);
    }

    @Test
    void callbackRollbackLeavesPaymentStockAndIngressUnchangedAndCanRetry() {
        var order = retailCallbackFixture(false);
        String transactionNo = randomProviderTransaction();
        var callback = signedRetailCallback(order.merchant(), "15000000", transactionNo);
        assertThatThrownBy(() -> transaction.executeWithoutResult(status -> {
            assertThat(paymentIngress.receive(callback).message()).isEqualTo("OK");
            throw new IllegalStateException("simulated failure before commit");
        })).hasMessage("simulated failure before commit");
        assertThat(checkouts.findById(order.checkout()).orElseThrow().getPaymentState()).isEqualTo(PaymentState.PAYMENT_INITIATED);
        assertThat(variants.findById(order.variant()).orElseThrow().getRemainingUnsold()).isEqualTo(BigInteger.valueOf(3));
        assertThat(benefits.findBySourceKindAndSourceRef(SourceKind.RETAIL, order.checkout()).orElseThrow().getEarnState()).isNotEqualTo(EarnState.GRANTED);
        assertThat(jdbc.queryForObject("select count(*) from payment_ingress_receipts where merchant_reference = ?", Long.class, order.merchant())).isZero();
        assertThat(paymentIngress.receive(callback).message()).isEqualTo("OK");
        assertThat(checkouts.findById(order.checkout()).orElseThrow().getPaymentState()).isEqualTo(PaymentState.PAID);
    }

    @Test
    void concurrentRetailCallbacksCannotSellTwice() throws Exception {
        var order = retailCallbackFixture(false);
        var callback = signedRetailCallback(order.merchant(), "15000000", randomProviderTransaction());
        var start = new CountDownLatch(1);
        try (var executor = Executors.newFixedThreadPool(2)) {
            var one = executor.submit(() -> { start.await(); return paymentIngress.receive(callback); });
            var two = executor.submit(() -> { start.await(); return paymentIngress.receive(callback); });
            start.countDown();
            one.get(30, TimeUnit.SECONDS);
            two.get(30, TimeUnit.SECONDS);
        }
        assertThat(checkouts.findById(order.checkout()).orElseThrow().getPaymentState()).isEqualTo(PaymentState.PAID);
        assertThat(variants.findById(order.variant()).orElseThrow().getRemainingUnsold()).isEqualTo(BigInteger.valueOf(2));
        assertThat(jdbc.queryForObject("select count(*) from payment_ingress_receipts where merchant_reference = ?", Long.class, order.merchant())).isEqualTo(1L);
    }

    @Test
    void initiatedPaymentIsNotExpiredByUnstartedExpiryDuringCallback() throws Exception {
        var order = retailCallbackFixture(false);
        var callback = signedRetailCallback(order.merchant(), "15000000", randomProviderTransaction());
        var start = new CountDownLatch(1);
        try (var executor = Executors.newFixedThreadPool(2)) {
            var payment = executor.submit(() -> { start.await(); return paymentIngress.receive(callback); });
            var expiryAttempt = executor.submit(() -> { start.await(); return expiry.expire(order.member(), order.checkout()); });
            start.countDown();
            assertThat(payment.get(30, TimeUnit.SECONDS).message()).isEqualTo("OK");
            assertThat(expiryAttempt.get(30, TimeUnit.SECONDS)).isFalse();
        }
        assertThat(checkouts.findById(order.checkout()).orElseThrow().getPaymentState()).isEqualTo(PaymentState.PAID);
        assertThat(variants.findById(order.variant()).orElseThrow().getRemainingUnsold()).isEqualTo(BigInteger.valueOf(2));
        assertThat(benefits.findBySourceKindAndSourceRef(SourceKind.RETAIL, order.checkout()).orElseThrow().getEarnState())
            .as("earned per branch order when handed over (T109)").isEqualTo(EarnState.PENDING);
    }

    private String randomProviderTransaction() {
        return Long.toString(java.util.concurrent.ThreadLocalRandom.current().nextLong(100_000_000_000_000L, 1_000_000_000_000_000L));
    }

    private record CallbackFixture(String checkout, String merchant, long variant, long member) { }

    /** The branch the catalogue fixture publishes its products at; it is not always location id 1 on a reused database. */
    private long branch() {
        return fixture.testBranch();
    }

    private CallbackFixture retailCallbackFixture(boolean expired) {
        return retailCallbackFixture(expired, false);
    }

    private CallbackFixture retailCallbackFixture(boolean expired, boolean deterministicMerchant) {
        long product = fixture.publishedProduct(CatalogueTestSupport.STAFF, CatalogueTestSupport.MANAGER);
        long variant = variants.findByProductIdOrderByRingSizeAsc(product).getFirst().getId();
        String random = UUID.randomUUID().toString();
        long member = accounts.saveAndFlush(Account.builder().firebaseUid("callback-" + random)
                .loginEmail("callback-" + random + "@example.test").build()).getId();
        cart.addLine(member, new CartDtos.AddCartLineRequest(variant, branch(), 1));
        var selection = new CheckoutDtos.BenefitSelection("NONE", null, "0");
        var choices = List.of(new CheckoutDtos.BranchOrderCheckoutInput(branch(), "PICKUP", null));
        var preview = quotePreview.preview(member, new CheckoutDtos.BenefitPreviewRequest(selection, choices));
        var checkout = acceptance.accept(member, "callback-" + random,
                new CheckoutDtos.CreateGroupedCheckoutRequest(choices, preview.previewId(), selection, true));
        transaction.executeWithoutResult(status -> checkouts.lockOwned(checkout.id(), member).orElseThrow().beginPayment());
        if (expired) jdbc.update("update retail_variant_holds set expires_at = ? where grouped_checkout_id = ?",
                java.sql.Timestamp.valueOf("2020-01-01 00:00:00"), checkout.id());
        String merchant = deterministicMerchant ? "RETAIL-" + checkout.id() : "retail-" + random;
        paymentOwners.register(merchant, checkout.id(), edu.fpt.sep490_g22.ppswbs_backend.features.paymentintegration.facade.PaymentOwnerKind.RETAIL, 150000L, "VND", "20261104170000");
        return new CallbackFixture(checkout.id(), merchant, variant, member);
    }

    private java.util.Map<String, String> signedRetailCallback(String merchant, String amount, String transactionNo) {
        var params = new java.util.HashMap<String, String>();
        params.put("vnp_TxnRef", merchant);
        params.put("vnp_Amount", amount);
        params.put("vnp_ResponseCode", "00");
        params.put("vnp_TransactionStatus", "00");
        params.put("vnp_TransactionNo", transactionNo);
        params.put("vnp_SecureHash", paymentChecksum.sign(params));
        return params;
    }

    @Test
    void expiryAndMemberCancellationRaceReleaseBenefitsOnlyOnce() throws Exception {
        var order = expiredVoucherOrder();
        var start = new CountDownLatch(1);
        try (var executor = Executors.newFixedThreadPool(2)) {
            var expired = executor.submit(() -> { start.await(); return expiry.expire(order.member(), order.checkout()); });
            var cancelled = executor.submit(() -> {
                start.await();
                try { cancellation.cancel(order.member(), order.checkout()); return true; }
                catch (RetailConflictException expected) { return false; }
            });
            start.countDown();
            boolean expiryWon = expired.get(30, TimeUnit.SECONDS);
            boolean cancellationWon = cancelled.get(30, TimeUnit.SECONDS);
            assertThat(expiryWon).isNotEqualTo(cancellationWon);
        }
        assertReleasedOnce(order);
    }

    @Test
    void loyaltyFailureRollsBackExpiryAndRetryJobDoesNotReleaseTwice() {
        var order = expiredVoucherOrder();
        LoyaltyFacade failingLoyalty = mock(LoyaltyFacade.class, delegatesTo(loyalty));
        doThrow(new IllegalStateException("simulated loyalty failure"))
            .when(failingLoyalty).finishIneligibleEarn(any());
        var failingExpiry = new RetailUnstartedExpiryService(carts, checkouts, holdRepository, holds,
            sales, guard, failingLoyalty, branchParts);
        assertThatThrownBy(() -> transaction.execute(status -> failingExpiry.expire(order.member(), order.checkout())))
            .isInstanceOf(IllegalStateException.class);
        assertThat(checkouts.findById(order.checkout()).orElseThrow().getPaymentState()).isEqualTo(PaymentState.ACCEPTED_UNPAID);
        var heldBenefit = benefits.findBySourceKindAndSourceRef(SourceKind.RETAIL, order.checkout()).orElseThrow();
        assertThat(heldBenefit.getVoucherState()).isEqualTo(ComponentState.HELD);
        assertThat(heldBenefit.getPointsState()).isEqualTo(ComponentState.HELD);
        assertThat(wallets.findById(order.member()).orElseThrow().getHeldPoints()).isEqualTo(BigInteger.valueOf(100));
        assertThat(cart.getCart(order.member()).lines()).isEmpty();
        BigInteger stillHeld = transaction.execute(status -> guard.readSnapshots(List.of(order.variant()), Instant.now())
            .get(order.variant()).heldQuantity());
        assertThat(stillHeld).isEqualTo(BigInteger.ONE);

        var source = mock(RetailVariantHoldRepository.class);
        var candidate = mock(RetailVariantHoldRepository.ExpiryCandidate.class);
        when(candidate.getMemberId()).thenReturn(order.member());
        when(candidate.getCheckoutId()).thenReturn(order.checkout());
        when(source.findUnstartedExpiryCandidates(any(), any(), any(), any())).thenReturn(List.of(candidate));
        var job = new RetailUnstartedExpiryJob(source, expiry);
        job.process();
        job.process();
        assertThat(checkouts.findById(order.checkout()).orElseThrow().getPaymentState()).isEqualTo(PaymentState.EXPIRED);
        assertReleasedOnce(order);
    }

    private ExpiredOrder expiredVoucherOrder() {
        long product = fixture.publishedProduct(CatalogueTestSupport.STAFF, CatalogueTestSupport.MANAGER);
        long variant = variants.findByProductIdOrderByRingSizeAsc(product).getFirst().getId();
        String random = UUID.randomUUID().toString();
        String code = "EX" + random.replace("-", "").substring(0, 10).toUpperCase();
        long member = accounts.saveAndFlush(Account.builder().firebaseUid("fe08-expiry-test-" + random)
            .loginEmail("fe08-expiry-test-" + random + "@example.test").build()).getId();
        Instant now = Instant.now().truncatedTo(ChronoUnit.MICROS);
        transaction.executeWithoutResult(status -> {
            var program = programs.saveAndFlush(PromotionProgram.voucher(TargetScope.PRODUCT, code, code, 10, 2, now, 1L));
            var revision = revisions.saveAndFlush(PromotionRevision.create(program.getId(), 1, ProgramKind.VOUCHER,
                "Expiry verification", now.minus(1, ChronoUnit.DAYS), now.plus(1, ChronoUnit.DAYS),
                DiscountTerms.percent(BigDecimal.TEN, BigInteger.valueOf(50_000), BigInteger.ZERO), true, now, 1L));
            targets.save(PromotionTarget.create(revision.getId(), TargetScope.PRODUCT, TargetDimension.PRODUCT, Long.toString(product)));
            program.pointToRevision(revision.getId());
            var wallet = LoyaltyWallet.open(member);
            wallet.earn(BigInteger.valueOf(500));
            wallets.saveAndFlush(wallet);
        });
        cart.addLine(member, new CartDtos.AddCartLineRequest(variant, branch(), 1));
        var selection = new CheckoutDtos.BenefitSelection("VOUCHER", code, "100");
        var choices = List.of(new CheckoutDtos.BranchOrderCheckoutInput(branch(), "PICKUP", null));
        var preview = quotePreview.preview(member, new CheckoutDtos.BenefitPreviewRequest(selection, choices));
        var accepted = acceptance.accept(member, "verify-" + random,
            new CheckoutDtos.CreateGroupedCheckoutRequest(choices, preview.previewId(), selection, true));
        jdbc.update("update retail_variant_holds set expires_at = ? where grouped_checkout_id = ?",
            java.sql.Timestamp.valueOf("2020-01-01 00:00:00"), accepted.id());
        return new ExpiredOrder(member, variant, accepted.id());
    }

    private void assertReleasedOnce(ExpiredOrder order) {
        var benefit = benefits.findBySourceKindAndSourceRef(SourceKind.RETAIL, order.checkout()).orElseThrow();
        assertThat(benefit.getVoucherState()).isEqualTo(ComponentState.RELEASED);
        assertThat(benefit.getPointsState()).isEqualTo(ComponentState.RELEASED);
        assertThat(benefit.getEarnState()).isEqualTo(EarnState.INELIGIBLE);
        assertThat(wallets.findById(order.member()).orElseThrow().getHeldPoints()).isZero();
        assertThat(wallets.findById(order.member()).orElseThrow().getBalancePoints()).isEqualTo(BigInteger.valueOf(500));
        assertThat(cart.getCart(order.member()).lines()).singleElement().satisfies(line -> assertThat(line.quantity()).isEqualTo(1));
        BigInteger held = transaction.execute(status -> guard.readSnapshots(List.of(order.variant()), Instant.now())
            .get(order.variant()).heldQuantity());
        assertThat(held).isEqualTo(BigInteger.ZERO);
    }

    private record ExpiredOrder(long member, long variant, String checkout) { }

    @Test
    void startedExpiryJobReleasesHeldVoucherAndPointsAfterVerifiedFailure() {
        var order = expiredVoucherOrder();
        var checkout = checkouts.findById(order.checkout()).orElseThrow();
        long amount = checkout.getPayableAmount().longValueExact();
        String reference = "RETAIL-" + order.checkout();
        transaction.executeWithoutResult(status -> checkouts.lockOwned(order.checkout(), order.member()).orElseThrow().beginPayment());
        paymentOwners.register(reference, order.checkout(), edu.fpt.sep490_g22.ppswbs_backend.features.paymentintegration.facade.PaymentOwnerKind.RETAIL, amount, "VND");
        var failure = signedRetailCallback(reference, Long.toString(amount * 100), randomProviderTransaction());
        failure.remove("vnp_SecureHash");
        failure.put("vnp_ResponseCode", "24");
        failure.put("vnp_TransactionStatus", "02");
        failure.put("vnp_SecureHash", paymentChecksum.sign(failure));
        assertThat(paymentIngress.receive(failure).message()).isEqualTo("OK");

        var source = mock(RetailVariantHoldRepository.class);
        var candidate = mock(RetailVariantHoldRepository.ExpiryCandidate.class);
        when(candidate.getMemberId()).thenReturn(order.member());
        when(candidate.getCheckoutId()).thenReturn(order.checkout());
        when(source.findStartedExpiryCandidates(any(), any(), any(), any())).thenReturn(List.of(candidate));
        var merchant = mock(edu.fpt.sep490_g22.ppswbs_backend.common.payment.VnpayMerchantOperationsPort.class);
        var reconciliation = new edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailQueryReconciliationService(
            paymentOwners, paymentOutcomes, merchant, checkouts, holdRepository, paymentReconciliation,
            confirmedExpiry, paymentEvidence, transactionManager, "127.0.0.1", true);
        var job = new edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailConfirmedUnpaidExpiryJob(source, reconciliation);
        job.process();
        job.process();
        assertThat(checkouts.findById(order.checkout()).orElseThrow().getPaymentState()).isEqualTo(PaymentState.EXPIRED);
        assertReleasedOnce(order);
        org.mockito.Mockito.verifyNoInteractions(merchant);
    }

    @Test
    void expiredUnstartedCheckoutReleasesRealBenefitsAndCannotStartPayment() throws Exception {
        long product = fixture.publishedProduct(CatalogueTestSupport.STAFF, CatalogueTestSupport.MANAGER);
        long variant = variants.findByProductIdOrderByRingSizeAsc(product).getFirst().getId();
        String random = UUID.randomUUID().toString();
        String code = "EX" + random.replace("-", "").substring(0, 10).toUpperCase();
        long member = accounts.saveAndFlush(Account.builder().firebaseUid("fe08-expiry-" + random)
            .loginEmail("fe08-expiry-" + random + "@example.test").build()).getId();
        Instant now = Instant.now().truncatedTo(ChronoUnit.MICROS);
        transaction.executeWithoutResult(status -> {
            var program = programs.saveAndFlush(PromotionProgram.voucher(TargetScope.PRODUCT, code, code, 10, 2, now, 1L));
            var revision = revisions.saveAndFlush(PromotionRevision.create(program.getId(), 1, ProgramKind.VOUCHER,
                "Expiry", now.minus(1, ChronoUnit.DAYS), now.plus(1, ChronoUnit.DAYS),
                DiscountTerms.percent(BigDecimal.TEN, BigInteger.valueOf(50_000), BigInteger.ZERO), true, now, 1L));
            targets.save(PromotionTarget.create(revision.getId(), TargetScope.PRODUCT, TargetDimension.PRODUCT, Long.toString(product)));
            program.pointToRevision(revision.getId());
            var wallet = LoyaltyWallet.open(member);
            wallet.earn(BigInteger.valueOf(500));
            wallets.saveAndFlush(wallet);
        });
        cart.addLine(member, new CartDtos.AddCartLineRequest(variant, branch(), 1));
        var selection = new CheckoutDtos.BenefitSelection("VOUCHER", code, "100");
        var choices = List.of(new CheckoutDtos.BranchOrderCheckoutInput(branch(), "PICKUP", null));
        var preview = quotePreview.preview(member, new CheckoutDtos.BenefitPreviewRequest(selection, choices));
        var accepted = acceptance.accept(member, "expiry-" + random,
            new CheckoutDtos.CreateGroupedCheckoutRequest(choices, preview.previewId(), selection, true));
        assertThat(expiry.expire(member, accepted.id())).isFalse();
        jdbc.update("update retail_variant_holds set expires_at = ? where grouped_checkout_id = ?",
            java.sql.Timestamp.valueOf("2020-01-01 00:00:00"), accepted.id());
        assertThat(holdRepository.findUnstartedExpiryCandidates(RetailVariantHoldStatus.HELD, PaymentState.ACCEPTED_UNPAID,
            Instant.now(), PageRequest.of(0, 1000))).extracting(RetailVariantHoldRepository.ExpiryCandidate::getCheckoutId)
            .contains(accepted.id());
        var start = new CountDownLatch(1);
        try (var executor = Executors.newFixedThreadPool(3)) {
            var first = executor.submit(() -> { start.await(); return expiry.expire(member, accepted.id()); });
            var second = executor.submit(() -> { start.await(); return expiry.expire(member, accepted.id()); });
            var payment = executor.submit(() -> {
                start.await();
                try { paymentService.initiate(member, accepted.id()); return false; }
                catch (RetailConflictException expected) { return true; }
            });
            start.countDown();
            assertThat(List.of(first.get(30, TimeUnit.SECONDS), second.get(30, TimeUnit.SECONDS)))
                .containsExactlyInAnyOrder(true, false);
            assertThat(payment.get(30, TimeUnit.SECONDS)).isTrue();
        }
        assertThat(expiry.expire(member, accepted.id())).isFalse();
        assertThat(checkouts.findById(accepted.id()).orElseThrow().getPaymentState().name()).isEqualTo("EXPIRED");
        var released = benefits.findBySourceKindAndSourceRef(SourceKind.RETAIL, accepted.id()).orElseThrow();
        assertThat(released.getVoucherState()).isEqualTo(ComponentState.RELEASED);
        assertThat(released.getPointsState()).isEqualTo(ComponentState.RELEASED);
        assertThat(released.getEarnState()).isEqualTo(EarnState.INELIGIBLE);
        assertThat(wallets.findById(member).orElseThrow().getHeldPoints()).isZero();
        assertThat(cart.getCart(member).lines()).singleElement().satisfies(line -> assertThat(line.quantity()).isEqualTo(1));
        BigInteger heldAfterExpiry = transaction.execute(status -> guard.readSnapshots(List.of(variant), Instant.now()).get(variant).heldQuantity());
        assertThat(heldAfterExpiry).isEqualTo(BigInteger.ZERO);
    }

    @Test
    void expiredCheckoutWithInitiatedPaymentIsNotReleased() {
        long product = fixture.publishedProduct(CatalogueTestSupport.STAFF, CatalogueTestSupport.MANAGER);
        long variant = variants.findByProductIdOrderByRingSizeAsc(product).getFirst().getId();
        String random = UUID.randomUUID().toString();
        long member = accounts.saveAndFlush(Account.builder().firebaseUid("fe08-expiry-pending-" + random)
            .loginEmail("fe08-expiry-pending-" + random + "@example.test").build()).getId();
        cart.addLine(member, new CartDtos.AddCartLineRequest(variant, branch(), 1));
        var selection = new CheckoutDtos.BenefitSelection("NONE", null, "0");
        var choices = List.of(new CheckoutDtos.BranchOrderCheckoutInput(branch(), "PICKUP", null));
        var preview = quotePreview.preview(member, new CheckoutDtos.BenefitPreviewRequest(selection, choices));
        var accepted = acceptance.accept(member, "pending-" + random,
            new CheckoutDtos.CreateGroupedCheckoutRequest(choices, preview.previewId(), selection, true));
        transaction.executeWithoutResult(status -> checkouts.lockOwned(accepted.id(), member).orElseThrow().beginPayment());
        jdbc.update("update retail_variant_holds set expires_at = ? where grouped_checkout_id = ?",
            java.sql.Timestamp.valueOf("2020-01-01 00:00:00"), accepted.id());
        assertThat(holdRepository.findUnstartedExpiryCandidates(RetailVariantHoldStatus.HELD, PaymentState.ACCEPTED_UNPAID,
            Instant.now(), PageRequest.of(0, 1000))).extracting(RetailVariantHoldRepository.ExpiryCandidate::getCheckoutId)
            .doesNotContain(accepted.id());
        assertThat(expiry.expire(member, accepted.id())).isFalse();
        assertThat(checkouts.findById(accepted.id()).orElseThrow().getPaymentState().name()).isEqualTo("PAYMENT_INITIATED");
        BigInteger heldWhilePending = transaction.execute(status -> guard.readSnapshots(List.of(variant), Instant.now()).get(variant).heldQuantity());
        assertThat(heldWhilePending).isEqualTo(BigInteger.ONE);
        assertThat(cart.getCart(member).lines()).isEmpty();
    }

    @Test
    void testCheckoutEndpointUsesRealAcceptanceAndReplaysSameRequest() throws Exception {
        long product = fixture.publishedProduct(CatalogueTestSupport.STAFF, CatalogueTestSupport.MANAGER);
        long variant = variants.findByProductIdOrderByRingSizeAsc(product).getFirst().getId();
        String random = UUID.randomUUID().toString();
        long member = accounts.saveAndFlush(Account.builder().firebaseUid("fe08-http-" + random)
            .loginEmail("fe08-http-" + random + "@example.test").build()).getId();
        cart.addLine(member, new CartDtos.AddCartLineRequest(variant, branch(), 1));
        var selection = new CheckoutDtos.BenefitSelection("NONE", null, "0");
        var choices = List.of(new CheckoutDtos.BranchOrderCheckoutInput(branch(), "PICKUP", null));
        var preview = quotePreview.preview(member, new CheckoutDtos.BenefitPreviewRequest(selection, choices));
        var actor = mock(RetailActorResolver.class);
        when(actor.requireVerifiedMember(any(HttpServletRequest.class))).thenReturn(new RetailMemberActor(member));
        @SuppressWarnings("unchecked") ObjectProvider<RetailCheckoutAcceptanceService> acceptanceProvider = mock(ObjectProvider.class);
        when(acceptanceProvider.getIfAvailable()).thenReturn(acceptance);
        @SuppressWarnings("unchecked") ObjectProvider<RetailCheckoutQuotePreviewService> previewProvider = mock(ObjectProvider.class);
        var controller = new CheckoutController(actor, mock(RetailCheckoutService.class), mock(RetailPaymentService.class), previewProvider, acceptanceProvider);
        org.springframework.test.util.ReflectionTestUtils.setField(controller, "testAcceptanceEnabled", true);
        var mvc = MockMvcBuilders.standaloneSetup(controller).setControllerAdvice(new RetailExceptionHandler()).build();
        String body = "{\"branchOrders\":[{\"locationId\":" + branch() + ",\"method\":\"PICKUP\"}],\"benefitPreviewId\":\""
            + preview.previewId() + "\",\"benefitSelection\":{\"choice\":\"NONE\",\"requestedPoints\":\"0\"},\"benefitTermsAccepted\":true}";
        String key = "http-" + random;
        String first = mvc.perform(post("/api/v1/ready-ring-orders").header("Idempotency-Key", key)
            .contentType(MediaType.APPLICATION_JSON).accept(MediaType.APPLICATION_JSON).content(body)).andExpect(status().isCreated())
            .andExpect(jsonPath("$.paymentState").value("ACCEPTED_UNPAID")).andReturn().getResponse().getContentAsString();
        String second = mvc.perform(post("/api/v1/ready-ring-orders").header("Idempotency-Key", key)
            .contentType(MediaType.APPLICATION_JSON).accept(MediaType.APPLICATION_JSON).content(body)).andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        assertThat(second).isEqualTo(first);
        assertThat(checkouts.findByMemberAccountIdAndIdempotencyKey(member, key)).isPresent();
    }

    @Test
    void previewApiReturnsRealLoyaltyReasonsAndOnlyIssuesValidQuotes() throws Exception {
        CatalogueTestSupport.requireMySql84(dataSource);
        long product = fixture.publishedProduct(CatalogueTestSupport.STAFF, CatalogueTestSupport.MANAGER);
        long variant = variants.findByProductIdOrderByRingSizeAsc(product).getFirst().getId();
        String random = UUID.randomUUID().toString();
        long member = accounts.saveAndFlush(Account.builder().firebaseUid("fe08-reasons-" + random)
            .loginEmail("fe08-reasons-" + random + "@example.test").build()).getId();
        cart.addLine(member, new CartDtos.AddCartLineRequest(variant, branch(), 1));
        var actor = mock(RetailActorResolver.class);
        when(actor.requireActiveMember(any(HttpServletRequest.class))).thenReturn(new RetailMemberActor(member));
        @SuppressWarnings("unchecked") ObjectProvider<RetailCheckoutQuotePreviewService> provider = mock(ObjectProvider.class);
        when(provider.getIfAvailable()).thenReturn(quotePreview);
        var mvc = MockMvcBuilders.standaloneSetup(new CheckoutController(actor, mock(RetailCheckoutService.class),
            mock(RetailPaymentService.class), provider, mock(ObjectProvider.class))).setControllerAdvice(new RetailExceptionHandler()).build();
        String route = "/api/v1/ready-ring-benefit-previews";
        String branch = ",\"branchOrders\":[{\"locationId\":" + branch() + ",\"method\":\"PICKUP\"}]}";
        String missingCode = "MISSING" + random.replace("-", "");
        int before = jdbc.queryForObject("select count(*) from retail_checkout_quotes where member_account_id = ?", Integer.class, member);

        mvc.perform(post(route).contentType(MediaType.APPLICATION_JSON).accept(MediaType.APPLICATION_JSON)
                .content("{\"selection\":{\"choice\":\"VOUCHER\",\"voucherCode\":\"" + missingCode
                    + "\",\"requestedPoints\":\"0\"}" + branch))
            .andExpect(status().isOk()).andExpect(jsonPath("$.eligible").value(false))
            .andExpect(jsonPath("$.previewId").doesNotExist())
            .andExpect(jsonPath("$.reasons[0]").value("The voucher code was not found."));
        mvc.perform(post(route).contentType(MediaType.APPLICATION_JSON).accept(MediaType.APPLICATION_JSON)
                .content("{\"selection\":{\"choice\":\"NONE\",\"requestedPoints\":\"999999\"}" + branch))
            .andExpect(status().isOk()).andExpect(jsonPath("$.eligible").value(false))
            .andExpect(jsonPath("$.previewId").doesNotExist())
            .andExpect(jsonPath("$.reasons[0]").isNotEmpty());
        assertThat(jdbc.queryForObject("select count(*) from retail_checkout_quotes where member_account_id = ?", Integer.class, member)).isEqualTo(before);

        mvc.perform(post(route).contentType(MediaType.APPLICATION_JSON).accept(MediaType.APPLICATION_JSON)
                .content("{\"selection\":{\"choice\":\"AUTO\",\"requestedPoints\":\"0\"}" + branch))
            .andExpect(status().isOk()).andExpect(jsonPath("$.eligible").value(true))
            .andExpect(jsonPath("$.previewId").isNotEmpty());
        assertThat(jdbc.queryForObject("select count(*) from retail_checkout_quotes where member_account_id = ?", Integer.class, member)).isEqualTo(before + 1);
    }

    @Test
    void pickupRequiresPaidOrderAndAssignedStaffAndRecordsEachMilestoneOnce() throws Exception {
        long product = fixture.publishedProduct(CatalogueTestSupport.STAFF, CatalogueTestSupport.MANAGER);
        long variant = variants.findByProductIdOrderByRingSizeAsc(product).getFirst().getId();
        String random = UUID.randomUUID().toString();
        long member = accounts.saveAndFlush(Account.builder().firebaseUid("fe08-pickup-member-" + random)
            .loginEmail("fe08-pickup-member-" + random + "@example.test").build()).getId();
        long staffId = accounts.saveAndFlush(Account.builder().firebaseUid("fe08-pickup-staff-" + random)
            .loginEmail("fe08-pickup-staff-" + random + "@example.test").build()).getId();
        var staff = new CurrentAccountActor(staffId, ActorRole.STAFF, ActorStatus.ACTIVE, true, List.of(branch()));
        var otherBranch = new CurrentAccountActor(staffId, ActorRole.STAFF, ActorStatus.ACTIVE, true, List.of(2L));
        var suspended = new CurrentAccountActor(staffId, ActorRole.STAFF, ActorStatus.SUSPENDED, true, List.of(branch()));
        var customer = new CurrentAccountActor(member, ActorRole.MEMBER, ActorStatus.ACTIVE, true, List.of(branch()));
        cart.addLine(member, new CartDtos.AddCartLineRequest(variant, branch(), 1));
        var selection = new CheckoutDtos.BenefitSelection("NONE", null, "0");
        var choices = List.of(new CheckoutDtos.BranchOrderCheckoutInput(branch(), "PICKUP", null));
        var preview = quotePreview.preview(member, new CheckoutDtos.BenefitPreviewRequest(selection, choices));
        var accepted = acceptance.accept(member, "pickup-" + random,
            new CheckoutDtos.CreateGroupedCheckoutRequest(choices, preview.previewId(), selection, true));
        String orderId = accepted.branchOrders().getFirst().id();
        assertThatThrownBy(() -> pickupOperations.prepare(staff, orderId)).isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> pickupOperations.prepare(otherBranch, orderId)).isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> pickupOperations.prepare(suspended, orderId)).isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> pickupOperations.prepare(customer, orderId)).isInstanceOf(ResponseStatusException.class);
        transaction.executeWithoutResult(status -> checkouts.lockOwned(accepted.id(), member).orElseThrow().markPaid());
        assertThatThrownBy(() -> pickupOperations.handOver(staff, orderId)).isInstanceOf(ResponseStatusException.class);
        var start = new CountDownLatch(1);
        PickupOperationsService.Result prepared;
        PickupOperationsService.Result repeated;
        try (var executor = Executors.newFixedThreadPool(2)) {
            var first = executor.submit(() -> { start.await(); return pickupOperations.prepare(staff, orderId); });
            var second = executor.submit(() -> { start.await(); return pickupOperations.prepare(staff, orderId); });
            start.countDown();
            prepared = first.get(30, TimeUnit.SECONDS);
            repeated = second.get(30, TimeUnit.SECONDS);
        }
        assertThat(prepared.fulfilmentState()).isEqualTo("READY_FOR_PICKUP");
        assertThat(repeated.recordedAt()).isEqualTo(prepared.recordedAt());
        assertThat(orderQueries.find(member, orderId).fulfilmentState()).isEqualTo("READY_FOR_PICKUP");
        var handedOver = pickupOperations.handOver(staff, orderId);
        assertThat(handedOver.fulfilmentState()).isEqualTo("PICKED_UP");
        assertThat(pickupOperations.handOver(staff, orderId).recordedAt()).isEqualTo(handedOver.recordedAt());
        assertThat(orderQueries.find(member, orderId).fulfilmentState()).isEqualTo("PICKED_UP");
        assertThat(jdbc.queryForObject("select count(*) from retail_pickup_evidence where retail_order_id = ?", Integer.class, orderId)).isEqualTo(2);
    }

    @Test
    void orderHistoryReturnsOnlyOwnersSavedItemsAndAmounts() {
        long product = fixture.publishedProduct(CatalogueTestSupport.STAFF, CatalogueTestSupport.MANAGER);
        long variant = variants.findByProductIdOrderByRingSizeAsc(product).getFirst().getId();
        String random = UUID.randomUUID().toString();
        long member = accounts.saveAndFlush(Account.builder().firebaseUid("fe08-history-" + random)
            .loginEmail("fe08-history-" + random + "@example.test").build()).getId();
        long other = accounts.saveAndFlush(Account.builder().firebaseUid("fe08-history-other-" + random)
            .loginEmail("fe08-history-other-" + random + "@example.test").build()).getId();
        cart.addLine(member, new CartDtos.AddCartLineRequest(variant, branch(), 2));
        var selection = new CheckoutDtos.BenefitSelection("NONE", null, "0");
        var choices = List.of(new CheckoutDtos.BranchOrderCheckoutInput(branch(), "PICKUP", null));
        var preview = quotePreview.preview(member, new CheckoutDtos.BenefitPreviewRequest(selection, choices));
        var accepted = acceptance.accept(member, "history-" + random,
            new CheckoutDtos.CreateGroupedCheckoutRequest(choices, preview.previewId(), selection, true));
        String orderId = accepted.branchOrders().getFirst().id();
        jdbc.update("update catalogue_products set name = ? where id = ?", "New catalogue name", product);
        assertThat(orderQueries.list(member)).singleElement().satisfies(order -> {
            assertThat(order.id()).isEqualTo(orderId);
            assertThat(order.fulfilmentState()).isNull();
            assertThat(order.items()).singleElement().satisfies(item -> {
                assertThat(item.variantId()).isEqualTo(variant);
                assertThat(item.productName()).isEqualTo("New catalogue name");
                assertThat(item.size()).isEqualTo(5);
                assertThat(item.quantity()).isEqualTo(2);
                assertThat(item.unitPrice()).isEqualTo("150000");
                assertThat(item.lineTotal()).isEqualTo("300000");
            });
        });
        assertThat(orderQueries.find(member, orderId).payableAmount()).isEqualTo("300000");
        assertThat(orderQueries.list(other)).isEmpty();
        assertThatThrownBy(() -> orderQueries.find(other, orderId)).isInstanceOf(RetailNotFoundException.class);
        assertThatThrownBy(() -> orderQueries.find(member, UUID.randomUUID().toString())).isInstanceOf(RetailNotFoundException.class);
    }

    @Test
    void simulatedVerifiedPaymentSettlesOnceAndRejectsConflictingEvidence() throws Exception {
        long product = fixture.publishedProduct(CatalogueTestSupport.STAFF, CatalogueTestSupport.MANAGER);
        long variant = variants.findByProductIdOrderByRingSizeAsc(product).getFirst().getId();
        String random = UUID.randomUUID().toString();
        long member = accounts.saveAndFlush(Account.builder().firebaseUid("fe08-paid-" + random)
            .loginEmail("fe08-paid-" + random + "@example.test").build()).getId();
        String code = "PA" + random.replace("-", "").substring(0, 10).toUpperCase();
        Instant now = Instant.now().truncatedTo(ChronoUnit.MICROS);
        transaction.executeWithoutResult(status -> {
            var program = programs.saveAndFlush(PromotionProgram.voucher(TargetScope.PRODUCT, code, code, 10, 2, now, 1L));
            var revision = revisions.saveAndFlush(PromotionRevision.create(program.getId(), 1, ProgramKind.VOUCHER,
                "FE08 payment", now.minus(1, ChronoUnit.DAYS), now.plus(1, ChronoUnit.DAYS),
                DiscountTerms.percent(BigDecimal.TEN, BigInteger.valueOf(50_000), BigInteger.ZERO), true, now, 1L));
            targets.save(PromotionTarget.create(revision.getId(), TargetScope.PRODUCT, TargetDimension.PRODUCT, Long.toString(product)));
            program.pointToRevision(revision.getId());
            var wallet = LoyaltyWallet.open(member);
            wallet.earn(BigInteger.valueOf(500));
            wallets.saveAndFlush(wallet);
        });
        cart.addLine(member, new CartDtos.AddCartLineRequest(variant, branch(), 1));
        var selection = new CheckoutDtos.BenefitSelection("VOUCHER", code, "100");
        var choices = List.of(new CheckoutDtos.BranchOrderCheckoutInput(branch(), "PICKUP", null));
        var preview = quotePreview.preview(member, new CheckoutDtos.BenefitPreviewRequest(selection, choices));
        BigDecimal payable = new BigDecimal(preview.payableAmount());
        var accepted = acceptance.accept(member, "paid-" + random,
            new CheckoutDtos.CreateGroupedCheckoutRequest(choices, preview.previewId(), selection, true));
        transaction.executeWithoutResult(status -> checkouts.lockOwned(accepted.id(), member).orElseThrow().beginPayment());
        assertThatThrownBy(() -> simulatedPayments.simulateVerifiedPayment(member, accepted.id(), BigDecimal.ONE, "VND", "proof-" + random))
            .isInstanceOf(RetailConflictException.class);
        assertThatThrownBy(() -> simulatedPayments.simulateVerifiedPayment(member, accepted.id(), payable, "USD", "proof-" + random))
            .isInstanceOf(RetailConflictException.class);
        var start = new CountDownLatch(1);
        CheckoutDtos.GroupedCheckoutView paid;
        CheckoutDtos.GroupedCheckoutView replay;
        try (var executor = Executors.newFixedThreadPool(2)) {
            var one = executor.submit(() -> { start.await(); return simulatedPayments.simulateVerifiedPayment(member, accepted.id(), payable, "VND", "proof-" + random); });
            var two = executor.submit(() -> { start.await(); return simulatedPayments.simulateVerifiedPayment(member, accepted.id(), payable, "VND", "proof-" + random); });
            start.countDown();
            paid = one.get(30, TimeUnit.SECONDS);
            replay = two.get(30, TimeUnit.SECONDS);
        }
        assertThat(paid.paymentState()).isEqualTo("PAID");
        assertThat(replay).isEqualTo(paid);
        assertThatThrownBy(() -> simulatedPayments.simulateVerifiedPayment(member, accepted.id(), payable, "VND", "other-proof"))
            .isInstanceOf(RetailConflictException.class);
        assertThatThrownBy(() -> cancellation.cancel(member, accepted.id())).isInstanceOf(RetailConflictException.class);
        assertThat(variants.findById(variant).orElseThrow().getRemainingUnsold()).isEqualTo(BigInteger.valueOf(2));
        BigInteger held = transaction.execute(status -> guard.readSnapshots(List.of(variant), Instant.now()).get(variant).heldQuantity());
        assertThat(held).isZero();
        var benefit = benefits.findBySourceKindAndSourceRef(SourceKind.RETAIL, accepted.id()).orElseThrow();
        assertThat(benefit.getEarnState()).as("earned per branch order when handed over (T109)").isEqualTo(EarnState.PENDING);
        assertThat(benefit.getVoucherState()).isEqualTo(ComponentState.CONSUMED);
        assertThat(benefit.getPointsState()).isEqualTo(ComponentState.CONSUMED);
        assertThat(wallets.findById(member).orElseThrow().getHeldPoints()).isZero();
    }

    @Test
    void simulatedLatePaymentDoesNotSettleOrReleaseTheHold() {
        long product = fixture.publishedProduct(CatalogueTestSupport.STAFF, CatalogueTestSupport.MANAGER);
        long variant = variants.findByProductIdOrderByRingSizeAsc(product).getFirst().getId();
        String random = UUID.randomUUID().toString();
        long member = accounts.saveAndFlush(Account.builder().firebaseUid("fe08-late-" + random)
            .loginEmail("fe08-late-" + random + "@example.test").build()).getId();
        cart.addLine(member, new CartDtos.AddCartLineRequest(variant, branch(), 1));
        var selection = new CheckoutDtos.BenefitSelection("NONE", null, "0");
        var choices = List.of(new CheckoutDtos.BranchOrderCheckoutInput(branch(), "PICKUP", null));
        var preview = quotePreview.preview(member, new CheckoutDtos.BenefitPreviewRequest(selection, choices));
        var accepted = acceptance.accept(member, "late-" + random,
            new CheckoutDtos.CreateGroupedCheckoutRequest(choices, preview.previewId(), selection, true));
        transaction.executeWithoutResult(status -> checkouts.lockOwned(accepted.id(), member).orElseThrow().beginPayment());
        jdbc.update("update retail_variant_holds set expires_at = ? where grouped_checkout_id = ?",
            java.sql.Timestamp.valueOf("2020-01-01 00:00:00"), accepted.id());
        assertThatThrownBy(() -> simulatedPayments.simulateVerifiedPayment(member, accepted.id(), BigDecimal.valueOf(150_000), "VND", "late-" + random))
            .isInstanceOf(RetailConflictException.class);
        assertThat(checkouts.findById(accepted.id()).orElseThrow().getPaymentState().name()).isEqualTo("PAYMENT_INITIATED");
        assertThat(variants.findById(variant).orElseThrow().getRemainingUnsold()).isEqualTo(BigInteger.valueOf(3));
        BigInteger held = transaction.execute(status -> guard.readSnapshots(List.of(variant), Instant.now()).get(variant).heldQuantity());
        assertThat(held).isEqualTo(BigInteger.ONE);
    }

    @Test
    void zeroTotalCheckoutSettlesBenefitAndStockExactlyOnce() {
        long product = fixture.publishedProduct(CatalogueTestSupport.STAFF, CatalogueTestSupport.MANAGER);
        long variant = variants.findByProductIdOrderByRingSizeAsc(product).getFirst().getId();
        String random = UUID.randomUUID().toString();
        String code = "ZT" + random.replace("-", "").substring(0, 10).toUpperCase();
        long member = accounts.saveAndFlush(Account.builder().firebaseUid("fe08-zero-" + random)
            .loginEmail("fe08-zero-" + random + "@example.test").build()).getId();
        Instant now = Instant.now().truncatedTo(ChronoUnit.MICROS);
        transaction.executeWithoutResult(status -> {
            var program = programs.saveAndFlush(PromotionProgram.voucher(TargetScope.PRODUCT, code, code, 10, 2, now, 1L));
            var revision = revisions.saveAndFlush(PromotionRevision.create(program.getId(), 1, ProgramKind.VOUCHER,
                "FE08 zero", now.minus(1, ChronoUnit.DAYS), now.plus(1, ChronoUnit.DAYS),
                DiscountTerms.percent(BigDecimal.valueOf(100), BigInteger.valueOf(150_000), BigInteger.ZERO), false, now, 1L));
            targets.save(PromotionTarget.create(revision.getId(), TargetScope.PRODUCT, TargetDimension.PRODUCT, Long.toString(product)));
            program.pointToRevision(revision.getId());
        });
        cart.addLine(member, new CartDtos.AddCartLineRequest(variant, branch(), 1));
        var selection = new CheckoutDtos.BenefitSelection("VOUCHER", code, "0");
        var choices = List.of(new CheckoutDtos.BranchOrderCheckoutInput(branch(), "PICKUP", null));
        var preview = quotePreview.preview(member, new CheckoutDtos.BenefitPreviewRequest(selection, choices));
        assertThat(preview.payableAmount()).isEqualTo("0");
        var command = new CheckoutDtos.CreateGroupedCheckoutRequest(choices, preview.previewId(), selection, true);
        var first = acceptance.accept(member, "zero-" + random, command);
        assertThat(acceptance.accept(member, "zero-" + random, command).id()).isEqualTo(first.id());
        assertThat(first.paymentState()).isEqualTo("PAID");
        var benefit = benefits.findBySourceKindAndSourceRef(SourceKind.RETAIL, first.id()).orElseThrow();
        assertThat(benefit.getVoucherState()).isEqualTo(ComponentState.CONSUMED);
        assertThat(variants.findById(variant).orElseThrow().getRemainingUnsold()).isEqualTo(BigInteger.valueOf(2));
        BigInteger held = transaction.execute(status -> guard.readSnapshots(List.of(variant), Instant.now()).get(variant).heldQuantity());
        assertThat(held).isZero();
    }

    @Test
    void realVoucherAndPointsAreHeldAndReleasedOnceWhenCheckoutIsCancelled() {
        long product = fixture.publishedProduct(CatalogueTestSupport.STAFF, CatalogueTestSupport.MANAGER);
        long variant = variants.findByProductIdOrderByRingSizeAsc(product).getFirst().getId();
        String random = UUID.randomUUID().toString();
        String code = "RT" + random.replace("-", "").substring(0, 10).toUpperCase();
        long member = accounts.saveAndFlush(Account.builder().firebaseUid("fe08-benefits-" + random)
            .loginEmail("fe08-benefits-" + random + "@example.test").build()).getId();
        Instant now = Instant.now().truncatedTo(ChronoUnit.MICROS);
        transaction.executeWithoutResult(status -> {
            var program = programs.saveAndFlush(PromotionProgram.voucher(TargetScope.PRODUCT, code, code, 10, 2, now, 1L));
            var revision = revisions.saveAndFlush(PromotionRevision.create(program.getId(), 1, ProgramKind.VOUCHER,
                "FE08 integration", now.minus(1, ChronoUnit.DAYS), now.plus(1, ChronoUnit.DAYS),
                DiscountTerms.percent(BigDecimal.TEN, BigInteger.valueOf(50_000), BigInteger.ZERO), true, now, 1L));
            targets.save(PromotionTarget.create(revision.getId(), TargetScope.PRODUCT, TargetDimension.PRODUCT, Long.toString(product)));
            program.pointToRevision(revision.getId());
            var wallet = LoyaltyWallet.open(member);
            wallet.earn(BigInteger.valueOf(500));
            wallets.saveAndFlush(wallet);
        });
        cart.addLine(member, new CartDtos.AddCartLineRequest(variant, branch(), 1));
        var selection = new CheckoutDtos.BenefitSelection("VOUCHER", code, "100");
        var choices = List.of(new CheckoutDtos.BranchOrderCheckoutInput(branch(), "PICKUP", null));
        var preview = quotePreview.preview(member, new CheckoutDtos.BenefitPreviewRequest(selection, choices));
        var accepted = acceptance.accept(member, "benefits-" + random,
            new CheckoutDtos.CreateGroupedCheckoutRequest(choices, preview.previewId(), selection, true));
        var reserved = benefits.findBySourceKindAndSourceRef(SourceKind.RETAIL, accepted.id()).orElseThrow();
        assertThat(reserved.getVoucherState()).isEqualTo(ComponentState.HELD);
        assertThat(reserved.getPointsState()).isEqualTo(ComponentState.HELD);
        assertThat(wallets.findById(member).orElseThrow().getHeldPoints()).isEqualTo(BigInteger.valueOf(100));

        var first = cancellation.cancel(member, accepted.id());
        assertThat(cancellation.cancel(member, accepted.id())).isEqualTo(first);
        var released = benefits.findBySourceKindAndSourceRef(SourceKind.RETAIL, accepted.id()).orElseThrow();
        assertThat(released.getVoucherState()).isEqualTo(ComponentState.RELEASED);
        assertThat(released.getPointsState()).isEqualTo(ComponentState.RELEASED);
        assertThat(released.getEarnState()).isEqualTo(EarnState.INELIGIBLE);
        assertThat(wallets.findById(member).orElseThrow().getHeldPoints()).isZero();
        assertThat(wallets.findById(member).orElseThrow().getBalancePoints()).isEqualTo(BigInteger.valueOf(500));
    }

    @Test
    void cancellationReleasesRealHoldAndBenefitsAndReplaysWithoutRestoringTwice() throws Exception {
        long product = fixture.publishedProduct(CatalogueTestSupport.STAFF, CatalogueTestSupport.MANAGER);
        long variant = variants.findByProductIdOrderByRingSizeAsc(product).getFirst().getId();
        String random = UUID.randomUUID().toString();
        long member = accounts.saveAndFlush(Account.builder().firebaseUid("fe08-cancel-" + random)
            .loginEmail("fe08-cancel-" + random + "@example.test").build()).getId();
        cart.addLine(member, new CartDtos.AddCartLineRequest(variant, branch(), 1));
        var selection = new CheckoutDtos.BenefitSelection("NONE", null, "0");
        var choices = List.of(new CheckoutDtos.BranchOrderCheckoutInput(branch(), "PICKUP", null));
        var preview = quotePreview.preview(member, new CheckoutDtos.BenefitPreviewRequest(selection, choices));
        var accepted = acceptance.accept(member, "cancel-accept-" + random,
            new CheckoutDtos.CreateGroupedCheckoutRequest(choices, preview.previewId(), selection, true));

        var start = new CountDownLatch(1);
        CheckoutDtos.CancellationView first;
        CheckoutDtos.CancellationView replay;
        try (var executor = Executors.newFixedThreadPool(2)) {
            var one = executor.submit(() -> { start.await(); return cancellation.cancel(member, accepted.id()); });
            var two = executor.submit(() -> { start.await(); return cancellation.cancel(member, accepted.id()); });
            start.countDown();
            first = one.get(30, TimeUnit.SECONDS);
            replay = two.get(30, TimeUnit.SECONDS);
        }
        assertThat(first.checkout().paymentState()).isEqualTo("CANCELLED");
        assertThat(first.unrestoredQuantity()).isZero();
        assertThat(replay).isEqualTo(first);
        assertThat(cart.getCart(member).lines()).singleElement().satisfies(line -> assertThat(line.quantity()).isEqualTo(1));
        BigInteger remainingHold = transaction.execute(status -> guard.readSnapshots(List.of(variant), Instant.now())
            .get(variant).heldQuantity());
        assertThat(remainingHold).isEqualTo(BigInteger.ZERO);
    }

    /**
     * Spec 008, Session 2026-11-18: "Hủy đơn" still works after the Member opened VNPay without paying. It releases the
     * hold and returns the products to the cart; a payment that arrives afterwards goes to Manager reconciliation.
     */
    @Test
    void cancellationAfterOpeningVnpayReleasesHoldAndRestoresCart() {
        long product = fixture.publishedProduct(CatalogueTestSupport.STAFF, CatalogueTestSupport.MANAGER);
        long variant = variants.findByProductIdOrderByRingSizeAsc(product).getFirst().getId();
        String random = UUID.randomUUID().toString();
        long member = accounts.saveAndFlush(Account.builder().firebaseUid("fe08-started-" + random)
            .loginEmail("fe08-started-" + random + "@example.test").build()).getId();
        cart.addLine(member, new CartDtos.AddCartLineRequest(variant, branch(), 1));
        var selection = new CheckoutDtos.BenefitSelection("NONE", null, "0");
        var choices = List.of(new CheckoutDtos.BranchOrderCheckoutInput(branch(), "PICKUP", null));
        var preview = quotePreview.preview(member, new CheckoutDtos.BenefitPreviewRequest(selection, choices));
        var accepted = acceptance.accept(member, "started-" + random,
            new CheckoutDtos.CreateGroupedCheckoutRequest(choices, preview.previewId(), selection, true));
        transaction.executeWithoutResult(status -> checkouts.lockOwned(accepted.id(), member).orElseThrow().beginPayment());
        var cancelled = cancellation.cancel(member, accepted.id());
        assertThat(cancelled.checkout().paymentState()).isEqualTo("CANCELLED");
        assertThat(cancelled.unrestoredQuantity()).isZero();
        BigInteger held = transaction.execute(status -> guard.readSnapshots(List.of(variant), Instant.now()).get(variant).heldQuantity());
        assertThat(held).isEqualTo(BigInteger.ZERO);
        assertThat(cart.getCart(member).lines()).singleElement().satisfies(line -> assertThat(line.quantity()).isEqualTo(1));
    }

    @Test
    void twoMembersCannotBothAcceptTheLastStock() throws Exception {
        long product = fixture.publishedProduct(CatalogueTestSupport.STAFF, CatalogueTestSupport.MANAGER);
        long variant = variants.findByProductIdOrderByRingSizeAsc(product).getFirst().getId();
        String random = UUID.randomUUID().toString();
        long firstMember = accounts.saveAndFlush(Account.builder().firebaseUid("fe08-race1-" + random)
            .loginEmail("fe08-race1-" + random + "@example.test").build()).getId();
        long secondMember = accounts.saveAndFlush(Account.builder().firebaseUid("fe08-race2-" + random)
            .loginEmail("fe08-race2-" + random + "@example.test").build()).getId();
        cart.addLine(firstMember, new CartDtos.AddCartLineRequest(variant, branch(), 3));
        cart.addLine(secondMember, new CartDtos.AddCartLineRequest(variant, branch(), 3));
        var selection = new CheckoutDtos.BenefitSelection("NONE", null, "0");
        var choices = List.of(new CheckoutDtos.BranchOrderCheckoutInput(branch(), "PICKUP", null));
        var firstQuote = quotePreview.preview(firstMember, new CheckoutDtos.BenefitPreviewRequest(selection, choices));
        var secondQuote = quotePreview.preview(secondMember, new CheckoutDtos.BenefitPreviewRequest(selection, choices));
        var firstCommand = new CheckoutDtos.CreateGroupedCheckoutRequest(choices, firstQuote.previewId(), selection, true);
        var secondCommand = new CheckoutDtos.CreateGroupedCheckoutRequest(choices, secondQuote.previewId(), selection, true);
        CountDownLatch start = new CountDownLatch(1);
        try (var executor = Executors.newFixedThreadPool(2)) {
            var a = executor.submit(() -> attemptCheckout(firstMember, "checkout-race-a-" + random, firstCommand, start));
            var b = executor.submit(() -> attemptCheckout(secondMember, "checkout-race-b-" + random, secondCommand, start));
            start.countDown();
            assertThat(List.of(a.get(30, TimeUnit.SECONDS), b.get(30, TimeUnit.SECONDS)))
                .containsExactlyInAnyOrder(true, false);
        }
        BigInteger held = transaction.execute(status -> guard.readSnapshots(List.of(variant), Instant.now())
            .get(variant).heldQuantity());
        assertThat(held).isEqualTo(BigInteger.valueOf(3));
    }

    private boolean attemptCheckout(long member, String key, CheckoutDtos.CreateGroupedCheckoutRequest command,
                                    CountDownLatch start) throws InterruptedException {
        if (!start.await(10, TimeUnit.SECONDS)) throw new IllegalStateException("Checkout race did not start");
        try {
            acceptance.accept(member, key, command);
            return true;
        } catch (RetailConflictException exception) {
            return false;
        }
    }

    @Test
    void changedLoyaltyDigestRollsBackOrderHoldAndCartClear() {
        long product = fixture.publishedProduct(CatalogueTestSupport.STAFF, CatalogueTestSupport.MANAGER);
        long variant = variants.findByProductIdOrderByRingSizeAsc(product).getFirst().getId();
        String random = UUID.randomUUID().toString();
        long member = accounts.saveAndFlush(Account.builder().firebaseUid("fe08-rollback-" + random)
            .loginEmail("fe08-rollback-" + random + "@example.test").build()).getId();
        cart.addLine(member, new CartDtos.AddCartLineRequest(variant, branch(), 1));
        var selection = new CheckoutDtos.BenefitSelection("NONE", null, "0");
        var choices = List.of(new CheckoutDtos.BranchOrderCheckoutInput(branch(), "PICKUP", null));
        var preview = quotePreview.preview(member, new CheckoutDtos.BenefitPreviewRequest(selection, choices));
        jdbc.update("update retail_checkout_quotes set terms_digest = ? where id = ?", "changed-terms", preview.previewId());
        var command = new CheckoutDtos.CreateGroupedCheckoutRequest(choices, preview.previewId(), selection, true);

        assertThatThrownBy(() -> acceptance.accept(member, "rollback-" + random, command))
            .isInstanceOf(RetailConflictException.class);
        assertThat(checkouts.findByMemberAccountIdAndIdempotencyKey(member, "rollback-" + random)).isEmpty();
        assertThat(cart.getCart(member).lines()).hasSize(1);
        BigInteger held = transaction.execute(status -> guard.readSnapshots(List.of(variant), Instant.now())
            .get(variant).heldQuantity());
        assertThat(held).isEqualTo(BigInteger.ZERO);
        String state = transaction.execute(status -> quotes.lockOwned(preview.previewId(), member).orElseThrow().getStatus());
        assertThat(state).isEqualTo("OPEN");
    }

    @Test
    void pickupAcceptanceCreatesOneOrderAndHoldAndReplaysSameCommand() {
        long product = fixture.publishedProduct(CatalogueTestSupport.STAFF, CatalogueTestSupport.MANAGER);
        long variant = variants.findByProductIdOrderByRingSizeAsc(product).getFirst().getId();
        String random = UUID.randomUUID().toString();
        long member = accounts.saveAndFlush(Account.builder().firebaseUid("fe08-accept-" + random)
            .loginEmail("fe08-accept-" + random + "@example.test").build()).getId();
        cart.addLine(member, new CartDtos.AddCartLineRequest(variant, branch(), 1));
        var selection = new CheckoutDtos.BenefitSelection("NONE", null, "0");
        var choices = List.of(new CheckoutDtos.BranchOrderCheckoutInput(branch(), "PICKUP", null));
        var preview = quotePreview.preview(member, new CheckoutDtos.BenefitPreviewRequest(selection, choices));
        var command = new CheckoutDtos.CreateGroupedCheckoutRequest(choices, preview.previewId(), selection, true);

        var accepted = acceptance.accept(member, "accept-" + random, command);
        var replay = acceptance.accept(member, "accept-" + random, command);

        assertThat(replay.id()).isEqualTo(accepted.id());
        assertThat(accepted.branchOrders()).hasSize(1);
        assertThat(accepted.combinedPayableAmount()).isEqualTo("150000");
        assertThat(cart.getCart(member).lines()).isEmpty();
        BigInteger held = transaction.execute(status -> guard.readSnapshots(List.of(variant), Instant.now())
            .get(variant).heldQuantity());
        String quoteStatus = transaction.execute(status -> quotes.lockOwned(preview.previewId(), member).orElseThrow().getStatus());
        assertThat(held).isEqualTo(BigInteger.ONE);
        assertThat(quoteStatus).isEqualTo("ACCEPTED");
    }

    @Test
    void changedCartRejectsAcceptanceWithoutCreatingOrderOrHold() {
        long product = fixture.publishedProduct(CatalogueTestSupport.STAFF, CatalogueTestSupport.MANAGER);
        long variant = variants.findByProductIdOrderByRingSizeAsc(product).getFirst().getId();
        String random = UUID.randomUUID().toString();
        long member = accounts.saveAndFlush(Account.builder().firebaseUid("fe08-stale-" + random)
            .loginEmail("fe08-stale-" + random + "@example.test").build()).getId();
        var initial = cart.addLine(member, new CartDtos.AddCartLineRequest(variant, branch(), 1));
        var selection = new CheckoutDtos.BenefitSelection("NONE", null, "0");
        var choices = List.of(new CheckoutDtos.BranchOrderCheckoutInput(branch(), "PICKUP", null));
        var preview = quotePreview.preview(member, new CheckoutDtos.BenefitPreviewRequest(selection, choices));
        cart.updateLine(member, initial.lines().getFirst().id(), new CartDtos.UpdateCartLineRequest(2));
        var command = new CheckoutDtos.CreateGroupedCheckoutRequest(choices, preview.previewId(), selection, true);

        assertThatThrownBy(() -> acceptance.accept(member, "stale-" + random, command))
            .isInstanceOf(RetailConflictException.class);
        assertThat(checkouts.findByMemberAccountIdAndIdempotencyKey(member, "stale-" + random)).isEmpty();
        BigInteger held = transaction.execute(status -> guard.readSnapshots(List.of(variant), Instant.now())
            .get(variant).heldQuantity());
        assertThat(held).isEqualTo(BigInteger.ZERO);
    }

    @Test
    void pickupPreviewPersistsRealCatalogueAndLoyaltyFacts() {
        CatalogueTestSupport.requireMySql84(dataSource);
        long product = fixture.publishedProduct(CatalogueTestSupport.STAFF, CatalogueTestSupport.MANAGER);
        long variant = variants.findByProductIdOrderByRingSizeAsc(product).getFirst().getId();
        String random = UUID.randomUUID().toString();
        long member = accounts.saveAndFlush(Account.builder().firebaseUid("fe08-preview-" + random)
            .loginEmail("fe08-preview-" + random + "@example.test").build()).getId();
        cart.addLine(member, new CartDtos.AddCartLineRequest(variant, branch(), 1));
        var result = quotePreview.preview(member, new CheckoutDtos.BenefitPreviewRequest(
            new CheckoutDtos.BenefitSelection("NONE", null, "0"),
            List.of(new CheckoutDtos.BranchOrderCheckoutInput(branch(), "PICKUP", null))));

        assertThat(result.merchandiseSubtotal()).isEqualTo("150000");
        assertThat(result.shippingTotal()).isEqualTo("0");
        assertThat(result.payableAmount()).isEqualTo("150000");
        transaction.executeWithoutResult(status -> {
            var stored = quotes.lockOwned(result.previewId(), member).orElseThrow();
            assertThat(stored.getTermsDigest()).isNotBlank();
            assertThat(stored.getExpiresAt()).isEqualTo(stored.getCreatedAt().plusSeconds(900));
            assertThat(stored.getBranches()).singleElement().satisfies(branch ->
                assertThat(branch.getItems()).singleElement().satisfies(item ->
                    assertThat(item.getVariantId()).isEqualTo(variant)));
        });
    }

    @Test
    void persistsQuoteSnapshotsAndLocksByOwner() {
        CatalogueTestSupport.requireMySql84(dataSource);
        long product = fixture.publishedProduct(CatalogueTestSupport.STAFF, CatalogueTestSupport.MANAGER);
        long variant = variants.findByProductIdOrderByRingSizeAsc(product).getFirst().getId();
        String random = UUID.randomUUID().toString();
        long member = accounts.saveAndFlush(Account.builder().firebaseUid("fe08-quote-" + random)
            .loginEmail("fe08-quote-" + random + "@example.test").build()).getId();
        cart.addLine(member, new CartDtos.AddCartLineRequest(variant, branch(), 1));
        String quoteId = transaction.execute(status -> {
            var source = carts.findByMemberAccountId(member).orElseThrow();
            Instant now = Instant.now();
            var quote = new RetailCheckoutQuote(member, source.getId(), source.getVersion(), "NONE", null,
                BigInteger.ZERO, "test-digest", "VND", BigInteger.valueOf(150000), BigInteger.ZERO,
                BigInteger.ZERO, BigInteger.ZERO, BigInteger.valueOf(150000), now, now.plusSeconds(900));
            var branch = new RetailCheckoutQuoteBranch(quote, 1L, "PICKUP", null, BigInteger.ZERO, BigInteger.valueOf(150000));
            branch.addItem(new RetailCheckoutQuoteItem(branch, product, variant, 1, BigInteger.valueOf(150000)));
            quote.addBranch(branch);
            return quotes.saveAndFlush(quote).getId();
        });
        transaction.executeWithoutResult(status -> {
            var quote = quotes.lockOwned(quoteId, member).orElseThrow();
            assertThat(quote.getBranches()).singleElement().satisfies(branch ->
                assertThat(branch.getItems()).singleElement().satisfies(item ->
                    assertThat(item.getLineTotal()).isEqualTo(BigInteger.valueOf(150000))));
            assertThat(quotes.lockOwned(quoteId, member + 1)).isEmpty();
        });
    }

    @Test
    void concurrentGuardedReservationsCannotBothHoldTheSameStock() throws Exception {
        CatalogueTestSupport.requireMySql84(dataSource);
        long product = fixture.publishedProduct(CatalogueTestSupport.STAFF, CatalogueTestSupport.MANAGER);
        long variant = variants.findByProductIdOrderByRingSizeAsc(product).getFirst().getId();
        String id = UUID.randomUUID().toString();
        long member = accounts.saveAndFlush(Account.builder().firebaseUid("fe08-race-" + id)
            .loginEmail("fe08-race-" + id + "@example.test").build()).getId();
        String first = checkouts.saveAndFlush(new GroupedCheckout(member, "race-a-" + id, 0,
            BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO)).getId();
        String second = checkouts.saveAndFlush(new GroupedCheckout(member, "race-b-" + id, 0,
            BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO)).getId();
        CountDownLatch start = new CountDownLatch(1);
        try (var executor = Executors.newFixedThreadPool(2)) {
            var a = executor.submit(() -> tryReserveAll(variant, first, start));
            var b = executor.submit(() -> tryReserveAll(variant, second, start));
            start.countDown();
            assertThat(List.of(a.get(30, TimeUnit.SECONDS), b.get(30, TimeUnit.SECONDS)))
                .containsExactlyInAnyOrder(true, false);
        }
        BigInteger held = transaction.execute(status -> guard.readSnapshots(List.of(variant), Instant.now())
            .get(variant).heldQuantity());
        assertThat(held).isEqualTo(BigInteger.valueOf(3));
    }

    private boolean tryReserveAll(long variant, String checkoutId, CountDownLatch start) throws Exception {
        if (!start.await(10, TimeUnit.SECONDS)) throw new IllegalStateException("Race did not start");
        TransactionTemplate readCommitted = new TransactionTemplate(transactionManager);
        readCommitted.setIsolationLevel(TransactionDefinition.ISOLATION_READ_COMMITTED);
        return Boolean.TRUE.equals(readCommitted.execute(status -> sales.withLockedSaleContext(List.of(variant), context ->
            guard.withGuard(List.of(variant), context.asOf(), snapshots -> {
                BigInteger available = context.variants().getFirst().remainingUnsold()
                    .subtract(snapshots.get(variant).heldQuantity());
                if (available.compareTo(BigInteger.valueOf(3)) < 0) return false;
                holds.createHeld(checkouts.findById(checkoutId).orElseThrow(), variant, 3, Instant.now().plusSeconds(900));
                return true;
            }))));
    }

    @Test
    void cartUsesRealCatalogueAndAvailabilitySource() {
        CatalogueTestSupport.requireMySql84(dataSource);
        long product = fixture.publishedProduct(CatalogueTestSupport.STAFF, CatalogueTestSupport.MANAGER);
        long variant = variants.findByProductIdOrderByRingSizeAsc(product).getFirst().getId();
        String id = UUID.randomUUID().toString();
        long member = accounts.saveAndFlush(Account.builder().firebaseUid("fe08-" + id)
            .loginEmail("fe08-" + id + "@example.test").build()).getId();

        var line = cart.addLine(member, new CartDtos.AddCartLineRequest(variant, branch(), 2)).lines().getFirst();

        assertThat(line.indicativePrice()).isEqualTo("150000");
        assertThat(line.availableQuantity()).isEqualTo("3");
        assertThat(line.saleEligible()).isTrue();
        assertThatThrownBy(() -> cart.addLine(member, new CartDtos.AddCartLineRequest(variant, 2L, 2)))
            .isInstanceOf(RetailConflictException.class);

        var held = transaction.execute(status -> sales.withLockedSaleContext(List.of(variant), context ->
            guard.withGuard(List.of(variant), context.asOf(), snapshots -> snapshots.get(variant).heldQuantity())));
        assertThat(held).isEqualTo(BigInteger.ZERO);

        transaction.executeWithoutResult(status -> {
            var checkout = checkouts.saveAndFlush(new GroupedCheckout(member, "expired-" + id, 0,
                BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO));
            sales.withLockedSaleContext(List.of(variant), context -> guard.withGuard(List.of(variant), context.asOf(), snapshots -> {
                holds.createHeld(checkout, variant, 1, Instant.now().minusSeconds(60));
                return null;
            }));
        });
        var heldAfterDeadline = transaction.execute(status ->
            guard.readSnapshots(List.of(variant), Instant.now()).get(variant).heldQuantity());
        assertThat(heldAfterDeadline).isEqualTo(BigInteger.ONE);
    }
}
