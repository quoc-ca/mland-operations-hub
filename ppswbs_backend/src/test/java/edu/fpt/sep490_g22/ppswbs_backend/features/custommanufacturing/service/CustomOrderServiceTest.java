package edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.service;

import java.util.List;
import edu.fpt.sep490_g22.ppswbs_backend.common.notification.NotificationIntentPort;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.application.DesignReviewException;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.domain.DesignRequest;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.domain.ReviewStatus;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.infrastructure.CustomDesignReferenceSnapshotRepository;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.infrastructure.DesignRequestImageRepository;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.infrastructure.DesignRequestRepository;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.infrastructure.HumanReviewDecisionRepository;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.web.DesignReviewDtos.PaymentAttemptProjectionDto;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.web.DesignReviewDtos.QuoteProjectionDto;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.dao.CustomOrderIdempotencyRecordRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.dao.CustomOrderPaymentContextRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.dao.CustomOrderQuoteRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.dao.CustomOrderRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.dao.CustomOrderShippingQuoteRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.domain.CustomOrder;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.domain.CustomOrderPaymentContext;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.domain.CustomOrderQuote;
import edu.fpt.sep490_g22.ppswbs_backend.features.paymentintegration.config.VnpayProperties;
import edu.fpt.sep490_g22.ppswbs_backend.features.paymentintegration.facade.PaymentOwnerKind;
import edu.fpt.sep490_g22.ppswbs_backend.features.paymentintegration.facade.PaymentOwnerRegistry;
import edu.fpt.sep490_g22.ppswbs_backend.features.paymentintegration.service.VnpayChecksumService;
import edu.fpt.sep490_g22.ppswbs_backend.features.paymentintegration.service.VnpayPaymentGatewayCheckoutAdapter;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Duration;
import java.time.Instant;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CustomOrderServiceTest {

    @Mock
    private CustomOrderRepository customOrderRepository;

    @Mock
    private CustomOrderQuoteRepository quoteRepository;

    @Mock
    private CustomOrderPaymentContextRepository paymentContextRepository;

    @Mock
    private CustomOrderIdempotencyRecordRepository idempotencyRecordRepository;

    @Mock
    private CustomOrderShippingQuoteRepository shippingQuoteRepository;

    @Mock
    private DesignRequestRepository designRequestRepository;

    @Mock
    private DesignRequestImageRepository designRequestImageRepository;

    @Mock
    private CustomDesignReferenceSnapshotRepository snapshotRepository;

    @Mock
    private HumanReviewDecisionRepository humanReviewDecisionRepository;

    @Mock
    private PaymentOwnerRegistry paymentOwnerRegistry;

    @Mock
    private AccountFacade accountFacade;

    @Mock
    private CustomOrderShipmentService customOrderShipmentService;

    @Mock
    private NotificationIntentPort notificationIntentPort;

    private VnpayPaymentGatewayCheckoutAdapter vnpayAdapter;

    private CustomOrderService customOrderService;

    private CustomOrder testOrder;
    private CustomOrderQuote testQuote;
    private final Long memberAccountId = 100L;
    private final String orderId = "order-uuid-123";
    private final String orderRef = "CO-D8FD507B";

    @BeforeEach
    void setUp() {
        var properties = new VnpayProperties();
        properties.setPayUrl("https://sandbox.vnpayment.vn/paymentv2/vpcpay.html");
        properties.setReturnUrl("https://example.test/payment/return");
        properties.setHashSecret("unit-test-only-secret");
        properties.setTmnCode("TESTCODE");
        vnpayAdapter = new VnpayPaymentGatewayCheckoutAdapter(properties, new VnpayChecksumService(properties));

        customOrderService = new CustomOrderService(
                customOrderRepository,
                quoteRepository,
                paymentContextRepository,
                idempotencyRecordRepository,
                shippingQuoteRepository,
                designRequestRepository,
                designRequestImageRepository,
                snapshotRepository,
                humanReviewDecisionRepository,
                paymentOwnerRegistry,
                vnpayAdapter,
                accountFacade,
                customOrderShipmentService,
                notificationIntentPort);

        testOrder = CustomOrder.builder()
                .id(orderId)
                .customOrderReference(orderRef)
                .memberAccountId(memberAccountId)
                .designRequestId("dr-123")
                .status("FULL_PAYMENT_PENDING")
                .createdAt(Instant.now())
                .updatedAt(Instant.now())
                .build();

        testQuote = CustomOrderQuote.builder()
                .id("quote-uuid-123")
                .customOrderId(orderId)
                .quoteReference("QUO-034DCFBF")
                .quoteGeneration(1)
                .totalAmount(4_500_000L)
                .currency("VND")
                .expiresAt(Instant.now().plus(Duration.ofDays(7)))
                .status("QUOTE_READY")
                .approvedByManager(true)
                .paymentStatus("UNPAID")
                .paymentMode("FULL_CUSTOM_ORDER_PAYMENT")
                .createdAt(Instant.now())
                .updatedAt(Instant.now())
                .build();
    }

    @Test
    @DisplayName("startFullPayment registers PaymentOwnerKind.CUSTOM_ORDER_FULL_PAYMENT with exact 25 characters and returns payment attempt")
    void startFullPayment_Success_RegistersCorrectOwnerKindAndReturnsUrl() {
        when(customOrderRepository.findById(orderId)).thenReturn(Optional.of(testOrder));
        when(quoteRepository.findTopByCustomOrderIdOrderByQuoteGenerationDesc(orderId))
                .thenReturn(Optional.of(testQuote));
        mockShippingQuote(30_000L);

        PaymentAttemptProjectionDto result = customOrderService.startFullPayment(
                memberAccountId, orderId, 10L, 99L, "idem-key-1", "127.0.0.1");

        assertThat(result).isNotNull();
        assertThat(result.getPaymentAttemptReference()).isNotNull();
        assertThat(result.getStatus()).isEqualTo("INITIATED");
        assertThat(result.getPaymentUrl()).contains("sandbox.vnpayment.vn");

        ArgumentCaptor<PaymentOwnerKind> kindCaptor = ArgumentCaptor.forClass(PaymentOwnerKind.class);
        ArgumentCaptor<String> merchantRefCaptor = ArgumentCaptor.forClass(String.class);

        verify(paymentOwnerRegistry).register(
                merchantRefCaptor.capture(),
                eq(orderRef),
                kindCaptor.capture(),
                eq(4_530_000L),
                eq("VND"));

        assertThat(kindCaptor.getValue()).isEqualTo(PaymentOwnerKind.CUSTOM_ORDER_FULL_PAYMENT);
        assertThat(kindCaptor.getValue().name().length()).isEqualTo(25);
        assertThat(merchantRefCaptor.getValue()).startsWith("CUST-");
    }

    @Test
    @DisplayName("startFullPayment throws unprocessable error when quote has expired and auto-cancels order")
    void startFullPayment_QuoteExpired_ThrowsExceptionAndDoesNotRegister() {
        testQuote.setExpiresAt(Instant.now().minus(Duration.ofMinutes(5)));
        when(customOrderRepository.findById(orderId)).thenReturn(Optional.of(testOrder));
        when(quoteRepository.findTopByCustomOrderIdOrderByQuoteGenerationDesc(orderId))
                .thenReturn(Optional.of(testQuote));

        assertThatThrownBy(() -> customOrderService.startFullPayment(memberAccountId, orderId, 10L, 99L, null, "127.0.0.1"))
                .isInstanceOf(DesignReviewException.class)
                .hasMessageContaining("quá hạn thanh toán");

        assertThat(testQuote.getStatus()).isEqualTo("CANCELLED");
        assertThat(testOrder.getStatus()).isEqualTo("CANCELLED");
        assertThat(testOrder.getCancellationReason()).isEqualTo("QUOTE_EXPIRED_AUTO_CANCEL");
        verify(quoteRepository).save(testQuote);
        verify(customOrderRepository).save(testOrder);
        verifyNoInteractions(paymentOwnerRegistry);
    }

    @Test
    @DisplayName("startFullPayment throws conflict error when order is not in FULL_PAYMENT_PENDING or quote not QUOTE_READY")
    void startFullPayment_NotPayableState_ThrowsConflict() {
        testOrder.setStatus("QUOTE_PENDING");
        testQuote.setStatus("PENDING_APPROVAL");
        when(customOrderRepository.findById(orderId)).thenReturn(Optional.of(testOrder));
        when(quoteRepository.findTopByCustomOrderIdOrderByQuoteGenerationDesc(orderId))
                .thenReturn(Optional.of(testQuote));

        assertThatThrownBy(() -> customOrderService.startFullPayment(memberAccountId, orderId, null, "127.0.0.1"))
                .isInstanceOf(DesignReviewException.class)
                .hasMessageContaining("Báo giá chưa sẵn sàng để thanh toán");

        verifyNoInteractions(paymentOwnerRegistry);
    }

    @Test
    @DisplayName("startFullPayment throws conflict error when order or quote is already PAID")
    void startFullPayment_AlreadyPaid_ThrowsConflict() {
        testOrder.setStatus("PAID");
        testQuote.setStatus("PAID");
        when(customOrderRepository.findById(orderId)).thenReturn(Optional.of(testOrder));
        when(quoteRepository.findTopByCustomOrderIdOrderByQuoteGenerationDesc(orderId))
                .thenReturn(Optional.of(testQuote));

        assertThatThrownBy(() -> customOrderService.startFullPayment(memberAccountId, orderId, null, "127.0.0.1"))
                .isInstanceOf(DesignReviewException.class)
                .hasMessageContaining("đã được thanh toán toàn bộ");

        verifyNoInteractions(paymentOwnerRegistry);
    }

    @Test
    @DisplayName("startFullPayment throws forbidden error when called by non-owner member")
    void startFullPayment_NonOwner_ThrowsForbidden() {
        when(customOrderRepository.findById(orderId)).thenReturn(Optional.of(testOrder));

        assertThatThrownBy(() -> customOrderService.startFullPayment(999L, orderId, null, "127.0.0.1"))
                .isInstanceOf(DesignReviewException.class)
                .hasMessageContaining("Bạn không có quyền thanh toán cho đơn hàng này");

        verifyNoInteractions(paymentOwnerRegistry);
    }

    @Test
    @DisplayName("applyVerifiedFullPayment transitions custom order and quote to PAID and clears hold")
    void applyVerifiedFullPayment_Success_TransitionsToPaid() {
        when(customOrderRepository.findByCustomOrderReference(orderRef)).thenReturn(Optional.of(testOrder));
        when(quoteRepository.findTopByCustomOrderIdOrderByQuoteGenerationDesc(orderId))
                .thenReturn(Optional.of(testQuote));

        var context = paymentContext("quote-uuid-123");
        when(paymentContextRepository.findByMerchantReference("MERCH-1")).thenReturn(Optional.of(context));

        customOrderService.applyVerifiedFullPayment(
                orderRef, "MERCH-1", "TXN-VNPAY-999", 4_500_000L, "VND");

        assertThat(context.getStatus()).isEqualTo("PAID");

        assertThat(testQuote.getPaymentStatus()).isEqualTo("PAID");
        assertThat(testQuote.getStatus()).isEqualTo("PAID");
        assertThat(testOrder.getStatus()).isEqualTo("PAID");
        assertThat(testOrder.getProductionStatus()).isEqualTo("PENDING");

        verify(quoteRepository).save(testQuote);
        verify(customOrderRepository).save(testOrder);
    }

    @Test
    @DisplayName("applyVerifiedFullPayment dispatches notifications only to Member and active interacting Staff/Managers (excluding inactive and unrelated)")
    void applyVerifiedFullPayment_DispatchesNotificationsToMemberStaffAndManagers() {
        when(customOrderRepository.findByCustomOrderReference(orderRef)).thenReturn(Optional.of(testOrder));
        when(quoteRepository.findTopByCustomOrderIdOrderByQuoteGenerationDesc(orderId))
                .thenReturn(Optional.of(testQuote));

        var context = paymentContext("quote-uuid-123");
        when(paymentContextRepository.findByMerchantReference("MERCH-1")).thenReturn(Optional.of(context));
        when(accountFacade.findAccountEmail(memberAccountId)).thenReturn(Optional.of("member@test.vn"));

        var activeStaffDecision = edu.fpt.sep490_g22.ppswbs_backend.designreview.domain.HumanReviewDecision.builder()
                .designRequestId("dr-123")
                .reviewerUserId("uid-staff-1")
                .build();
        var suspendedStaffDecision = edu.fpt.sep490_g22.ppswbs_backend.designreview.domain.HumanReviewDecision.builder()
                .designRequestId("dr-123")
                .reviewerUserId("uid-staff-suspended")
                .build();
        when(humanReviewDecisionRepository.findByDesignRequestIdOrderByDecidedAtAsc("dr-123"))
                .thenReturn(List.of(activeStaffDecision, suspendedStaffDecision));
        when(accountFacade.resolveAccount("uid-staff-1")).thenReturn(Optional.of(
                new edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountSummary(
                        201L, edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole.STAFF,
                        edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus.ACTIVE,
                        "staff1@mland.vn", Instant.now(), Instant.now())));
        when(accountFacade.resolveAccount("uid-staff-suspended")).thenReturn(Optional.of(
                new edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountSummary(
                        202L, edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole.STAFF,
                        edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus.SUSPENDED,
                        "suspended@mland.vn", Instant.now(), Instant.now())));

        testQuote.setManagerAccountId(301L);
        when(quoteRepository.findByDesignRequestIdOrderByQuoteGenerationDesc("dr-123"))
                .thenReturn(List.of(testQuote));

        when(accountFacade.getAccountStatus(201L))
                .thenReturn(Optional.of(edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus.ACTIVE));
        when(accountFacade.findAccountEmail(201L)).thenReturn(Optional.of("staff1@mland.vn"));
        when(accountFacade.getAccountStatus(202L))
                .thenReturn(Optional.of(edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus.SUSPENDED));
        when(accountFacade.getAccountStatus(301L))
                .thenReturn(Optional.of(edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus.ACTIVE));
        when(accountFacade.findAccountEmail(301L)).thenReturn(Optional.of("manager1@mland.vn"));

        customOrderService.applyVerifiedFullPayment(
                orderRef, "MERCH-1", "TXN-VNPAY-999", 4_500_000L, "VND");

        verify(notificationIntentPort).submitIntent(
                eq("ORDER_PAID_" + orderRef),
                eq("CUSTOM_ORDER_IN_PRODUCTION"),
                eq("member@test.vn"),
                any());

        verify(notificationIntentPort).submitIntent(
                eq("ORDER_PAID_INVOLVED_" + orderRef + "_staff1@mland.vn"),
                eq("CUSTOM_ORDER_IN_PRODUCTION_ALERT"),
                eq("staff1@mland.vn"),
                any());

        verify(notificationIntentPort).submitIntent(
                eq("ORDER_PAID_INVOLVED_" + orderRef + "_manager1@mland.vn"),
                eq("CUSTOM_ORDER_IN_PRODUCTION_ALERT"),
                eq("manager1@mland.vn"),
                any());

        verify(notificationIntentPort, never()).submitIntent(any(), any(), eq("suspended@mland.vn"), any());
        verify(accountFacade, never()).listActiveStaffEmails();
        verify(accountFacade, never()).listActiveManagerEmails();
    }

    @Test
    @DisplayName("applyVerifiedFullPayment falls back to active Managers when no active interacting Staff/Manager has a valid email")
    void applyVerifiedFullPayment_FallsBackToActiveManagersWhenNoActiveInvolvedActorExists() {
        when(customOrderRepository.findByCustomOrderReference(orderRef)).thenReturn(Optional.of(testOrder));
        when(quoteRepository.findTopByCustomOrderIdOrderByQuoteGenerationDesc(orderId))
                .thenReturn(Optional.of(testQuote));

        var context = paymentContext("quote-uuid-123");
        when(paymentContextRepository.findByMerchantReference("MERCH-1")).thenReturn(Optional.of(context));
        when(accountFacade.findAccountEmail(memberAccountId)).thenReturn(Optional.of("member@test.vn"));
        when(humanReviewDecisionRepository.findByDesignRequestIdOrderByDecidedAtAsc("dr-123")).thenReturn(List.of());
        when(quoteRepository.findByDesignRequestIdOrderByQuoteGenerationDesc("dr-123")).thenReturn(List.of(testQuote));
        when(accountFacade.listActiveManagerEmails()).thenReturn(List.of("fallback-mgr@mland.vn"));

        customOrderService.applyVerifiedFullPayment(
                orderRef, "MERCH-1", "TXN-VNPAY-999", 4_500_000L, "VND");

        verify(notificationIntentPort).submitIntent(
                eq("ORDER_PAID_INVOLVED_" + orderRef + "_fallback-mgr@mland.vn"),
                eq("CUSTOM_ORDER_IN_PRODUCTION_ALERT"),
                eq("fallback-mgr@mland.vn"),
                any());
        verify(accountFacade, never()).listActiveStaffEmails();
    }

    @Test
    @DisplayName("applyVerifiedFullPayment keeps late evidence for review and does not pay the order")
    void applyVerifiedFullPayment_ExpiredQuote_RequiresReview() {
        testQuote.setExpiresAt(Instant.now().minus(Duration.ofMinutes(1)));

        assertReviewRequired(paymentContext("quote-uuid-123"));
    }

    @Test
    @DisplayName("applyVerifiedFullPayment keeps evidence of a replaced quote for review")
    void applyVerifiedFullPayment_ReplacedQuote_RequiresReview() {
        assertReviewRequired(paymentContext("older-quote"));
    }

    @Test
    @DisplayName("applyVerifiedFullPayment keeps a second payment of a paid order for review")
    void applyVerifiedFullPayment_AlreadyPaidOrder_RequiresReview() {
        testOrder.setStatus("IN_PRODUCTION");
        testQuote.setStatus("PAID");
        var context = paymentContext("quote-uuid-123");
        when(customOrderRepository.findByCustomOrderReference(orderRef)).thenReturn(Optional.of(testOrder));
        when(quoteRepository.findTopByCustomOrderIdOrderByQuoteGenerationDesc(orderId))
                .thenReturn(Optional.of(testQuote));
        when(paymentContextRepository.findByMerchantReference("MERCH-1")).thenReturn(Optional.of(context));

        customOrderService.applyVerifiedFullPayment(orderRef, "MERCH-1", "TXN-2", 4_500_000L, "VND");

        assertThat(context.getStatus()).isEqualTo("REVIEW_REQUIRED");
        assertThat(testOrder.getStatus()).isEqualTo("IN_PRODUCTION");
        verify(customOrderRepository, never()).save(any());
    }

    @Test
    @DisplayName("status update moves a paid order one stage forward and derives the other statuses")
    void updateStatus_NextStage_Succeeds() {
        paidOrder("PAID");

        customOrderService.updateProductionOrFulfilmentStatus(orderId, null, null, "IN_PRODUCTION");

        assertThat(testOrder.getStatus()).isEqualTo("IN_PRODUCTION");
        assertThat(testOrder.getProductionStatus()).isEqualTo("IN_PRODUCTION");
        verify(customOrderRepository).save(testOrder);
    }

    @Test
    @DisplayName("updateProductionOrFulfilmentStatus to IN_PRODUCTION dispatches notifications to Member and active interacting Staff/Managers")
    void updateProductionOrFulfilmentStatus_InProduction_DispatchesNotifications() {
        paidOrder("PAID");
        when(accountFacade.findAccountEmail(memberAccountId)).thenReturn(Optional.of("member@test.vn"));

        var activeStaffDecision = edu.fpt.sep490_g22.ppswbs_backend.designreview.domain.HumanReviewDecision.builder()
                .designRequestId("dr-123")
                .reviewerUserId("uid-staff-1")
                .build();
        when(humanReviewDecisionRepository.findByDesignRequestIdOrderByDecidedAtAsc("dr-123"))
                .thenReturn(List.of(activeStaffDecision));
        when(accountFacade.resolveAccount("uid-staff-1")).thenReturn(Optional.of(
                new edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountSummary(
                        201L, edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole.STAFF,
                        edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus.ACTIVE,
                        "staff1@mland.vn", Instant.now(), Instant.now())));
        testQuote.setManagerAccountId(301L);
        when(quoteRepository.findByDesignRequestIdOrderByQuoteGenerationDesc("dr-123"))
                .thenReturn(List.of(testQuote));

        when(accountFacade.getAccountStatus(201L))
                .thenReturn(Optional.of(edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus.ACTIVE));
        when(accountFacade.findAccountEmail(201L)).thenReturn(Optional.of("staff1@mland.vn"));
        when(accountFacade.getAccountStatus(301L))
                .thenReturn(Optional.of(edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus.ACTIVE));
        when(accountFacade.findAccountEmail(301L)).thenReturn(Optional.of("manager1@mland.vn"));

        customOrderService.updateProductionOrFulfilmentStatus(orderId, null, null, "IN_PRODUCTION");

        assertThat(testOrder.getStatus()).isEqualTo("IN_PRODUCTION");

        verify(notificationIntentPort).submitIntent(
                eq("ORDER_IN_PRODUCTION_" + orderRef),
                eq("CUSTOM_ORDER_IN_PRODUCTION"),
                eq("member@test.vn"),
                any());

        verify(notificationIntentPort).submitIntent(
                eq("ORDER_IN_PROD_INVOLVED_" + orderRef + "_staff1@mland.vn"),
                eq("CUSTOM_ORDER_IN_PRODUCTION_ALERT"),
                eq("staff1@mland.vn"),
                any());

        verify(notificationIntentPort).submitIntent(
                eq("ORDER_IN_PROD_INVOLVED_" + orderRef + "_manager1@mland.vn"),
                eq("CUSTOM_ORDER_IN_PRODUCTION_ALERT"),
                eq("manager1@mland.vn"),
                any());
        verify(accountFacade, never()).listActiveStaffEmails();
        verify(accountFacade, never()).listActiveManagerEmails();
    }

    @Test
    @DisplayName("startFullPayment limits payment gateway session to at most 10 minutes even when quote validity is 7 days")
    void startFullPayment_Uses10MinuteWindowDecoupledFrom72hQuote() {
        testQuote.setExpiresAt(Instant.now().plus(Duration.ofDays(7)));
        when(customOrderRepository.findById(orderId)).thenReturn(Optional.of(testOrder));
        when(quoteRepository.findTopByCustomOrderIdOrderByQuoteGenerationDesc(orderId))
                .thenReturn(Optional.of(testQuote));
        mockShippingQuote(30_000L);

        var attempt = customOrderService.startFullPayment(memberAccountId, orderId, 10L, 99L, "idem-10m", "127.0.0.1");

        assertThat(attempt).isNotNull();
        ArgumentCaptor<CustomOrderPaymentContext> contextCaptor = ArgumentCaptor
                .forClass(CustomOrderPaymentContext.class);
        verify(paymentContextRepository).save(contextCaptor.capture());

        CustomOrderPaymentContext savedContext = contextCaptor.getValue();
        assertThat(savedContext.getExpiresAt()).isNotNull();
        // Payment window must expire around 10 minutes from now (between 9 and 11
        // minutes), not 7 days
        Duration remaining = Duration.between(Instant.now(), savedContext.getExpiresAt());
        assertThat(remaining.toMinutes()).isLessThanOrEqualTo(10);
        assertThat(remaining.toMinutes()).isGreaterThanOrEqualTo(9);
    }

    @Test
    @DisplayName("status update to READY_FOR_FULFILMENT automatically delegates shipment creation to CustomOrderShipmentService")
    void updateStatus_ReadyForFulfilment_CreatesShipment() {
        paidOrder("IN_PRODUCTION");

        customOrderService.updateProductionOrFulfilmentStatus(orderId, null, null, "READY_FOR_FULFILMENT");

        assertThat(testOrder.getStatus()).isEqualTo("READY_FOR_FULFILMENT");
        assertThat(testOrder.getProductionStatus()).isEqualTo("COMPLETED");
        assertThat(testOrder.getFulfilmentStatus()).isEqualTo("READY_FOR_FULFILMENT");
        verify(customOrderShipmentService).createShipmentForOrder(testOrder);
        verify(customOrderRepository).save(testOrder);
    }

    @Test
    @DisplayName("status update to CLOSED directly is rejected because only courier delivery can close order")
    void updateStatus_DirectClosed_ThrowsConflict() {
        paidOrder("READY_FOR_FULFILMENT");

        assertThatThrownBy(() -> customOrderService.updateProductionOrFulfilmentStatus(orderId, null, null, "CLOSED"))
                .isInstanceOf(DesignReviewException.class)
                .hasMessageContaining(
                        "Đơn hàng chỉ được đóng (CLOSED) khi bưu tá đã giao hàng thành công (DELIVERED).");

        verify(customOrderRepository, never()).save(testOrder);
    }

    @Test
    @DisplayName("status update refuses skipped stages, unknown statuses and unpaid orders")
    void updateStatus_Invalid_Rejected() {
        paidOrder("PAID");
        assertThatThrownBy(() -> customOrderService.updateProductionOrFulfilmentStatus(orderId, "COMPLETED", "READY_FOR_FULFILMENT", "READY_FOR_FULFILMENT"))
                .isInstanceOf(DesignReviewException.class).hasMessageContaining("bước kế tiếp");
        assertThatThrownBy(() -> customOrderService.updateProductionOrFulfilmentStatus(orderId, null, null, "PAID"))
                .isInstanceOf(DesignReviewException.class).hasMessageContaining("không hợp lệ");
        testQuote.setPaymentStatus("UNPAID");
        assertThatThrownBy(
                () -> customOrderService.updateProductionOrFulfilmentStatus(orderId, null, null, "IN_PRODUCTION"))
                .isInstanceOf(DesignReviewException.class).hasMessageContaining("chưa được thanh toán");
        verify(customOrderRepository, never()).save(any());
    }

    private void mockShippingQuote(long feeVnd) {
        var addr = new edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.MemberAddressSnapshot(
                10L, "Nguyen Van A", "0901234567", "01", "Hà Nội", "00001", "Phường Hàng Bạc",
                edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CommuneType.WARD,
                "12 Hàng Bạc", "VN-2026-V1",
                null, 1L);
        when(accountFacade.findShippingAddressById(
                new edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountId(memberAccountId), 10L))
                .thenReturn(Optional.of(addr));
        String raw = String.join("|",
                "SHOP_DELIVERY",
                orderId,
                "Nguyen Van A",
                "0901234567",
                "Hà Nội",
                "Phường Hàng Bạc",
                "12 Hàng Bạc",
                "ANY_TIME",
                "1",
                String.valueOf(testQuote.getTotalAmount()));
        String digest;
        try {
            byte[] bytes = java.security.MessageDigest.getInstance("SHA-256").digest(raw.getBytes(java.nio.charset.StandardCharsets.UTF_8));
            digest = java.util.HexFormat.of().formatHex(bytes);
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
        var sq = edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.domain.CustomOrderShippingQuote.builder()
                .id(99L)
                .customOrderId(orderId)
                .fulfilmentMethod("SHOP_DELIVERY")
                .deliveryWindow("ANY_TIME")
                .pickupLocationId(1L)
                .memberAddressId(10L)
                .shippingFeeVnd(feeVnd)
                .deliveryAvailable(true)
                .addressDigest(digest)
                .addressSnapshotJson("{\"recipientName\":\"Nguyen Van A\",\"phoneNumber\":\"0901234567\",\"provinceName\":\"Hà Nội\",\"communeName\":\"Phường Hàng Bạc\",\"detailAddress\":\"12 Hàng Bạc\"}")
                .expiresAt(Instant.now().plus(Duration.ofMinutes(15)))
                .build();
        when(shippingQuoteRepository.findByIdAndCustomOrderId(99L, orderId)).thenReturn(Optional.of(sq));
    }

    private void paidOrder(String status) {
        testOrder.setStatus(status);
        testQuote.setStatus("PAID");
        testQuote.setPaymentStatus("PAID");
        when(customOrderRepository.findById(orderId)).thenReturn(Optional.of(testOrder));
        lenient().when(quoteRepository.findTopByCustomOrderIdOrderByQuoteGenerationDesc(orderId))
                .thenReturn(Optional.of(testQuote));
    }

    private CustomOrderPaymentContext paymentContext(String quoteId) {
        return CustomOrderPaymentContext.builder()
                .customOrderId(orderId)
                .quoteId(quoteId)
                .merchantReference("MERCH-1")
                .status("INITIATED")
                .build();
    }

    private void assertReviewRequired(CustomOrderPaymentContext context) {
        when(customOrderRepository.findByCustomOrderReference(orderRef)).thenReturn(Optional.of(testOrder));
        when(quoteRepository.findTopByCustomOrderIdOrderByQuoteGenerationDesc(orderId))
                .thenReturn(Optional.of(testQuote));
        when(paymentContextRepository.findByMerchantReference("MERCH-1")).thenReturn(Optional.of(context));

        customOrderService.applyVerifiedFullPayment(orderRef, "MERCH-1", "TXN-LATE", 4_500_000L, "VND");

        assertThat(context.getStatus()).isEqualTo("REVIEW_REQUIRED");
        assertThat(testOrder.getStatus()).isEqualTo("FULL_PAYMENT_PENDING");
        assertThat(testQuote.getPaymentStatus()).isEqualTo("UNPAID");
        verify(quoteRepository, never()).save(any());
    }

    @Test
    @DisplayName("listAllCustomOrdersForOperations filters by status when status parameter is supplied")
    void listAllCustomOrdersForOperations_WithStatus_QueriesFiltered() {
        when(customOrderRepository.findByStatusOrderByCreatedAtDesc("PAID")).thenReturn(List.of(testOrder));

        var result = customOrderService.listAllCustomOrdersForOperations("PAID");

        assertThat(result).hasSize(1);
        assertThat(result.get(0).getCustomOrderReference()).isEqualTo(orderRef);
        verify(customOrderRepository).findByStatusOrderByCreatedAtDesc("PAID");
    }

    @Test
    @DisplayName("listAllCustomOrdersForOperations returns all orders when status is null or ALL")
    void listAllCustomOrdersForOperations_All_QueriesAll() {
        when(customOrderRepository.findAllByOrderByCreatedAtDesc()).thenReturn(List.of(testOrder));

        var result = customOrderService.listAllCustomOrdersForOperations("ALL");

        assertThat(result).hasSize(1);
        verify(customOrderRepository).findAllByOrderByCreatedAtDesc();
    }

    @Test
    @DisplayName("getCustomOrderForOperations resolves order by id or reference")
    void getCustomOrderForOperations_Success() {
        when(customOrderRepository.findById(orderId)).thenReturn(Optional.of(testOrder));

        var result = customOrderService.getCustomOrderForOperations(orderId);

        assertThat(result.getCustomOrderReference()).isEqualTo(orderRef);
    }

    @Test
    @DisplayName("T037/T038: approveQuoteByDesignRequestId submits §7 CUSTOM_ORDER_QUOTE_APPROVED snapshot")
    void approveQuoteByDesignRequestId_SubmitsFormattedNotificationIntent() {
        DesignRequest dr = new DesignRequest();
        dr.setId("dr-123");
        dr.setRequestReference("DR-123");
        dr.setOwnerAccountId(memberAccountId);
        dr.setReviewStatus(ReviewStatus.QUOTE_PENDING);
        dr.setRequestVersion(1);

        CustomOrderQuote pendingQuote = CustomOrderQuote.builder()
                .id("quote-uuid-123")
                .designRequestId("dr-123")
                .quoteReference("QUO-034DCFBF")
                .quoteGeneration(1)
                .totalAmount(15_000_000L)
                .currency("VND")
                .quoteValidityHours(72)
                .status("QUOTE_PENDING")
                .build();

        when(designRequestRepository.findById("dr-123")).thenReturn(Optional.of(dr));
        when(humanReviewDecisionRepository.findByDesignRequestIdOrderByDecidedAtDesc("dr-123")).thenReturn(List.of());
        when(quoteRepository.findTopByDesignRequestIdOrderByQuoteGenerationDesc("dr-123"))
                .thenReturn(Optional.of(pendingQuote));
        when(customOrderRepository.findByDesignRequestId("dr-123")).thenReturn(Optional.of(testOrder));
        when(accountFacade.findAccountEmail(memberAccountId)).thenReturn(Optional.of("member@example.com"));

        customOrderService.setFrontendBaseUrl("https://app.mland.vn");
        customOrderService.approveQuoteByDesignRequestId("dr-123", 999L, "Approved");

        @SuppressWarnings("unchecked")
        ArgumentCaptor<java.util.Map<String, Object>> snapshotCaptor = ArgumentCaptor.forClass(java.util.Map.class);
        verify(notificationIntentPort).submitIntent(
                eq("QUOTE_APPROVED_QUO-034DCFBF"),
                eq("CUSTOM_ORDER_QUOTE_APPROVED"),
                eq("member@example.com"),
                snapshotCaptor.capture());

        var snapshot = snapshotCaptor.getValue();
        assertThat(snapshot).containsEntry("customOrderReference", orderRef);
        assertThat(snapshot).containsEntry("quotedAmountVnd", "15.000.000");
        assertThat(snapshot.get("expiresAt").toString()).endsWith(" (GMT+7)");
        assertThat(snapshot).containsEntry("orderUrl", "https://app.mland.vn/account/my-custom-orders/" + orderRef);
        assertThat(snapshot).doesNotContainKeys("totalAmount", "quoteReference", "managerReason");
    }

    @Test
    @DisplayName("T037/T038: approveQuoteByDesignRequestId submits null email and omits invalid link without rollback")
    void approveQuoteByDesignRequestId_MissingEmailAndInvalidOriginStillSubmitsForOperationalFailure() {
        DesignRequest dr = new DesignRequest();
        dr.setId("dr-123");
        dr.setRequestReference("DR-123");
        dr.setOwnerAccountId(memberAccountId);
        dr.setReviewStatus(ReviewStatus.QUOTE_PENDING);
        dr.setRequestVersion(1);

        CustomOrderQuote pendingQuote = CustomOrderQuote.builder()
                .id("quote-uuid-123")
                .designRequestId("dr-123")
                .quoteReference("QUO-034DCFBF")
                .quoteGeneration(1)
                .totalAmount(4_500_000L)
                .currency("VND")
                .quoteValidityHours(48)
                .status("QUOTE_PENDING")
                .build();

        when(designRequestRepository.findById("dr-123")).thenReturn(Optional.of(dr));
        when(humanReviewDecisionRepository.findByDesignRequestIdOrderByDecidedAtDesc("dr-123")).thenReturn(List.of());
        when(quoteRepository.findTopByDesignRequestIdOrderByQuoteGenerationDesc("dr-123"))
                .thenReturn(Optional.of(pendingQuote));
        when(customOrderRepository.findByDesignRequestId("dr-123")).thenReturn(Optional.of(testOrder));
        when(accountFacade.findAccountEmail(memberAccountId)).thenReturn(Optional.empty());

        customOrderService.setFrontendBaseUrl("javascript:alert(1)");
        QuoteProjectionDto result = customOrderService.approveQuoteByDesignRequestId("dr-123", 999L, "Approved");

        assertThat(result.getStatus()).isEqualTo("QUOTE_READY");

        @SuppressWarnings("unchecked")
        ArgumentCaptor<java.util.Map<String, Object>> snapshotCaptor = ArgumentCaptor.forClass(java.util.Map.class);
        verify(notificationIntentPort).submitIntent(
                eq("QUOTE_APPROVED_QUO-034DCFBF"),
                eq("CUSTOM_ORDER_QUOTE_APPROVED"),
                isNull(),
                snapshotCaptor.capture());

        assertThat(snapshotCaptor.getValue()).doesNotContainKey("orderUrl");
    }

    @Test
    @DisplayName("V236/V238: calculateShippingQuote rejects GHTK and cancelOrder locks READY_FOR_PICKUP + respects branch scope")
    void calculateShippingQuote_rejectsGhtkAndCancelOrderLocksReadyForPickup() {
        when(customOrderRepository.findById(orderId)).thenReturn(Optional.of(testOrder));
        when(quoteRepository.findTopByCustomOrderIdOrderByQuoteGenerationDesc(orderId)).thenReturn(Optional.of(testQuote));

        var ghtkReq = edu.fpt.sep490_g22.ppswbs_backend.designreview.web.DesignReviewDtos.CustomOrderShippingQuoteRequestDto.builder()
                .fulfilmentMethod("GHTK")
                .build();
        assertThatThrownBy(() -> customOrderService.calculateShippingQuote(memberAccountId, orderId, ghtkReq))
                .isInstanceOf(DesignReviewException.class)
                .satisfies(ex -> assertThat(((DesignReviewException) ex).getCode()).isEqualTo("FULFILMENT_METHOD_INVALID"));

        testOrder.setStatus("READY_FOR_PICKUP");
        assertThatThrownBy(() -> customOrderService.cancelOrder(memberAccountId, orderId))
                .isInstanceOf(DesignReviewException.class)
                .satisfies(ex -> assertThat(((DesignReviewException) ex).getCode()).isEqualTo("ORDER_ALREADY_PAID"));

        testOrder.setPickupLocationId(2L);
        var staffBranch1 = new edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor(
                701L,
                edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole.STAFF,
                edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus.ACTIVE,
                true,
                List.of(1L));
        when(customOrderRepository.findAllByOrderByCreatedAtDesc()).thenReturn(List.of(testOrder));
        assertThat(customOrderService.listAllCustomOrdersForOperations("ALL", staffBranch1)).isEmpty();
        assertThatThrownBy(() -> customOrderService.getCustomOrderForOperations(orderId, staffBranch1))
                .isInstanceOf(DesignReviewException.class)
                .satisfies(ex -> assertThat(((DesignReviewException) ex).getCode()).isEqualTo("ACCESS_DENIED"));
    }

    @Test
    @DisplayName("ST_NM_09: paying custom order then advancing to IN_PRODUCTION emits notifications for Member and involved Staff/Manager without failing when submitIntent returns false")
    void payThenAdvanceToInProduction_DispatchesAllExpectedNotificationsAndHandlesRejectedIntent() {
        when(customOrderRepository.findByCustomOrderReference(orderRef)).thenReturn(Optional.of(testOrder));
        when(customOrderRepository.findById(orderId)).thenReturn(Optional.of(testOrder));
        when(quoteRepository.findTopByCustomOrderIdOrderByQuoteGenerationDesc(orderId))
                .thenReturn(Optional.of(testQuote));

        var context = paymentContext("quote-uuid-123");
        when(paymentContextRepository.findByMerchantReference("MERCH-1")).thenReturn(Optional.of(context));
        when(accountFacade.findAccountEmail(memberAccountId)).thenReturn(Optional.of("member@test.vn"));

        var staffDecision = edu.fpt.sep490_g22.ppswbs_backend.designreview.domain.HumanReviewDecision.builder()
                .designRequestId("dr-123")
                .reviewerUserId("uid-staff-1")
                .build();
        when(humanReviewDecisionRepository.findByDesignRequestIdOrderByDecidedAtAsc("dr-123"))
                .thenReturn(List.of(staffDecision));
        when(accountFacade.resolveAccount("uid-staff-1")).thenReturn(Optional.of(
                new edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountSummary(
                        201L, edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole.STAFF,
                        edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus.ACTIVE,
                        "staff1@mland.vn", Instant.now(), Instant.now())));
        testQuote.setManagerAccountId(301L);
        when(quoteRepository.findByDesignRequestIdOrderByQuoteGenerationDesc("dr-123"))
                .thenReturn(List.of(testQuote));
        when(accountFacade.getAccountStatus(201L))
                .thenReturn(Optional.of(edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus.ACTIVE));
        when(accountFacade.findAccountEmail(201L)).thenReturn(Optional.of("staff1@mland.vn"));
        when(accountFacade.getAccountStatus(301L))
                .thenReturn(Optional.of(edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus.ACTIVE));
        when(accountFacade.findAccountEmail(301L)).thenReturn(Optional.of("manager1@mland.vn"));

        when(notificationIntentPort.submitIntent(any(), any(), any(), any())).thenReturn(true, false, true, true, true, true);

        customOrderService.applyVerifiedFullPayment(orderRef, "MERCH-1", "TXN-ST-NM-09", 4_500_000L, "VND");
        assertThat(testOrder.getStatus()).isEqualTo("PAID");

        customOrderService.updateProductionOrFulfilmentStatus(orderId, null, null, "IN_PRODUCTION");
        assertThat(testOrder.getStatus()).isEqualTo("IN_PRODUCTION");

        verify(notificationIntentPort).submitIntent(eq("ORDER_PAID_" + orderRef), eq("CUSTOM_ORDER_IN_PRODUCTION"), eq("member@test.vn"), any());
        verify(notificationIntentPort).submitIntent(eq("ORDER_PAID_INVOLVED_" + orderRef + "_staff1@mland.vn"), eq("CUSTOM_ORDER_IN_PRODUCTION_ALERT"), eq("staff1@mland.vn"), any());
        verify(notificationIntentPort).submitIntent(eq("ORDER_PAID_INVOLVED_" + orderRef + "_manager1@mland.vn"), eq("CUSTOM_ORDER_IN_PRODUCTION_ALERT"), eq("manager1@mland.vn"), any());

        verify(notificationIntentPort).submitIntent(eq("ORDER_IN_PRODUCTION_" + orderRef), eq("CUSTOM_ORDER_IN_PRODUCTION"), eq("member@test.vn"), any());
        verify(notificationIntentPort).submitIntent(eq("ORDER_IN_PROD_INVOLVED_" + orderRef + "_staff1@mland.vn"), eq("CUSTOM_ORDER_IN_PRODUCTION_ALERT"), eq("staff1@mland.vn"), any());
        verify(notificationIntentPort).submitIntent(eq("ORDER_IN_PROD_INVOLVED_" + orderRef + "_manager1@mland.vn"), eq("CUSTOM_ORDER_IN_PRODUCTION_ALERT"), eq("manager1@mland.vn"), any());
    }

    @Test
    @DisplayName("submitStaffQuoteProposal rejects amounts below 5,000 VND (VNPay minimum) or above 1,000,000,000 VND")
    void submitStaffQuoteProposal_RejectsAmountBelow5000OrAbove1Billion() {
        var req = edu.fpt.sep490_g22.ppswbs_backend.designreview.domain.DesignRequest.builder()
                .id("dr-min-5000")
                .ownershipType("MEMBER")
                .ownerAccountId(memberAccountId)
                .build();
        when(designRequestRepository.findById("dr-min-5000")).thenReturn(Optional.of(req));

        assertThatThrownBy(() -> customOrderService.submitStaffQuoteProposal(
                "dr-min-5000", 201L, 4_999L, "VND", 72))
                .isInstanceOf(DesignReviewException.class)
                .satisfies(ex -> assertThat(((DesignReviewException) ex).getCode()).isEqualTo("QUOTE_AMOUNT_INVALID"));

        assertThatThrownBy(() -> customOrderService.submitStaffQuoteProposal(
                "dr-min-5000", 201L, 1_000_000_001L, "VND", 72))
                .isInstanceOf(DesignReviewException.class)
                .satisfies(ex -> assertThat(((DesignReviewException) ex).getCode()).isEqualTo("QUOTE_AMOUNT_INVALID"));
    }
}
