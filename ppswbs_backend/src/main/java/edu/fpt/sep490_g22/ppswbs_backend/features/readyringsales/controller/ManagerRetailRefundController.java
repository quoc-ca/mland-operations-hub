package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.controller;

import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto.RetailRefundDtos;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailRefundService;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Manager "Hoàn tiền bán lẻ" of the assigned branches (FR-08-072, FR-08-078). */
@RestController
@RequiredArgsConstructor
public class ManagerRetailRefundController {
    private final RetailRefundService refunds;

    @GetMapping(value = "/api/v1/manager/retail-refunds", produces = MediaType.APPLICATION_JSON_VALUE)
    public RetailRefundDtos.RefundPage list(HttpServletRequest request,
                                            @RequestParam(required = false) String state,
                                            @RequestParam(required = false) Long locationId,
                                            @RequestParam(defaultValue = "0") int page,
                                            @RequestParam(defaultValue = "20") int size) {
        return refunds.list(actor(request), state, locationId, page, size);
    }

    @PostMapping(value = "/api/v1/manager/retail-refunds/{refundId}/refunded", produces = MediaType.APPLICATION_JSON_VALUE)
    public RetailRefundDtos.RefundView markRefunded(HttpServletRequest request, @PathVariable String refundId,
                                                    @RequestBody(required = false) RetailRefundDtos.MarkRefundedRequest body) {
        return refunds.markRefunded(actor(request), refundId, body);
    }

    private CurrentAccountActor actor(HttpServletRequest request) {
        Object value = request.getAttribute("currentAccountActor");
        return value instanceof CurrentAccountActor actor ? actor : null;
    }
}
