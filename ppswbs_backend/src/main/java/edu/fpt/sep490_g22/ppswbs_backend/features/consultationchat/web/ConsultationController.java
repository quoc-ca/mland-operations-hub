package edu.fpt.sep490_g22.ppswbs_backend.features.consultationchat.web;

import edu.fpt.sep490_g22.ppswbs_backend.features.consultationchat.application.ConsultationApplicationService;
import edu.fpt.sep490_g22.ppswbs_backend.features.consultationchat.application.ConsultationContextService;
import edu.fpt.sep490_g22.ppswbs_backend.features.consultationchat.application.ConsultationException;
import edu.fpt.sep490_g22.ppswbs_backend.features.consultationchat.application.ConsultationMediaService;
import edu.fpt.sep490_g22.ppswbs_backend.features.consultationchat.application.dto.*;
import edu.fpt.sep490_g22.ppswbs_backend.features.consultationchat.domain.AccountActorPort;
import edu.fpt.sep490_g22.ppswbs_backend.features.consultationchat.domain.ConsultationStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.SharedMediaFacade;
import jakarta.validation.Valid;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.InputStreamResource;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/consultations")
@Slf4j
public class ConsultationController {

    private final ConsultationApplicationService applicationService;
    private final ConsultationContextService contextService;
    private final AccountActorPort accountActorPort;
    private final ConsultationMediaService consultationMediaService;

    public ConsultationController(
            ConsultationApplicationService applicationService,
            ConsultationContextService contextService,
            AccountActorPort accountActorPort) {
        this(applicationService, contextService, accountActorPort, null);
    }

    @Autowired
    public ConsultationController(
            ConsultationApplicationService applicationService,
            ConsultationContextService contextService,
            AccountActorPort accountActorPort,
            ConsultationMediaService consultationMediaService) {
        this.applicationService = applicationService;
        this.contextService = contextService;
        this.accountActorPort = accountActorPort;
        this.consultationMediaService = consultationMediaService;
    }

    @GetMapping("/context-options")
    public ResponseEntity<ContextOptionListDto> getContextOptions(
            @RequestHeader(value = "X-Correlation-Id", required = false) String correlationId
    ) {
        AccountActorPort.CallerActor caller = requireCaller();
        if ("ADMIN".equals(caller.role())) {
            throw ConsultationException.forbidden("CHAT_ACCESS_DENIED", "Tài khoản quản trị viên không có quyền truy cập.");
        }
        if (!"MEMBER".equals(caller.role())) {
            throw ConsultationException.forbidden("CHAT_ACCESS_DENIED", "Chỉ Member mới có quyền xem danh sách ngữ cảnh thiết kế.");
        }

        List<ContextOptionDto> items = contextService.getMemberContextOptions(caller.accountId());
        return ResponseEntity.ok()
                .header("Cache-Control", "no-cache, no-store, max-age=0, must-revalidate")
                .header("Pragma", "no-cache")
                .header("Expires", "0")
                .body(ContextOptionListDto.builder().items(items).build());
    }

    @PostMapping
    public ResponseEntity<ConversationDto> createConversation(
            @RequestHeader("Idempotency-Key") String idempotencyKey,
            @RequestHeader(value = "X-Correlation-Id", required = false) String correlationId,
            @Valid @RequestBody CreateConversationRequestDto body
    ) {
        AccountActorPort.CallerActor caller = requireCaller();
        ConversationDto result = applicationService.createConversation(body, caller, idempotencyKey, correlationId);
        return ResponseEntity.status(HttpStatus.CREATED).body(result);
    }

    @GetMapping
    public ResponseEntity<ConversationListDto> listConversations(
            @RequestParam(value = "status", required = false) ConsultationStatus status,
            @RequestParam(value = "unclaimed", defaultValue = "false") boolean unclaimed,
            @RequestParam(value = "cursor", required = false) String cursor,
            @RequestParam(value = "limit", required = false) Integer limit
    ) {
        AccountActorPort.CallerActor caller = requireCaller();
        ConversationListDto result = applicationService.listConversations(status, unclaimed, cursor, limit, caller);
        return ResponseEntity.ok()
                .header("Cache-Control", "no-cache, no-store, max-age=0, must-revalidate")
                .header("Pragma", "no-cache")
                .header("Expires", "0")
                .body(result);
    }

    @GetMapping("/{conversationReference}")
    public ResponseEntity<ConversationDetailDto> getConversationDetail(
            @PathVariable("conversationReference") String conversationReference
    ) {
        AccountActorPort.CallerActor caller = requireCaller();
        ConversationDetailDto result = applicationService.getConversationDetail(conversationReference, caller);
        return ResponseEntity.ok()
                .header("Cache-Control", "no-cache, no-store, max-age=0, must-revalidate")
                .header("Pragma", "no-cache")
                .header("Expires", "0")
                .body(result);
    }

    @GetMapping(value = "/{conversationReference}/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter streamEvents(
            @PathVariable("conversationReference") String conversationReference,
            @RequestHeader(value = "X-Correlation-Id", required = false) String correlationId,
            jakarta.servlet.http.HttpServletResponse response
    ) {
        response.setHeader("X-Accel-Buffering", "no");
        response.setHeader("Cache-Control", "no-cache, no-transform");
        response.setHeader("Connection", "keep-alive");
        AccountActorPort.CallerActor caller = requireCaller();
        return applicationService.createSseEmitter(conversationReference, caller);
    }

    @PostMapping("/{conversationReference}/messages")
    public ResponseEntity<MessageDto> sendMessage(
            @PathVariable("conversationReference") String conversationReference,
            @RequestHeader("Idempotency-Key") String idempotencyKey,
            @RequestHeader(value = "X-Correlation-Id", required = false) String correlationId,
            @Valid @RequestBody SendMessageRequestDto body
    ) {
        AccountActorPort.CallerActor caller = requireCaller();
        MessageDto result = applicationService.sendMessage(conversationReference, body, caller, idempotencyKey, correlationId);
        return ResponseEntity.status(HttpStatus.CREATED).body(result);
    }

    @PostMapping(value = "/{conversationReference}/media", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ConsultationMediaUploadResponse> uploadChatMedia(
            @PathVariable("conversationReference") String conversationReference,
            @RequestHeader("Idempotency-Key") String idempotencyKey,
            @RequestPart("file") MultipartFile file
    ) throws IOException {
        AccountActorPort.CallerActor caller = requireCaller();
        if ("MEMBER".equals(caller.role()) && !caller.emailVerified()) {
            throw ConsultationException.forbidden(
                    "EMAIL_NOT_VERIFIED",
                    "Vui lòng xác thực email trước khi tải ảnh lên cuộc trò chuyện tư vấn.");
        }
        applicationService.authorizeConversationAccess(conversationReference, caller);
        UUID commandId;
        try {
            commandId = UUID.fromString(idempotencyKey.trim());
        } catch (Exception ex) {
            throw ConsultationException.badRequest("CHAT_MEDIA_INVALID", "Idempotency-Key phải là UUID hợp lệ.");
        }
        ConsultationMediaUploadResponse res = consultationMediaService.uploadChatMedia(
                conversationReference, caller, commandId, file.getContentType(), file.getBytes());
        return ResponseEntity.status(HttpStatus.CREATED).body(res);
    }

    @GetMapping("/{conversationReference}/media/{mediaId}")
    public ResponseEntity<InputStreamResource> getChatMedia(
            @PathVariable("conversationReference") String conversationReference,
            @PathVariable("mediaId") UUID mediaId
    ) {
        AccountActorPort.CallerActor caller = requireCaller();
        if ("MEMBER".equals(caller.role()) && !caller.emailVerified()) {
            throw ConsultationException.forbidden(
                    "EMAIL_NOT_VERIFIED",
                    "Vui lòng xác thực email trước khi tải ảnh lên cuộc trò chuyện tư vấn.");
        }
        applicationService.authorizeConversationAccess(conversationReference, caller);
        SharedMediaFacade.Content content = consultationMediaService.openChatMedia(
                conversationReference, mediaId, caller);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(content.contentType()))
                .cacheControl(CacheControl.noStore())
                .header("X-Content-Type-Options", "nosniff")
                .body(new InputStreamResource(content.content()));
    }

    @PostMapping("/{conversationReference}/claim")
    public ResponseEntity<ConversationDto> claim(
            @PathVariable("conversationReference") String conversationReference,
            @RequestHeader("Idempotency-Key") String idempotencyKey,
            @RequestHeader("If-Match-Version") Long ifMatchVersion,
            @RequestHeader(value = "X-Correlation-Id", required = false) String correlationId
    ) {
        AccountActorPort.CallerActor caller = requireCaller();
        ConversationDto result = applicationService.claim(conversationReference, ifMatchVersion, caller, idempotencyKey, correlationId);
        return ResponseEntity.ok(result);
    }

    @PostMapping("/{conversationReference}/release")
    public ResponseEntity<ConversationDto> release(
            @PathVariable("conversationReference") String conversationReference,
            @RequestHeader("Idempotency-Key") String idempotencyKey,
            @RequestHeader("If-Match-Version") Long ifMatchVersion,
            @RequestHeader(value = "X-Correlation-Id", required = false) String correlationId
    ) {
        AccountActorPort.CallerActor caller = requireCaller();
        ConversationDto result = applicationService.release(conversationReference, ifMatchVersion, caller, idempotencyKey, correlationId);
        return ResponseEntity.ok(result);
    }

    @PostMapping("/{conversationReference}/assign")
    public ResponseEntity<ConversationDto> assign(
            @PathVariable("conversationReference") String conversationReference,
            @RequestHeader("Idempotency-Key") String idempotencyKey,
            @RequestHeader("If-Match-Version") Long ifMatchVersion,
            @RequestHeader(value = "X-Correlation-Id", required = false) String correlationId,
            @Valid @RequestBody AssignRequestDto body
    ) {
        AccountActorPort.CallerActor caller = requireCaller();
        ConversationDto result = applicationService.assign(conversationReference, body, ifMatchVersion, caller, idempotencyKey, correlationId);
        return ResponseEntity.ok(result);
    }

    @PostMapping("/{conversationReference}/read")
    public ResponseEntity<Void> recordRead(
            @PathVariable("conversationReference") String conversationReference,
            @RequestHeader(value = "Idempotency-Key", required = false) String idempotencyKey,
            @RequestHeader(value = "X-Correlation-Id", required = false) String correlationId,
            @Valid @RequestBody ReadStateRequestDto body
    ) {
        AccountActorPort.CallerActor caller = requireCaller();
        applicationService.recordRead(conversationReference, body, caller, correlationId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{conversationReference}/close")
    public ResponseEntity<ConversationDto> close(
            @PathVariable("conversationReference") String conversationReference,
            @RequestHeader("Idempotency-Key") String idempotencyKey,
            @RequestHeader("If-Match-Version") Long ifMatchVersion,
            @RequestHeader(value = "X-Correlation-Id", required = false) String correlationId
    ) {
        AccountActorPort.CallerActor caller = requireCaller();
        ConversationDto result = applicationService.close(conversationReference, ifMatchVersion, caller, idempotencyKey, correlationId);
        return ResponseEntity.ok(result);
    }

    @DeleteMapping("/{conversationReference}")
    public ResponseEntity<Void> hideForMember(
            @PathVariable("conversationReference") String conversationReference,
            @RequestHeader("Idempotency-Key") String idempotencyKey,
            @RequestHeader("If-Match-Version") Long ifMatchVersion,
            @RequestHeader(value = "X-Correlation-Id", required = false) String correlationId
    ) {
        AccountActorPort.CallerActor caller = requireCaller();
        applicationService.hideForMember(conversationReference, ifMatchVersion, caller, idempotencyKey, correlationId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{conversationReference}/reopen")
    public ResponseEntity<ConversationDto> reopen(
            @PathVariable("conversationReference") String conversationReference,
            @RequestHeader("Idempotency-Key") String idempotencyKey,
            @RequestHeader("If-Match-Version") Long ifMatchVersion,
            @RequestHeader(value = "X-Correlation-Id", required = false) String correlationId
    ) {
        AccountActorPort.CallerActor caller = requireCaller();
        ConversationDto result = applicationService.reopen(conversationReference, ifMatchVersion, caller, idempotencyKey, correlationId);
        return ResponseEntity.ok(result);
    }

    private AccountActorPort.CallerActor requireCaller() {
        return accountActorPort.getCurrentCaller()
                .orElseThrow(() -> ConsultationException.unauthorized("CHAT_AUTHENTICATION_REQUIRED", "Yêu cầu đăng nhập."));
    }
}
