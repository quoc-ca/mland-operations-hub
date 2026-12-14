package edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.controller;

import edu.fpt.sep490_g22.ppswbs_backend.designreview.application.DesignReviewException;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.web.DesignReviewDtos.ConfirmCustomOrderRefundRequestDto;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.web.DesignReviewDtos.CustomOrderRefundProjectionDto;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorContext;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.service.CustomOrderRefundService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/manager/custom-refunds")
@RequiredArgsConstructor
public class ManagerCustomRefundController {

    private final CustomOrderRefundService refundService;

    @GetMapping
    public ResponseEntity<List<CustomOrderRefundProjectionDto>> listRefunds(
            @RequestParam(name = "status", required = false) String status) {
        CurrentAccountActor actor = ActorContext.getCurrentActor()
                .orElseThrow(() -> DesignReviewException.unauthorized("AUTHENTICATION_REQUIRED", "Yêu cầu đăng nhập."));
        return ResponseEntity.ok(refundService.listForManager(actor, status));
    }

    @PostMapping({"/{refundId}/confirm", "/{refundId}/refunded"})
    public ResponseEntity<CustomOrderRefundProjectionDto> confirmRefunded(
            @PathVariable("refundId") String refundId,
            @RequestBody ConfirmCustomOrderRefundRequestDto body) {
        CurrentAccountActor actor = ActorContext.getCurrentActor()
                .orElseThrow(() -> DesignReviewException.unauthorized("AUTHENTICATION_REQUIRED", "Yêu cầu đăng nhập."));
        String txCode = body != null ? body.getRefundTxCode() : null;
        return ResponseEntity.ok(refundService.confirmRefunded(actor, refundId, txCode));
    }
}
