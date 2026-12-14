package edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.controller;

import edu.fpt.sep490_g22.ppswbs_backend.designreview.application.DesignAnalysisService;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.application.DesignReviewException;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.web.DesignReviewDtos.*;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.web.SecurityIdentityExtractor;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountSummary;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorContext;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.dao.CustomOrderRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.service.CustomOrderService;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/v1/members/me")
@RequiredArgsConstructor
@Slf4j
public class MemberCustomOrderController {

    private final CustomOrderService customOrderService;
    private final DesignAnalysisService designAnalysisService;
    private final AccountFacade accountFacade;
    private final CustomOrderRepository customOrderRepository;

    @GetMapping("/custom-orders")
    public ResponseEntity<CustomOrderListProjectionDto> listMyCustomOrders(
            Authentication authentication
    ) {
        String callerUid = SecurityIdentityExtractor.requireUid(authentication);
        AccountSummary member = accountFacade.resolveAccount(callerUid)
                .orElseThrow(() -> DesignReviewException.unauthorized("AUTHENTICATION_REQUIRED", "Không tìm thấy thông tin tài khoản."));

        List<CustomOrderProjectionDto> list = customOrderService.listMyCustomOrders(member.accountId());
        return ResponseEntity.ok(CustomOrderListProjectionDto.builder().items(list).build());
    }

    @GetMapping("/custom-orders/{customOrderId}")
    public ResponseEntity<CustomOrderProjectionDto> getMyCustomOrder(
            @PathVariable("customOrderId") String customOrderId,
            Authentication authentication
    ) {
        String callerUid = SecurityIdentityExtractor.requireUid(authentication);
        AccountSummary member = accountFacade.resolveAccount(callerUid)
                .orElseThrow(() -> DesignReviewException.unauthorized("AUTHENTICATION_REQUIRED", "Không tìm thấy thông tin tài khoản."));

        CustomOrderProjectionDto order = customOrderService.getMyCustomOrder(member.accountId(), customOrderId);
        return ResponseEntity.ok(order);
    }

    @GetMapping("/custom-orders/pickup-branches")
    public ResponseEntity<List<CustomOrderBranchOptionDto>> listPickupBranches(Authentication authentication) {
        SecurityIdentityExtractor.requireUid(authentication);
        return ResponseEntity.ok(customOrderService.listActivePickupBranches());
    }

    @PostMapping("/custom-orders/{customOrderId}/shipping-quote")
    public ResponseEntity<CustomOrderShippingQuoteProjectionDto> calculateShippingQuote(
            @PathVariable("customOrderId") String customOrderId,
            @RequestBody(required = false) CustomOrderShippingQuoteRequestDto body,
            Authentication authentication
    ) {
        String callerUid = SecurityIdentityExtractor.requireUid(authentication);
        requireVerifiedMemberActor();
        AccountSummary member = accountFacade.resolveAccount(callerUid)
                .orElseThrow(() -> DesignReviewException.unauthorized("AUTHENTICATION_REQUIRED", "Không tìm thấy thông tin tài khoản."));

        CustomOrderShippingQuoteProjectionDto quote = customOrderService.calculateShippingQuote(
                member.accountId(),
                customOrderId,
                body
        );
        return ResponseEntity.ok(quote);
    }

    @PostMapping("/custom-orders/{customOrderId}/payment")
    public ResponseEntity<PaymentAttemptProjectionDto> startFullPayment(
            @PathVariable("customOrderId") String customOrderId,
            @RequestHeader(value = "Idempotency-Key", required = false) String idempotencyKey,
            @RequestBody(required = false) CustomOrderPaymentRequestDto body,
            HttpServletRequest request,
            Authentication authentication
    ) {
        String callerUid = SecurityIdentityExtractor.requireUid(authentication);
        requireVerifiedMemberActor();
        AccountSummary member = accountFacade.resolveAccount(callerUid)
                .orElseThrow(() -> DesignReviewException.unauthorized("AUTHENTICATION_REQUIRED", "Không tìm thấy thông tin tài khoản."));

        String clientIp = request.getHeader("X-Forwarded-For");
        if (clientIp == null || clientIp.isBlank()) {
            clientIp = request.getRemoteAddr();
        }

        Long addressId = body != null ? body.getAddressId() : null;
        Long shippingQuoteId = body != null ? body.getShippingQuoteId() : null;

        PaymentAttemptProjectionDto paymentAttempt = customOrderService.startFullPayment(
                member.accountId(),
                customOrderId,
                addressId,
                shippingQuoteId,
                idempotencyKey,
                clientIp
        );

        return ResponseEntity.status(HttpStatus.CREATED).body(paymentAttempt);
    }

    @PostMapping("/custom-orders/{customOrderId}/cancel")
    public ResponseEntity<CustomOrderProjectionDto> cancelCustomOrder(
            @PathVariable("customOrderId") String customOrderId,
            Authentication authentication
    ) {
        String callerUid = SecurityIdentityExtractor.requireUid(authentication);
        requireVerifiedMemberActor();
        AccountSummary member = accountFacade.resolveAccount(callerUid)
                .orElseThrow(() -> DesignReviewException.unauthorized("AUTHENTICATION_REQUIRED", "Không tìm thấy thông tin tài khoản."));

        CustomOrderProjectionDto cancelled = customOrderService.cancelOrder(
                member.accountId(),
                customOrderId
        );
        return ResponseEntity.ok(cancelled);
    }

    @PostMapping("/custom-orders/{customOrderId}/switch-to-pickup")
    public ResponseEntity<CustomOrderProjectionDto> switchToPickup(
            @PathVariable("customOrderId") String customOrderId,
            Authentication authentication
    ) {
        String callerUid = SecurityIdentityExtractor.requireUid(authentication);
        requireVerifiedMemberActor();
        AccountSummary member = accountFacade.resolveAccount(callerUid)
                .orElseThrow(() -> DesignReviewException.unauthorized("AUTHENTICATION_REQUIRED", "Không tìm thấy thông tin tài khoản."));

        CustomOrderProjectionDto updated = customOrderService.switchToPickup(member.accountId(), customOrderId);
        return ResponseEntity.ok(updated);
    }

    @GetMapping("/custom-design-requests")
    public ResponseEntity<CustomRequestListProjectionDto> listMyCustomDesignRequests(
            Authentication authentication
    ) {
        String callerUid = SecurityIdentityExtractor.requireUid(authentication);
        List<DesignAnalysisService.DesignRequestViewDto> list = designAnalysisService.getMyDesignRequests(callerUid);

        List<CustomDesignRequestProjectionDto> items = list.stream().map(dto -> {
            CustomDesignRequestProjectionDto.CustomDesignRequestProjectionDtoBuilder builder = CustomDesignRequestProjectionDto.builder()
                .requestReference(dto.getRequestReference())
                .status(dto.getReviewStatus())
                .version(dto.getRequestVersion())
                .explanation(dto.getDecisionExplanation())
                .designSnapshot(dto.getDesignSnapshot())
                .quoteReference(dto.getQuoteReference())
                .description(dto.getDescription())
                .images(dto.getImages())
                .trackingLink(dto.getTrackingLink())
                .createdAt(dto.getCreatedAt() != null ? dto.getCreatedAt().toString() : null)
                .updatedAt(dto.getUpdatedAt() != null ? dto.getUpdatedAt().toString() : null);

            if (dto.getId() != null) {
                customOrderRepository.findByDesignRequestId(dto.getId())
                        .ifPresent(co -> builder.customOrderReference(co.getCustomOrderReference()));
            }

            return builder.build();
        }).collect(Collectors.toList());

        return ResponseEntity.ok(CustomRequestListProjectionDto.builder().items(items).build());
    }

    private CurrentAccountActor requireVerifiedMemberActor() {
        CurrentAccountActor actor = ActorContext.getCurrentActor()
                .orElseThrow(() -> DesignReviewException.unauthorized("AUTHENTICATION_REQUIRED",
                        "Không tìm thấy thông tin tài khoản."));
        if (actor.status() != ActorStatus.ACTIVE || actor.role() != ActorRole.MEMBER) {
            throw DesignReviewException.forbidden("MEMBER_INACTIVE_OR_INVALID",
                    "Chỉ tài khoản hội viên đang hoạt động mới có thể thực hiện thao tác này.");
        }
        if (!actor.emailVerified()) {
            throw DesignReviewException.forbidden("EMAIL_NOT_VERIFIED",
                    "Vui lòng xác thực email trước khi thực hiện thao tác đơn hàng thiết kế riêng.");
        }
        return actor;
    }
}
