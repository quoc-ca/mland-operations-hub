package edu.fpt.sep490_g22.ppswbs_backend.designreview.application;

import edu.fpt.sep490_g22.ppswbs_backend.common.notification.FrontendLinkBuilder;
import edu.fpt.sep490_g22.ppswbs_backend.common.notification.NotificationIntentPort;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.domain.DesignRequest;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.domain.HumanReviewDecision;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.domain.ReviewDecision;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.domain.ReviewStatus;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.infrastructure.DesignRequestRepository;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.infrastructure.HumanReviewDecisionRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountFacade;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class HumanReviewService {

    private final DesignRequestRepository requestRepository;
    private final HumanReviewDecisionRepository decisionRepository;
    private final DesignAnalysisService designAnalysisService;
    private final AccountFacade accountFacade;
    private final NotificationIntentPort notificationIntentPort;
    private final java.util.Optional<edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.service.CustomOrderService> customOrderService;

    @Value("${app.frontend-base-url:http://localhost:5173}")
    private String frontendBaseUrl = "http://localhost:5173";

    public void setFrontendBaseUrl(String frontendBaseUrl) {
        this.frontendBaseUrl = frontendBaseUrl;
    }

    @Transactional(readOnly = true)
    public List<DesignAnalysisService.DesignRequestViewDto> getReviewQueue(
            String callerUid,
            Collection<? extends GrantedAuthority> authorities) {
        return getReviewQueue(callerUid, authorities, null);
    }

    @Transactional(readOnly = true)
    public List<DesignAnalysisService.DesignRequestViewDto> getReviewQueue(
            String callerUid,
            Collection<? extends GrantedAuthority> authorities,
            ReviewStatus statusFilter) {
        boolean isManager = DesignReviewPermissions.isManager(authorities);
        boolean isStaff = DesignReviewPermissions.isStaff(authorities);

        if (!isStaff && !isManager) {
            throw DesignReviewException.forbidden("REVIEW_NOT_AUTHORIZED",
                    "Bạn không có quyền truy cập hàng đợi duyệt thiết kế.");
        }

        // Staff and Manager retain and view all custom design requests, sorted newest
        // first
        List<DesignRequest> queue = statusFilter != null
                ? requestRepository.findByReviewStatusOrderByCreatedAtDesc(statusFilter)
                : requestRepository.findAllByOrderByCreatedAtDesc();

        return queue.stream()
                .map(designAnalysisService::mapToViewDto)
                .collect(Collectors.toList());
    }

    @Transactional
    public DesignAnalysisService.DesignRequestViewDto recordDecision(
            String reviewRequestId,
            ReviewDecision decision,
            Integer designVersion,
            String reason,
            String reviewerUid,
            Collection<? extends GrantedAuthority> authorities) {
        return recordDecision(reviewRequestId, decision, designVersion, reason, reviewerUid, authorities, null, null);
    }

    @Transactional
    public DesignAnalysisService.DesignRequestViewDto recordDecision(
            String reviewRequestId,
            ReviewDecision decision,
            Integer designVersion,
            String reason,
            String reviewerUid,
            Collection<? extends GrantedAuthority> authorities,
            Long quotedAmount,
            Integer quoteValidityHours) {
        log.info("Recording human review decision: reviewRequestId={}, decision={}, version={}, reviewerUid={}",
                reviewRequestId, decision, designVersion, reviewerUid);

        boolean isManager = DesignReviewPermissions.isManager(authorities);
        boolean isStaff = DesignReviewPermissions.isStaff(authorities);

        if (!isStaff || isManager) {
            throw DesignReviewException.forbidden("REVIEW_NOT_AUTHORIZED",
                    "Chỉ Nhân viên (Staff) mới có quyền thực hiện quyết định thẩm duyệt và lập báo giá.");
        }

        if (decision == null) {
            throw DesignReviewException.badRequest("DESIGN_REQUEST_INVALID",
                    "Thiếu quyết định thẩm duyệt (ACCEPTED, REJECTED, CLARIFICATION_REQUIRED).");
        }

        if (decision != ReviewDecision.ACCEPTED && (reason == null || reason.trim().isEmpty())) {
            throw DesignReviewException.badRequest("DESIGN_REVIEW_REASON_REQUIRED",
                    "Bắt buộc phải nhập lời giải thích / lý do cho quyết định từ chối hoặc yêu cầu làm rõ.");
        }

        int validityHours = quoteValidityHours != null ? quoteValidityHours : 72;
        if (decision == ReviewDecision.ACCEPTED) {
            if (quotedAmount == null || quotedAmount < 5_000L || quotedAmount > 1_000_000_000L) {
                throw DesignReviewException.badRequest("QUOTE_AMOUNT_INVALID",
                        "Số tiền báo giá phải từ 5.000 đến 1.000.000.000 VNĐ.");
            }
            if (validityHours < 24 || validityHours > 72) {
                throw DesignReviewException.badRequest("QUOTE_VALIDITY_INVALID",
                        "Thời hạn hiệu lực báo giá phải từ 24 đến 72 giờ.");
            }
        }

        String finalReason = (reason != null && !reason.trim().isEmpty())
                ? reason.trim()
                : (decision == ReviewDecision.ACCEPTED ? "Thiết kế đạt tiêu chuẩn chế tác, đã lập báo giá chờ Quản lý phê duyệt." : "");

        if (finalReason.length() > 2000) {
            throw DesignReviewException.badRequest("DESIGN_REQUEST_INVALID",
                    "Lý do thẩm duyệt không được vượt quá 2000 ký tự.");
        }

        DesignRequest request = requestRepository.findById(reviewRequestId)
                .or(() -> requestRepository.findByRequestReference(reviewRequestId))
                .orElseThrow(() -> DesignReviewException.notFound("NOT_FOUND",
                        "Không tìm thấy yêu cầu thẩm duyệt với ID đã cung cấp."));

        // Separation of duties: Reviewer cannot review own request
        Long staffAccountId = accountFacade.resolveAccount(reviewerUid)
                .map(account -> {
                    if (account.accountId().equals(request.getOwnerAccountId())) {
                        throw DesignReviewException.forbidden("REVIEW_NOT_AUTHORIZED",
                                "Không thể tự phê duyệt yêu cầu thiết kế do chính bạn tạo.");
                    }
                    return account.accountId();
                })
                .orElse(null);

        // Terminal, pending-manager-approval, or waiting-for-member-clarification state check
        if (request.getReviewStatus() == ReviewStatus.CLARIFICATION_REQUIRED) {
            throw DesignReviewException.conflict("DESIGN_REVIEW_ALREADY_DECIDED",
                    "Yêu cầu đang chờ hội viên phản hồi bổ sung thông tin (CLARIFICATION_REQUIRED), chưa thể thẩm định lại.");
        }
        if (request.getReviewStatus() != ReviewStatus.NEED_REVIEW) {
            throw DesignReviewException.conflict("DESIGN_REVIEW_ALREADY_DECIDED",
                    "Yêu cầu đã có quyết định hoặc đang chờ Quản lý phê duyệt báo giá.");
        }

        // Design version check
        if (designVersion != null && !designVersion.equals(request.getRequestVersion())) {
            throw DesignReviewException.conflict("DESIGN_REVIEW_STATE_CONFLICT",
                    "Phiên bản thiết kế đã thay đổi hoặc đã có cập nhật mới hơn.");
        }

        // Record human review decision
        HumanReviewDecision decisionEntity = HumanReviewDecision.builder()
                .designRequestId(request.getId())
                .reviewerUserId(reviewerUid)
                .reviewerRole("STAFF")
                .designVersion(request.getRequestVersion())
                .decision(decision)
                .reason(finalReason)
                .estimatedValueSnapshot(request.getEstimatedValue() != null ? request.getEstimatedValue() : 0L)
                .decidedAt(Instant.now())
                .build();
        decisionRepository.save(decisionEntity);

        // Transition state: ACCEPTED -> QUOTE_PENDING (becomes ACCEPTED only when Manager approves)
        ReviewStatus nextReviewStatus = switch (decision) {
            case ACCEPTED -> ReviewStatus.QUOTE_PENDING;
            case REJECTED -> ReviewStatus.REJECTED;
            case CLARIFICATION_REQUIRED -> ReviewStatus.CLARIFICATION_REQUIRED;
        };

        String nextAction = switch (decision) {
            case ACCEPTED -> "AWAITING_MANAGER_APPROVAL";
            case REJECTED -> "DESIGN_REJECTED";
            case CLARIFICATION_REQUIRED -> "NEW_VERSION_REQUIRED";
        };

        request.setReviewStatus(nextReviewStatus);
        request.setDecisionExplanation(finalReason);
        request.setNextAction(nextAction);
        request.setRequestVersion(request.getRequestVersion() + 1);
        request.setUpdatedAt(Instant.now());

        if (decision == ReviewDecision.ACCEPTED && customOrderService != null && customOrderService.isPresent()) {
            var quoteDto = customOrderService.get().submitStaffQuoteProposal(
                    request.getId(),
                    staffAccountId,
                    quotedAmount,
                    "VND",
                    validityHours);
            request.setQuoteReference(quoteDto.getQuoteReference());
        }

        requestRepository.save(request);

        if (decision == ReviewDecision.REJECTED || decision == ReviewDecision.CLARIFICATION_REQUIRED) {
            submitDecisionNotificationIntent(request, decisionEntity, decision, finalReason);
        }

        return designAnalysisService.mapToViewDto(request, false);
    }

    private void submitDecisionNotificationIntent(
            DesignRequest request,
            HumanReviewDecision decisionEntity,
            ReviewDecision decision,
            String memberVisibleReason) {
        String templateCode = decision == ReviewDecision.REJECTED
                ? "DESIGN_REQUEST_REJECTED"
                : "DESIGN_REQUEST_CLARIFICATION_REQUIRED";
        String eventReference = "DESIGN_REVIEW_" + decisionEntity.getId();
        String recipientEmail = request.getOwnerAccountId() != null
                ? accountFacade.findAccountEmail(request.getOwnerAccountId()).orElse(null)
                : null;
        String designRequestReference = (request.getRequestReference() != null && !request.getRequestReference().isBlank())
                ? request.getRequestReference()
                : request.getId();
        String routeIdentifier = (request.getId() != null && !request.getId().isBlank())
                ? request.getId()
                : request.getRequestReference();

        Map<String, Object> snapshot = new LinkedHashMap<>();
        snapshot.put("designRequestReference", designRequestReference);
        snapshot.put("decisionReason", memberVisibleReason);
        FrontendLinkBuilder.buildUrl(frontendBaseUrl, "/design-requests/", routeIdentifier)
                .ifPresent(url -> snapshot.put("requestUrl", url));

        notificationIntentPort.submitIntent(eventReference, templateCode, recipientEmail, snapshot);
    }
}
