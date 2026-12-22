package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.StaffContactFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.RetailRefundRequestRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto.RetailRefundDtos;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailOrder;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailRefundCause;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailRefundRequest;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailRefundState;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.regex.Pattern;

/**
 * Refund requests of paid branch orders (FR-08-071, FR-08-072). A request is created once per cause with the amount
 * of {@link RetailRefundCause#amountOf}; the Manager of the branch refunds it by hand in the VNPay merchant portal and
 * records the refund transaction code. On the VNPay sandbox, which has no portal refund, the Manager records a demo
 * code (Thinh, 2026-12-11). No VNPay refund API is called and the amount never changes.
 */
@Service
public class RetailRefundService {
    private static final Pattern CODE = Pattern.compile("[!-~]{1,64}");

    private final RetailRefundRequestRepository refunds;
    private final StaffContactFacade contacts;
    private final Clock clock;

    @Autowired
    public RetailRefundService(RetailRefundRequestRepository refunds, StaffContactFacade contacts) {
        this(refunds, contacts, Clock.systemUTC());
    }

    RetailRefundService(RetailRefundRequestRepository refunds, StaffContactFacade contacts, Clock clock) {
        this.refunds = refunds;
        this.contacts = contacts;
        this.clock = clock;
    }

    /** The request of this cause, created once inside the caller's transaction; none when its amount is 0. */
    @Transactional(propagation = Propagation.MANDATORY)
    public Optional<RetailRefundRequest> request(RetailOrder order, RetailRefundCause cause, Instant at) {
        BigDecimal amount = cause.amountOf(order);
        if (amount.signum() <= 0 || refunds.existsByBranchOrder_IdAndCause(order.getId(), cause)) return Optional.empty();
        return Optional.of(refunds.save(new RetailRefundRequest(order, cause, at)));
    }

    /** The refunds of a Member's own order (FR-08-075); the caller has checked the owner. */
    @Transactional(readOnly = true)
    public List<RetailRefundRequest> ofOrder(String branchOrderId) {
        return refunds.findAllByBranchOrder_IdOrderByCreatedAtAsc(branchOrderId);
    }

    /** Pending requests oldest first, refunded ones newest first, for the actor's branches or one of them. */
    @Transactional(readOnly = true)
    public RetailRefundDtos.RefundPage list(CurrentAccountActor actor, String state, Long locationId, int page, int size) {
        requireManager(actor);
        List<Long> scope = locationId == null ? actor.activeLocationIds() : List.of(requireBranch(actor, locationId));
        RetailRefundState wanted = parseState(state);
        int safePage = Math.max(page, 0);
        int safeSize = size < 1 ? 20 : Math.min(size, 50);
        if (scope.isEmpty()) return new RetailRefundDtos.RefundPage(List.of(), safePage, safeSize, 0, 0, 0, 0);
        Sort sort = wanted == RetailRefundState.PENDING ? Sort.by("createdAt").descending() : Sort.by("refundedAt").descending();
        var found = refunds.findManagerRefunds(scope, wanted, PageRequest.of(safePage, safeSize, sort));
        return new RetailRefundDtos.RefundPage(found.map(RetailRefundService::view).getContent(), safePage, safeSize,
            found.getTotalElements(), found.getTotalPages(),
            refunds.countByLocationIdInAndState(scope, RetailRefundState.PENDING),
            refunds.countByLocationIdInAndState(scope, RetailRefundState.REFUNDED));
    }

    /** "Xác nhận đã hoàn tiền": once, by a Manager of the branch; a repeated confirmation changes nothing. */
    @Transactional
    public RetailRefundDtos.RefundView markRefunded(CurrentAccountActor actor, String refundId,
                                                    RetailRefundDtos.MarkRefundedRequest body) {
        requireManager(actor);
        String code = body == null || body.refundTransactionCode() == null ? "" : body.refundTransactionCode().strip();
        if (!CODE.matcher(code).matches()) {
            throw new RetailConflictException("RETAIL_REFUND_CODE_INVALID",
                "Nhập mã giao dịch hoàn tiền (1–64 ký tự, không có khoảng trắng).");
        }
        RetailRefundRequest refund = refunds.lockById(refundId)
            .orElseThrow(() -> new RetailNotFoundException("Refund request does not exist"));
        requireBranch(actor, refund.getLocationId());
        if (refund.getState() == RetailRefundState.PENDING) {
            String name = contacts.findContact(actor.accountId()).map(StaffContactFacade.StaffContact::fullName)
                .orElse(null);
            refund.markRefunded(code, actor.accountId(), name != null ? name : "Quản lý #" + actor.accountId(),
                Instant.now(clock));
        }
        return view(refund);
    }

    static RetailRefundDtos.RefundView view(RetailRefundRequest refund) {
        RetailOrder order = refund.getBranchOrder();
        return new RetailRefundDtos.RefundView(refund.getId(), order.getId(),
            RetailOrderCodes.of(order.getId(), order.getGroupedCheckout().getCreatedAt()), refund.getLocationId(),
            refund.getCause().name(), refund.getAmount().stripTrailingZeros().toPlainString(), refund.getCurrency(),
            refund.getOriginalTransactionReference(), refund.getState().name(), refund.getRefundTransactionCode(),
            refund.getRefundedByName(), refund.getRefundedAt(), refund.getCreatedAt(), refund.getVersion());
    }

    private static RetailRefundState parseState(String raw) {
        if (raw == null || raw.isBlank()) return RetailRefundState.PENDING;
        try {
            return RetailRefundState.valueOf(raw.strip().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            throw new RetailConflictException("RETAIL_REFUND_STATE_INVALID", "Unknown refund state");
        }
    }

    private static void requireManager(CurrentAccountActor actor) {
        if (actor == null) throw new RetailUnauthorizedException("Authentication is required");
        if (actor.status() != ActorStatus.ACTIVE || actor.role() != ActorRole.MANAGER) {
            throw new RetailAccessDeniedException("Active Manager access is required");
        }
    }

    private static Long requireBranch(CurrentAccountActor actor, Long locationId) {
        if (locationId == null || !actor.activeLocationIds().contains(locationId)) {
            throw new RetailAccessDeniedException("Location is outside the assigned locations");
        }
        return locationId;
    }
}
