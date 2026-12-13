package edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement;

import com.fasterxml.jackson.databind.ObjectMapper;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.service.TokenVerificationService;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.service.VerifiedIdentity;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.SharedMediaFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.domain.ReviewStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.domain.SourceType;
import edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.domain.TargetType;
import edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.dto.CreateReviewRequest;
import edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.dto.VisibilityCommandRequest;
import edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.eligibility.EligibleSourceItem;
import edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.eligibility.RetailFulfilmentReviewPort;
import edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.eligibility.WorkshopAttendanceReviewPort;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.io.ByteArrayInputStream;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class ReviewMediaAndEligibilityIT {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;

    @MockitoBean private TokenVerificationService tokenVerificationService;
    @MockitoBean private AccountFacade accountFacade;
    @MockitoBean private WorkshopAttendanceReviewPort workshopAttendancePort;
    @MockitoBean private RetailFulfilmentReviewPort retailFulfilmentPort;
    @MockitoBean private SharedMediaFacade sharedMediaFacade;

    private static final String MEMBER_TOKEN = "token-rev-member";
    private static final String SUSPENDED_MEMBER_TOKEN = "token-rev-suspended";
    private static final String STAFF_TOKEN = "token-rev-staff";
    private static final Long MEMBER_ID = 9001L;

    @BeforeEach
    void setUp() {
        when(tokenVerificationService.verify(MEMBER_TOKEN)).thenReturn(
                new VerifiedIdentity("uid-rev-m", "member-rev@mland.vn", true, Instant.now()));
        when(accountFacade.resolveActor("uid-rev-m", true)).thenReturn(Optional.of(
                new CurrentAccountActor(MEMBER_ID, ActorRole.MEMBER, ActorStatus.ACTIVE, true, List.of())));
        when(accountFacade.findAccountFullName(MEMBER_ID)).thenReturn(Optional.of("Nguyen Van Review"));

        when(tokenVerificationService.verify(SUSPENDED_MEMBER_TOKEN)).thenReturn(
                new VerifiedIdentity("uid-rev-s", "suspended-rev@mland.vn", true, Instant.now()));
        when(accountFacade.resolveActor("uid-rev-s", true)).thenReturn(Optional.of(
                new CurrentAccountActor(9002L, ActorRole.MEMBER, ActorStatus.SUSPENDED, true, List.of())));

        when(tokenVerificationService.verify(STAFF_TOKEN)).thenReturn(
                new VerifiedIdentity("uid-rev-stf", "staff-rev@mland.vn", true, Instant.now()));
        when(accountFacade.resolveActor("uid-rev-stf", true)).thenReturn(Optional.of(
                new CurrentAccountActor(9003L, ActorRole.STAFF, ActorStatus.ACTIVE, true, List.of(1L))));

        EligibleSourceItem balanceDue = EligibleSourceItem.builder()
                .sourceType(SourceType.WORKSHOP_ATTENDANCE)
                .sourceReference("TICK-DUE-1")
                .targetType(TargetType.WORKSHOP_SESSION)
                .targetReference("SESS-1")
                .targetName("Workshop Bạc")
                .eligible(false)
                .reasonCode("BALANCE_DUE")
                .build();
        EligibleSourceItem delivered = EligibleSourceItem.builder()
                .sourceType(SourceType.RETAIL_ORDER_LINE)
                .sourceReference("LINE-RET-1")
                .targetType(TargetType.RETAIL_PRODUCT)
                .targetReference("PROD-1")
                .targetName("Nhẫn Bạc")
                .orderId("ORD-1")
                .variantId("VAR-1")
                .size(14)
                .completedAt(Instant.now().minus(1, ChronoUnit.DAYS))
                .eligible(true)
                .build();

        when(workshopAttendancePort.findEligibleByMemberId(MEMBER_ID)).thenReturn(List.of(balanceDue));
        when(retailFulfilmentPort.findEligibleByMemberId(MEMBER_ID)).thenReturn(List.of(delivered));
        when(workshopAttendancePort.verifySource(eq("TICK-DUE-1"), eq(MEMBER_ID), any(), any()))
                .thenReturn(Optional.of(balanceDue));
        when(retailFulfilmentPort.verifySource(eq("LINE-RET-1"), eq(MEMBER_ID), any(), any()))
                .thenReturn(Optional.of(delivered));
    }

    @Test
    void eligibleSourcesBalanceDue_cloudinaryUploadAndVisibilityIsolation() throws Exception {
        // 1. BALANCE_DUE source returned ineligible; retail delivered eligible
        mockMvc.perform(get("/api/v1/reviews/eligible-sources")
                        .header("Authorization", "Bearer " + MEMBER_TOKEN))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].eligible").value(false))
                .andExpect(jsonPath("$.items[0].reasonCode").value("BALANCE_DUE"))
                .andExpect(jsonPath("$.items[1].eligible").value(true));

        // 2. Upload image to Cloudinary /reviews/media
        UUID mediaId = UUID.randomUUID();
        when(sharedMediaFacade.upload(eq(String.valueOf(MEMBER_ID)), any(), eq("image/jpeg"), any()))
                .thenReturn(new SharedMediaFacade.UploadResult(mediaId, "READY", "image/jpeg", 512L));
        when(sharedMediaFacade.open(eq("reviewmanagement"), any(), eq(mediaId)))
                .thenAnswer(inv -> new SharedMediaFacade.Content("image/jpeg", new ByteArrayInputStream(new byte[]{1, 2, 3})));

        MockMultipartFile file = new MockMultipartFile("file", "rev.jpg", "image/jpeg", new byte[]{1, 2, 3});
        String uploadResp = mockMvc.perform(multipart("/api/v1/reviews/media")
                        .file(file)
                        .header("Authorization", "Bearer " + MEMBER_TOKEN)
                        .header("Idempotency-Key", UUID.randomUUID().toString()))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.mediaId").value(mediaId.toString()))
                .andReturn().getResponse().getContentAsString();
        String mediaUrl = objectMapper.readTree(uploadResp).get("previewUrl").asText();

        // 3. Inline base64 data:image/... rejected
        CreateReviewRequest base64Req = CreateReviewRequest.builder()
                .sourceType(SourceType.RETAIL_ORDER_LINE)
                .sourceReference("LINE-RET-1")
                .targetType(TargetType.RETAIL_PRODUCT)
                .targetReference("PROD-1")
                .rating(5)
                .bodyText("Ảnh base64 không hợp lệ")
                .imageUrls(List.of("data:image/png;base64,iVBORw0KGgo="))
                .build();
        mockMvc.perform(post("/api/v1/reviews")
                        .header("Authorization", "Bearer " + MEMBER_TOKEN)
                        .header("Idempotency-Key", UUID.randomUUID().toString())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(base64Req)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("REVIEW_IMAGE_BASE64_NOT_ALLOWED"));

        // 4. Create review with uploaded Cloudinary URL
        CreateReviewRequest createReq = CreateReviewRequest.builder()
                .sourceType(SourceType.RETAIL_ORDER_LINE)
                .sourceReference("LINE-RET-1")
                .targetType(TargetType.RETAIL_PRODUCT)
                .targetReference("PROD-1")
                .rating(5)
                .bodyText("Sản phẩm rất đẹp và vừa tay")
                .imageUrls(List.of(mediaUrl))
                .build();
        String createdJson = mockMvc.perform(post("/api/v1/reviews")
                        .header("Authorization", "Bearer " + MEMBER_TOKEN)
                        .header("Idempotency-Key", UUID.randomUUID().toString())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(createReq)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("PUBLIC"))
                .andReturn().getResponse().getContentAsString();

        String reviewId = objectMapper.readTree(createdJson).get("id").asText();
        long version = objectMapper.readTree(createdJson).get("version").asLong();

        // 5. Public caller can read image while PUBLIC
        mockMvc.perform(get("/api/v1/reviews/" + reviewId + "/media/" + mediaId))
                .andExpect(status().isOk())
                .andExpect(header().string("X-Content-Type-Options", "nosniff"));

        // 6. Staff hides review -> Guest read of media is denied
        VisibilityCommandRequest hideReq = VisibilityCommandRequest.builder()
                .status(ReviewStatus.HIDDEN)
                .reason("Che tạm kiểm tra nội dung")
                .build();
        mockMvc.perform(patch("/api/v1/reviews/" + reviewId + "/visibility")
                        .header("Authorization", "Bearer " + STAFF_TOKEN)
                        .header("Idempotency-Key", UUID.randomUUID().toString())
                        .header("If-Match-Version", version)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(hideReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("HIDDEN"));

        mockMvc.perform(get("/api/v1/reviews/" + reviewId + "/media/" + mediaId))
                .andExpect(status().isUnauthorized());

        // 7. Suspended Member is blocked from creating review
        mockMvc.perform(post("/api/v1/reviews")
                        .header("Authorization", "Bearer " + SUSPENDED_MEMBER_TOKEN)
                        .header("Idempotency-Key", UUID.randomUUID().toString())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(createReq)))
                .andExpect(status().isForbidden());
    }
}
