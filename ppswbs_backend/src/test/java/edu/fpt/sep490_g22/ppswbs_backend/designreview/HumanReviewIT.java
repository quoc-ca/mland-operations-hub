package edu.fpt.sep490_g22.ppswbs_backend.designreview;

import edu.fpt.sep490_g22.ppswbs_backend.designreview.domain.AnalysisStatus;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.domain.DesignRequest;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.domain.ReviewStatus;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.infrastructure.DesignRequestRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountSummary;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.service.TokenVerificationService;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.service.VerifiedIdentity;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
public class HumanReviewIT {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private DesignRequestRepository requestRepository;

    @MockitoBean
    private TokenVerificationService tokenVerificationService;

    @MockitoBean
    private AccountFacade accountFacade;

    private String lowValueRequestId;
    private String highValueRequestId;

    @BeforeEach
    void setUp() {
        Long customerId = 999L;

        // Low value request: 1,800,000 VND (<= 3M, Staff allowed)
        lowValueRequestId = UUID.randomUUID().toString();
        requestRepository.save(DesignRequest.builder()
                .id(lowValueRequestId)
                .requestReference("DR-LOW01")
                .ownerAccountId(customerId)
                .ownershipType("MEMBER")
                .description("Yêu cầu thiết kế nhẫn bạc trơn")
                .catalogueReference("PKG-SILVER-01")
                .requestVersion(1)
                .idempotencyKey("idemp-low-01")
                .requestStatus("ACTIVE")
                .analysisStatus(AnalysisStatus.SUCCEEDED)
                .reviewStatus(ReviewStatus.NEED_REVIEW)
                .estimatedValue(1_800_000L)
                .nextAction("AWAITING_HUMAN_REVIEW")
                .createdAt(Instant.now())
                .updatedAt(Instant.now())
                .build());

        // High value request: 4,500,000 VND (> 3M, Manager only)
        highValueRequestId = UUID.randomUUID().toString();
        requestRepository.save(DesignRequest.builder()
                .id(highValueRequestId)
                .requestReference("DR-HIGH01")
                .ownerAccountId(customerId)
                .ownershipType("MEMBER")
                .description("Yêu cầu thiết kế nhẫn đúc sáp phôi cao cấp")
                .catalogueReference("PKG-WAX-01")
                .requestVersion(1)
                .idempotencyKey("idemp-high-01")
                .requestStatus("ACTIVE")
                .analysisStatus(AnalysisStatus.SUCCEEDED)
                .reviewStatus(ReviewStatus.NEED_REVIEW)
                .estimatedValue(4_500_000L)
                .nextAction("AWAITING_HUMAN_REVIEW")
                .createdAt(Instant.now())
                .updatedAt(Instant.now())
                .build());

        // Staff
        when(tokenVerificationService.verify("token-staff-01")).thenReturn(
                new VerifiedIdentity("uid-staff-01", "staff@mland.vn", true, Instant.now()));
        when(accountFacade.resolveActor("uid-staff-01", true)).thenReturn(Optional.of(
                new CurrentAccountActor(101L, ActorRole.STAFF, ActorStatus.ACTIVE, true, List.of())));
        when(accountFacade.resolveAccount("uid-staff-01")).thenReturn(Optional.of(
                new AccountSummary(101L, ActorRole.STAFF, ActorStatus.ACTIVE, "staff@mland.vn", Instant.now(), Instant.now())));

        // Manager
        when(tokenVerificationService.verify("token-manager-01")).thenReturn(
                new VerifiedIdentity("uid-manager-01", "manager@mland.vn", true, Instant.now()));
        when(accountFacade.resolveActor("uid-manager-01", true)).thenReturn(Optional.of(
                new CurrentAccountActor(102L, ActorRole.MANAGER, ActorStatus.ACTIVE, true, List.of())));
        when(accountFacade.resolveAccount("uid-manager-01")).thenReturn(Optional.of(
                new AccountSummary(102L, ActorRole.MANAGER, ActorStatus.ACTIVE, "manager@mland.vn", Instant.now(), Instant.now())));
    }

    @Test
    void whenStaffViewsQueue_thenAllNeedReviewRequestsAreReturned() throws Exception {
        mockMvc.perform(get("/api/v1/design-review-requests")
                        .header("Authorization", "Bearer token-staff-01"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[?(@.id == '" + lowValueRequestId + "')]").exists())
                .andExpect(jsonPath("$.items[?(@.id == '" + highValueRequestId + "')]").exists());
    }

    @Test
    void whenManagerViewsQueue_thenAllRequestsReturned() throws Exception {
        mockMvc.perform(get("/api/v1/design-review-requests")
                        .header("Authorization", "Bearer token-manager-01"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[?(@.id == '" + lowValueRequestId + "')]").exists())
                .andExpect(jsonPath("$.items[?(@.id == '" + highValueRequestId + "')]").exists());
    }

    @Test
    void whenStaffReviewsLowValueRequest_thenSuccess() throws Exception {
        mockMvc.perform(post("/api/v1/design-review-requests/" + lowValueRequestId + "/decisions")
                        .header("Authorization", "Bearer token-staff-01")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "decision": "ACCEPTED",
                                  "designVersion": 1,
                                  "quotedAmount": 1800000,
                                  "quoteValidityHours": 48,
                                  "reason": "Thiết kế nhẫn bạc trơn đạt yêu cầu kỹ thuật và phù hợp với quy trình chế tác."
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.reviewStatus").value("QUOTE_PENDING"))
                .andExpect(jsonPath("$.nextAction").value("AWAITING_MANAGER_APPROVAL"));
    }

    @Test
    void whenStaffReviewsHighValueRequest_thenSuccess() throws Exception {
        mockMvc.perform(post("/api/v1/design-review-requests/" + highValueRequestId + "/decisions")
                        .header("Authorization", "Bearer token-staff-01")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "decision": "ACCEPTED",
                                  "designVersion": 1,
                                  "quotedAmount": 4500000,
                                  "quoteValidityHours": 72,
                                  "reason": "Nhân viên phê duyệt"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.reviewStatus").value("QUOTE_PENDING"))
                .andExpect(jsonPath("$.nextAction").value("AWAITING_MANAGER_APPROVAL"));
    }

    @Test
    void whenManagerAttemptsDirectDecision_thenForbidden() throws Exception {
        mockMvc.perform(post("/api/v1/design-review-requests/" + highValueRequestId + "/decisions")
                        .header("Authorization", "Bearer token-manager-01")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "decision": "ACCEPTED",
                                  "designVersion": 1,
                                  "quotedAmount": 4500000,
                                  "reason": "Quản lý không thể trực tiếp thẩm duyệt DR theo quy trình 4 mắt."
                                }
                                """))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("REVIEW_NOT_AUTHORIZED"));
    }

    @Test
    void whenClarificationRequiredRecorded_thenNewVersionRequired() throws Exception {
        mockMvc.perform(post("/api/v1/design-review-requests/" + lowValueRequestId + "/decisions")
                        .header("Authorization", "Bearer token-staff-01")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "decision": "CLARIFICATION_REQUIRED",
                                  "designVersion": 1,
                                  "reason": "Vui lòng chụp thêm góc ngang của nhẫn để xác định độ dày thành nhẫn."
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.reviewStatus").value("CLARIFICATION_REQUIRED"))
                .andExpect(jsonPath("$.nextAction").value("NEW_VERSION_REQUIRED"));
    }

    @Test
    void whenStaleDesignVersionProvided_thenReturns409Conflict() throws Exception {
        mockMvc.perform(post("/api/v1/design-review-requests/" + lowValueRequestId + "/decisions")
                        .header("Authorization", "Bearer token-staff-01")
                        .header("If-Match-Version", "99")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "decision": "ACCEPTED",
                                  "designVersion": 1,
                                  "quotedAmount": 1800000,
                                  "quoteValidityHours": 48,
                                  "reason": "Phiên bản cũ"
                                }
                                """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("DESIGN_REVIEW_STATE_CONFLICT"));
    }

    @Test
    void whenStaffPreparesQuote_andManagerApprovesQuote_thenSuccess() throws Exception {
        // 1. Staff accepts and creates initial quote proposal atomically -> DR moves to QUOTE_PENDING
        mockMvc.perform(post("/api/v1/design-review-requests/" + lowValueRequestId + "/decisions")
                        .header("Authorization", "Bearer token-staff-01")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "decision": "ACCEPTED",
                                  "designVersion": 1,
                                  "quotedAmount": 15000000,
                                  "quoteValidityHours": 48,
                                  "reason": "Mẫu nhẫn đạt tiêu chuẩn gia công"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.reviewStatus").value("QUOTE_PENDING"))
                .andExpect(jsonPath("$.quoteReference").isNotEmpty());

        // 2. Manager gets quote
        mockMvc.perform(get("/api/v1/custom-design-requests/" + lowValueRequestId + "/quote")
                        .header("Authorization", "Bearer token-manager-01"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalAmount").value("15000000"))
                .andExpect(jsonPath("$.status").value("QUOTE_PENDING"))
                .andExpect(jsonPath("$.approvedByManager").value(false));

        // 3. Staff attempts to approve quote -> 403 Forbidden
        mockMvc.perform(post("/api/v1/custom-design-requests/" + lowValueRequestId + "/quote/approve")
                        .header("Authorization", "Bearer token-staff-01")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "managerReason": "Staff không có quyền duyệt"
                                }
                                """))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("REVIEW_NOT_AUTHORIZED"));

        // 4. Manager approves quote -> 200 OK, quote QUOTE_READY and DR transitions to ACCEPTED
        mockMvc.perform(post("/api/v1/custom-design-requests/" + lowValueRequestId + "/quote/approve")
                        .header("Authorization", "Bearer token-manager-01")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "managerReason": "Quản lý thẩm duyệt báo giá hợp lệ"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("QUOTE_READY"))
                .andExpect(jsonPath("$.approvedByManager").value(true));
    }

    @Test
    void whenDecidingWithoutRequiredInputs_thenReturns400BadRequest() throws Exception {
        // ACCEPTED without quotedAmount -> 400 QUOTE_AMOUNT_INVALID
        mockMvc.perform(post("/api/v1/design-review-requests/" + lowValueRequestId + "/decisions")
                        .header("Authorization", "Bearer token-staff-01")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "decision": "ACCEPTED",
                                  "designVersion": 1,
                                  "reason": "   "
                                }
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("QUOTE_AMOUNT_INVALID"));

        // REJECTED without explanation -> 400 DESIGN_REVIEW_REASON_REQUIRED
        mockMvc.perform(post("/api/v1/design-review-requests/" + lowValueRequestId + "/decisions")
                        .header("Authorization", "Bearer token-staff-01")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "decision": "REJECTED",
                                  "designVersion": 1,
                                  "reason": "   "
                                }
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("DESIGN_REVIEW_REASON_REQUIRED"));
    }
}
