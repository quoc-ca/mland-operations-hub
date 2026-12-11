package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.controller;

import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto.RetailOrderHistoryView;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailActorResolver;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailPickupSwitchService;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;

/** Member "Chuyển sang nhận tại cửa hàng" of an own paid delivery order (FR-08-068). */
@RestController
@RequiredArgsConstructor
public class RetailPickupSwitchController {
    private final RetailActorResolver actors;
    private final RetailPickupSwitchService switches;

    @PostMapping(value = "/api/v1/ready-ring-orders/{orderId}/pickup-switches", produces = MediaType.APPLICATION_JSON_VALUE)
    public RetailOrderHistoryView switchToPickup(HttpServletRequest request, @PathVariable String orderId) {
        return switches.switchToPickup(actors.requireVerifiedMember(request).accountId(), orderId);
    }
}
