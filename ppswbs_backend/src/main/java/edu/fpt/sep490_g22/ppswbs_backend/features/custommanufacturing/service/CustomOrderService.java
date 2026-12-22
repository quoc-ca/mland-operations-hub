package edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.application.DesignReviewException;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.domain.CustomDesignReferenceSnapshot;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.domain.DesignRequest;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.domain.DesignRequestImage;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.domain.HumanReviewDecision;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.domain.ReviewStatus;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.infrastructure.CustomDesignReferenceSnapshotRepository;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.infrastructure.DesignRequestImageRepository;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.infrastructure.DesignRequestRepository;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.infrastructure.HumanReviewDecisionRepository;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.web.DesignReviewDtos.*;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountId;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.MemberAddressSnapshot;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.dao.CustomOrderIdempotencyRecordRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.dao.CustomOrderPaymentContextRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.dao.CustomOrderQuoteRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.dao.CustomOrderRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.dao.CustomOrderShippingQuoteRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.domain.CustomOrder;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.domain.CustomOrderPaymentContext;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.domain.CustomOrderQuote;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.domain.CustomOrderShippingQuote;
import edu.fpt.sep490_g22.ppswbs_backend.features.paymentintegration.facade.PaymentOwnerKind;
import edu.fpt.sep490_g22.ppswbs_backend.features.paymentintegration.facade.PaymentOwnerRegistry;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.facade.RetailDeliveryZoneLookupPort;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.facade.WorkshopLocationSnapshot;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.facade.WorkshopOperationsFacade;
import edu.fpt.sep490_g22.ppswbs_backend.common.notification.FrontendLinkBuilder;
import edu.fpt.sep490_g22.ppswbs_backend.common.notification.NotificationIntentPort;
import edu.fpt.sep490_g22.ppswbs_backend.common.payment.PaymentGatewayCheckoutPort;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class CustomOrderService {

    private static final String PAYMENT_PAID = "PAID";
    private static final String PAYMENT_REVIEW_REQUIRED = "REVIEW_REQUIRED";

    private record Stage(String previous, String productionStatus, String fulfilmentStatus) {
    }

    /**
     * Order statuses after full payment: no quote command may touch the order any
     * more (spec 004 2.1).
     */
    private static final Set<String> QUOTE_LOCKED_STATUSES = Set.of(
            "PAID", "IN_PRODUCTION", "READY_FOR_FULFILMENT", "READY_FOR_PICKUP",
            "DELIVERING", "RETURNING", "RECEIVED_BACK", "CLOSED");

    private static void requireQuoteUnlocked(CustomOrder order) {
        if (QUOTE_LOCKED_STATUSES.contains(order.getStatus())
                || "FULL_PAYMENT_PENDING".equalsIgnoreCase(order.getStatus())
                || "CANCELLED".equalsIgnoreCase(order.getStatus())) {
            throw DesignReviewException.conflict("CUSTOM_ORDER_QUOTE_LOCKED",
                    "Đơn hàng đã chốt báo giá hoặc đã thanh toán/hủy, không thể thay đổi báo giá.");
        }
    }

    private static final Map<String, Stage> STAGES = Map.of(
            "IN_PRODUCTION", new Stage("PAID", "IN_PRODUCTION", null),
            "READY_FOR_FULFILMENT", new Stage("IN_PRODUCTION", "COMPLETED", "READY_FOR_FULFILMENT"));

    private static final DateTimeFormatter EMAIL_EXPIRY_FORMATTER =
            DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm '(GMT+7)'").withZone(ZoneOffset.ofHours(7));

    private final CustomOrderRepository customOrderRepository;
    private final CustomOrderQuoteRepository quoteRepository;
    private final CustomOrderPaymentContextRepository paymentContextRepository;
    private final CustomOrderIdempotencyRecordRepository idempotencyRecordRepository;
    private final CustomOrderShippingQuoteRepository shippingQuoteRepository;
    private final DesignRequestRepository designRequestRepository;
    private final DesignRequestImageRepository designRequestImageRepository;
    private final CustomDesignReferenceSnapshotRepository snapshotRepository;
    private final HumanReviewDecisionRepository humanReviewDecisionRepository;
    private final PaymentOwnerRegistry paymentOwnerRegistry;
    private final PaymentGatewayCheckoutPort vnpayAdapter;
    private final AccountFacade accountFacade;
    private final CustomOrderShipmentService customOrderShipmentService;
    private final NotificationIntentPort notificationIntentPort;
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Value("${app.frontend-base-url:http://localhost:5173}")
    private String frontendBaseUrl = "http://localhost:5173";

    public void setFrontendBaseUrl(String frontendBaseUrl) {
        this.frontendBaseUrl = frontendBaseUrl;
    }

    private RetailDeliveryZoneLookupPort retailDeliveryZoneLookupPort;
    private WorkshopOperationsFacade workshopOperationsFacade;
    private CustomOrderRefundService customOrderRefundService;

    @Autowired(required = false)
    public void setRetailDeliveryZoneLookupPort(RetailDeliveryZoneLookupPort retailDeliveryZoneLookupPort) {
        this.retailDeliveryZoneLookupPort = retailDeliveryZoneLookupPort;
    }

    @Autowired(required = false)
    public void setWorkshopOperationsFacade(WorkshopOperationsFacade workshopOperationsFacade) {
        this.workshopOperationsFacade = workshopOperationsFacade;
    }

    @Autowired(required = false)
    public void setCustomOrderRefundService(CustomOrderRefundService customOrderRefundService) {
        this.customOrderRefundService = customOrderRefundService;
    }

    @Transactional(readOnly = true)
    public List<CustomOrderBranchOptionDto> listActivePickupBranches() {
        if (workshopOperationsFacade == null) {
            return List.of();
        }
        return workshopOperationsFacade.listActiveLocations().stream()
                .map(loc -> CustomOrderBranchOptionDto.builder()
                        .locationId(loc.id())
                        .code(loc.code())
                        .name(loc.displayName())
                        .build())
                .toList();
    }

    @Transactional
    public QuoteProjectionDto submitStaffQuoteProposal(
            String designRequestId,
            Long staffAccountId,
            Long totalAmount,
            String currency,
            Integer quoteValidityHours) {
        DesignRequest designRequest = designRequestRepository.findById(designRequestId)
                .or(() -> designRequestRepository.findByRequestReference(designRequestId))
                .orElseThrow(() -> DesignReviewException.notFound("NOT_FOUND", "Không tìm thấy yêu cầu thiết kế."));

        if (!"MEMBER".equalsIgnoreCase(designRequest.getOwnershipType()) || designRequest.getOwnerAccountId() == null) {
            throw DesignReviewException.forbidden("MEMBER_REQUIRED_FOR_CUSTOM_ORDER",
                    "Chỉ thành viên (Member) đã đăng nhập mới có thể tạo báo giá đơn hàng gia công.");
        }
        if (totalAmount == null || totalAmount < 5_000L || totalAmount > 1_000_000_000L) {
            throw DesignReviewException.badRequest("QUOTE_AMOUNT_INVALID",
                    "Tổng số tiền báo giá phải từ 5.000 đến 1.000.000.000 VNĐ.");
        }
        int validityHours = quoteValidityHours != null ? quoteValidityHours : 72;
        if (validityHours < 24 || validityHours > 72) {
            throw DesignReviewException.badRequest("QUOTE_VALIDITY_INVALID",
                    "Thời hạn hiệu lực báo giá phải từ 24 đến 72 giờ.");
        }

        if (designRequest.getReviewStatus() == ReviewStatus.ACCEPTED
                || designRequest.getReviewStatus() == ReviewStatus.REJECTED) {
            throw DesignReviewException.conflict("CUSTOM_ORDER_QUOTE_LOCKED",
                    "Yêu cầu thiết kế đã có quyết định cuối cùng, không thể thay đổi báo giá.");
        }

        customOrderRepository.findByDesignRequestId(designRequest.getId())
                .ifPresent(CustomOrderService::requireQuoteUnlocked);

        int nextGen = (int) quoteRepository.countByDesignRequestId(designRequest.getId()) + 1;
        String quoteId = UUID.randomUUID().toString();
        String quoteRef = "QUO-" + quoteId.substring(0, 8).toUpperCase();

        CustomOrderQuote quote = CustomOrderQuote.builder()
                .id(quoteId)
                .designRequestId(designRequest.getId())
                .customOrderId(null)
                .quoteReference(quoteRef)
                .quoteGeneration(nextGen)
                .totalAmount(totalAmount)
                .currency(currency != null && !currency.isBlank() ? currency.trim().toUpperCase() : "VND")
                .quoteValidityHours(validityHours)
                .expiresAt(null)
                .status("QUOTE_PENDING")
                .approvedByManager(false)
                .paymentStatus("UNPAID")
                .paymentMode("FULL_CUSTOM_ORDER_PAYMENT")
                .createdAt(Instant.now())
                .updatedAt(Instant.now())
                .build();
        quoteRepository.save(quote);

        designRequest.setQuoteReference(quoteRef);
        designRequest.setUpdatedAt(Instant.now());
        designRequestRepository.save(designRequest);

        return mapToQuoteDto(quote);
    }

    @Transactional
    public QuoteProjectionDto prepareOrUpdateQuote(
            String designRequestId,
            Long staffAccountId,
            boolean isManager,
            Long totalAmount,
            String currency,
            Instant expiresAt,
            String managerReason) {
        if (isManager) {
            throw DesignReviewException.forbidden("REVIEW_NOT_AUTHORIZED",
                    "Quản lý (Manager) không thể tự lập báo giá thay Nhân viên.");
        }
        return submitStaffQuoteProposal(designRequestId, staffAccountId, totalAmount, currency, 72);
    }

    @Transactional
    public QuoteProjectionDto rejectQuoteByDesignRequestId(
            String designRequestId,
            Long managerAccountId,
            String managerReason) {
        if (managerReason == null || managerReason.trim().isEmpty()) {
            throw DesignReviewException.badRequest("DESIGN_REVIEW_REASON_REQUIRED",
                    "Bắt buộc phải nhập lý do từ chối báo giá.");
        }
        String trimmedReason = managerReason.trim();
        if (trimmedReason.length() > 2000) {
            throw DesignReviewException.badRequest("DESIGN_REQUEST_INVALID",
                    "Lý do từ chối không được vượt quá 2000 ký tự.");
        }

        DesignRequest designRequest = designRequestRepository.findById(designRequestId)
                .or(() -> designRequestRepository.findByRequestReference(designRequestId))
                .orElseThrow(() -> DesignReviewException.notFound("NOT_FOUND", "Không tìm thấy yêu cầu thiết kế."));

        if (managerAccountId != null && managerAccountId.equals(designRequest.getOwnerAccountId())) {
            throw DesignReviewException.forbidden("REVIEW_NOT_AUTHORIZED",
                    "Không thể tự từ chối báo giá của chính bạn.");
        }

        if (designRequest.getReviewStatus() == ReviewStatus.ACCEPTED) {
            throw DesignReviewException.conflict("CUSTOM_ORDER_QUOTE_LOCKED",
                    "Yêu cầu đã được phê duyệt và tạo đơn hàng, không thể từ chối lại.");
        }
        if (designRequest.getReviewStatus() != ReviewStatus.QUOTE_PENDING) {
            throw DesignReviewException.conflict("QUOTE_ALREADY_DECIDED",
                    "Yêu cầu hiện không có báo giá đang chờ Quản lý duyệt.");
        }

        CustomOrderQuote quote = quoteRepository.findTopByDesignRequestIdOrderByQuoteGenerationDesc(designRequest.getId())
                .orElseThrow(() -> DesignReviewException.notFound("NOT_FOUND", "Không tìm thấy báo giá cho yêu cầu này."));

        if (!"QUOTE_PENDING".equalsIgnoreCase(quote.getStatus())) {
            throw DesignReviewException.conflict("QUOTE_ALREADY_DECIDED",
                    "Báo giá không ở trạng thái chờ duyệt (QUOTE_PENDING). Trạng thái hiện tại: " + quote.getStatus());
        }

        Instant now = Instant.now();
        quote.setApprovedByManager(false);
        quote.setManagerAccountId(managerAccountId);
        quote.setManagerReason(trimmedReason);
        quote.setStatus("REJECTED_BY_MANAGER");
        quote.setUpdatedAt(now);
        quoteRepository.save(quote);

        designRequest.setReviewStatus(ReviewStatus.NEED_REVIEW);
        designRequest.setNextAction("AWAITING_HUMAN_REVIEW");
        designRequest.setRequestVersion(designRequest.getRequestVersion() + 1);
        designRequest.setUpdatedAt(now);
        designRequestRepository.save(designRequest);

        return mapToQuoteDto(quote);
    }

    @Transactional(readOnly = true)
    public Optional<QuoteProjectionDto> findLatestQuoteByDesignRequestId(String designRequestId) {
        return designRequestRepository.findById(designRequestId)
                .or(() -> designRequestRepository.findByRequestReference(designRequestId))
                .flatMap(dr -> quoteRepository.findTopByDesignRequestIdOrderByQuoteGenerationDesc(dr.getId()))
                .or(() -> customOrderRepository.findByDesignRequestId(designRequestId)
                        .flatMap(order -> quoteRepository.findTopByCustomOrderIdOrderByQuoteGenerationDesc(order.getId())))
                .map(this::mapToQuoteDto);
    }

    @Transactional
    public QuoteProjectionDto approveQuoteByDesignRequestId(
            String designRequestId,
            Long managerAccountId,
            String managerReason) {
        DesignRequest designRequest = designRequestRepository.findById(designRequestId)
                .or(() -> designRequestRepository.findByRequestReference(designRequestId))
                .orElseThrow(() -> DesignReviewException.notFound("NOT_FOUND", "Không tìm thấy yêu cầu thiết kế."));

        if (managerAccountId != null && managerAccountId.equals(designRequest.getOwnerAccountId())) {
            throw DesignReviewException.forbidden("REVIEW_NOT_AUTHORIZED",
                    "Không thể tự phê duyệt báo giá cho yêu cầu của chính bạn.");
        }

        if (designRequest.getReviewStatus() == ReviewStatus.ACCEPTED) {
            throw DesignReviewException.conflict("CUSTOM_ORDER_QUOTE_LOCKED",
                    "Báo giá đã được phê duyệt trước đó.");
        }
        if (designRequest.getReviewStatus() != ReviewStatus.QUOTE_PENDING) {
            throw DesignReviewException.conflict("QUOTE_ALREADY_DECIDED",
                    "Yêu cầu hiện không có báo giá đang chờ Quản lý duyệt.");
        }

        // Four-eyes check: Manager cannot approve a quote they submitted themselves
        humanReviewDecisionRepository.findByDesignRequestIdOrderByDecidedAtDesc(designRequest.getId())
                .stream()
                .findFirst()
                .ifPresent(lastDecision -> {
                    accountFacade.resolveAccount(lastDecision.getReviewerUserId()).ifPresent(staffAcc -> {
                        if (staffAcc.accountId().equals(managerAccountId)) {
                            throw DesignReviewException.forbidden("REVIEW_NOT_AUTHORIZED",
                                    "Quản lý không thể tự phê duyệt báo giá do chính mình đề xuất.");
                        }
                    });
                });

        CustomOrderQuote quote = quoteRepository.findTopByDesignRequestIdOrderByQuoteGenerationDesc(designRequest.getId())
                .orElseThrow(() -> DesignReviewException.notFound("NOT_FOUND", "Không tìm thấy báo giá cho yêu cầu này."));

        if (!"QUOTE_PENDING".equalsIgnoreCase(quote.getStatus())) {
            throw DesignReviewException.conflict("QUOTE_ALREADY_DECIDED",
                    "Báo giá không ở trạng thái chờ duyệt (QUOTE_PENDING). Trạng thái hiện tại: " + quote.getStatus());
        }

        Instant now = Instant.now();
        int validityHours = quote.getQuoteValidityHours() != null ? quote.getQuoteValidityHours() : 72;
        Instant expiresAt = now.plus(Duration.ofHours(validityHours));

        CustomOrder order = customOrderRepository.findByDesignRequestId(designRequest.getId())
                .orElseGet(() -> {
                    String orderId = UUID.randomUUID().toString();
                    String orderRef = "CO-" + orderId.substring(0, 8).toUpperCase();
                    return CustomOrder.builder()
                            .id(orderId)
                            .customOrderReference(orderRef)
                            .memberAccountId(designRequest.getOwnerAccountId())
                            .designRequestId(designRequest.getId())
                            .status("FULL_PAYMENT_PENDING")
                            .createdAt(now)
                            .updatedAt(now)
                            .build();
                });
        order.setStatus("FULL_PAYMENT_PENDING");
        order.setUpdatedAt(now);
        customOrderRepository.save(order);

        quote.setCustomOrderId(order.getId());
        quote.setApprovedByManager(true);
        quote.setManagerAccountId(managerAccountId);
        quote.setManagerReason(managerReason != null && !managerReason.isBlank()
                ? managerReason.trim()
                : "Phê duyệt báo giá đơn hàng gia công tùy chỉnh");
        quote.setStatus("QUOTE_READY");
        quote.setExpiresAt(expiresAt);
        quote.setUpdatedAt(now);
        quoteRepository.save(quote);

        designRequest.setReviewStatus(ReviewStatus.ACCEPTED);
        designRequest.setNextAction("FULL_PAYMENT_PENDING");
        designRequest.setRequestVersion(designRequest.getRequestVersion() + 1);
        designRequest.setUpdatedAt(now);
        designRequestRepository.save(designRequest);

        submitQuoteApprovedNotificationIntent(order, quote);

        return mapToQuoteDto(quote);
    }

    private void submitQuoteApprovedNotificationIntent(CustomOrder order, CustomOrderQuote quote) {
        String recipientEmail = order.getMemberAccountId() != null
                ? accountFacade.findAccountEmail(order.getMemberAccountId()).orElse(null)
                : null;

        Map<String, Object> snapshot = new LinkedHashMap<>();
        snapshot.put("customOrderReference", order.getCustomOrderReference());
        snapshot.put("quotedAmountVnd", formatVndAmount(quote.getTotalAmount()));
        if (quote.getExpiresAt() != null) {
            snapshot.put("expiresAt", EMAIL_EXPIRY_FORMATTER.format(quote.getExpiresAt()));
        }
        FrontendLinkBuilder.buildUrl(frontendBaseUrl, "/account/my-custom-orders/", order.getCustomOrderReference())
                .ifPresent(url -> snapshot.put("orderUrl", url));

        submitNotificationIntentSafely(
                "QUOTE_APPROVED_" + quote.getQuoteReference(),
                "CUSTOM_ORDER_QUOTE_APPROVED",
                recipientEmail,
                snapshot);
    }

    private static String formatVndAmount(Long amount) {
        long nonNegative = amount != null && amount >= 0 ? amount : 0L;
        DecimalFormatSymbols symbols = DecimalFormatSymbols.getInstance(Locale.forLanguageTag("vi-VN"));
        symbols.setGroupingSeparator('.');
        DecimalFormat formatter = new DecimalFormat("#,##0", symbols);
        return formatter.format(nonNegative);
    }

    @Transactional
    public List<CustomOrderProjectionDto> listMyCustomOrders(Long memberAccountId) {
        List<CustomOrder> orders = customOrderRepository.findByMemberAccountIdOrderByCreatedAtDesc(memberAccountId);
        orders.forEach(this::applyLazyExpiryIfOverdue);
        return orders.stream()
                .map(this::mapToOrderDto)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<CustomOrderProjectionDto> listAllCustomOrdersForOperations(String status) {
        return listAllCustomOrdersForOperations(status, null);
    }

    @Transactional(readOnly = true)
    public List<CustomOrderProjectionDto> listAllCustomOrdersForOperations(String status, CurrentAccountActor actor) {
        List<CustomOrder> orders;
        if (status != null && !status.isBlank() && !"ALL".equalsIgnoreCase(status.trim())) {
            String targetStatus = status.trim().toUpperCase();
            orders = customOrderRepository.findByStatusOrderByCreatedAtDesc(targetStatus);
        } else {
            orders = customOrderRepository.findAllByOrderByCreatedAtDesc();
        }
        return orders.stream()
                .filter(order -> isActorInOrderBranchScope(order, actor))
                .map(this::mapToOrderDto)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public CustomOrderProjectionDto getCustomOrderForOperations(String customOrderIdOrRef) {
        return getCustomOrderForOperations(customOrderIdOrRef, null);
    }

    @Transactional(readOnly = true)
    public CustomOrderProjectionDto getCustomOrderForOperations(String customOrderIdOrRef, CurrentAccountActor actor) {
        CustomOrder order = customOrderRepository.findById(customOrderIdOrRef)
                .or(() -> customOrderRepository.findByCustomOrderReference(customOrderIdOrRef))
                .orElseThrow(() -> DesignReviewException.notFound("NOT_FOUND",
                        "Không tìm thấy đơn hàng gia công tùy chỉnh."));
        if (!isActorInOrderBranchScope(order, actor)) {
            throw DesignReviewException.forbidden("ACCESS_DENIED",
                    "Bạn không có quyền truy cập đơn hàng của chi nhánh khác.");
        }
        return mapToOrderDto(order);
    }

    private static boolean isActorInOrderBranchScope(CustomOrder order, CurrentAccountActor actor) {
        if (actor == null || order.getPickupLocationId() == null) {
            return true;
        }
        return actor.activeLocationIds() != null && actor.activeLocationIds().contains(order.getPickupLocationId());
    }

    @Transactional
    public CustomOrderProjectionDto getMyCustomOrder(Long memberAccountId, String customOrderIdOrRef) {
        CustomOrder order = customOrderRepository.findById(customOrderIdOrRef)
                .or(() -> customOrderRepository.findByCustomOrderReference(customOrderIdOrRef))
                .orElseThrow(() -> DesignReviewException.notFound("NOT_FOUND",
                        "Không tìm thấy đơn hàng gia công tùy chỉnh."));

        if (!order.getMemberAccountId().equals(memberAccountId)) {
            throw DesignReviewException.forbidden("ACCESS_DENIED", "Bạn không có quyền truy cập đơn hàng này.");
        }

        applyLazyExpiryIfOverdue(order);
        return mapToOrderDto(order);
    }

    @Transactional
    public CustomOrderShippingQuoteProjectionDto calculateShippingQuote(
            Long memberAccountId,
            String customOrderIdOrRef,
            Long addressId) {
        return calculateShippingQuote(
                memberAccountId,
                customOrderIdOrRef,
                CustomOrderShippingQuoteRequestDto.builder()
                        .addressId(addressId)
                        .fulfilmentMethod("SHOP_DELIVERY")
                        .deliveryWindow("ANY_TIME")
                        .build());
    }

    @Transactional
    public CustomOrderShippingQuoteProjectionDto calculateShippingQuote(
            Long memberAccountId,
            String customOrderIdOrRef,
            CustomOrderShippingQuoteRequestDto req) {
        CustomOrder order = customOrderRepository.findById(customOrderIdOrRef)
                .or(() -> customOrderRepository.findByCustomOrderReference(customOrderIdOrRef))
                .orElseThrow(() -> DesignReviewException.notFound("NOT_FOUND", "Không tìm thấy đơn hàng tùy chỉnh."));

        if (!order.getMemberAccountId().equals(memberAccountId)) {
            throw DesignReviewException.forbidden("ACCESS_DENIED", "Bạn không có quyền xem phí vận chuyển cho đơn hàng này.");
        }

        CustomOrderQuote quote = quoteRepository.findTopByCustomOrderIdOrderByQuoteGenerationDesc(order.getId())
                .orElseThrow(() -> DesignReviewException.unprocessable("NO_QUOTE_FOUND",
                        "Đơn hàng chưa có báo giá."));

        if (isQuoteOverdue(order, quote)) {
            markOrderExpired(order, quote);
            throw DesignReviewException.unprocessable("QUOTE_EXPIRED",
                    "Đơn hàng đã quá hạn thanh toán và tự động hủy.");
        }
        if ("CANCELLED".equalsIgnoreCase(order.getStatus())) {
            throw DesignReviewException.unprocessable("ORDER_CANCELLED", "Đơn hàng đã bị hủy.");
        }
        if (!"FULL_PAYMENT_PENDING".equalsIgnoreCase(order.getStatus())) {
            throw DesignReviewException.conflict("ORDER_NOT_PAYABLE",
                    "Chỉ có thể tính phí vận chuyển cho đơn hàng đang chờ thanh toán.");
        }

        String method = normalizeRequestedFulfilmentMethod(req != null ? req.getFulfilmentMethod() : null);
        Instant now = Instant.now().truncatedTo(ChronoUnit.MICROS);
        Instant expiresAt = now.plus(15, ChronoUnit.MINUTES);

        if ("PICKUP".equals(method)) {
            Long branchId = req != null ? req.getPickupLocationId() : null;
            WorkshopLocationSnapshot branch = resolvePickupBranch(branchId);
            String digest = computePickupDigest(order.getId(), branch.id(), quote.getTotalAmount());
            CustomOrderShippingQuote saved = shippingQuoteRepository.save(CustomOrderShippingQuote.builder()
                    .customOrderId(order.getId())
                    .fulfilmentMethod("PICKUP")
                    .deliveryWindow(null)
                    .pickupLocationId(branch.id())
                    .memberAddressId(null)
                    .shippingFeeVnd(0L)
                    .carrierCode("PICKUP")
                    .weightGrams(50)
                    .declaredValueVnd(quote.getTotalAmount())
                    .deliveryAvailable(true)
                    .addressSnapshotJson(null)
                    .addressDigest(digest)
                    .createdAt(now)
                    .expiresAt(expiresAt)
                    .build());

            return CustomOrderShippingQuoteProjectionDto.builder()
                    .shippingQuoteId(saved.getId())
                    .addressId(null)
                    .shippingFeeVnd(0L)
                    .carrierCode("PICKUP")
                    .fulfilmentMethod("PICKUP")
                    .deliveryWindow(null)
                    .pickupLocationId(branch.id())
                    .pickupLocationName(branch.displayName())
                    .deliveryAvailable(true)
                    .message("OK")
                    .expiresAt(saved.getExpiresAt().toString())
                    .build();
        }

        Long addressId = req != null ? req.getAddressId() : null;
        if (addressId == null) {
            throw DesignReviewException.badRequest("ADDRESS_ID_REQUIRED", "Vui lòng chọn địa chỉ giao hàng nội thành.");
        }
        String deliveryWindow = normalizeDeliveryWindow(req != null ? req.getDeliveryWindow() : null);

        MemberAddressSnapshot address = accountFacade.findShippingAddressById(new AccountId(memberAccountId), addressId)
                .orElseThrow(() -> DesignReviewException.notFound("ADDRESS_NOT_FOUND",
                        "Không tìm thấy địa chỉ giao hàng trong sổ địa chỉ của bạn."));

        if (retailDeliveryZoneLookupPort == null) {
            throw new DesignReviewException("DELIVERY_ZONE_UNAVAILABLE",
                    "Dịch vụ kiểm tra vùng giao nội thành hiện không khả dụng.", HttpStatus.SERVICE_UNAVAILABLE);
        }

        Optional<Long> innerCityBranchId = retailDeliveryZoneLookupPort.findFirstInnerCityLocationId(
                address.provinceCode(), address.communeCode());
        if (innerCityBranchId.isEmpty()) {
            throw DesignReviewException.unprocessable("CUSTOM_DELIVERY_OUT_OF_ZONE",
                    "Địa chỉ này nằm ngoài vùng giao hàng nội thành của cửa hàng. Vui lòng chọn địa chỉ nội thành khác hoặc chọn Nhận tại cửa hàng.");
        }

        long flatFee = retailDeliveryZoneLookupPort.shopDeliveryFeeVnd();
        String snapshotJson = serializeAddressSnapshot(address);
        String digest = computeAddressDigest(order.getId(), address, deliveryWindow, innerCityBranchId.get(), quote.getTotalAmount());

        CustomOrderShippingQuote saved = shippingQuoteRepository.save(CustomOrderShippingQuote.builder()
                .customOrderId(order.getId())
                .fulfilmentMethod("SHOP_DELIVERY")
                .deliveryWindow(deliveryWindow)
                .pickupLocationId(innerCityBranchId.get())
                .memberAddressId(address.id())
                .shippingFeeVnd(flatFee)
                .carrierCode("SHOP_DELIVERY")
                .weightGrams(50)
                .declaredValueVnd(quote.getTotalAmount())
                .deliveryAvailable(true)
                .addressSnapshotJson(snapshotJson)
                .addressDigest(digest)
                .createdAt(now)
                .expiresAt(expiresAt)
                .build());

        String branchName = resolveLocationName(innerCityBranchId.get());
        return CustomOrderShippingQuoteProjectionDto.builder()
                .shippingQuoteId(saved.getId())
                .addressId(address.id())
                .shippingFeeVnd(saved.getShippingFeeVnd())
                .carrierCode(saved.getCarrierCode())
                .fulfilmentMethod("SHOP_DELIVERY")
                .deliveryWindow(deliveryWindow)
                .pickupLocationId(innerCityBranchId.get())
                .pickupLocationName(branchName)
                .deliveryAvailable(true)
                .message("OK")
                .expiresAt(saved.getExpiresAt().toString())
                .build();
    }

    @Transactional
    public PaymentAttemptProjectionDto startFullPayment(
            Long memberAccountId,
            String customOrderIdOrRef,
            String idempotencyKey,
            String clientIp) {
        return startFullPayment(memberAccountId, customOrderIdOrRef, null, null, idempotencyKey, clientIp);
    }

    @Transactional
    public PaymentAttemptProjectionDto startFullPayment(
            Long memberAccountId,
            String customOrderIdOrRef,
            Long addressId,
            Long shippingQuoteId,
            String idempotencyKey,
            String clientIp) {
        log.info("Starting full payment for custom order: ref={}, member={}, shippingQuoteId={}",
                customOrderIdOrRef, memberAccountId, shippingQuoteId);

        CustomOrder order = customOrderRepository.findById(customOrderIdOrRef)
                .or(() -> customOrderRepository.findByCustomOrderReference(customOrderIdOrRef))
                .orElseThrow(() -> DesignReviewException.notFound("NOT_FOUND", "Không tìm thấy đơn hàng tùy chỉnh."));

        if (!order.getMemberAccountId().equals(memberAccountId)) {
            throw DesignReviewException.forbidden("ACCESS_DENIED", "Bạn không có quyền thanh toán cho đơn hàng này.");
        }

        CustomOrderQuote quote = quoteRepository.findTopByCustomOrderIdOrderByQuoteGenerationDesc(order.getId())
                .orElseThrow(() -> DesignReviewException.unprocessable("NO_QUOTE_FOUND",
                        "Đơn hàng chưa có báo giá để thanh toán."));

        if (isQuoteOverdue(order, quote)) {
            markOrderExpired(order, quote);
            throw DesignReviewException.unprocessable("QUOTE_EXPIRED",
                    "Đơn hàng đã quá hạn thanh toán và tự động hủy.");
        }

        if ("CANCELLED".equalsIgnoreCase(order.getStatus())) {
            throw DesignReviewException.unprocessable("ORDER_CANCELLED",
                    "Đơn hàng đã bị hủy, không thể thanh toán.");
        }

        if ("PAID".equalsIgnoreCase(quote.getStatus()) || "PAID".equalsIgnoreCase(order.getStatus())) {
            throw DesignReviewException.conflict("ORDER_ALREADY_PAID",
                    "Đơn hàng này đã được thanh toán toàn bộ trước đó.");
        }

        if (!"QUOTE_READY".equalsIgnoreCase(quote.getStatus())
                || !"FULL_PAYMENT_PENDING".equalsIgnoreCase(order.getStatus())) {
            throw DesignReviewException.conflict("QUOTE_NOT_PAYABLE",
                    "Báo giá chưa sẵn sàng để thanh toán (cần sự phê duyệt của Manager).");
        }

        if (shippingQuoteId == null) {
            throw DesignReviewException.unprocessable("SHIPPING_QUOTE_REQUIRED",
                    "Vui lòng chọn phương thức nhận hàng và xác nhận phí vận chuyển trước khi thanh toán.");
        }

        CustomOrderShippingQuote shippingQuote = shippingQuoteRepository
                .findByIdAndCustomOrderId(shippingQuoteId, order.getId())
                .orElseThrow(() -> DesignReviewException.unprocessable("SHIPPING_QUOTE_INVALID",
                        "Báo giá vận chuyển không hợp lệ hoặc không thuộc đơn hàng này."));

        if (!Boolean.TRUE.equals(shippingQuote.getDeliveryAvailable())
                || Instant.now().isAfter(shippingQuote.getExpiresAt())) {
            throw DesignReviewException.unprocessable("SHIPPING_QUOTE_EXPIRED",
                    "Báo giá vận chuyển đã hết hạn. Vui lòng tính lại phí vận chuyển.");
        }

        String quoteMethod = normalizeRequestedFulfilmentMethod(shippingQuote.getFulfilmentMethod());
        if ("PICKUP".equals(quoteMethod)) {
            Long branchId = shippingQuote.getPickupLocationId();
            if (branchId == null) {
                throw DesignReviewException.unprocessable("PICKUP_BRANCH_REQUIRED", "Vui lòng chọn chi nhánh nhận hàng.");
            }
            String expectedDigest = computePickupDigest(order.getId(), branchId, quote.getTotalAmount());
            if (!Objects.equals(expectedDigest, shippingQuote.getAddressDigest())) {
                throw DesignReviewException.unprocessable("SHIPPING_QUOTE_MISMATCH",
                        "Thông tin chi nhánh nhận hàng hoặc báo giá đã thay đổi.");
            }
        } else {
            if (addressId == null) {
                throw DesignReviewException.unprocessable("ADDRESS_ID_REQUIRED",
                        "Vui lòng chọn địa chỉ giao hàng nội thành.");
            }
            MemberAddressSnapshot address = accountFacade.findShippingAddressById(new AccountId(memberAccountId), addressId)
                    .orElseThrow(() -> DesignReviewException.unprocessable("ADDRESS_NOT_FOUND",
                            "Địa chỉ giao hàng không tồn tại."));
            if (retailDeliveryZoneLookupPort != null) {
                Optional<Long> matchedBranch = retailDeliveryZoneLookupPort.findFirstInnerCityLocationId(
                        address.provinceCode(), address.communeCode());
                if (matchedBranch.isEmpty()) {
                    throw DesignReviewException.unprocessable("CUSTOM_DELIVERY_OUT_OF_ZONE",
                            "Địa chỉ đã nằm ngoài vùng giao nội thành hiện tại. Vui lòng chọn lại địa chỉ hoặc Nhận tại cửa hàng.");
                }
            }
            String expectedDigest = computeAddressDigest(
                    order.getId(),
                    address,
                    normalizeDeliveryWindow(shippingQuote.getDeliveryWindow()),
                    shippingQuote.getPickupLocationId(),
                    quote.getTotalAmount());
            if (!Objects.equals(expectedDigest, shippingQuote.getAddressDigest())) {
                throw DesignReviewException.unprocessable("SHIPPING_QUOTE_MISMATCH",
                        "Địa chỉ giao hàng hoặc số tiền báo giá đã thay đổi. Vui lòng tính lại phí vận chuyển.");
            }
        }

        long quotedAmount = quote.getTotalAmount();
        long shippingFee = shippingQuote.getShippingFeeVnd();
        long totalChargeVnd = Math.addExact(quotedAmount, shippingFee);
        if (totalChargeVnd < 5_000L) {
            throw DesignReviewException.badRequest("QUOTE_AMOUNT_INVALID",
                    "Số tiền thanh toán chuyển khoản tối thiểu phải từ 5.000 VNĐ trở lên.");
        }

        String merchantRef = "CUST-" + order.getCustomOrderReference().replace("CO-", "") + "-"
                + System.currentTimeMillis();

        paymentOwnerRegistry.register(
                merchantRef,
                order.getCustomOrderReference(),
                PaymentOwnerKind.CUSTOM_ORDER_FULL_PAYMENT,
                totalChargeVnd,
                quote.getCurrency());

        Instant now = Instant.now();
        Instant attemptExpiry = now.plus(Duration.ofMinutes(10));
        if (quote.getExpiresAt() != null && quote.getExpiresAt().isBefore(attemptExpiry)) {
            attemptExpiry = quote.getExpiresAt();
        }

        String paymentUrl = vnpayAdapter.createRetailPaymentUrl(
                merchantRef,
                order.getCustomOrderReference(),
                totalChargeVnd,
                now,
                attemptExpiry,
                clientIp);

        CustomOrderPaymentContext paymentContext = CustomOrderPaymentContext.builder()
                .customOrderId(order.getId())
                .quoteId(quote.getId())
                .quotedAmountVnd(quotedAmount)
                .shippingFeeVnd(shippingFee)
                .merchantReference(merchantRef)
                .paymentAttemptReference(merchantRef)
                .amountVnd(totalChargeVnd)
                .shippingQuoteId(shippingQuote.getId())
                .addressSnapshotJson(shippingQuote.getAddressSnapshotJson())
                .fulfilmentMethod(quoteMethod)
                .deliveryWindow(shippingQuote.getDeliveryWindow())
                .pickupLocationId(shippingQuote.getPickupLocationId())
                .currency(quote.getCurrency())
                .status("INITIATED")
                .paymentUrl(paymentUrl)
                .expiresAt(attemptExpiry)
                .createdAt(now)
                .updatedAt(now)
                .build();
        paymentContextRepository.save(paymentContext);

        return PaymentAttemptProjectionDto.builder()
                .paymentAttemptReference(merchantRef)
                .status("INITIATED")
                .paymentUrl(paymentUrl)
                .build();
    }

    @Transactional
    public CustomOrderProjectionDto cancelOrder(Long memberAccountId, String customOrderIdOrRef) {
        CustomOrder order = customOrderRepository.findById(customOrderIdOrRef)
                .or(() -> customOrderRepository.findByCustomOrderReference(customOrderIdOrRef))
                .orElseThrow(() -> DesignReviewException.notFound("NOT_FOUND", "Không tìm thấy đơn hàng tùy chỉnh."));

        if (!order.getMemberAccountId().equals(memberAccountId)) {
            throw DesignReviewException.forbidden("ACCESS_DENIED", "Bạn không có quyền hủy đơn hàng này.");
        }

        if ("CANCELLED".equalsIgnoreCase(order.getStatus())) {
            return mapToOrderDto(order);
        }

        if (QUOTE_LOCKED_STATUSES.contains(order.getStatus())) {
            throw DesignReviewException.conflict("ORDER_ALREADY_PAID",
                    "Đơn hàng đã thanh toán, không thể hủy.");
        }

        Instant now = Instant.now();
        order.setStatus("CANCELLED");
        order.setCancelledAt(now);
        order.setCancellationReason("MEMBER_CANCELLED");
        order.setUpdatedAt(now);
        customOrderRepository.save(order);

        quoteRepository.findTopByCustomOrderIdOrderByQuoteGenerationDesc(order.getId()).ifPresent(quote -> {
            if (!"PAID".equalsIgnoreCase(quote.getStatus())) {
                quote.setStatus("CANCELLED");
                quote.setUpdatedAt(now);
                quoteRepository.save(quote);
            }
        });

        return mapToOrderDto(order);
    }

    @Transactional
    public int expireOverduePendingOrders() {
        List<CustomOrder> pending = customOrderRepository.findByStatusOrderByCreatedAtDesc("FULL_PAYMENT_PENDING");
        int count = 0;
        for (CustomOrder order : pending) {
            if (applyLazyExpiryIfOverdue(order)) {
                count++;
            }
        }
        return count;
    }

    private boolean applyLazyExpiryIfOverdue(CustomOrder order) {
        if (!"FULL_PAYMENT_PENDING".equalsIgnoreCase(order.getStatus())) {
            return false;
        }
        Optional<CustomOrderQuote> quoteOpt = quoteRepository.findTopByCustomOrderIdOrderByQuoteGenerationDesc(order.getId());
        if (quoteOpt.isPresent() && isQuoteOverdue(order, quoteOpt.get())) {
            markOrderExpired(order, quoteOpt.get());
            return true;
        }
        return false;
    }

    private boolean isQuoteOverdue(CustomOrder order, CustomOrderQuote quote) {
        return "FULL_PAYMENT_PENDING".equalsIgnoreCase(order.getStatus())
                && quote.getExpiresAt() != null
                && !Instant.now().isBefore(quote.getExpiresAt());
    }

    private void markOrderExpired(CustomOrder order, CustomOrderQuote quote) {
        Instant now = Instant.now();
        order.setStatus("CANCELLED");
        order.setCancelledAt(now);
        order.setCancellationReason("QUOTE_EXPIRED_AUTO_CANCEL");
        order.setUpdatedAt(now);
        customOrderRepository.save(order);

        if (!"PAID".equalsIgnoreCase(quote.getStatus())) {
            quote.setStatus("CANCELLED");
            quote.setUpdatedAt(now);
            quoteRepository.save(quote);
        }
    }

    /**
     * Applies a verified VNPay success only to the quote the payment was started
     * for, while that quote is still the
     * latest one, payable and unexpired. Any other evidence (late, replaced quote,
     * already paid order, different
     * amount) is kept on the payment context as {@code REVIEW_REQUIRED} for manual
     * handling; the order is not paid.
     */
    @Transactional
    public void applyVerifiedFullPayment(
            String customOrderReference,
            String merchantReference,
            String providerTransactionNumber,
            long amountVnd,
            String currencyCode) {
        log.info("Applying verified full payment: orderRef={}, merchantRef={}, amount={}",
                customOrderReference, merchantReference, amountVnd);

        CustomOrder order = customOrderRepository.findByCustomOrderReference(customOrderReference)
                .orElseThrow(() -> new IllegalStateException("Custom order not found: " + customOrderReference));

        CustomOrderPaymentContext context = paymentContextRepository.findByMerchantReference(merchantReference)
                .filter(ctx -> ctx.getCustomOrderId().equals(order.getId()))
                .orElseThrow(() -> new IllegalStateException("Payment context not found: " + merchantReference));

        if (PAYMENT_PAID.equals(context.getStatus()) || PAYMENT_REVIEW_REQUIRED.equals(context.getStatus())) {
            return;
        }

        CustomOrderQuote quote = quoteRepository.findTopByCustomOrderIdOrderByQuoteGenerationDesc(order.getId())
                .orElseThrow(
                        () -> new IllegalStateException("No quote found for custom order: " + customOrderReference));

        long expectedAmount = context.getAmountVnd() != null ? context.getAmountVnd() : quote.getTotalAmount();
        boolean applicable = quote.getId().equals(context.getQuoteId())
                && "FULL_PAYMENT_PENDING".equals(order.getStatus())
                && "QUOTE_READY".equals(quote.getStatus())
                && quote.getExpiresAt() != null
                && Instant.now().isBefore(quote.getExpiresAt())
                && amountVnd == expectedAmount
                && quote.getCurrency().equalsIgnoreCase(currencyCode);

        context.setStatus(applicable ? PAYMENT_PAID : PAYMENT_REVIEW_REQUIRED);
        context.setVnpayTransactionNo(providerTransactionNumber);
        context.setUpdatedAt(Instant.now());
        paymentContextRepository.save(context);

        if (!applicable) {
            log.warn("Custom order payment needs manual review: orderRef={}, merchantRef={}, orderStatus={}",
                    customOrderReference, merchantReference, order.getStatus());
            return;
        }

        quote.setStatus("PAID");
        quote.setPaymentStatus("PAID");
        quote.setUpdatedAt(Instant.now());
        quoteRepository.save(quote);

        freezeAddressFromContext(order, context);
        order.setStatus("PAID");
        order.setProductionStatus("PENDING");
        order.setUpdatedAt(Instant.now());
        customOrderRepository.save(order);

        log.info("Custom order {} successfully marked PAID and queued for production", customOrderReference);

        if (notificationIntentPort != null) {
            try {
                // 1. Notify member
                accountFacade.findAccountEmail(order.getMemberAccountId()).ifPresent(email -> {
                    submitNotificationIntentSafely(
                            "ORDER_PAID_" + order.getCustomOrderReference(),
                            "CUSTOM_ORDER_IN_PRODUCTION",
                            email,
                            Map.of(
                                    "customOrderReference", order.getCustomOrderReference(),
                                    "status", "PAID"
                            )
                    );
                });

                // 2. Alert only active Staff and Managers who previously interacted with the request/order
                submitInvolvedProductionAlerts(order, null, "PAID", "ORDER_PAID_INVOLVED_");
            } catch (Exception ex) {
                log.warn("Failed to submit order paid notification: {}", ex.getMessage());
            }
        }
    }

    /**
     * Moves a fully paid order one stage forward: PAID, IN_PRODUCTION,
     * READY_FOR_FULFILMENT, CLOSED. Production and
     * fulfilment statuses follow from the stage. Repeating the current stage
     * changes nothing.
     */
    @Transactional
    public CustomOrderProjectionDto updateProductionOrFulfilmentStatus(
            String customOrderIdOrRef,
            String productionStatus,
            String fulfilmentStatus,
            String overallStatus) {
        return updateProductionOrFulfilmentStatus(customOrderIdOrRef, productionStatus, fulfilmentStatus, overallStatus, null);
    }

    @Transactional
    public CustomOrderProjectionDto updateProductionOrFulfilmentStatus(
            String customOrderIdOrRef,
            String productionStatus,
            String fulfilmentStatus,
            String overallStatus,
            CurrentAccountActor actor) {
        CustomOrder order = customOrderRepository.findById(customOrderIdOrRef)
                .or(() -> customOrderRepository.findByCustomOrderReference(customOrderIdOrRef))
                .orElseThrow(() -> DesignReviewException.notFound("NOT_FOUND", "Không tìm thấy đơn hàng tùy chỉnh."));
        if (!isActorInOrderBranchScope(order, actor)) {
            throw DesignReviewException.forbidden("ACCESS_DENIED",
                    "Bạn không có quyền cập nhật đơn hàng của chi nhánh khác.");
        }

        String target = overallStatus == null ? "" : overallStatus.trim();
        if ("DELIVERING".equalsIgnoreCase(target) || "CLOSED".equalsIgnoreCase(target)) {
            throw DesignReviewException.conflict("CUSTOM_ORDER_STATUS_CONFLICT",
                    "Đơn hàng chỉ được đóng (CLOSED) khi bưu tá đã giao hàng thành công (DELIVERED).");
        }
        Stage stage = STAGES.get(target);
        if (stage == null
                || !matches(productionStatus, stage.productionStatus())
                || !matches(fulfilmentStatus, stage.fulfilmentStatus())) {
            throw DesignReviewException.badRequest("CUSTOM_ORDER_STATUS_INVALID",
                    "Trạng thái đơn gia công không hợp lệ.");
        }

        boolean paid = quoteRepository.findTopByCustomOrderIdOrderByQuoteGenerationDesc(order.getId())
                .map(quote -> "PAID".equals(quote.getPaymentStatus()))
                .orElse(false);
        if (!paid) {
            throw DesignReviewException.conflict("CUSTOM_ORDER_NOT_PAID",
                    "Đơn hàng chưa được thanh toán toàn bộ.");
        }
        if (target.equals(order.getStatus())) {
            return mapToOrderDto(order);
        }
        if (!stage.previous().equals(order.getStatus())) {
            throw DesignReviewException.conflict("CUSTOM_ORDER_STATUS_CONFLICT",
                    "Chỉ có thể chuyển đơn sang bước kế tiếp.");
        }

        if ("CLOSED".equals(target) && customOrderShipmentService != null) {
            var shipmentOpt = customOrderShipmentService.findByCustomOrderReference(order.getCustomOrderReference());
            if (shipmentOpt.isEmpty() || !"DELIVERED".equalsIgnoreCase(shipmentOpt.get().getStatus())) {
                throw DesignReviewException.conflict("CUSTOM_ORDER_STATUS_CONFLICT",
                        "Đơn hàng chỉ được đóng (CLOSED) khi bưu tá đã giao hàng thành công (DELIVERED).");
            }
        }

        order.setStatus(target);
        order.setProductionStatus(stage.productionStatus());
        order.setFulfilmentStatus(stage.fulfilmentStatus());
        order.setUpdatedAt(Instant.now());
        customOrderRepository.save(order);

        if ("IN_PRODUCTION".equals(target) && notificationIntentPort != null) {
            try {
                // 1. Notify member
                accountFacade.findAccountEmail(order.getMemberAccountId()).ifPresent(email -> {
                    submitNotificationIntentSafely(
                            "ORDER_IN_PRODUCTION_" + order.getCustomOrderReference(),
                            "CUSTOM_ORDER_IN_PRODUCTION",
                            email,
                            Map.of(
                                    "customOrderReference", order.getCustomOrderReference(),
                                    "status", "IN_PRODUCTION"
                            )
                    );
                });

                // 2. Alert only active Staff and Managers who previously interacted with the request/order
                submitInvolvedProductionAlerts(order, actor, "IN_PRODUCTION", "ORDER_IN_PROD_INVOLVED_");
            } catch (Exception ex) {
                log.warn("Failed to submit in-production notification: {}", ex.getMessage());
            }
        }

        if ("READY_FOR_FULFILMENT".equals(target) && customOrderShipmentService != null) {
            customOrderShipmentService.createShipmentForOrder(order);
        }

        return mapToOrderDto(order);
    }

    private void submitInvolvedProductionAlerts(
            CustomOrder order,
            CurrentAccountActor currentActor,
            String statusValue,
            String idempotencyPrefix) {
        Map<String, String> recipientsByNormalizedEmail = new LinkedHashMap<>();
        Map<String, String> roleByNormalizedEmail = new LinkedHashMap<>();

        Map<Long, String> candidateRolesByAccountId = new LinkedHashMap<>();
        if (order.getDesignRequestId() != null && humanReviewDecisionRepository != null) {
            List<HumanReviewDecision> decisions =
                    humanReviewDecisionRepository.findByDesignRequestIdOrderByDecidedAtAsc(order.getDesignRequestId());
            if (decisions != null) {
                for (HumanReviewDecision decision : decisions) {
                    if (decision == null || decision.getReviewerUserId() == null || decision.getReviewerUserId().isBlank()) {
                        continue;
                    }
                    accountFacade.resolveAccount(decision.getReviewerUserId()).ifPresent(summary -> {
                        if (summary.accountId() != null) {
                            String role = summary.role() != null ? summary.role().name() : "STAFF";
                            candidateRolesByAccountId.putIfAbsent(summary.accountId(), role);
                        }
                    });
                }
            }
        }

        List<CustomOrderQuote> quotes = new ArrayList<>();
        if (order.getDesignRequestId() != null) {
            List<CustomOrderQuote> byDr = quoteRepository.findByDesignRequestIdOrderByQuoteGenerationDesc(order.getDesignRequestId());
            if (byDr != null) {
                quotes.addAll(byDr);
            }
        }
        if (order.getId() != null) {
            List<CustomOrderQuote> byOrder = quoteRepository.findByCustomOrderIdOrderByQuoteGenerationDesc(order.getId());
            if (byOrder != null) {
                quotes.addAll(byOrder);
            }
        }
        for (CustomOrderQuote quote : quotes) {
            if (quote != null && quote.getManagerAccountId() != null) {
                candidateRolesByAccountId.putIfAbsent(quote.getManagerAccountId(), "MANAGER");
            }
        }

        if (currentActor != null && currentActor.accountId() != null) {
            String actorRole = currentActor.role() != null ? currentActor.role().name() : "STAFF";
            candidateRolesByAccountId.putIfAbsent(currentActor.accountId(), actorRole);
        }

        for (Map.Entry<Long, String> entry : candidateRolesByAccountId.entrySet()) {
            Long accountId = entry.getKey();
            boolean isActive = accountFacade.getAccountStatus(accountId)
                    .map(status -> status == ActorStatus.ACTIVE)
                    .orElse(false);
            if (!isActive) {
                continue;
            }
            accountFacade.findAccountEmail(accountId)
                    .map(String::trim)
                    .filter(email -> !email.isBlank())
                    .ifPresent(email -> {
                        String normalized = email.toLowerCase(Locale.ROOT);
                        recipientsByNormalizedEmail.putIfAbsent(normalized, email);
                        roleByNormalizedEmail.putIfAbsent(normalized, entry.getValue());
                    });
        }

        // Fallback to active Managers if no active interacting Staff/Manager has a valid email.
        if (recipientsByNormalizedEmail.isEmpty()) {
            List<String> fallbackManagerEmails = accountFacade.listActiveManagerEmails();
            if (fallbackManagerEmails != null) {
                for (String managerEmail : fallbackManagerEmails) {
                    if (managerEmail == null || managerEmail.isBlank()) {
                        continue;
                    }
                    String trimmed = managerEmail.trim();
                    String normalized = trimmed.toLowerCase(Locale.ROOT);
                    recipientsByNormalizedEmail.putIfAbsent(normalized, trimmed);
                    roleByNormalizedEmail.putIfAbsent(normalized, "MANAGER");
                }
            }
        }

        for (Map.Entry<String, String> recipient : recipientsByNormalizedEmail.entrySet()) {
            String email = recipient.getValue();
            String recipientRole = roleByNormalizedEmail.getOrDefault(recipient.getKey(), "STAFF");
            submitNotificationIntentSafely(
                    idempotencyPrefix + order.getCustomOrderReference() + "_" + email,
                    "CUSTOM_ORDER_IN_PRODUCTION_ALERT",
                    email,
                    Map.of(
                            "customOrderReference", order.getCustomOrderReference(),
                            "status", statusValue,
                            "recipientRole", recipientRole
                    )
            );
        }
    }

    private void submitNotificationIntentSafely(
            String eventReference,
            String templateCode,
            String recipientEmail,
            Map<String, Object> snapshot) {
        boolean accepted = notificationIntentPort.submitIntent(eventReference, templateCode, recipientEmail, snapshot);
        if (!accepted) {
            log.warn("Notification intent rejected: eventRef={}, templateCode={}", eventReference, templateCode);
        }
    }

    private static boolean matches(String requested, String expected) {
        return requested == null || requested.isBlank() || requested.trim().equals(expected);
    }

    public QuoteProjectionDto mapToQuoteDto(CustomOrderQuote quote) {
        if (quote == null)
            return null;
        return QuoteProjectionDto.builder()
                .quoteReference(quote.getQuoteReference())
                .status(quote.getStatus())
                .expiresAt(quote.getExpiresAt() != null ? quote.getExpiresAt().toString() : null)
                .totalAmount(String.valueOf(quote.getTotalAmount()))
                .currency(quote.getCurrency())
                .paymentMode(quote.getPaymentMode())
                .quoteGeneration(quote.getQuoteGeneration())
                .approvedByManager(quote.getApprovedByManager())
                .managerReason(quote.getManagerReason())
                .build();
    }

    public CustomOrderProjectionDto mapToOrderDto(CustomOrder order) {
        if (order == null)
            return null;

        Optional<CustomOrderQuote> quoteOpt = quoteRepository
                .findTopByCustomOrderIdOrderByQuoteGenerationDesc(order.getId());
        QuoteProjectionDto quoteDto = quoteOpt.map(this::mapToQuoteDto).orElse(null);

        Object snapshot = null;
        Optional<CustomDesignReferenceSnapshot> snapshotOpt = snapshotRepository
                .findTopByRequestIdOrderByCreatedAtDesc(order.getDesignRequestId());
        if (snapshotOpt.isPresent()) {
            try {
                snapshot = objectMapper.readValue(snapshotOpt.get().getSnapshotJson(),
                        new TypeReference<Map<String, Object>>() {
                        });
            } catch (Exception e) {
                log.warn("Failed to parse design snapshot json: {}", e.getMessage());
            }
        }

        String nextAction = switch (order.getStatus()) {
            case "QUOTE_PENDING" -> "AWAITING_MANAGER_QUOTE_APPROVAL";
            case "FULL_PAYMENT_PENDING" -> "PAY_FULL_AMOUNT";
            case "PAID" -> "PREPARING_PRODUCTION";
            case "IN_PRODUCTION" -> "PRODUCTION_IN_PROGRESS";
            case "READY_FOR_FULFILMENT" -> "AWAITING_FULFILMENT";
            case "READY_FOR_PICKUP" -> "AWAITING_CUSTOMER_PICKUP";
            case "DELIVERING" -> "DELIVERY_IN_PROGRESS";
            case "CLOSED" -> "ORDER_COMPLETED";
            case "CANCELLED" -> "ORDER_CANCELLED";
            default -> null;
        };

        CustomOrderProjectionDto.CustomOrderProjectionDtoBuilder builder = CustomOrderProjectionDto.builder()
                .customOrderReference(order.getCustomOrderReference())
                .status(order.getStatus())
                .quote(quoteDto)
                .designSnapshot(snapshot)
                .nextAction(nextAction)
                .productionStatus(order.getProductionStatus())
                .fulfilmentStatus(order.getFulfilmentStatus())
                .fulfilmentMethod(order.getFulfilmentMethod())
                .deliveryWindow(order.getDeliveryWindow())
                .pickupLocationId(order.getPickupLocationId())
                .pickupLocationName(resolveLocationName(order.getPickupLocationId()))
                .switchedToPickupAt(order.getSwitchedToPickupAt() != null ? order.getSwitchedToPickupAt().toString() : null)
                .createdAt(order.getCreatedAt().toString())
                .updatedAt(order.getUpdatedAt().toString())
                .memberAccountId(order.getMemberAccountId())
                .shippingAddress(order.getShippingAddress())
                .recipientName(order.getRecipientName())
                .recipientPhone(order.getRecipientPhone())
                .provinceName(order.getProvinceName())
                .districtName(order.getDistrictName())
                .wardName(order.getWardName())
                .shippingFeeVnd(order.getShippingFeeVnd())
                .cancelledAt(order.getCancelledAt() != null ? order.getCancelledAt().toString() : null)
                .cancellationReason(order.getCancellationReason());

        if (order.getMemberAccountId() != null && accountFacade != null) {
            try {
                accountFacade.findAccountFullName(order.getMemberAccountId()).ifPresent(builder::customerName);
                accountFacade.findAccountEmail(order.getMemberAccountId()).ifPresent(builder::customerEmail);
            } catch (Exception e) {
                log.debug("Could not resolve account info for memberAccountId {}: {}", order.getMemberAccountId(),
                        e.getMessage());
            }
        }

        if (order.getDesignRequestId() != null) {
            builder.designRequestId(order.getDesignRequestId());
            designRequestRepository.findById(order.getDesignRequestId()).ifPresent(dr -> {
                builder.designRequestReference(dr.getRequestReference());
                builder.designOriginalDescription(dr.getDescription());
                builder.designRef(dr.getDesignReference());
                builder.staffExplanation(dr.getDecisionExplanation());
                builder.estimatedFormulaPrice(dr.getEstimatedValue());
                builder.difficultyScore(dr.getDifficultyScore());
            });

            List<DesignRequestImage> images = designRequestImageRepository
                    .findByDesignRequestId(order.getDesignRequestId());
            if (images != null && !images.isEmpty()) {
                List<ImageProjectionDto> imageDtos = images.stream().map(img -> ImageProjectionDto.builder()
                        .imageReference(img.getImageReference())
                        .qualityStatus(img.getQualityStatus())
                        .qualityReason(img.getQualityReason())
                        .originalFilename(img.getOriginalFilename())
                        .fileSizeBytes(img.getFileSizeBytes())
                        .build()).collect(Collectors.toList());
                builder.designImages(imageDtos);
            }
        }

        if (customOrderShipmentService != null) {
            customOrderShipmentService.findByCustomOrderReference(order.getCustomOrderReference())
                    .ifPresent(shipment -> {
                        builder.trackingNumber(shipment.getTrackingNumber());
                        builder.shipmentStatus(shipment.getStatus());
                        builder.shipmentVersion(shipment.getVersion());
                        builder.carrierService(shipment.getCarrierService());
                        if (shipment.getDeliveryWindow() != null) {
                            builder.deliveryWindow(shipment.getDeliveryWindow());
                        }
                        if (shipment.getPickupLocationId() != null) {
                            builder.pickupLocationId(shipment.getPickupLocationId());
                            builder.pickupLocationName(resolveLocationName(shipment.getPickupLocationId()));
                        }
                        builder.shipperName(shipment.getShipperName());
                        builder.shipperPhone(shipment.getShipperPhone());
                        builder.appointmentDate(shipment.getAppointmentDate() != null ? shipment.getAppointmentDate().toString() : null);
                        builder.appointmentSlot(shipment.getAppointmentSlot());
                        builder.failedAttempts(shipment.getFailedAttempts());
                        builder.customerReschedules(shipment.getCustomerReschedules());
                        builder.lastFailureReason(shipment.getLastFailureReason());
                        builder.lastFailureNote(shipment.getLastFailureNote());
                        builder.inspectionPassed(shipment.getInspectionPassed());
                        builder.receiverName(shipment.getReceiverName());
                        if (shipment.getReadyAt() != null) {
                            builder.shipmentReadyAt(shipment.getReadyAt().toString());
                        }
                        if (shipment.getPickedUpAt() != null) {
                            builder.shipmentPickedUpAt(shipment.getPickedUpAt().toString());
                        }
                        if (shipment.getDeliveredAt() != null) {
                            builder.shipmentDeliveredAt(shipment.getDeliveredAt().toString());
                        }
                        if (shipment.getReturnedAt() != null) {
                            builder.shipmentReturnedAt(shipment.getReturnedAt().toString());
                        }
                    });
        }
        if (customOrderRefundService != null) {
            customOrderRefundService.findLatestForOrder(order.getId()).ifPresent(builder::refundRequest);
        }

        return builder.build();
    }

    @Transactional
    public CustomOrderProjectionDto switchToPickup(Long memberAccountId, String customOrderIdOrRef) {
        CustomOrder order = customOrderRepository.findById(customOrderIdOrRef)
                .or(() -> customOrderRepository.findByCustomOrderReference(customOrderIdOrRef))
                .orElseThrow(() -> DesignReviewException.notFound("NOT_FOUND", "Không tìm thấy đơn hàng tùy chỉnh."));
        if (!order.getMemberAccountId().equals(memberAccountId)) {
            throw DesignReviewException.forbidden("ACCESS_DENIED", "Bạn không có quyền thao tác đơn hàng này.");
        }
        customOrderShipmentService.switchDeliveryOrderToPickup(order, memberAccountId);
        return mapToOrderDto(order);
    }

    @Transactional
    public CustomOrderProjectionDto staffTransitionShipment(
            String customOrderIdOrRef,
            CurrentAccountActor actor,
            CustomOrderShipmentTransitionRequestDto req) {
        CustomOrder order = customOrderRepository.findById(customOrderIdOrRef)
                .or(() -> customOrderRepository.findByCustomOrderReference(customOrderIdOrRef))
                .orElseThrow(() -> DesignReviewException.notFound("NOT_FOUND", "Không tìm thấy đơn hàng tùy chỉnh."));
        customOrderShipmentService.staffTransitionShipment(order.getCustomOrderReference(), actor, req);
        CustomOrder refreshed = customOrderRepository.findById(order.getId()).orElse(order);
        return mapToOrderDto(refreshed);
    }

    private void freezeAddressFromContext(CustomOrder order, CustomOrderPaymentContext context) {
        if (context.getShippingFeeVnd() != null) {
            order.setShippingFeeVnd(context.getShippingFeeVnd());
        }
        if (context.getFulfilmentMethod() != null) {
            order.setFulfilmentMethod(context.getFulfilmentMethod());
        }
        if (context.getDeliveryWindow() != null) {
            order.setDeliveryWindow(context.getDeliveryWindow());
        }
        if (context.getPickupLocationId() != null) {
            order.setPickupLocationId(context.getPickupLocationId());
        }
        if (context.getAddressSnapshotJson() == null || context.getAddressSnapshotJson().isBlank()) {
            return;
        }
        try {
            Map<String, Object> snap = objectMapper.readValue(context.getAddressSnapshotJson(), new TypeReference<>() {});
            order.setRecipientName(asText(snap.get("recipientName")));
            order.setRecipientPhone(asText(snap.get("phoneNumber")));
            order.setProvinceName(asText(snap.get("provinceName")));
            order.setDistrictName(asText(snap.get("districtName")));
            order.setWardName(asText(snap.get("communeName")));
            String detail = asText(snap.get("detailAddress"));
            String full = java.util.stream.Stream.of(detail, order.getWardName(), order.getDistrictName(), order.getProvinceName())
                    .filter(s -> s != null && !s.isBlank())
                    .collect(Collectors.joining(", "));
            order.setShippingAddress(full.isBlank() ? detail : full);
        } catch (Exception ex) {
            log.warn("Failed to freeze address snapshot for order {}: {}", order.getCustomOrderReference(), ex.getMessage());
        }
    }

    private WorkshopLocationSnapshot resolvePickupBranch(Long pickupLocationId) {
        if (workshopOperationsFacade == null) {
            long id = pickupLocationId != null ? pickupLocationId : 1L;
            return new WorkshopLocationSnapshot(id, "BRANCH-" + id, "Chi nhánh Mland", true);
        }
        if (pickupLocationId == null) {
            throw DesignReviewException.badRequest("PICKUP_BRANCH_REQUIRED", "Vui lòng chọn chi nhánh nhận hàng.");
        }
        return workshopOperationsFacade.findLocationById(pickupLocationId)
                .orElseThrow(() -> DesignReviewException.unprocessable("PICKUP_BRANCH_INVALID",
                        "Chi nhánh nhận hàng không hợp lệ hoặc không hoạt động."));
    }

    private String resolveLocationName(Long locationId) {
        if (locationId == null || workshopOperationsFacade == null) return null;
        return workshopOperationsFacade.findLocationById(locationId)
                .map(WorkshopLocationSnapshot::displayName)
                .orElse(null);
    }

    private static String normalizeRequestedFulfilmentMethod(String raw) {
        if (raw == null || raw.isBlank()) return "SHOP_DELIVERY";
        String upper = raw.trim().toUpperCase(Locale.ROOT);
        if ("PICKUP".equals(upper)) return "PICKUP";
        if ("SHOP_DELIVERY".equals(upper) || "DELIVERY".equals(upper)) return "SHOP_DELIVERY";
        throw DesignReviewException.badRequest("FULFILMENT_METHOD_INVALID",
                "Phương thức nhận hàng chỉ hỗ trợ Nhận tại cửa hàng (PICKUP) hoặc Giao nội thành (SHOP_DELIVERY).");
    }

    private static String normalizeDeliveryWindow(String raw) {
        if (raw == null || raw.isBlank()) return "ANY_TIME";
        String upper = raw.trim().toUpperCase(Locale.ROOT);
        if (!"ANY_TIME".equals(upper) && !"OFFICE_HOURS".equals(upper)) {
            throw DesignReviewException.badRequest("DELIVERY_WINDOW_INVALID",
                    "Khung giờ giao phải là ANY_TIME (Bất kỳ lúc nào) hoặc OFFICE_HOURS (Giờ hành chính).");
        }
        return upper;
    }

    private String serializeAddressSnapshot(MemberAddressSnapshot address) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("addressId", address.id());
        map.put("recipientName", address.recipientName());
        map.put("phoneNumber", address.phoneNumber());
        map.put("provinceName", address.provinceName());
        map.put("districtName", "");
        map.put("communeName", address.communeName());
        map.put("detailAddress", address.detailAddress());
        try {
            return objectMapper.writeValueAsString(map);
        } catch (Exception ex) {
            throw new IllegalStateException("Cannot serialize address snapshot", ex);
        }
    }

    private String computePickupDigest(String customOrderId, Long pickupLocationId, long quotedAmount) {
        return sha256(String.join("|",
                "PICKUP",
                nullToEmpty(customOrderId),
                String.valueOf(pickupLocationId),
                String.valueOf(quotedAmount)));
    }

    private String computeAddressDigest(String customOrderId, MemberAddressSnapshot address, String window, Long branchId, long quotedAmount) {
        return sha256(String.join("|",
                "SHOP_DELIVERY",
                nullToEmpty(customOrderId),
                nullToEmpty(address.recipientName()),
                nullToEmpty(address.phoneNumber()),
                nullToEmpty(address.provinceName()),
                nullToEmpty(address.communeName()),
                nullToEmpty(address.detailAddress()),
                nullToEmpty(window),
                String.valueOf(branchId),
                String.valueOf(quotedAmount)));
    }

    private String sha256(String raw) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(raw.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (Exception ex) {
            throw new IllegalStateException("Cannot compute SHA-256 address digest", ex);
        }
    }

    private static String nullToEmpty(String s) {
        return s == null ? "" : s.trim();
    }

    private static String asText(Object val) {
        return val == null ? null : String.valueOf(val);
    }
}
