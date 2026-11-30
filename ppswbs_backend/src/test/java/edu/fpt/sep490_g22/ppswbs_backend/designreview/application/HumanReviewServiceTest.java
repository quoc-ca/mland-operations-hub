package edu.fpt.sep490_g22.ppswbs_backend.designreview.application;

import edu.fpt.sep490_g22.ppswbs_backend.common.notification.NotificationIntentPort;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.domain.DesignRequest;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.domain.HumanReviewDecision;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.domain.ReviewDecision;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.domain.ReviewStatus;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.infrastructure.DesignRequestRepository;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.infrastructure.HumanReviewDecisionRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountSummary;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.service.CustomOrderService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.core.authority.SimpleGrantedAuthority;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicLong;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class HumanReviewServiceTest {

    @Mock
    private DesignRequestRepository requestRepository;
    @Mock
    private HumanReviewDecisionRepository decisionRepository;
    @Mock
    private DesignAnalysisService designAnalysisService;
    @Mock
    private AccountFacade accountFacade;
    @Mock
    private NotificationIntentPort notificationIntentPort;
    @Mock
    private CustomOrderService customOrderService;

    private HumanReviewService service;
    private DesignRequest request;

    @BeforeEach
    void setUp() {
        service = new HumanReviewService(
                requestRepository,
                decisionRepository,
                designAnalysisService,
                accountFacade,
                notificationIntentPort,
                Optional.of(customOrderService));
        service.setFrontendBaseUrl("https://app.mland.vn");

        request = new DesignRequest();
        request.setId("dr-uuid-1");
        request.setRequestReference("DR-001");
        request.setOwnerAccountId(100L);
        request.setReviewStatus(ReviewStatus.NEED_REVIEW);
        request.setRequestVersion(1);

        when(accountFacade.resolveAccount("staff-uid")).thenReturn(Optional.of(
                new AccountSummary(200L, ActorRole.STAFF, ActorStatus.ACTIVE, "staff@mland.vn", Instant.now(), Instant.now())));
        when(requestRepository.findById("dr-uuid-1")).thenReturn(Optional.of(request));
    }

    @Test
    @DisplayName("T036: Staff REJECTED submits DESIGN_REQUEST_REJECTED with Member email and DR URL")
    void recordDecision_Rejected_SubmitsIntent() {
        when(decisionRepository.save(any(HumanReviewDecision.class))).thenAnswer(inv -> {
            HumanReviewDecision d = inv.getArgument(0);
            d.setId(55L);
            return d;
        });
        when(accountFacade.findAccountEmail(100L)).thenReturn(Optional.of("member@example.com"));

        service.recordDecision(
                "dr-uuid-1",
                ReviewDecision.REJECTED,
                1,
                "Không đủ thông số kỹ thuật",
                "staff-uid",
                List.of(new SimpleGrantedAuthority("ROLE_STAFF")));

        @SuppressWarnings("unchecked")
        ArgumentCaptor<Map<String, Object>> captor = ArgumentCaptor.forClass(Map.class);
        verify(notificationIntentPort).submitIntent(
                eq("DESIGN_REVIEW_55"),
                eq("DESIGN_REQUEST_REJECTED"),
                eq("member@example.com"),
                captor.capture());

        assertThat(captor.getValue())
                .containsEntry("designRequestReference", "DR-001")
                .containsEntry("decisionReason", "Không đủ thông số kỹ thuật")
                .containsEntry("requestUrl", "https://app.mland.vn/design-requests/dr-uuid-1");
    }

    @Test
    @DisplayName("T036/T038: Repeated Staff CLARIFICATION_REQUIRED cycles emit distinct decision events")
    void recordDecision_ClarificationCycles_EmitDistinctIntents() {
        AtomicLong seq = new AtomicLong(70L);
        when(decisionRepository.save(any(HumanReviewDecision.class))).thenAnswer(inv -> {
            HumanReviewDecision d = inv.getArgument(0);
            d.setId(seq.incrementAndGet());
            return d;
        });
        when(accountFacade.findAccountEmail(100L)).thenReturn(Optional.of("member@example.com"));

        service.recordDecision("dr-uuid-1", ReviewDecision.CLARIFICATION_REQUIRED, 1, "Bổ sung size nhẫn",
                "staff-uid", List.of(new SimpleGrantedAuthority("ROLE_STAFF")));

        request.setReviewStatus(ReviewStatus.NEED_REVIEW);
        service.recordDecision("dr-uuid-1", ReviewDecision.CLARIFICATION_REQUIRED, 2, "Bổ sung loại đá",
                "staff-uid", List.of(new SimpleGrantedAuthority("ROLE_STAFF")));

        verify(notificationIntentPort).submitIntent(eq("DESIGN_REVIEW_71"), eq("DESIGN_REQUEST_CLARIFICATION_REQUIRED"), eq("member@example.com"), any());
        verify(notificationIntentPort).submitIntent(eq("DESIGN_REVIEW_72"), eq("DESIGN_REQUEST_CLARIFICATION_REQUIRED"), eq("member@example.com"), any());
    }

    @Test
    @DisplayName("T036: Missing email and invalid link origin still submit intent for safe operational failure")
    void recordDecision_MissingEmailAndInvalidOrigin_StillSubmits() {
        service.setFrontendBaseUrl("not-a-url");
        when(decisionRepository.save(any(HumanReviewDecision.class))).thenAnswer(inv -> {
            HumanReviewDecision d = inv.getArgument(0);
            d.setId(88L);
            return d;
        });
        when(accountFacade.findAccountEmail(100L)).thenReturn(Optional.empty());

        service.recordDecision("dr-uuid-1", ReviewDecision.REJECTED, 1, "Lý do",
                "staff-uid", List.of(new SimpleGrantedAuthority("ROLE_STAFF")));

        @SuppressWarnings("unchecked")
        ArgumentCaptor<Map<String, Object>> captor = ArgumentCaptor.forClass(Map.class);
        verify(notificationIntentPort).submitIntent(
                eq("DESIGN_REVIEW_88"),
                eq("DESIGN_REQUEST_REJECTED"),
                isNull(),
                captor.capture());
        assertThat(captor.getValue()).doesNotContainKey("requestUrl");
    }
}
