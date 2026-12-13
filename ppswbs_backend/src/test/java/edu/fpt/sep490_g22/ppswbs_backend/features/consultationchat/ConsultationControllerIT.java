package edu.fpt.sep490_g22.ppswbs_backend.features.consultationchat;

import com.fasterxml.jackson.databind.ObjectMapper;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.service.TokenVerificationService;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.service.VerifiedIdentity;
import edu.fpt.sep490_g22.ppswbs_backend.features.consultationchat.application.dto.CreateConversationRequestDto;
import edu.fpt.sep490_g22.ppswbs_backend.features.consultationchat.application.dto.SendMessageRequestDto;
import edu.fpt.sep490_g22.ppswbs_backend.features.consultationchat.infrastructure.ConsultationConversationRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.SharedMediaFacade;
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
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class ConsultationControllerIT {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private ConsultationConversationRepository conversationRepository;

    @MockitoBean private TokenVerificationService tokenVerificationService;
    @MockitoBean private AccountFacade accountFacade;
    @MockitoBean private SharedMediaFacade sharedMediaFacade;

    private static final String MEMBER_TOKEN = "token-chat-member";
    private static final String UNVERIFIED_TOKEN = "token-chat-unverified";
    private static final String STAFF_BRANCH_2_TOKEN = "token-chat-staff-2";
    private static final Long MEMBER_ID = 9501L;

    @BeforeEach
    void setUp() {
        when(tokenVerificationService.verify(MEMBER_TOKEN)).thenReturn(
                new VerifiedIdentity("uid-chat-m", "chat-m@mland.vn", true, Instant.now()));
        when(accountFacade.resolveActor("uid-chat-m", true)).thenReturn(Optional.of(
                new CurrentAccountActor(MEMBER_ID, ActorRole.MEMBER, ActorStatus.ACTIVE, true, List.of())));
        when(accountFacade.findAccountFullName(MEMBER_ID)).thenReturn(Optional.of("Nguyen Chat"));

        when(tokenVerificationService.verify(UNVERIFIED_TOKEN)).thenReturn(
                new VerifiedIdentity("uid-chat-u", "chat-u@mland.vn", false, Instant.now()));
        when(accountFacade.resolveActor("uid-chat-u", false)).thenReturn(Optional.of(
                new CurrentAccountActor(9502L, ActorRole.MEMBER, ActorStatus.ACTIVE, false, List.of())));

        when(tokenVerificationService.verify(STAFF_BRANCH_2_TOKEN)).thenReturn(
                new VerifiedIdentity("uid-chat-s2", "chat-s2@mland.vn", true, Instant.now()));
        when(accountFacade.resolveActor("uid-chat-s2", true)).thenReturn(Optional.of(
                new CurrentAccountActor(9503L, ActorRole.STAFF, ActorStatus.ACTIVE, true, List.of(2L))));
    }

    @Test
    void uploadMediaSendAttachmentsSseAndEmailVerifiedGate() throws Exception {
        CreateConversationRequestDto createDto = CreateConversationRequestDto.builder()
                .initialMessage("Chào nhân viên, tôi muốn tư vấn nhẫn cưới")
                .build();

        String convJson = mockMvc.perform(post("/api/v1/consultations")
                        .header("Authorization", "Bearer " + MEMBER_TOKEN)
                        .header("Idempotency-Key", UUID.randomUUID().toString())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(createDto)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();

        String convRef = objectMapper.readTree(convJson).get("conversationReference").asText();

        // Unverified member blocked on uploadChatMedia (GAP-013-02 fix)
        MockMultipartFile file = new MockMultipartFile("file", "ref.jpg", "image/jpeg", new byte[]{1, 2, 3, 4});
        mockMvc.perform(multipart("/api/v1/consultations/" + convRef + "/media")
                        .file(file)
                        .header("Authorization", "Bearer " + UNVERIFIED_TOKEN)
                        .header("Idempotency-Key", UUID.randomUUID().toString()))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("EMAIL_NOT_VERIFIED"));

        // Verified Member uploads image to Cloudinary and attaches to message
        UUID mediaId = UUID.randomUUID();
        when(sharedMediaFacade.upload(eq(String.valueOf(MEMBER_ID)), any(), eq("image/jpeg"), any()))
                .thenReturn(new SharedMediaFacade.UploadResult(mediaId, "READY", "image/jpeg", 1024L));
        when(sharedMediaFacade.findByteCount(mediaId)).thenReturn(Optional.of(1024L));
        when(sharedMediaFacade.open(eq("consultationchat"), any(), eq(mediaId)))
                .thenAnswer(inv -> new SharedMediaFacade.Content("image/jpeg", new ByteArrayInputStream(new byte[]{1, 2, 3, 4})));

        String uploadJson = mockMvc.perform(multipart("/api/v1/consultations/" + convRef + "/media")
                        .file(file)
                        .header("Authorization", "Bearer " + MEMBER_TOKEN)
                        .header("Idempotency-Key", UUID.randomUUID().toString()))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.mediaId").value(mediaId.toString()))
                .andReturn().getResponse().getContentAsString();
        String mediaUrl = objectMapper.readTree(uploadJson).get("previewUrl").asText();

        SendMessageRequestDto msgReq = SendMessageRequestDto.builder()
                .message("Gửi mẫu tham khảo")
                .imageUrls(List.of(mediaUrl))
                .build();
        mockMvc.perform(post("/api/v1/consultations/" + convRef + "/messages")
                        .header("Authorization", "Bearer " + MEMBER_TOKEN)
                        .header("Idempotency-Key", UUID.randomUUID().toString())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(msgReq)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.imageUrls[0]").value(mediaUrl));

        // Owner reads uploaded media
        mockMvc.perform(get(mediaUrl)
                        .header("Authorization", "Bearer " + MEMBER_TOKEN))
                .andExpect(status().isOk())
                .andExpect(header().string("X-Content-Type-Options", "nosniff"));

        // Assign conversation to branch 1 -> out-of-scope Staff (branch 2) receives safe 404
        var conv = conversationRepository.findByConversationReference(convRef).orElseThrow();
        conv.setAssignedLocationId(1L);
        conversationRepository.saveAndFlush(conv);

        mockMvc.perform(get("/api/v1/consultations/" + convRef)
                        .header("Authorization", "Bearer " + STAFF_BRANCH_2_TOKEN))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("CHAT_NOT_FOUND"));

        mockMvc.perform(get(mediaUrl)
                        .header("Authorization", "Bearer " + STAFF_BRANCH_2_TOKEN))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("CHAT_NOT_FOUND"));

        // SSE stream sets anti-buffering headers and 200 OK
        mockMvc.perform(get("/api/v1/consultations/" + convRef + "/stream")
                        .header("Authorization", "Bearer " + MEMBER_TOKEN))
                .andExpect(status().isOk())
                .andExpect(header().string("X-Accel-Buffering", "no"));
    }
}
