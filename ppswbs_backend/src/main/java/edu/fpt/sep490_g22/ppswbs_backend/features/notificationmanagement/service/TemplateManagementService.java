package edu.fpt.sep490_g22.ppswbs_backend.features.notificationmanagement.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.notificationmanagement.controller.dto.*;
import edu.fpt.sep490_g22.ppswbs_backend.features.notificationmanagement.dao.NotificationRequestRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.notificationmanagement.dao.TemplateAuditRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.notificationmanagement.dao.TemplateDefinitionRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.notificationmanagement.dao.TemplateVersionRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.notificationmanagement.entity.TemplateAuditRecord;
import edu.fpt.sep490_g22.ppswbs_backend.features.notificationmanagement.entity.TemplateDefinition;
import edu.fpt.sep490_g22.ppswbs_backend.features.notificationmanagement.entity.TemplateVersion;
import jakarta.mail.internet.MimeMessage;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.*;

@Service
@Slf4j
public class TemplateManagementService {

    /** FR-040: at most this many test sends per Account in any rolling {@link #TEST_SEND_WINDOW}. */
    public static final int TEST_SEND_LIMIT = 10;
    public static final Duration TEST_SEND_WINDOW = Duration.ofMinutes(60);
    public static final String TEST_SUBJECT_PREFIX = "[GỬI THỬ] ";
    private static final String SYSTEM_AUTHOR = "system";

    private final TemplateDefinitionRepository templateDefinitionRepository;
    private final TemplateVersionRepository templateVersionRepository;
    private final RenditionService renditionService;
    private final ObjectMapper objectMapper;
    private final TemplateAuditRepository templateAuditRepository;
    private final NotificationRequestRepository notificationRequestRepository;
    private final AccountFacade accountFacade;
    private final ObjectProvider<JavaMailSender> mailSenderProvider;
    private final String fromAddress;
    private final Clock clock;

    @Autowired
    public TemplateManagementService(TemplateDefinitionRepository templateDefinitionRepository,
                                     TemplateVersionRepository templateVersionRepository,
                                     RenditionService renditionService,
                                     ObjectMapper objectMapper,
                                     TemplateAuditRepository templateAuditRepository,
                                     NotificationRequestRepository notificationRequestRepository,
                                     AccountFacade accountFacade,
                                     ObjectProvider<JavaMailSender> mailSenderProvider,
                                     @Value("${spring.mail.username:noreply@mland.vn}") String fromAddress) {
        this(templateDefinitionRepository, templateVersionRepository, renditionService, objectMapper,
                templateAuditRepository, notificationRequestRepository, accountFacade, mailSenderProvider,
                fromAddress, Clock.systemUTC());
    }

    public TemplateManagementService(TemplateDefinitionRepository templateDefinitionRepository,
                              TemplateVersionRepository templateVersionRepository,
                              RenditionService renditionService,
                              ObjectMapper objectMapper,
                              TemplateAuditRepository templateAuditRepository,
                              NotificationRequestRepository notificationRequestRepository,
                              AccountFacade accountFacade,
                              ObjectProvider<JavaMailSender> mailSenderProvider,
                              String fromAddress,
                              Clock clock) {
        this.templateDefinitionRepository = templateDefinitionRepository;
        this.templateVersionRepository = templateVersionRepository;
        this.renditionService = renditionService;
        this.objectMapper = objectMapper;
        this.templateAuditRepository = templateAuditRepository;
        this.notificationRequestRepository = notificationRequestRepository;
        this.accountFacade = accountFacade;
        this.mailSenderProvider = mailSenderProvider;
        this.fromAddress = (fromAddress != null && !fromAddress.isBlank()) ? fromAddress : "noreply@mland.vn";
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public List<TemplateResponseDto> listTemplates() {
        List<TemplateDefinition> definitions = templateDefinitionRepository.findAllByOrderByCreatedAtDesc();
        List<TemplateResponseDto> result = new ArrayList<>();

        for (TemplateDefinition def : definitions) {
            Optional<TemplateVersion> activeOpt = templateVersionRepository
                    .findByTemplateDefinitionIdAndStatus(def.getId(), "ACTIVE");

            TemplateResponseDto.ActiveVersionDto activeDto = activeOpt.map(v -> TemplateResponseDto.ActiveVersionDto.builder()
                    .versionNumber(v.getVersionNumber())
                    .subjectTemplate(v.getSubjectTemplate())
                    .activatedAt(v.getActivatedAt())
                    .activatedBy(v.getActivatedBy())
                    .build()).orElse(null);

            // Latest draft if any
            Integer latestDraft = templateVersionRepository
                    .findByTemplateDefinitionIdOrderByVersionNumberDesc(def.getId()).stream()
                    .filter(v -> "DRAFT".equalsIgnoreCase(v.getStatus()))
                    .map(TemplateVersion::getVersionNumber)
                    .findFirst()
                    .orElse(null);

            result.add(TemplateResponseDto.builder()
                    .code(def.getCode())
                    .name(def.getName())
                    .description(def.getDescription())
                    .owningModule(def.getOwningModule())
                    .lifecycleStatus(def.getLifecycleStatus())
                    .allowedPlaceholders(parseAllowedPlaceholders(def.getAllowedPlaceholders()))
                    .activeVersion(activeDto)
                    .latestDraftVersionNumber(latestDraft)
                    .build());
        }
        return result;
    }

    @Transactional(readOnly = true)
    public TemplateDetailResponseDto getTemplateDetails(String code) {
        TemplateDefinition def = findDefinitionOrThrow(code);
        List<TemplateVersion> versions = templateVersionRepository.findByTemplateDefinitionIdOrderByVersionNumberDesc(def.getId());

        List<TemplateDetailResponseDto.TemplateVersionDto> versionDtos = versions.stream()
                .map(this::toVersionDto)
                .toList();

        return TemplateDetailResponseDto.builder()
                .code(def.getCode())
                .name(def.getName())
                .description(def.getDescription())
                .owningModule(def.getOwningModule())
                .lifecycleStatus(def.getLifecycleStatus())
                .allowedPlaceholders(parseAllowedPlaceholders(def.getAllowedPlaceholders()))
                .versions(versionDtos)
                .build();
    }

    @Transactional
    public TemplateDetailResponseDto.TemplateVersionDto createDraft(String code, CreateTemplateVersionRequest request, String createdBy) {
        TemplateDefinition def = findDefinitionOrThrow(code);
        requireNotExternal(def);
        validatePlaceholders(def, request);
        TemplateVersion saved = insertDraft(def, request.subjectTemplate(), request.htmlTemplate(),
                request.plainTextTemplate(), createdBy);
        log.info("Created draft version {} for template {}", saved.getVersionNumber(), code);
        return toVersionDto(saved);
    }

    /**
     * FR-039: permanently deletes a draft that was never activated and that no request references, with an audit
     * record in the same transaction. Anything else is refused and left as it is (FR-008).
     */
    @Transactional
    public void deleteDraft(String code, int versionNumber, CurrentAccountActor actor) {
        TemplateDefinition def = findDefinitionOrThrow(code);
        requireNotExternal(def);
        TemplateVersion version = findVersionOrThrow(def, code, versionNumber);

        if (!"DRAFT".equalsIgnoreCase(version.getStatus()) || version.getActivatedAt() != null) {
            throw NotificationManagementException.conflict("CANNOT_DELETE_VERSION",
                    "Only a draft that was never activated can be deleted. Version " + versionNumber
                            + " status is " + version.getStatus() + ".");
        }
        if (notificationRequestRepository.existsByTemplateVersionId(version.getId())) {
            throw NotificationManagementException.conflict("CANNOT_DELETE_VERSION",
                    "Version " + versionNumber + " is used by a notification request and cannot be deleted.");
        }

        // Keep the number taken, so a later draft never reuses it.
        if (def.getHighestVersionNumber() < versionNumber) {
            def.setHighestVersionNumber(versionNumber);
            templateDefinitionRepository.save(def);
        }
        templateVersionRepository.delete(version);
        templateAuditRepository.save(audit(def, versionNumber, null, TemplateAuditRecord.DRAFT_DELETED,
                "SUCCEEDED", actor, null));
        log.info("Deleted draft version {} of template {} by account {}", versionNumber, code, actorId(actor));
    }

    /**
     * FR-041: creates a new draft that copies the system-seeded version 1. It activates nothing; the user still
     * activates the draft through the normal flow.
     */
    @Transactional
    public TemplateDetailResponseDto.TemplateVersionDto restoreDefault(String code, CurrentAccountActor actor) {
        TemplateDefinition def = findDefinitionOrThrow(code);
        requireNotExternal(def);
        TemplateVersion original = templateVersionRepository
                .findByTemplateDefinitionIdAndVersionNumber(def.getId(), 1)
                .filter(v -> SYSTEM_AUTHOR.equalsIgnoreCase(v.getCreatedBy()))
                .orElseThrow(() -> NotificationManagementException.conflict("NO_SYSTEM_DEFAULT_VERSION",
                        "Template " + code + " has no version 1 created by the system to restore."));

        CreateTemplateVersionRequest copy = CreateTemplateVersionRequest.builder()
                .subjectTemplate(original.getSubjectTemplate())
                .htmlTemplate(original.getHtmlTemplate())
                .plainTextTemplate(original.getPlainTextTemplate())
                .build();
        validatePlaceholders(def, copy);

        TemplateVersion saved = insertDraft(def, copy.subjectTemplate(), copy.htmlTemplate(),
                copy.plainTextTemplate(), actorId(actor));
        templateAuditRepository.save(audit(def, saved.getVersionNumber(), 1, TemplateAuditRecord.DEFAULT_RESTORED,
                "SUCCEEDED", actor, null));
        log.info("Restored default of template {} as draft version {} by account {}", code,
                saved.getVersionNumber(), actorId(actor));
        return toVersionDto(saved);
    }

    /**
     * FR-040: sends one email rendered from the version (draft included) with the given sample data to the signed-in
     * Account's own login email. It creates no notification request, rendition or attempt and is never retried.
     * Not transactional on purpose: no database transaction stays open while SMTP runs.
     */
    public TemplateTestSendResponse testSend(String code, int versionNumber, TemplateTestSendRequest request,
                                             CurrentAccountActor actor) {
        TemplateDefinition def = findDefinitionOrThrow(code);
        requireNotExternal(def);
        TemplateVersion version = findVersionOrThrow(def, code, versionNumber);

        Instant now = clock.instant();
        long recent = templateAuditRepository.countByActorAccountIdAndActionTypeAndCreatedAtAfter(
                actorId(actor), TemplateAuditRecord.TEST_SENT, now.minus(TEST_SEND_WINDOW));
        if (recent >= TEST_SEND_LIMIT) {
            throw NotificationManagementException.tooManyRequests("TEMPLATE_TEST_SEND_RATE_LIMITED",
                    "Bạn đã gửi thử " + TEST_SEND_LIMIT + " lần trong 60 phút qua. Vui lòng thử lại sau.");
        }

        String recipient = Optional.ofNullable(actor.accountId())
                .flatMap(accountFacade::findAccountEmail)
                .filter(email -> !email.isBlank())
                .orElseThrow(() -> NotificationManagementException.unprocessable("ACCOUNT_EMAIL_UNAVAILABLE",
                        "Tài khoản đang đăng nhập không có email để nhận thư gửi thử."));

        JavaMailSender sender = mailSenderProvider.getIfAvailable();
        if (sender == null) {
            throw NotificationManagementException.serviceUnavailable("TEMPLATE_TEST_SEND_UNAVAILABLE",
                    "Dịch vụ gửi email chưa được cấu hình trong môi trường này.");
        }

        Map<String, Object> sampleData = request != null && request.sampleData() != null
                ? request.sampleData()
                : Collections.emptyMap();
        RenditionService.RenderedOutput rendered = renditionService.renderSample(
                version.getSubjectTemplate(), version.getHtmlTemplate(), version.getPlainTextTemplate(), sampleData);
        String subject = TEST_SUBJECT_PREFIX + rendered.subject();
        String masked = NotificationRequestService.maskEmail(recipient);

        String outcome;
        try {
            MimeMessage message = sender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");
            helper.setFrom(fromAddress);
            helper.setTo(recipient);
            helper.setSubject(subject);
            helper.setText(rendered.plainText(), rendered.html());
            sender.send(message);
            outcome = "SENT";
        } catch (Exception ex) {
            // Provider text may echo the address, so it is not logged.
            log.warn("Test send of template {} v{} by account {} failed ({})", code, versionNumber, actorId(actor),
                    ex.getClass().getSimpleName());
            outcome = "FAILED";
        }

        templateAuditRepository.save(audit(def, versionNumber, null, TemplateAuditRecord.TEST_SENT, outcome,
                actor, masked));
        if (!"SENT".equals(outcome)) {
            throw NotificationManagementException.badGateway("TEMPLATE_TEST_SEND_FAILED",
                    "Dịch vụ email không nhận thư gửi thử. Vui lòng thử lại sau.");
        }
        log.info("Test send of template {} v{} by account {} accepted", code, versionNumber, actorId(actor));
        return TemplateTestSendResponse.builder()
                .versionNumber(versionNumber)
                .recipientMasked(masked)
                .subject(subject)
                .sentAt(clock.instant())
                .build();
    }

    @Transactional
    public TemplateDetailResponseDto.TemplateVersionDto updateDraft(String code, int versionNumber, CreateTemplateVersionRequest request) {
        TemplateDefinition def = findDefinitionOrThrow(code);
        TemplateVersion version = templateVersionRepository
                .findByTemplateDefinitionIdAndVersionNumber(def.getId(), versionNumber)
                .orElseThrow(() -> NotificationManagementException.notFound("VERSION_NOT_FOUND",
                        "Template version " + versionNumber + " not found for template " + code));

        if (!"DRAFT".equalsIgnoreCase(version.getStatus())) {
            throw NotificationManagementException.conflict("CANNOT_EDIT_NON_DRAFT_VERSION",
                    "Only DRAFT versions can be modified. Version " + versionNumber + " status is " + version.getStatus());
        }

        validatePlaceholders(def, request);

        version.setSubjectTemplate(request.subjectTemplate());
        version.setHtmlTemplate(request.htmlTemplate());
        version.setPlainTextTemplate(request.plainTextTemplate());

        TemplateVersion saved = templateVersionRepository.save(version);
        log.info("Updated draft version {} for template {}", versionNumber, code);
        return toVersionDto(saved);
    }

    @Transactional
    public ActivateVersionResponse activateVersion(String code, int versionNumber, String activatedBy) {
        TemplateDefinition def = findDefinitionOrThrow(code);
        TemplateVersion target = templateVersionRepository
                .findByTemplateDefinitionIdAndVersionNumber(def.getId(), versionNumber)
                .orElseThrow(() -> NotificationManagementException.notFound("VERSION_NOT_FOUND",
                        "Template version " + versionNumber + " not found for template " + code));

        if ("ACTIVE".equalsIgnoreCase(target.getStatus())) {
            return ActivateVersionResponse.builder()
                    .activatedVersionNumber(versionNumber)
                    .deactivatedVersionNumber(null)
                    .activatedAt(target.getActivatedAt())
                    .activatedBy(target.getActivatedBy())
                    .build();
        }

        if (!"DRAFT".equalsIgnoreCase(target.getStatus()) && !"DEACTIVATED".equalsIgnoreCase(target.getStatus())) {
            throw NotificationManagementException.badRequest("INVALID_VERSION_STATUS",
                    "Cannot activate version with status: " + target.getStatus());
        }

        // Deactivate previous active version
        Integer previousActiveNumber = null;
        Optional<TemplateVersion> currentActive = templateVersionRepository
                .findByTemplateDefinitionIdAndStatus(def.getId(), "ACTIVE");
        if (currentActive.isPresent()) {
            TemplateVersion prev = currentActive.get();
            prev.setStatus("DEACTIVATED");
            templateVersionRepository.save(prev);
            previousActiveNumber = prev.getVersionNumber();
            log.info("Deactivated previous active version {} for template {}", previousActiveNumber, code);
        }

        Instant now = Instant.now();
        target.setStatus("ACTIVE");
        target.setActivatedBy(activatedBy != null ? activatedBy : "system");
        target.setActivatedAt(now);
        templateVersionRepository.save(target);

        if (!"ACTIVE".equalsIgnoreCase(def.getLifecycleStatus())) {
            def.setLifecycleStatus("ACTIVE");
            templateDefinitionRepository.save(def);
        }

        log.info("Activated version {} for template {}", versionNumber, code);
        return ActivateVersionResponse.builder()
                .activatedVersionNumber(versionNumber)
                .deactivatedVersionNumber(previousActiveNumber)
                .activatedAt(now)
                .activatedBy(target.getActivatedBy())
                .build();
    }

    @Transactional(readOnly = true)
    public TemplatePreviewResponse renderPreview(String code, TemplatePreviewRequest request) {
        TemplateDefinition def = findDefinitionOrThrow(code);

        TemplateVersion version;
        if (request != null && request.versionNumber() != null) {
            version = templateVersionRepository
                    .findByTemplateDefinitionIdAndVersionNumber(def.getId(), request.versionNumber())
                    .orElseThrow(() -> NotificationManagementException.notFound("VERSION_NOT_FOUND",
                            "Template version " + request.versionNumber() + " not found for template " + code));
        } else {
            version = templateVersionRepository
                    .findByTemplateDefinitionIdAndStatus(def.getId(), "ACTIVE")
                    .orElseThrow(() -> NotificationManagementException.badRequest("NO_ACTIVE_VERSION",
                            "No active version found for template " + code));
        }

        Map<String, Object> sampleData = request != null && request.sampleData() != null
                ? request.sampleData()
                : Collections.emptyMap();

        RenditionService.RenderedOutput rendered = renditionService.renderSample(
                version.getSubjectTemplate(),
                version.getHtmlTemplate(),
                version.getPlainTextTemplate(),
                sampleData
        );

        return TemplatePreviewResponse.builder()
                .renderedSubject(rendered.subject())
                .renderedHtml(rendered.html())
                .renderedPlainText(rendered.plainText())
                .build();
    }

    private TemplateVersion insertDraft(TemplateDefinition def, String subject, String html, String plainText,
                                        String createdBy) {
        int nextVersionNumber = Math.max(def.getHighestVersionNumber(),
                templateVersionRepository.findMaxVersionNumber(def.getId())) + 1;
        def.setHighestVersionNumber(nextVersionNumber);
        templateDefinitionRepository.save(def);

        TemplateVersion version = new TemplateVersion();
        version.setTemplateDefinition(def);
        version.setVersionNumber(nextVersionNumber);
        version.setSubjectTemplate(subject);
        version.setHtmlTemplate(html);
        version.setPlainTextTemplate(plainText);
        version.setStatus("DRAFT");
        version.setCreatedBy(createdBy != null ? createdBy : SYSTEM_AUTHOR);
        return templateVersionRepository.save(version);
    }

    private void requireNotExternal(TemplateDefinition def) {
        if ("EXTERNAL".equalsIgnoreCase(def.getLifecycleStatus())) {
            throw NotificationManagementException.badRequest("CANNOT_EDIT_EXTERNAL_TEMPLATE",
                    "External templates are managed by an external provider and cannot have version drafts.");
        }
    }

    private TemplateVersion findVersionOrThrow(TemplateDefinition def, String code, int versionNumber) {
        return templateVersionRepository
                .findByTemplateDefinitionIdAndVersionNumber(def.getId(), versionNumber)
                .orElseThrow(() -> NotificationManagementException.notFound("VERSION_NOT_FOUND",
                        "Template version " + versionNumber + " not found for template " + code));
    }

    private TemplateAuditRecord audit(TemplateDefinition def, int versionNumber, Integer sourceVersionNumber,
                                      String actionType, String outcome, CurrentAccountActor actor,
                                      String recipientMasked) {
        TemplateAuditRecord record = new TemplateAuditRecord();
        record.setTemplateDefinition(def);
        record.setTemplateCode(def.getCode());
        record.setVersionNumber(versionNumber);
        record.setSourceVersionNumber(sourceVersionNumber);
        record.setActionType(actionType);
        record.setOutcome(outcome);
        record.setActorAccountId(actorId(actor));
        record.setActorRole(actor != null && actor.role() != null ? actor.role().name() : "UNKNOWN");
        record.setRecipientMasked(recipientMasked);
        record.setCreatedAt(clock.instant());
        return record;
    }

    private static String actorId(CurrentAccountActor actor) {
        return actor != null && actor.accountId() != null ? String.valueOf(actor.accountId()) : SYSTEM_AUTHOR;
    }

    private TemplateDefinition findDefinitionOrThrow(String code) {
        return templateDefinitionRepository.findByCode(code)
                .orElseThrow(() -> NotificationManagementException.notFound("TEMPLATE_NOT_FOUND",
                        "Template definition not found for code: " + code));
    }

    private void validatePlaceholders(TemplateDefinition def, CreateTemplateVersionRequest request) {
        List<String> allowed = parseAllowedPlaceholders(def.getAllowedPlaceholders());
        Set<String> allowedSet = new HashSet<>(allowed);

        Set<String> used = new HashSet<>();
        used.addAll(renditionService.extractPlaceholders(request.subjectTemplate()));
        used.addAll(renditionService.extractPlaceholders(request.htmlTemplate()));
        used.addAll(renditionService.extractPlaceholders(request.plainTextTemplate()));

        List<String> unauthorized = new ArrayList<>();
        for (String placeholder : used) {
            if (!allowedSet.contains(placeholder)) {
                unauthorized.add(placeholder);
            }
        }

        if (!unauthorized.isEmpty()) {
            throw NotificationManagementException.badRequest("UNAUTHORIZED_PLACEHOLDER",
                    "Template uses unauthorized placeholder(s): " + String.join(", ", unauthorized) +
                    ". Allowed placeholders are: " + String.join(", ", allowed));
        }
    }

    private List<String> parseAllowedPlaceholders(String raw) {
        if (raw == null || raw.isBlank()) return Collections.emptyList();
        String trimmed = raw.trim();
        if (!trimmed.startsWith("[")) {
            return Arrays.stream(trimmed.split(","))
                    .map(String::trim)
                    .filter(s -> !s.isEmpty())
                    .toList();
        }
        try {
            return objectMapper.readValue(trimmed, new TypeReference<List<String>>() {});
        } catch (Exception e) {
            log.error("Failed to parse allowed_placeholders JSON: {}", raw, e);
            return Collections.emptyList();
        }
    }

    private TemplateDetailResponseDto.TemplateVersionDto toVersionDto(TemplateVersion v) {
        return TemplateDetailResponseDto.TemplateVersionDto.builder()
                .versionNumber(v.getVersionNumber())
                .status(v.getStatus())
                .subjectTemplate(v.getSubjectTemplate())
                .htmlTemplate(v.getHtmlTemplate())
                .plainTextTemplate(v.getPlainTextTemplate())
                .createdAt(v.getCreatedAt())
                .createdBy(v.getCreatedBy())
                .activatedAt(v.getActivatedAt())
                .activatedBy(v.getActivatedBy())
                .build();
    }
}

