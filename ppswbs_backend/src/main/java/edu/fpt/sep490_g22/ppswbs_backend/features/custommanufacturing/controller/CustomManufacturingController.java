package edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.controller;

import edu.fpt.sep490_g22.ppswbs_backend.designreview.application.DesignReviewException;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.application.DesignReviewPermissions;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.web.DesignReviewDtos.*;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.web.SecurityIdentityExtractor;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountSummary;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorContext;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.service.CustomOrderService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/staff/custom-orders")
@RequiredArgsConstructor
@Slf4j
public class CustomManufacturingController {

    private final CustomOrderService customOrderService;
    private final AccountFacade accountFacade;

    @GetMapping
    public ResponseEntity<List<CustomOrderProjectionDto>> listCustomOrdersForOperations(
            @RequestParam(name = "status", required = false) String status,
            Authentication authentication
    ) {
        String callerUid = SecurityIdentityExtractor.requireUid(authentication);
        boolean isStaff = DesignReviewPermissions.isStaff(authentication.getAuthorities());
        boolean isManager = DesignReviewPermissions.isManager(authentication.getAuthorities());
        if (!isStaff && !isManager) {
            throw DesignReviewException.forbidden("REVIEW_NOT_AUTHORIZED", "Bạn không có quyền truy cập danh sách đơn hàng gia công.");
        }

        List<CustomOrderProjectionDto> orders = customOrderService.listAllCustomOrdersForOperations(status);
        return ResponseEntity.ok(orders);
    }

    @GetMapping("/{customOrderId}")
    public ResponseEntity<CustomOrderProjectionDto> getCustomOrderForOperations(
            @PathVariable("customOrderId") String customOrderId,
            Authentication authentication
    ) {
        String callerUid = SecurityIdentityExtractor.requireUid(authentication);
        boolean isStaff = DesignReviewPermissions.isStaff(authentication.getAuthorities());
        boolean isManager = DesignReviewPermissions.isManager(authentication.getAuthorities());
        if (!isStaff && !isManager) {
            throw DesignReviewException.forbidden("REVIEW_NOT_AUTHORIZED", "Bạn không có quyền xem thông tin đơn hàng gia công này.");
        }

        CustomOrderProjectionDto order = customOrderService.getCustomOrderForOperations(customOrderId);
        return ResponseEntity.ok(order);
    }

    @RequestMapping(value = "/{customOrderId}/status", method = {RequestMethod.PATCH, RequestMethod.POST})
    public ResponseEntity<CustomOrderProjectionDto> updateStatus(
            @PathVariable("customOrderId") String customOrderId,
            @RequestBody Map<String, String> body,
            Authentication authentication
    ) {
        String callerUid = SecurityIdentityExtractor.requireUid(authentication);
        boolean isStaff = DesignReviewPermissions.isStaff(authentication.getAuthorities());
        boolean isManager = DesignReviewPermissions.isManager(authentication.getAuthorities());
        if (!isStaff && !isManager) {
            throw DesignReviewException.forbidden("REVIEW_NOT_AUTHORIZED", "Bạn không có quyền cập nhật trạng thái sản xuất.");
        }

        String prodStatus = body != null ? body.get("productionStatus") : null;
        String fulfStatus = body != null ? body.get("fulfilmentStatus") : null;
        String status = body != null ? body.get("status") : null;

        CustomOrderProjectionDto updated = customOrderService.updateProductionOrFulfilmentStatus(
                customOrderId,
                prodStatus,
                fulfStatus,
                status
        );

        return ResponseEntity.ok(updated);
    }

    @PostMapping("/{customOrderId}/shipment/transitions")
    public ResponseEntity<CustomOrderProjectionDto> transitionShipment(
            @PathVariable("customOrderId") String customOrderId,
            @RequestBody CustomOrderShipmentTransitionRequestDto body,
            Authentication authentication
    ) {
        boolean isStaff = DesignReviewPermissions.isStaff(authentication.getAuthorities());
        boolean isManager = DesignReviewPermissions.isManager(authentication.getAuthorities());
        if (!isStaff && !isManager) {
            throw DesignReviewException.forbidden("REVIEW_NOT_AUTHORIZED", "Bạn không có quyền thao tác vận đơn.");
        }

        if (body == null || body.getAction() == null || body.getAction().isBlank()) {
            throw DesignReviewException.badRequest("SHIPMENT_ACTION_REQUIRED", "Vui lòng truyền action thao tác vận đơn.");
        }
        CurrentAccountActor actor = ActorContext.requireCurrentActor();
        return ResponseEntity.ok(customOrderService.staffTransitionShipment(customOrderId, actor, body));
    }
}
