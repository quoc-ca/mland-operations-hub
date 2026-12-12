package edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.service;

import edu.fpt.sep490_g22.ppswbs_backend.designreview.application.DesignReviewException;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.web.DesignReviewDtos.CustomOrderRefundProjectionDto;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.dao.CustomOrderPaymentContextRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.dao.CustomOrderRefundRequestRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.domain.CustomOrder;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.domain.CustomOrderPaymentContext;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.domain.CustomOrderRefundRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class CustomOrderRefundService {

    private final CustomOrderRefundRequestRepository refundRepository;
    private final CustomOrderPaymentContextRepository paymentContextRepository;

    @Transactional
    public Optional<CustomOrderRefundRequest> createRefundIfPositive(
            CustomOrder order,
            String cause,
            long amountVnd) {
        if (order == null || amountVnd <= 0) {
            return Optional.empty();
        }
        Optional<CustomOrderRefundRequest> existing = refundRepository.findByCustomOrderIdAndCause(order.getId(), cause);
        if (existing.isPresent()) {
            return existing;
        }
        String vnpayTx = paymentContextRepository.findAll().stream()
                .filter(ctx -> order.getId().equals(ctx.getCustomOrderId()) && "PAID".equalsIgnoreCase(ctx.getStatus()))
                .map(CustomOrderPaymentContext::getVnpayTransactionNo)
                .filter(tx -> tx != null && !tx.isBlank())
                .findFirst()
                .orElse(null);

        CustomOrderRefundRequest created = refundRepository.save(CustomOrderRefundRequest.builder()
                .customOrderId(order.getId())
                .customOrderReference(order.getCustomOrderReference())
                .locationId(order.getPickupLocationId())
                .cause(cause)
                .refundAmountVnd(amountVnd)
                .vnpayTransactionNo(vnpayTx)
                .status("PENDING")
                .build());
        return Optional.of(created);
    }

    @Transactional(readOnly = true)
    public Optional<CustomOrderRefundProjectionDto> findLatestForOrder(String customOrderId) {
        return refundRepository.findTopByCustomOrderIdOrderByCreatedAtDesc(customOrderId).map(this::toDto);
    }

    @Transactional(readOnly = true)
    public List<CustomOrderRefundProjectionDto> listForManager(CurrentAccountActor actor, String statusFilter) {
        requireManager(actor);
        List<Long> allowedLocs = actor.activeLocationIds();
        List<CustomOrderRefundRequest> list = (statusFilter != null && !statusFilter.isBlank())
                ? refundRepository.findByStatusOrderByCreatedAtDesc(statusFilter.trim().toUpperCase())
                : refundRepository.findAllByOrderByCreatedAtDesc();
        return list.stream()
                .filter(r -> r.getLocationId() == null || allowedLocs == null || allowedLocs.isEmpty() || allowedLocs.contains(r.getLocationId()))
                .map(this::toDto)
                .toList();
    }

    @Transactional
    public CustomOrderRefundProjectionDto confirmRefunded(
            CurrentAccountActor actor,
            String refundIdOrRef,
            String refundTxCode) {
        requireManager(actor);
        String tx = refundTxCode == null ? "" : refundTxCode.trim();
        if (tx.isEmpty() || tx.length() > 64 || tx.chars().anyMatch(Character::isWhitespace)) {
            throw DesignReviewException.badRequest("CUSTOM_REFUND_TX_INVALID",
                    "Mã giao dịch hoàn tiền VNPay phải có từ 1 đến 64 ký tự và không chứa khoảng trắng.");
        }
        Long numericId = null;
        try {
            numericId = Long.parseLong(refundIdOrRef);
        } catch (NumberFormatException ignored) {
        }
        CustomOrderRefundRequest req = refundRepository.lockByIdOrReference(numericId, refundIdOrRef)
                .orElseThrow(() -> DesignReviewException.notFound("NOT_FOUND", "Không tìm thấy yêu cầu hoàn tiền."));
        if (req.getLocationId() != null && actor.activeLocationIds() != null && !actor.activeLocationIds().isEmpty()
                && !actor.activeLocationIds().contains(req.getLocationId())) {
            throw DesignReviewException.forbidden("ACCESS_DENIED", "Yêu cầu hoàn tiền thuộc chi nhánh khác.");
        }
        if ("REFUNDED".equalsIgnoreCase(req.getStatus())) {
            return toDto(req);
        }
        req.setStatus("REFUNDED");
        req.setRefundTxCode(tx);
        req.setRefundedByAccountId(actor.accountId());
        req.setRefundedAt(Instant.now());
        return toDto(refundRepository.save(req));
    }

    public CustomOrderRefundProjectionDto toDto(CustomOrderRefundRequest req) {
        return CustomOrderRefundProjectionDto.builder()
                .refundReference(req.getRefundReference())
                .customOrderReference(req.getCustomOrderReference())
                .locationId(req.getLocationId())
                .cause(req.getCause())
                .refundAmountVnd(req.getRefundAmountVnd())
                .vnpayTransactionNo(req.getVnpayTransactionNo())
                .status(req.getStatus())
                .refundTxCode(req.getRefundTxCode())
                .refundedAt(req.getRefundedAt() != null ? req.getRefundedAt().toString() : null)
                .createdAt(req.getCreatedAt() != null ? req.getCreatedAt().toString() : null)
                .build();
    }

    private static void requireManager(CurrentAccountActor actor) {
        if (actor == null) {
            throw DesignReviewException.unauthorized("AUTHENTICATION_REQUIRED", "Yêu cầu đăng nhập tài khoản Manager.");
        }
        if (actor.status() != ActorStatus.ACTIVE || actor.role() != ActorRole.MANAGER) {
            throw DesignReviewException.forbidden("REVIEW_NOT_AUTHORIZED", "Chỉ Manager đang hoạt động mới có quyền quản lý hoàn tiền.");
        }
    }
}
