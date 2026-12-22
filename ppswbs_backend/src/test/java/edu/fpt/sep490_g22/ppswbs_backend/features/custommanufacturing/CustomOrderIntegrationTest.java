package edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing;

import com.fasterxml.jackson.databind.ObjectMapper;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.domain.DesignRequest;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.infrastructure.DesignRequestRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountId;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountSummary;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CommuneType;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.MemberAddressSnapshot;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.facade.RetailDeliveryZoneLookupPort;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.facade.WorkshopLocationSnapshot;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.facade.WorkshopOperationsFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.service.TokenVerificationService;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.service.VerifiedIdentity;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.dao.CustomOrderPaymentContextRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.dao.CustomOrderQuoteRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.dao.CustomOrderRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.dao.CustomOrderShippingQuoteRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.domain.CustomOrder;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.domain.CustomOrderPaymentContext;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.domain.CustomOrderQuote;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.domain.CustomOrderShippingQuote;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.service.CustomOrderService;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
public class CustomOrderIntegrationTest {

        @Autowired
        private MockMvc mockMvc;

        @Autowired
        private ObjectMapper objectMapper;

        @Autowired
        private CustomOrderRepository customOrderRepository;

        @Autowired
        private CustomOrderQuoteRepository customOrderQuoteRepository;

        @Autowired
        private DesignRequestRepository designRequestRepository;

        @Autowired
        private CustomOrderService customOrderService;

        @Autowired
        private CustomOrderPaymentContextRepository paymentContextRepository;

        @Autowired
        private CustomOrderShippingQuoteRepository shippingQuoteRepository;

        @Autowired
        private PlatformTransactionManager transactionManager;

        @Autowired
        private edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.dao.CustomOrderShipmentRepository customOrderShipmentRepository;

        @MockitoBean
        private TokenVerificationService tokenVerificationService;

        @MockitoBean
        private AccountFacade accountFacade;

        @MockitoBean
        private RetailDeliveryZoneLookupPort retailDeliveryZoneLookupPort;

        @MockitoBean
        private WorkshopOperationsFacade workshopOperationsFacade;

        private static final Long SHIPPING_ADDRESS_ID = 10L;
        private static final Long SHIPPING_FEE_VND = 30_000L;

        private final String memberToken = "token-member-co-it";
        private final String memberUid = "uid-member-co-it";
        private final Long memberAccountId = 5001L;

        private final String staffToken = "token-staff-co-it";
        private final String staffUid = "uid-staff-co-it";
        private final Long staffAccountId = 5002L;

        private final String managerToken = "token-manager-co-it";
        private final String managerUid = "uid-manager-co-it";
        private final Long managerAccountId = 5003L;

        private CustomOrder testOrder;

        @BeforeEach
        void setUp() {
                // Member
                when(tokenVerificationService.verify(memberToken)).thenReturn(
                                new VerifiedIdentity(memberUid, "member-co@mland.vn", true, Instant.now()));
                when(accountFacade.resolveActor(memberUid, true)).thenReturn(Optional.of(
                                new CurrentAccountActor(memberAccountId, ActorRole.MEMBER, ActorStatus.ACTIVE, true,
                                                List.of())));
                when(accountFacade.resolveAccount(memberUid)).thenReturn(Optional.of(
                                new AccountSummary(memberAccountId, ActorRole.MEMBER, ActorStatus.ACTIVE,
                                                "member-co@mland.vn", Instant.now(), Instant.now())));

                // Staff
                when(tokenVerificationService.verify(staffToken)).thenReturn(
                                new VerifiedIdentity(staffUid, "staff-co@mland.vn", true, Instant.now()));
                when(accountFacade.resolveActor(staffUid, true)).thenReturn(Optional.of(
                                new CurrentAccountActor(staffAccountId, ActorRole.STAFF, ActorStatus.ACTIVE, true,
                                                List.of(1L))));
                when(accountFacade.resolveAccount(staffUid)).thenReturn(Optional.of(
                                new AccountSummary(staffAccountId, ActorRole.STAFF, ActorStatus.ACTIVE,
                                                "staff-co@mland.vn", Instant.now(), Instant.now())));

                // Manager
                when(tokenVerificationService.verify(managerToken)).thenReturn(
                                new VerifiedIdentity(managerUid, "manager-co@mland.vn", true, Instant.now()));
                when(accountFacade.resolveActor(managerUid, true)).thenReturn(Optional.of(
                                new CurrentAccountActor(managerAccountId, ActorRole.MANAGER, ActorStatus.ACTIVE, true,
                                                List.of(1L))));
                when(accountFacade.resolveAccount(managerUid)).thenReturn(Optional.of(
                                new AccountSummary(managerAccountId, ActorRole.MANAGER, ActorStatus.ACTIVE,
                                                "manager-co@mland.vn", Instant.now(), Instant.now())));

                // Member shipping address + delivery zone quote
                MemberAddressSnapshot addr = new MemberAddressSnapshot(
                                SHIPPING_ADDRESS_ID,
                                "Nguyen Van A",
                                "0901234567",
                                "01",
                                "Hà Nội",
                                "00001",
                                "Phường Hàng Bạc",
                                CommuneType.WARD,
                                "12 Hàng Bạc",
                                "VN-2026-V1",
                                null,
                                1L);
                when(accountFacade.findShippingAddressById(new AccountId(memberAccountId), SHIPPING_ADDRESS_ID))
                                .thenReturn(Optional.of(addr));
                when(retailDeliveryZoneLookupPort.findFirstInnerCityLocationId("01", "00001"))
                                .thenReturn(Optional.of(1L));
                when(retailDeliveryZoneLookupPort.shopDeliveryFeeVnd())
                                .thenReturn(SHIPPING_FEE_VND);
                when(workshopOperationsFacade.findLocationById(1L))
                                .thenReturn(Optional.of(new WorkshopLocationSnapshot(1L, "HN-01", "Mland Hoàn Kiếm", true)));
                when(workshopOperationsFacade.listActiveLocations())
                                .thenReturn(List.of(new WorkshopLocationSnapshot(1L, "HN-01", "Mland Hoàn Kiếm", true)));

                // Create design request fixture
                String designRequestId = "DR-" + UUID.randomUUID().toString().substring(0, 8);
                DesignRequest dr = DesignRequest.builder()
                                .id(designRequestId)
                                .requestReference("DR-REF-" + UUID.randomUUID().toString().substring(0, 8))
                                .ownerAccountId(memberAccountId)
                                .ownershipType("MEMBER")
                                .description("Nhẫn gia công tùy chỉnh cho Integration Test")
                                .requestVersion(1)
                                .idempotencyKey("idemp-dr-" + UUID.randomUUID())
                                .requestStatus("ACTIVE")
                                .reviewStatus(edu.fpt.sep490_g22.ppswbs_backend.designreview.domain.ReviewStatus.NEED_REVIEW)
                                .createdAt(Instant.now())
                                .updatedAt(Instant.now())
                                .build();
                designRequestRepository.save(dr);

                // Create CustomOrder fixture
                String orderId = "CO-" + UUID.randomUUID().toString().substring(0, 8);
                testOrder = CustomOrder.builder()
                                .id(orderId)
                                .customOrderReference("REF-" + orderId)
                                .memberAccountId(memberAccountId)
                                .designRequestId(designRequestId)
                                .status("PAID")
                                .productionStatus("QUEUED_FOR_PRODUCTION")
                                .fulfilmentStatus("PREPARING")
                                .createdAt(Instant.now())
                                .updatedAt(Instant.now())
                                .build();
                customOrderRepository.save(testOrder);

                // Create Quote fixture
                CustomOrderQuote quote = CustomOrderQuote.builder()
                                .id("QT-" + UUID.randomUUID().toString().substring(0, 8))
                                .designRequestId(designRequestId)
                                .customOrderId(orderId)
                                .quoteReference("QREF-" + orderId)
                                .quoteGeneration(1)
                                .totalAmount(5_000_000L)
                                .currency("VND")
                                .expiresAt(Instant.now().plus(7, ChronoUnit.DAYS))
                                .status("PAID")
                                .approvedByManager(true)
                                .paymentStatus("PAID")
                                .build();
                customOrderQuoteRepository.save(quote);
        }

        @Test
        void whenMemberListsOrders_thenReturns200WithOrderList() throws Exception {
                mockMvc.perform(get("/api/v1/members/me/custom-orders")
                                .header("Authorization", "Bearer " + memberToken))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.items").isArray())
                                .andExpect(jsonPath("$.items[0].customOrderReference")
                                                .value(testOrder.getCustomOrderReference()))
                                .andExpect(jsonPath("$.items[0].status").value("PAID"));
        }

        @Test
        void whenOperationsViewsOrder_thenStaffAccessSucceedsAndMemberForbidden() throws Exception {
                // Staff accessing operations endpoint -> 200 OK
                mockMvc.perform(get("/api/v1/staff/custom-orders/" + testOrder.getId())
                                .header("Authorization", "Bearer " + staffToken))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.customOrderReference")
                                                .value(testOrder.getCustomOrderReference()));

                // Member accessing operations endpoint -> 403 Forbidden
                mockMvc.perform(get("/api/v1/staff/custom-orders/" + testOrder.getId())
                                .header("Authorization", "Bearer " + memberToken))
                                .andExpect(status().isForbidden());
        }

        @Test
        void whenStaffUpdatesStatus_thenStatusTransitionsCorrectly() throws Exception {
                Map<String, String> body = Map.of(
                                "status", "IN_PRODUCTION",
                                "productionStatus", "IN_PRODUCTION");

                mockMvc.perform(post("/api/v1/staff/custom-orders/" + testOrder.getId() + "/status")
                                .header("Authorization", "Bearer " + staffToken)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(body)))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.status").value("IN_PRODUCTION"))
                                .andExpect(jsonPath("$.productionStatus").value("IN_PRODUCTION"));
        }

        @Test
        void shouldExecuteFullQuoteLifecycle() throws Exception {
                // Create fresh design request (no CustomOrder exists before Manager approval)
                String drId = "DR-QUOTE-" + UUID.randomUUID().toString().substring(0, 8);
                DesignRequest dr = DesignRequest.builder()
                                .id(drId)
                                .requestReference("DR-REF-" + drId)
                                .ownerAccountId(memberAccountId)
                                .ownershipType("MEMBER")
                                .description("Yêu cầu thiết kế nhẫn vàng đính đá")
                                .requestVersion(1)
                                .idempotencyKey("idemp-dr-" + UUID.randomUUID())
                                .requestStatus("ACTIVE")
                                .reviewStatus(edu.fpt.sep490_g22.ppswbs_backend.designreview.domain.ReviewStatus.NEED_REVIEW)
                                .createdAt(Instant.now())
                                .updatedAt(Instant.now())
                                .build();
                designRequestRepository.save(dr);

                // Step 1: Staff submits decision ACCEPTED + quotedAmount + validityHours atomically -> QUOTE_PENDING, no CO yet
                Map<String, Object> decisionBody = Map.of(
                                "decision", "ACCEPTED",
                                "designVersion", 1,
                                "quotedAmount", 8_500_000L,
                                "quoteValidityHours", 48,
                                "reason", "Báo giá gia công nhẫn đá quý");

                mockMvc.perform(post("/api/v1/design-requests/" + drId + "/decisions")
                                .header("Authorization", "Bearer " + staffToken)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(decisionBody)))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.reviewStatus").value("QUOTE_PENDING"))
                                .andExpect(jsonPath("$.nextAction").value("AWAITING_MANAGER_APPROVAL"));

                org.junit.jupiter.api.Assertions.assertTrue(
                                customOrderRepository.findByDesignRequestId(drId).isEmpty(),
                                "CustomOrder must not be created before Manager approves quote");

                // Step 2: Staff attempts approval -> forbidden 403 (Staff cannot self-approve)
                mockMvc.perform(post("/api/v1/design-requests/" + drId + "/quote/approve")
                                .header("Authorization", "Bearer " + staffToken)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{}"))
                                .andExpect(status().isForbidden())
                                .andExpect(jsonPath("$.code").value("REVIEW_NOT_AUTHORIZED"));

                // Step 3: Member cannot modify quote or approve quote -> forbidden 403
                Map<String, Object> quoteBody = Map.of(
                                "totalAmount", "8500000",
                                "currency", "VND",
                                "quoteExpiresAt", Instant.now().plus(3, ChronoUnit.DAYS).toString(),
                                "managerReason", "Báo giá gia công nhẫn đá quý");
                mockMvc.perform(post("/api/v1/design-requests/" + drId + "/quote")
                                .header("Authorization", "Bearer " + memberToken)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(quoteBody)))
                                .andExpect(status().isForbidden());

                mockMvc.perform(post("/api/v1/design-requests/" + drId + "/quote/approve")
                                .header("Authorization", "Bearer " + memberToken)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{}"))
                                .andExpect(status().isForbidden());

                // Step 4: Manager approves quote -> quote status QUOTE_READY, approvedByManager = true, CO newly created in FULL_PAYMENT_PENDING
                Map<String, String> approveBody = Map.of(
                                "managerReason", "Phê duyệt mức giá gia công 8.500.000 VND");

                mockMvc.perform(post("/api/v1/design-requests/" + drId + "/quote/approve")
                                .header("Authorization", "Bearer " + managerToken)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(approveBody)))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.status").value("QUOTE_READY"))
                                .andExpect(jsonPath("$.approvedByManager").value(true));

                CustomOrder finalizedCo = customOrderRepository.findByDesignRequestId(drId).orElseThrow();
                org.junit.jupiter.api.Assertions.assertEquals("FULL_PAYMENT_PENDING", finalizedCo.getStatus());
        }

        @Test
        void shouldEnforceFullPaymentAndPreventSplitOrCart() throws Exception {
                String drId = saveDesignRequest("DR-PAY", edu.fpt.sep490_g22.ppswbs_backend.designreview.domain.ReviewStatus.ACCEPTED);
                // Setup order in FULL_PAYMENT_PENDING with quote QUOTE_READY
                String orderId = "CO-PAY-" + UUID.randomUUID().toString().substring(0, 8);
                CustomOrder co = CustomOrder.builder()
                                .id(orderId)
                                .customOrderReference("REF-" + orderId)
                                .memberAccountId(memberAccountId)
                                .designRequestId(drId)
                                .status("FULL_PAYMENT_PENDING")
                                .createdAt(Instant.now())
                                .updatedAt(Instant.now())
                                .build();
                customOrderRepository.save(co);

                CustomOrderQuote quote = CustomOrderQuote.builder()
                                .id("QT-PAY-" + UUID.randomUUID().toString().substring(0, 8))
                                .designRequestId(drId)
                                .customOrderId(orderId)
                                .quoteReference("QREF-" + orderId)
                                .quoteGeneration(1)
                                .totalAmount(5_000_000L)
                                .currency("VND")
                                .expiresAt(Instant.now().plus(7, ChronoUnit.DAYS))
                                .status("QUOTE_READY")
                                .approvedByManager(true)
                                .paymentStatus("UNPAID")
                                .paymentMode("FULL_CUSTOM_ORDER_PAYMENT")
                                .createdAt(Instant.now())
                                .updatedAt(Instant.now())
                                .build();
                customOrderQuoteRepository.save(quote);

                Long shippingQuoteId = seedShippingQuoteId(orderId, 5_000_000L);

                // Member triggers 100% full payment (quotedAmount + shippingFee, no deposit/installment)
                mockMvc.perform(post("/api/v1/members/me/custom-orders/" + orderId + "/payment")
                                .header("Authorization", "Bearer " + memberToken)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of(
                                                "addressId", SHIPPING_ADDRESS_ID,
                                                "shippingQuoteId", shippingQuoteId))))
                                .andExpect(status().isCreated())
                                .andExpect(jsonPath("$.paymentUrl").exists());

                // Retrieve created payment context
                List<CustomOrderPaymentContext> contexts = paymentContextRepository.findAll();
                CustomOrderPaymentContext context = contexts.stream()
                                .filter(c -> orderId.equals(c.getCustomOrderId()))
                                .findFirst()
                                .orElseThrow(() -> new AssertionError("Payment context must be registered"));

                String merchantRef = context.getMerchantReference();
                org.junit.jupiter.api.Assertions.assertNotNull(merchantRef);

                long expectedTotal = 5_000_000L + SHIPPING_FEE_VND;
                // Simulate VNPay verified full payment callback
                customOrderService.applyVerifiedFullPayment(
                                co.getCustomOrderReference(),
                                merchantRef,
                                "VNPAY-TXN-SUCCESS-12345",
                                expectedTotal,
                                "VND");

                // Verify order transitioned to PAID once
                CustomOrder paidOrder = customOrderRepository.findById(orderId).orElseThrow();
                org.junit.jupiter.api.Assertions.assertEquals("PAID", paidOrder.getStatus());
                org.junit.jupiter.api.Assertions.assertEquals("PENDING", paidOrder.getProductionStatus());

                CustomOrderQuote paidQuote = customOrderQuoteRepository.findById(quote.getId()).orElseThrow();
                org.junit.jupiter.api.Assertions.assertEquals("PAID", paidQuote.getStatus());

                // Replay callback with exact same transaction -> Idempotency check: no error,
                // status remains PAID
                customOrderService.applyVerifiedFullPayment(
                                co.getCustomOrderReference(),
                                merchantRef,
                                "VNPAY-TXN-SUCCESS-12345",
                                expectedTotal,
                                "VND");

                CustomOrder replayedOrder = customOrderRepository.findById(orderId).orElseThrow();
                org.junit.jupiter.api.Assertions.assertEquals("PAID", replayedOrder.getStatus());
        }

        @Test
        void whenPaymentAmountMismatched_thenRequiresReviewAndOrderNotPaid() throws Exception {
                String drId = saveDesignRequest("DR-MISMATCH", edu.fpt.sep490_g22.ppswbs_backend.designreview.domain.ReviewStatus.ACCEPTED);
                String orderId = "CO-MISMATCH-" + UUID.randomUUID().toString().substring(0, 8);
                CustomOrder co = CustomOrder.builder()
                                .id(orderId)
                                .customOrderReference("REF-" + orderId)
                                .memberAccountId(memberAccountId)
                                .designRequestId(drId)
                                .status("FULL_PAYMENT_PENDING")
                                .createdAt(Instant.now())
                                .updatedAt(Instant.now())
                                .build();
                customOrderRepository.save(co);

                CustomOrderQuote quote = CustomOrderQuote.builder()
                                .id("QT-MISMATCH-" + UUID.randomUUID().toString().substring(0, 8))
                                .designRequestId(drId)
                                .customOrderId(orderId)
                                .quoteReference("QREF-" + orderId)
                                .quoteGeneration(1)
                                .totalAmount(5_000_000L)
                                .currency("VND")
                                .expiresAt(Instant.now().plus(7, ChronoUnit.DAYS))
                                .status("QUOTE_READY")
                                .approvedByManager(true)
                                .paymentStatus("UNPAID")
                                .paymentMode("FULL_CUSTOM_ORDER_PAYMENT")
                                .createdAt(Instant.now())
                                .updatedAt(Instant.now())
                                .build();
                customOrderQuoteRepository.save(quote);

                Long shippingQuoteId = seedShippingQuoteId(orderId, 5_000_000L);

                // Initiate payment
                mockMvc.perform(post("/api/v1/members/me/custom-orders/" + orderId + "/payment")
                                .header("Authorization", "Bearer " + memberToken)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of(
                                                "addressId", SHIPPING_ADDRESS_ID,
                                                "shippingQuoteId", shippingQuoteId))))
                                .andExpect(status().isCreated());

                CustomOrderPaymentContext context = paymentContextRepository.findAll().stream()
                                .filter(c -> orderId.equals(c.getCustomOrderId()))
                                .findFirst()
                                .orElseThrow();

                // Mismatched amount: expected 5_030_000L, provider callback sends 4_000_000L
                customOrderService.applyVerifiedFullPayment(
                                co.getCustomOrderReference(),
                                context.getMerchantReference(),
                                "VNPAY-TXN-MISMATCH",
                                4_000_000L,
                                "VND");

                // Order remains FULL_PAYMENT_PENDING (NOT marked PAID)
                CustomOrder stillPendingOrder = customOrderRepository.findById(orderId).orElseThrow();
                org.junit.jupiter.api.Assertions.assertEquals("FULL_PAYMENT_PENDING", stillPendingOrder.getStatus());

                // Context marked REVIEW_REQUIRED
                CustomOrderPaymentContext updatedContext = paymentContextRepository.findById(context.getId())
                                .orElseThrow();
                org.junit.jupiter.api.Assertions.assertEquals("REVIEW_REQUIRED", updatedContext.getStatus());
        }

        @Test
        void quoteCommandsAreLockedOnceTheOrderIsApprovedOrPaid() throws Exception {
                DesignRequest request = designRequestRepository.findById(testOrder.getDesignRequestId()).orElseThrow();
                request.setReviewStatus(edu.fpt.sep490_g22.ppswbs_backend.designreview.domain.ReviewStatus.ACCEPTED);
                designRequestRepository.save(request);
                CustomOrderQuote paid = customOrderQuoteRepository
                                .findTopByCustomOrderIdOrderByQuoteGenerationDesc(testOrder.getId()).orElseThrow();
                paid.setExpiresAt(Instant.now().minus(1, ChronoUnit.DAYS));
                customOrderQuoteRepository.save(paid);
                long quotes = customOrderQuoteRepository.countByCustomOrderId(testOrder.getId());

                for (String state : List.of("FULL_PAYMENT_PENDING", "PAID", "IN_PRODUCTION", "READY_FOR_FULFILMENT", "CLOSED", "CANCELLED")) {
                        testOrder.setStatus(state);
                        customOrderRepository.save(testOrder);

                        prepareQuote(request.getId(), staffToken)
                                        .andExpect(status().isConflict())
                                        .andExpect(jsonPath("$.code").value("CUSTOM_ORDER_QUOTE_LOCKED"));
                        prepareQuote(request.getId(), managerToken)
                                        .andExpect(status().isForbidden())
                                        .andExpect(jsonPath("$.code").value("REVIEW_NOT_AUTHORIZED"));
                        approveByDesignRequest(request.getId())
                                        .andExpect(status().isConflict())
                                        .andExpect(jsonPath("$.code").value("CUSTOM_ORDER_QUOTE_LOCKED"));

                        org.junit.jupiter.api.Assertions.assertEquals(state,
                                        customOrderRepository.findById(testOrder.getId()).orElseThrow().getStatus());
                }
                org.junit.jupiter.api.Assertions.assertEquals(quotes,
                                customOrderQuoteRepository.countByCustomOrderId(testOrder.getId()));
                org.junit.jupiter.api.Assertions.assertEquals("PAID",
                                customOrderQuoteRepository.findById(paid.getId()).orElseThrow().getStatus());
        }

        @Test
        void onlyPendingQuoteOnQuotePendingRequestCanBeApproved() throws Exception {
                String drId = saveDesignRequest("DR-LATEST", edu.fpt.sep490_g22.ppswbs_backend.designreview.domain.ReviewStatus.QUOTE_PENDING);
                CustomOrderQuote rejectedGen1 = pendingQuote(drId, null, 1);
                rejectedGen1.setStatus("REJECTED_BY_MANAGER");
                customOrderQuoteRepository.save(rejectedGen1);

                CustomOrderQuote latestPending = customOrderQuoteRepository.save(pendingQuote(drId, null, 2));

                // Approving latest pending quote succeeds once
                approveByDesignRequest(drId)
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.quoteReference").value(latestPending.getQuoteReference()))
                                .andExpect(jsonPath("$.status").value("QUOTE_READY"))
                                .andExpect(jsonPath("$.approvedByManager").value(true));

                // Second approve attempt on locked/accepted request is refused with 409 CUSTOM_ORDER_QUOTE_LOCKED
                approveByDesignRequest(drId)
                                .andExpect(status().isConflict())
                                .andExpect(jsonPath("$.code").value("CUSTOM_ORDER_QUOTE_LOCKED"));
        }

        @Test
        void shouldEnforceStrictStateTransitionsAndMultiRoleSync() throws Exception {
                String drId = saveDesignRequest("DR-SYNC", edu.fpt.sep490_g22.ppswbs_backend.designreview.domain.ReviewStatus.ACCEPTED);
                // Setup order in PAID state
                String coId = "CO-SYNC-" + UUID.randomUUID().toString().substring(0, 8);
                CustomOrder co = CustomOrder.builder()
                                .id(coId)
                                .customOrderReference("REF-" + coId)
                                .memberAccountId(memberAccountId)
                                .designRequestId(drId)
                                .fulfilmentMethod("SHOP_DELIVERY")
                                .deliveryWindow("ANY_TIME")
                                .recipientName("Nguyen Van A")
                                .recipientPhone("0901234567")
                                .shippingAddress("12 Hang Bac, Hoan Kiem, Ha Noi")
                                .status("PAID")
                                .productionStatus("PENDING")
                                .createdAt(Instant.now())
                                .updatedAt(Instant.now())
                                .build();
                customOrderRepository.save(co);

                CustomOrderQuote paidQuote = CustomOrderQuote.builder()
                                .id("QT-SYNC-" + UUID.randomUUID().toString().substring(0, 8))
                                .designRequestId(drId)
                                .customOrderId(coId)
                                .quoteReference("QREF-" + coId)
                                .quoteGeneration(1)
                                .totalAmount(5_000_000L)
                                .currency("VND")
                                .expiresAt(Instant.now().plus(7, ChronoUnit.DAYS))
                                .status("PAID")
                                .approvedByManager(true)
                                .paymentStatus("PAID")
                                .paymentMode("FULL_CUSTOM_ORDER_PAYMENT")
                                .createdAt(Instant.now())
                                .updatedAt(Instant.now())
                                .build();
                customOrderQuoteRepository.save(paidQuote);

                // 1. Negative: Attempt to skip stage from PAID directly to CLOSED -> 409
                // CUSTOM_ORDER_STATUS_CONFLICT
                mockMvc.perform(post("/api/v1/staff/custom-orders/" + coId + "/status")
                                .header("Authorization", "Bearer " + staffToken)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of(
                                                "status", "CLOSED",
                                                "productionStatus", "COMPLETED",
                                                "fulfilmentStatus", "DELIVERED"))))
                                .andExpect(status().isConflict())
                                .andExpect(jsonPath("$.code").value("CUSTOM_ORDER_STATUS_CONFLICT"));

                // 2. Negative: Attempt to set invalid status PRODUCTION_FAILED -> 400
                // CUSTOM_ORDER_STATUS_INVALID
                mockMvc.perform(post("/api/v1/staff/custom-orders/" + coId + "/status")
                                .header("Authorization", "Bearer " + staffToken)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of(
                                                "status", "PRODUCTION_FAILED",
                                                "productionStatus", "FAILED"))))
                                .andExpect(status().isBadRequest())
                                .andExpect(jsonPath("$.code").value("CUSTOM_ORDER_STATUS_INVALID"));

                // 3. Step 1: Transition PAID -> IN_PRODUCTION
                mockMvc.perform(post("/api/v1/staff/custom-orders/" + coId + "/status")
                                .header("Authorization", "Bearer " + staffToken)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of(
                                                "status", "IN_PRODUCTION",
                                                "productionStatus", "IN_PRODUCTION"))))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.status").value("IN_PRODUCTION"))
                                .andExpect(jsonPath("$.productionStatus").value("IN_PRODUCTION"));

                // Member verifies status is synchronized to IN_PRODUCTION
                mockMvc.perform(get("/api/v1/members/me/custom-orders")
                                .header("Authorization", "Bearer " + memberToken))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.items[?(@.customOrderReference == '"
                                                + co.getCustomOrderReference() + "')].status").value("IN_PRODUCTION"));

                // 4. Negative: Attempt to rollback from IN_PRODUCTION back to PAID -> 400
                mockMvc.perform(post("/api/v1/staff/custom-orders/" + coId + "/status")
                                .header("Authorization", "Bearer " + staffToken)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of(
                                                "status", "PAID"))))
                                .andExpect(status().isBadRequest());

                // 5. Step 2: Transition IN_PRODUCTION -> READY_FOR_FULFILMENT
                mockMvc.perform(post("/api/v1/staff/custom-orders/" + coId + "/status")
                                .header("Authorization", "Bearer " + staffToken)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of(
                                                "status", "READY_FOR_FULFILMENT",
                                                "productionStatus", "COMPLETED",
                                                "fulfilmentStatus", "READY_FOR_FULFILMENT"))))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.status").value("READY_FOR_FULFILMENT"))
                                .andExpect(jsonPath("$.productionStatus").value("COMPLETED"))
                                .andExpect(jsonPath("$.fulfilmentStatus").value("READY_FOR_FULFILMENT"));

                // Member verifies status is synchronized to READY_FOR_FULFILMENT and tracking
                // number generated
                mockMvc.perform(get("/api/v1/members/me/custom-orders")
                                .header("Authorization", "Bearer " + memberToken))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.items[?(@.customOrderReference == '"
                                                + co.getCustomOrderReference() + "')].status")
                                                .value("READY_FOR_FULFILMENT"))
                                .andExpect(jsonPath("$.items[?(@.customOrderReference == '"
                                                + co.getCustomOrderReference() + "')].trackingNumber").exists());

                // Negative: Direct transition to CLOSED by Staff is rejected (Method 1B courier
                // rule)
                mockMvc.perform(post("/api/v1/staff/custom-orders/" + coId + "/status")
                                .header("Authorization", "Bearer " + staffToken)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of(
                                                "status", "CLOSED",
                                                "productionStatus", "COMPLETED",
                                                "fulfilmentStatus", "DELIVERED"))))
                                .andExpect(status().isConflict())
                                .andExpect(jsonPath("$.code").value("CUSTOM_ORDER_STATUS_CONFLICT"));

                // 6. Step 3: Staff transitions SHOP_DELIVERY shipment: PACKED -> TAKE -> SCHEDULE -> DEPART -> DELIVERED
                when(accountFacade.findAccountPhoneNumber(staffAccountId)).thenReturn(Optional.of("0909000111"));
                when(accountFacade.findAccountFullName(staffAccountId)).thenReturn(Optional.of("Staff Mland"));

                mockMvc.perform(post("/api/v1/staff/custom-orders/" + coId + "/shipment/transitions")
                                .header("Authorization", "Bearer " + staffToken)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of("action", "PACKED"))))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.fulfilmentStatus").value("AWAITING_SHIPPER"));

                mockMvc.perform(post("/api/v1/staff/custom-orders/" + coId + "/shipment/transitions")
                                .header("Authorization", "Bearer " + staffToken)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of("action", "TAKE"))))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.fulfilmentStatus").value("SCHEDULING"));

                String tomorrow = java.time.LocalDate.now(java.time.ZoneId.of("Asia/Ho_Chi_Minh")).plusDays(1).toString();
                mockMvc.perform(post("/api/v1/staff/custom-orders/" + coId + "/shipment/transitions")
                                .header("Authorization", "Bearer " + staffToken)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of(
                                                "action", "SCHEDULE",
                                                "appointmentDate", tomorrow,
                                                "appointmentSlot", "MORNING"))))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.fulfilmentStatus").value("SCHEDULED"));

                // Departing before the scheduled appointment window is blocked (409)
                mockMvc.perform(post("/api/v1/staff/custom-orders/" + coId + "/shipment/transitions")
                                .header("Authorization", "Bearer " + staffToken)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of("action", "DEPART"))))
                                .andExpect(status().isConflict())
                                .andExpect(jsonPath("$.code").value("DELIVERY_BEFORE_APPOINTMENT"));

                // Simulate appointment time reached so DEPART can proceed regardless of wall-clock hour
                var shipmentForDepart = customOrderShipmentRepository.findByCustomOrderId(coId).orElseThrow();
                shipmentForDepart.setAppointmentDate(
                                java.time.LocalDate.now(java.time.ZoneId.of("Asia/Ho_Chi_Minh")).minusDays(1));
                customOrderShipmentRepository.saveAndFlush(shipmentForDepart);

                mockMvc.perform(post("/api/v1/staff/custom-orders/" + coId + "/shipment/transitions")
                                .header("Authorization", "Bearer " + staffToken)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of("action", "DEPART"))))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.status").value("DELIVERING"))
                                .andExpect(jsonPath("$.fulfilmentStatus").value("OUT_FOR_DELIVERY"));

                mockMvc.perform(get("/api/v1/members/me/custom-orders")
                                .header("Authorization", "Bearer " + memberToken))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.items[?(@.customOrderReference == '"
                                                + co.getCustomOrderReference() + "')].status").value("DELIVERING"));

                mockMvc.perform(post("/api/v1/staff/custom-orders/" + coId + "/shipment/transitions")
                                .header("Authorization", "Bearer " + staffToken)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of("action", "DELIVERED"))))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.status").value("CLOSED"))
                                .andExpect(jsonPath("$.fulfilmentStatus").value("DELIVERED"));

                // Both Staff and Member see CLOSED / DELIVERED
                mockMvc.perform(get("/api/v1/staff/custom-orders/" + coId)
                                .header("Authorization", "Bearer " + staffToken))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.status").value("CLOSED"))
                                .andExpect(jsonPath("$.fulfilmentStatus").value("DELIVERED"));

                mockMvc.perform(get("/api/v1/members/me/custom-orders")
                                .header("Authorization", "Bearer " + memberToken))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.items[?(@.customOrderReference == '"
                                                + co.getCustomOrderReference() + "')].status").value("CLOSED"))
                                .andExpect(jsonPath("$.items[?(@.customOrderReference == '"
                                                + co.getCustomOrderReference() + "')].fulfilmentStatus")
                                                .value("DELIVERED"));
        }

        @Test
        void shouldEnforce10MinutePaymentWindowDecoupledFromQuote() throws Exception {
                String drId = saveDesignRequest("DR-10M", edu.fpt.sep490_g22.ppswbs_backend.designreview.domain.ReviewStatus.ACCEPTED);
                String coId = "CO-10M-" + UUID.randomUUID().toString().substring(0, 8);
                CustomOrder co = CustomOrder.builder()
                                .id(coId)
                                .customOrderReference(coId)
                                .memberAccountId(memberAccountId)
                                .designRequestId(drId)
                                .status("FULL_PAYMENT_PENDING")
                                .createdAt(Instant.now())
                                .updatedAt(Instant.now())
                                .build();
                customOrderRepository.save(co);

                // Quote valid for 72h (test 7 days)
                CustomOrderQuote quote = CustomOrderQuote.builder()
                                .id("QT-10M-" + UUID.randomUUID().toString().substring(0, 8))
                                .designRequestId(drId)
                                .customOrderId(coId)
                                .quoteReference("QREF-" + coId)
                                .quoteGeneration(1)
                                .totalAmount(4_000_000L)
                                .currency("VND")
                                .expiresAt(Instant.now().plus(7, ChronoUnit.DAYS))
                                .status("QUOTE_READY")
                                .approvedByManager(true)
                                .paymentStatus("UNPAID")
                                .paymentMode("FULL_CUSTOM_ORDER_PAYMENT")
                                .createdAt(Instant.now())
                                .updatedAt(Instant.now())
                                .build();
                customOrderQuoteRepository.save(quote);

                Long shippingQuoteId = seedShippingQuoteId(coId, 4_000_000L);

                // Member initiates payment
                mockMvc.perform(post("/api/v1/members/me/custom-orders/" + coId + "/payment")
                                .header("Authorization", "Bearer " + memberToken)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of(
                                                "addressId", SHIPPING_ADDRESS_ID,
                                                "shippingQuoteId", shippingQuoteId))))
                                .andExpect(status().isCreated())
                                .andExpect(jsonPath("$.paymentUrl").exists());

                // Verify payment context has 10-minute expiry (not 7 days)
                var context = paymentContextRepository.findAll().stream()
                                .filter(c -> coId.equals(c.getCustomOrderId()))
                                .findFirst()
                                .orElseThrow();
                Instant expiresAt = context.getExpiresAt();
                org.junit.jupiter.api.Assertions.assertNotNull(expiresAt);
                long minutesUntilExpiry = java.time.Duration.between(Instant.now(), expiresAt).toMinutes();
                org.junit.jupiter.api.Assertions.assertTrue(minutesUntilExpiry <= 10 && minutesUntilExpiry >= 9,
                                "Payment window must be capped at 10 minutes, was: " + minutesUntilExpiry);

                // Verify Browser Return redirect routes directly to custom order detail
                mockMvc.perform(get("/payment/vnpay/return")
                                .param("vnp_ResponseCode", "00")
                                .param("vnp_TxnRef", context.getMerchantReference())
                                .param("vnp_OrderInfo", "Custom Order: " + co.getCustomOrderReference())
                                .param("vnp_Amount", String.valueOf((4_000_000L + SHIPPING_FEE_VND) * 100)))
                                .andExpect(status().is3xxRedirection())
                                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.header()
                                                .string("Location",
                                                                org.hamcrest.Matchers.containsString(
                                                                                "/account/my-custom-orders/" + co
                                                                                                .getCustomOrderReference())));
        }

        @Test
        void managerQuoteRejectReturnsDesignRequestToNeedReview_andExpiredPendingOrderAutoCancels() throws Exception {
                // Part A: Internal loop — Manager rejects pending quote -> DR returns to NEED_REVIEW -> Staff re-submits gen 2
                String drId = saveDesignRequest("DR-LOOP", edu.fpt.sep490_g22.ppswbs_backend.designreview.domain.ReviewStatus.NEED_REVIEW);
                mockMvc.perform(post("/api/v1/design-requests/" + drId + "/decisions")
                                .header("Authorization", "Bearer " + staffToken)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of(
                                                "decision", "ACCEPTED",
                                                "designVersion", 1,
                                                "quotedAmount", 6_500_000L,
                                                "quoteValidityHours", 48,
                                                "reason", "Đề xuất giá lần 1"))))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.reviewStatus").value("QUOTE_PENDING"));

                mockMvc.perform(post("/api/v1/design-requests/" + drId + "/quote/reject")
                                .header("Authorization", "Bearer " + managerToken)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of(
                                                "managerReason", "Giá vàng tăng, cần điều chỉnh báo giá lên 7.000.000 đ"))))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.status").value("REJECTED_BY_MANAGER"));

                DesignRequest afterReject = designRequestRepository.findById(drId).orElseThrow();
                org.junit.jupiter.api.Assertions.assertEquals(
                                edu.fpt.sep490_g22.ppswbs_backend.designreview.domain.ReviewStatus.NEED_REVIEW,
                                afterReject.getReviewStatus());

                mockMvc.perform(post("/api/v1/design-requests/" + drId + "/decisions")
                                .header("Authorization", "Bearer " + staffToken)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of(
                                                "decision", "ACCEPTED",
                                                "designVersion", afterReject.getRequestVersion(),
                                                "quotedAmount", 7_000_000L,
                                                "quoteValidityHours", 72,
                                                "reason", "Cập nhật báo giá lần 2"))))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.reviewStatus").value("QUOTE_PENDING"));

                // Part B: Overdue FULL_PAYMENT_PENDING order lazy-cancels to CANCELLED on read and refuses payment (422)
                String expiredDrId = saveDesignRequest("DR-EXP", edu.fpt.sep490_g22.ppswbs_backend.designreview.domain.ReviewStatus.ACCEPTED);
                String expCoId = "CO-EXP-" + UUID.randomUUID().toString().substring(0, 8);
                customOrderRepository.save(CustomOrder.builder()
                                .id(expCoId)
                                .customOrderReference("REF-" + expCoId)
                                .memberAccountId(memberAccountId)
                                .designRequestId(expiredDrId)
                                .status("FULL_PAYMENT_PENDING")
                                .createdAt(Instant.now().minus(3, ChronoUnit.DAYS))
                                .updatedAt(Instant.now().minus(3, ChronoUnit.DAYS))
                                .build());
                customOrderQuoteRepository.save(CustomOrderQuote.builder()
                                .id("QT-EXP-" + UUID.randomUUID().toString().substring(0, 8))
                                .designRequestId(expiredDrId)
                                .customOrderId(expCoId)
                                .quoteReference("QREF-" + expCoId)
                                .quoteGeneration(1)
                                .totalAmount(4_500_000L)
                                .currency("VND")
                                .expiresAt(Instant.now().minus(1, ChronoUnit.HOURS))
                                .status("QUOTE_READY")
                                .approvedByManager(true)
                                .paymentStatus("UNPAID")
                                .paymentMode("FULL_CUSTOM_ORDER_PAYMENT")
                                .build());

                mockMvc.perform(get("/api/v1/members/me/custom-orders/" + expCoId)
                                .header("Authorization", "Bearer " + memberToken))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.status").value("CANCELLED"))
                                .andExpect(jsonPath("$.cancellationReason").value("QUOTE_EXPIRED_AUTO_CANCEL"));

                mockMvc.perform(post("/api/v1/members/me/custom-orders/" + expCoId + "/payment")
                                .header("Authorization", "Bearer " + memberToken)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{}"))
                                .andExpect(status().isUnprocessableEntity())
                                .andExpect(jsonPath("$.code").value("ORDER_CANCELLED"));
        }

        @Test
        void unverifiedMemberCanReadCustomOrdersButReceives403EmailNotVerifiedOnMutations() throws Exception {
                String unverifiedToken = "token-member-unverified-co";
                when(tokenVerificationService.verify(unverifiedToken)).thenReturn(
                                new VerifiedIdentity(memberUid, "member-co@mland.vn", false, Instant.now()));
                when(accountFacade.resolveActor(memberUid, false)).thenReturn(Optional.of(
                                new CurrentAccountActor(memberAccountId, ActorRole.MEMBER, ActorStatus.ACTIVE, false,
                                                List.of())));

                mockMvc.perform(get("/api/v1/members/me/custom-orders")
                                .header("Authorization", "Bearer " + unverifiedToken))
                                .andExpect(status().isOk());

                mockMvc.perform(post("/api/v1/members/me/custom-orders/" + testOrder.getId() + "/shipping-quote")
                                .header("Authorization", "Bearer " + unverifiedToken)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{\"addressId\":1}"))
                                .andExpect(status().isForbidden())
                                .andExpect(jsonPath("$.code").value("EMAIL_NOT_VERIFIED"));

                mockMvc.perform(post("/api/v1/members/me/custom-orders/" + testOrder.getId() + "/payment")
                                .header("Authorization", "Bearer " + unverifiedToken)
                                .header("Idempotency-Key", "idemp-co-unverified-pay")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{}"))
                                .andExpect(status().isForbidden())
                                .andExpect(jsonPath("$.code").value("EMAIL_NOT_VERIFIED"));

                mockMvc.perform(post("/api/v1/members/me/custom-orders/" + testOrder.getId() + "/cancel")
                                .header("Authorization", "Bearer " + unverifiedToken))
                                .andExpect(status().isForbidden())
                                .andExpect(jsonPath("$.code").value("EMAIL_NOT_VERIFIED"));
        }

        private String saveDesignRequest(String prefix, edu.fpt.sep490_g22.ppswbs_backend.designreview.domain.ReviewStatus status) {
                String id = prefix + "-" + UUID.randomUUID().toString().substring(0, 8);
                designRequestRepository.save(DesignRequest.builder()
                                .id(id)
                                .requestReference("REF-" + id)
                                .ownerAccountId(memberAccountId)
                                .ownershipType("MEMBER")
                                .description("Yêu cầu thiết kế kiểm thử")
                                .requestVersion(1)
                                .idempotencyKey("idemp-" + id)
                                .requestStatus("ACTIVE")
                                .reviewStatus(status)
                                .createdAt(Instant.now())
                                .updatedAt(Instant.now())
                                .build());
                return id;
        }

        @Test
        void memberCanCalculateGhtkShippingQuoteViaEndpoint() throws Exception {
                TransactionTemplate requiresNew = new TransactionTemplate(transactionManager);
                requiresNew.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);

                String drId = "DR-SQ-" + UUID.randomUUID().toString().substring(0, 8);
                String coId = "CO-SQ-" + UUID.randomUUID().toString().substring(0, 8);
                String quoteId = "QT-SQ-" + UUID.randomUUID().toString().substring(0, 8);

                requiresNew.executeWithoutResult(status -> {
                        designRequestRepository.save(DesignRequest.builder()
                                        .id(drId)
                                        .requestReference("REF-" + drId)
                                        .ownerAccountId(memberAccountId)
                                        .ownershipType("MEMBER")
                                        .description("Kiểm thử SHOP_DELIVERY shipping quote")
                                        .requestVersion(1)
                                        .idempotencyKey("idemp-" + drId)
                                        .requestStatus("ACTIVE")
                                        .reviewStatus(edu.fpt.sep490_g22.ppswbs_backend.designreview.domain.ReviewStatus.ACCEPTED)
                                        .createdAt(Instant.now())
                                        .updatedAt(Instant.now())
                                        .build());
                        customOrderRepository.save(CustomOrder.builder()
                                        .id(coId)
                                        .customOrderReference("REF-" + coId)
                                        .memberAccountId(memberAccountId)
                                        .designRequestId(drId)
                                        .status("FULL_PAYMENT_PENDING")
                                        .createdAt(Instant.now())
                                        .updatedAt(Instant.now())
                                        .build());
                        customOrderQuoteRepository.save(CustomOrderQuote.builder()
                                        .id(quoteId)
                                        .designRequestId(drId)
                                        .customOrderId(coId)
                                        .quoteReference("QREF-" + coId)
                                        .quoteGeneration(1)
                                        .totalAmount(5_000_000L)
                                        .currency("VND")
                                        .expiresAt(Instant.now().plus(3, ChronoUnit.DAYS))
                                        .status("QUOTE_READY")
                                        .approvedByManager(true)
                                        .paymentStatus("UNPAID")
                                        .paymentMode("FULL_CUSTOM_ORDER_PAYMENT")
                                        .createdAt(Instant.now())
                                        .updatedAt(Instant.now())
                                        .build());
                });

                try {
                        mockMvc.perform(post("/api/v1/members/me/custom-orders/" + coId + "/shipping-quote")
                                        .header("Authorization", "Bearer " + memberToken)
                                        .contentType(MediaType.APPLICATION_JSON)
                                        .content("{\"addressId\":" + SHIPPING_ADDRESS_ID + "}"))
                                        .andExpect(status().isOk())
                                        .andExpect(jsonPath("$.shippingQuoteId").isNumber())
                                        .andExpect(jsonPath("$.shippingFeeVnd").value(SHIPPING_FEE_VND))
                                        .andExpect(jsonPath("$.carrierCode").value("SHOP_DELIVERY"))
                                        .andExpect(jsonPath("$.fulfilmentMethod").value("SHOP_DELIVERY"))
                                        .andExpect(jsonPath("$.deliveryWindow").value("ANY_TIME"))
                                        .andExpect(jsonPath("$.deliveryAvailable").value(true));

                        mockMvc.perform(post("/api/v1/members/me/custom-orders/" + coId + "/shipping-quote")
                                        .header("Authorization", "Bearer " + memberToken)
                                        .contentType(MediaType.APPLICATION_JSON)
                                        .content("{\"fulfilmentMethod\":\"PICKUP\",\"pickupLocationId\":1}"))
                                        .andExpect(status().isOk())
                                        .andExpect(jsonPath("$.shippingFeeVnd").value(0))
                                        .andExpect(jsonPath("$.fulfilmentMethod").value("PICKUP"))
                                        .andExpect(jsonPath("$.pickupLocationId").value(1));
                } finally {
                        requiresNew.executeWithoutResult(status -> {
                                shippingQuoteRepository.deleteAll(
                                                shippingQuoteRepository.findAll().stream()
                                                                .filter(sq -> coId.equals(sq.getCustomOrderId()))
                                                                .toList());
                                customOrderQuoteRepository.deleteById(quoteId);
                                customOrderRepository.deleteById(coId);
                                designRequestRepository.deleteById(drId);
                        });
                }
        }

        private Long seedShippingQuoteId(String customOrderId, long quotedAmount) throws Exception {
                String raw = String.join("|",
                                "SHOP_DELIVERY",
                                customOrderId,
                                "Nguyen Van A",
                                "0901234567",
                                "Hà Nội",
                                "Phường Hàng Bạc",
                                "12 Hàng Bạc",
                                "ANY_TIME",
                                "1",
                                String.valueOf(quotedAmount));
                byte[] bytes = java.security.MessageDigest.getInstance("SHA-256")
                                .digest(raw.getBytes(java.nio.charset.StandardCharsets.UTF_8));
                String digest = java.util.HexFormat.of().formatHex(bytes);

                CustomOrderShippingQuote saved = shippingQuoteRepository.save(CustomOrderShippingQuote.builder()
                                .customOrderId(customOrderId)
                                .fulfilmentMethod("SHOP_DELIVERY")
                                .deliveryWindow("ANY_TIME")
                                .pickupLocationId(1L)
                                .memberAddressId(SHIPPING_ADDRESS_ID)
                                .shippingFeeVnd(SHIPPING_FEE_VND)
                                .carrierCode("SHOP_DELIVERY")
                                .weightGrams(50)
                                .declaredValueVnd(quotedAmount)
                                .deliveryAvailable(true)
                                .addressSnapshotJson("{\"addressId\":10,\"recipientName\":\"Nguyen Van A\",\"phoneNumber\":\"0901234567\",\"provinceName\":\"Hà Nội\",\"districtName\":\"\",\"communeName\":\"Phường Hàng Bạc\",\"detailAddress\":\"12 Hàng Bạc\"}")
                                .addressDigest(digest)
                                .createdAt(Instant.now().truncatedTo(ChronoUnit.MICROS))
                                .expiresAt(Instant.now().plus(15, ChronoUnit.MINUTES))
                                .build());
                return saved.getId();
        }

        private org.springframework.test.web.servlet.ResultActions prepareQuote(String designRequestId, String token)
                        throws Exception {
                return mockMvc.perform(post("/api/v1/design-requests/" + designRequestId + "/quote")
                                .header("Authorization", "Bearer " + token)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of(
                                                "totalAmount", "7000000",
                                                "currency", "VND",
                                                "quoteExpiresAt", Instant.now().plus(7, ChronoUnit.DAYS).toString(),
                                                "managerReason", "Re-quote"))));
        }

        private org.springframework.test.web.servlet.ResultActions approveByDesignRequest(String designRequestId)
                        throws Exception {
                return mockMvc.perform(post("/api/v1/design-requests/" + designRequestId + "/quote/approve")
                                .header("Authorization", "Bearer " + managerToken)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{\"managerReason\":\"Approve\"}"));
        }

        private CustomOrderQuote pendingQuote(String designRequestId, String orderId, int generation) {
                return CustomOrderQuote.builder()
                                .id("QT-GEN-" + UUID.randomUUID().toString().substring(0, 8))
                                .designRequestId(designRequestId)
                                .customOrderId(orderId)
                                .quoteReference("QREF-" + UUID.randomUUID().toString().substring(0, 8))
                                .quoteGeneration(generation)
                                .totalAmount(6_000_000L)
                                .currency("VND")
                                .expiresAt(Instant.now().plus(7, ChronoUnit.DAYS))
                                .status("QUOTE_PENDING")
                                .approvedByManager(false)
                                .paymentStatus("UNPAID")
                                .paymentMode("FULL_CUSTOM_ORDER_PAYMENT")
                                .createdAt(Instant.now())
                                .updatedAt(Instant.now())
                                .build();
        }
}
