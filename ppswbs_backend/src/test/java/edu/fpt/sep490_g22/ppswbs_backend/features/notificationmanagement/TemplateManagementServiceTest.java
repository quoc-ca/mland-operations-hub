package edu.fpt.sep490_g22.ppswbs_backend.features.notificationmanagement;

import com.fasterxml.jackson.databind.ObjectMapper;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.notificationmanagement.controller.dto.ActivateVersionResponse;
import edu.fpt.sep490_g22.ppswbs_backend.features.notificationmanagement.controller.dto.TemplateTestSendRequest;
import edu.fpt.sep490_g22.ppswbs_backend.features.notificationmanagement.controller.dto.TemplateTestSendResponse;
import edu.fpt.sep490_g22.ppswbs_backend.features.notificationmanagement.dao.NotificationRequestRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.notificationmanagement.dao.TemplateAuditRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.notificationmanagement.entity.TemplateAuditRecord;
import edu.fpt.sep490_g22.ppswbs_backend.features.notificationmanagement.controller.dto.CreateTemplateVersionRequest;
import edu.fpt.sep490_g22.ppswbs_backend.features.notificationmanagement.controller.dto.TemplateDetailResponseDto;
import edu.fpt.sep490_g22.ppswbs_backend.features.notificationmanagement.dao.TemplateDefinitionRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.notificationmanagement.dao.TemplateVersionRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.notificationmanagement.entity.TemplateDefinition;
import edu.fpt.sep490_g22.ppswbs_backend.features.notificationmanagement.entity.TemplateVersion;
import edu.fpt.sep490_g22.ppswbs_backend.features.notificationmanagement.service.NotificationManagementException;
import edu.fpt.sep490_g22.ppswbs_backend.features.notificationmanagement.service.RenditionService;
import edu.fpt.sep490_g22.ppswbs_backend.features.notificationmanagement.service.TemplateManagementService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import jakarta.mail.Session;
import jakarta.mail.internet.MimeMessage;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.http.HttpStatus;
import org.springframework.mail.MailSendException;
import org.springframework.mail.javamail.JavaMailSender;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Properties;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.catchThrowable;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class TemplateManagementServiceTest {

    @Mock
    private TemplateDefinitionRepository templateDefinitionRepository;
    @Mock
    private TemplateVersionRepository templateVersionRepository;
    @Mock
    private RenditionService renditionService;
    @Mock
    private TemplateAuditRepository templateAuditRepository;
    @Mock
    private NotificationRequestRepository notificationRequestRepository;
    @Mock
    private AccountFacade accountFacade;
    @Mock
    private ObjectProvider<JavaMailSender> mailSenderProvider;
    @Mock
    private JavaMailSender mailSender;

    private static final Instant NOW = Instant.parse("2026-12-21T09:00:00Z");
    private static final CurrentAccountActor MANAGER =
            new CurrentAccountActor(42L, ActorRole.MANAGER, ActorStatus.ACTIVE, true, List.of());

    private TemplateManagementService service;
    private final ObjectMapper objectMapper = new ObjectMapper();

    @BeforeEach
    void setUp() {
        service = new TemplateManagementService(
                templateDefinitionRepository,
                templateVersionRepository,
                renditionService,
                objectMapper,
                templateAuditRepository,
                notificationRequestRepository,
                accountFacade,
                mailSenderProvider,
                "noreply@mland.vn",
                Clock.fixed(NOW, ZoneOffset.UTC)
        );
    }

    private TemplateDefinition definition(String status) {
        TemplateDefinition def = new TemplateDefinition();
        def.setId(1L);
        def.setCode("BOOKING_CONFIRMED");
        def.setLifecycleStatus(status);
        def.setAllowedPlaceholders("[\"customerName\", \"bookingCode\"]");
        when(templateDefinitionRepository.findByCode(def.getCode())).thenReturn(Optional.of(def));
        return def;
    }

    private TemplateVersion version(long id, int number, String status, String createdBy) {
        TemplateVersion v = new TemplateVersion();
        v.setId(id);
        v.setVersionNumber(number);
        v.setStatus(status);
        v.setCreatedBy(createdBy);
        v.setSubjectTemplate("Booking {{bookingCode}}");
        v.setHtmlTemplate("<p>{{customerName}}</p>");
        v.setPlainTextTemplate("{{customerName}}");
        when(templateVersionRepository.findByTemplateDefinitionIdAndVersionNumber(1L, number)).thenReturn(Optional.of(v));
        return v;
    }

    private static void assertCode(Throwable thrown, String code, HttpStatus status) {
        assertThat(thrown).isInstanceOf(NotificationManagementException.class);
        NotificationManagementException ex = (NotificationManagementException) thrown;
        assertThat(ex.getCode()).isEqualTo(code);
        assertThat(ex.getStatus()).isEqualTo(status);
    }

    // --- FR-039 delete draft -------------------------------------------------------------------------------------

    @Test
    @DisplayName("FR-039: deletes a never-activated, unreferenced draft and audits it")
    void deletesNeverActivatedDraft() {
        TemplateDefinition def = definition("ACTIVE");
        def.setHighestVersionNumber(2);
        TemplateVersion draft = version(13L, 3, "DRAFT", "42");
        when(notificationRequestRepository.existsByTemplateVersionId(13L)).thenReturn(false);

        service.deleteDraft("BOOKING_CONFIRMED", 3, MANAGER);

        verify(templateVersionRepository).delete(draft);
        assertThat(def.getHighestVersionNumber()).isEqualTo(3);
        ArgumentCaptor<TemplateAuditRecord> audit = ArgumentCaptor.forClass(TemplateAuditRecord.class);
        verify(templateAuditRepository).save(audit.capture());
        assertThat(audit.getValue().getActionType()).isEqualTo("DRAFT_DELETED");
        assertThat(audit.getValue().getVersionNumber()).isEqualTo(3);
        assertThat(audit.getValue().getActorAccountId()).isEqualTo("42");
        assertThat(audit.getValue().getActorRole()).isEqualTo("MANAGER");
        assertThat(audit.getValue().getCreatedAt()).isEqualTo(NOW);
    }

    @Test
    @DisplayName("FR-039/FR-008: refuses to delete ACTIVE and DEACTIVATED versions")
    void refusesToDeleteActiveOrDeactivated() {
        definition("ACTIVE");
        version(10L, 1, "ACTIVE", "system");
        version(11L, 2, "DEACTIVATED", "system");

        assertCode(catchThrowable(() -> service.deleteDraft("BOOKING_CONFIRMED", 1, MANAGER)),
                "CANNOT_DELETE_VERSION", HttpStatus.CONFLICT);
        assertCode(catchThrowable(() -> service.deleteDraft("BOOKING_CONFIRMED", 2, MANAGER)),
                "CANNOT_DELETE_VERSION", HttpStatus.CONFLICT);
        verify(templateVersionRepository, never()).delete(any());
        verifyNoInteractions(templateAuditRepository);
    }

    @Test
    @DisplayName("FR-039: refuses a draft that was activated once or that a request references")
    void refusesOnceActivatedOrReferencedDraft() {
        definition("ACTIVE");
        TemplateVersion onceActive = version(12L, 2, "DRAFT", "42");
        onceActive.setActivatedAt(NOW.minusSeconds(3600));
        version(13L, 3, "DRAFT", "42");
        when(notificationRequestRepository.existsByTemplateVersionId(13L)).thenReturn(true);

        assertCode(catchThrowable(() -> service.deleteDraft("BOOKING_CONFIRMED", 2, MANAGER)),
                "CANNOT_DELETE_VERSION", HttpStatus.CONFLICT);
        assertCode(catchThrowable(() -> service.deleteDraft("BOOKING_CONFIRMED", 3, MANAGER)),
                "CANNOT_DELETE_VERSION", HttpStatus.CONFLICT);
        verify(templateVersionRepository, never()).delete(any());
        verifyNoInteractions(templateAuditRepository);
    }

    @Test
    @DisplayName("FR-039: the number of a deleted draft is not given to the next draft")
    void doesNotReuseDeletedNumber() {
        TemplateDefinition def = definition("ACTIVE");
        def.setHighestVersionNumber(3); // v3 was deleted, v2 is the highest remaining
        when(templateVersionRepository.findMaxVersionNumber(1L)).thenReturn(2);
        when(renditionService.extractPlaceholders(anyString())).thenReturn(Set.of("customerName"));
        when(templateVersionRepository.save(any(TemplateVersion.class))).thenAnswer(inv -> inv.getArgument(0));

        TemplateDetailResponseDto.TemplateVersionDto result = service.createDraft("BOOKING_CONFIRMED",
                CreateTemplateVersionRequest.builder().subjectTemplate("s").htmlTemplate("{{customerName}}")
                        .plainTextTemplate("t").build(), "42");

        assertThat(result.versionNumber()).isEqualTo(4);
        assertThat(def.getHighestVersionNumber()).isEqualTo(4);
    }

    @Test
    @DisplayName("FR-039–FR-041: EXTERNAL templates refuse delete, restore and test send")
    void externalTemplateRefusesMaintenance() {
        definition("EXTERNAL");

        assertCode(catchThrowable(() -> service.deleteDraft("BOOKING_CONFIRMED", 1, MANAGER)),
                "CANNOT_EDIT_EXTERNAL_TEMPLATE", HttpStatus.BAD_REQUEST);
        assertCode(catchThrowable(() -> service.restoreDefault("BOOKING_CONFIRMED", MANAGER)),
                "CANNOT_EDIT_EXTERNAL_TEMPLATE", HttpStatus.BAD_REQUEST);
        assertCode(catchThrowable(() -> service.testSend("BOOKING_CONFIRMED", 1, null, MANAGER)),
                "CANNOT_EDIT_EXTERNAL_TEMPLATE", HttpStatus.BAD_REQUEST);
        verifyNoInteractions(templateAuditRepository, mailSenderProvider);
    }

    // --- FR-041 restore default ----------------------------------------------------------------------------------

    @Test
    @DisplayName("FR-041: restore creates a new draft copying system v1 and leaves the active version alone")
    void restoreCreatesDraftFromSystemV1() {
        definition("ACTIVE");
        TemplateVersion v1 = version(10L, 1, "DEACTIVATED", "system");
        when(templateVersionRepository.findMaxVersionNumber(1L)).thenReturn(4);
        when(renditionService.extractPlaceholders(anyString())).thenReturn(Set.of("customerName", "bookingCode"));
        when(templateVersionRepository.save(any(TemplateVersion.class))).thenAnswer(inv -> inv.getArgument(0));

        TemplateDetailResponseDto.TemplateVersionDto result = service.restoreDefault("BOOKING_CONFIRMED", MANAGER);

        assertThat(result.versionNumber()).isEqualTo(5);
        assertThat(result.status()).isEqualTo("DRAFT");
        assertThat(result.subjectTemplate()).isEqualTo(v1.getSubjectTemplate());
        assertThat(result.htmlTemplate()).isEqualTo(v1.getHtmlTemplate());
        assertThat(result.plainTextTemplate()).isEqualTo(v1.getPlainTextTemplate());
        assertThat(result.createdBy()).isEqualTo("42");
        assertThat(v1.getStatus()).isEqualTo("DEACTIVATED");
        verify(templateVersionRepository, never()).findByTemplateDefinitionIdAndStatus(anyLong(), eq("ACTIVE"));

        ArgumentCaptor<TemplateAuditRecord> audit = ArgumentCaptor.forClass(TemplateAuditRecord.class);
        verify(templateAuditRepository).save(audit.capture());
        assertThat(audit.getValue().getActionType()).isEqualTo("DEFAULT_RESTORED");
        assertThat(audit.getValue().getVersionNumber()).isEqualTo(5);
        assertThat(audit.getValue().getSourceVersionNumber()).isEqualTo(1);
    }

    @Test
    @DisplayName("FR-041: restore is refused when v1 is missing or was not created by the system")
    void restoreRefusedWithoutSystemV1() {
        definition("ACTIVE");
        version(10L, 1, "ACTIVE", "17");

        assertCode(catchThrowable(() -> service.restoreDefault("BOOKING_CONFIRMED", MANAGER)),
                "NO_SYSTEM_DEFAULT_VERSION", HttpStatus.CONFLICT);
        verify(templateVersionRepository, never()).save(any());
        verifyNoInteractions(templateAuditRepository);
    }

    // --- FR-040 test send ----------------------------------------------------------------------------------------

    private void stubMail() {
        when(mailSenderProvider.getIfAvailable()).thenReturn(mailSender);
        when(mailSender.createMimeMessage()).thenAnswer(inv -> new MimeMessage(Session.getInstance(new Properties())));
        when(renditionService.renderSample(anyString(), anyString(), anyString(), anyMap()))
                .thenReturn(new RenditionService.RenderedOutput("Booking BK-1", "<p>A</p>", "A"));
    }

    @Test
    @DisplayName("FR-040: test send goes only to the signed-in Account's email, prefixed, audited, no request")
    void testSendGoesToOwnEmail() throws Exception {
        definition("ACTIVE");
        version(13L, 3, "DRAFT", "42");
        when(templateAuditRepository.countByActorAccountIdAndActionTypeAndCreatedAtAfter(
                "42", "TEST_SENT", NOW.minus(TemplateManagementService.TEST_SEND_WINDOW))).thenReturn(9L);
        when(accountFacade.findAccountEmail(42L)).thenReturn(Optional.of("manager@example.com"));
        stubMail();

        TemplateTestSendResponse response = service.testSend("BOOKING_CONFIRMED", 3,
                TemplateTestSendRequest.builder().sampleData(Map.of("bookingCode", "BK-1")).build(), MANAGER);

        ArgumentCaptor<MimeMessage> sent = ArgumentCaptor.forClass(MimeMessage.class);
        verify(mailSender).send(sent.capture());
        assertThat(sent.getValue().getAllRecipients()).hasSize(1);
        assertThat(sent.getValue().getAllRecipients()[0].toString()).isEqualTo("manager@example.com");
        assertThat(sent.getValue().getSubject()).isEqualTo("[GỬI THỬ] Booking BK-1");
        assertThat(response.subject()).isEqualTo("[GỬI THỬ] Booking BK-1");
        assertThat(response.recipientMasked()).doesNotContain("manager@example.com");
        verify(renditionService).renderSample(anyString(), anyString(), anyString(), eq(Map.of("bookingCode", "BK-1")));

        ArgumentCaptor<TemplateAuditRecord> audit = ArgumentCaptor.forClass(TemplateAuditRecord.class);
        verify(templateAuditRepository).save(audit.capture());
        assertThat(audit.getValue().getActionType()).isEqualTo("TEST_SENT");
        assertThat(audit.getValue().getOutcome()).isEqualTo("SENT");
        assertThat(audit.getValue().getRecipientMasked()).isEqualTo(response.recipientMasked());
        verifyNoInteractions(notificationRequestRepository);
        verify(renditionService, never()).getOrCreateRendition(any());
    }

    @Test
    @DisplayName("FR-040: the 11th test send within 60 minutes answers 429 and sends nothing")
    void testSendRateLimited() {
        definition("ACTIVE");
        version(13L, 3, "DRAFT", "42");
        when(templateAuditRepository.countByActorAccountIdAndActionTypeAndCreatedAtAfter(
                eq("42"), eq("TEST_SENT"), any())).thenReturn(10L);

        assertCode(catchThrowable(() -> service.testSend("BOOKING_CONFIRMED", 3, null, MANAGER)),
                "TEMPLATE_TEST_SEND_RATE_LIMITED", HttpStatus.TOO_MANY_REQUESTS);
        verifyNoInteractions(mailSenderProvider, accountFacade);
        verify(templateAuditRepository, never()).save(any());
    }

    @Test
    @DisplayName("FR-040: a provider failure is audited as FAILED and answers 502 without retry")
    void testSendProviderFailure() {
        definition("ACTIVE");
        version(13L, 3, "DRAFT", "42");
        when(accountFacade.findAccountEmail(42L)).thenReturn(Optional.of("manager@example.com"));
        stubMail();
        doThrow(new MailSendException("down")).when(mailSender).send(any(MimeMessage.class));

        assertCode(catchThrowable(() -> service.testSend("BOOKING_CONFIRMED", 3, null, MANAGER)),
                "TEMPLATE_TEST_SEND_FAILED", HttpStatus.BAD_GATEWAY);
        verify(mailSender, times(1)).send(any(MimeMessage.class));
        ArgumentCaptor<TemplateAuditRecord> audit = ArgumentCaptor.forClass(TemplateAuditRecord.class);
        verify(templateAuditRepository).save(audit.capture());
        assertThat(audit.getValue().getOutcome()).isEqualTo("FAILED");
    }

    @Test
    @DisplayName("FR-040: no mail sender gives 503; no login email gives 422")
    void testSendUnavailableOrNoEmail() {
        definition("ACTIVE");
        version(13L, 3, "DRAFT", "42");
        when(accountFacade.findAccountEmail(42L)).thenReturn(Optional.of("manager@example.com"), Optional.empty());
        when(mailSenderProvider.getIfAvailable()).thenReturn(null);

        assertCode(catchThrowable(() -> service.testSend("BOOKING_CONFIRMED", 3, null, MANAGER)),
                "TEMPLATE_TEST_SEND_UNAVAILABLE", HttpStatus.SERVICE_UNAVAILABLE);
        assertCode(catchThrowable(() -> service.testSend("BOOKING_CONFIRMED", 3, null, MANAGER)),
                "ACCOUNT_EMAIL_UNAVAILABLE", HttpStatus.UNPROCESSABLE_ENTITY);
        verify(templateAuditRepository, never()).save(any());
    }

    @Test
    @DisplayName("Should create draft version with allowed placeholders")
    void shouldCreateDraftVersion() {
        TemplateDefinition def = new TemplateDefinition();
        def.setId(1L);
        def.setCode("BOOKING_CONFIRMED");
        def.setLifecycleStatus("ACTIVE");
        def.setAllowedPlaceholders("[\"customerName\", \"bookingCode\"]");

        when(templateDefinitionRepository.findByCode("BOOKING_CONFIRMED")).thenReturn(Optional.of(def));
        when(renditionService.extractPlaceholders(anyString())).thenReturn(Set.of("customerName", "bookingCode"));
        when(templateVersionRepository.findMaxVersionNumber(1L)).thenReturn(2);
        when(templateVersionRepository.save(any(TemplateVersion.class))).thenAnswer(inv -> inv.getArgument(0));

        CreateTemplateVersionRequest req = CreateTemplateVersionRequest.builder()
                .subjectTemplate("Booking {{bookingCode}}")
                .htmlTemplate("<p>{{customerName}}</p>")
                .plainTextTemplate("{{customerName}}")
                .build();

        TemplateDetailResponseDto.TemplateVersionDto result = service.createDraft("BOOKING_CONFIRMED", req, "admin_user");

        assertThat(result.versionNumber()).isEqualTo(3);
        assertThat(result.status()).isEqualTo("DRAFT");
        assertThat(result.createdBy()).isEqualTo("admin_user");
    }

    @Test
    @DisplayName("Should reject draft version if unauthorized placeholders are used")
    void shouldRejectUnauthorizedPlaceholder() {
        TemplateDefinition def = new TemplateDefinition();
        def.setId(1L);
        def.setCode("BOOKING_CONFIRMED");
        def.setAllowedPlaceholders("[\"customerName\"]");

        when(templateDefinitionRepository.findByCode("BOOKING_CONFIRMED")).thenReturn(Optional.of(def));
        when(renditionService.extractPlaceholders(anyString())).thenReturn(Set.of("customerName", "unauthorizedField"));

        CreateTemplateVersionRequest req = CreateTemplateVersionRequest.builder()
                .subjectTemplate("Booking {{unauthorizedField}}")
                .htmlTemplate("<p>{{customerName}}</p>")
                .plainTextTemplate("{{customerName}}")
                .build();

        assertThatThrownBy(() -> service.createDraft("BOOKING_CONFIRMED", req, "admin_user"))
                .isInstanceOf(NotificationManagementException.class)
                .hasMessageContaining("unauthorized placeholder");
    }

    @Test
    @DisplayName("Should activate draft and deactivate previous active version (SC-005)")
    void shouldActivateDraftAndDeactivatePrevious() {
        TemplateDefinition def = new TemplateDefinition();
        def.setId(1L);
        def.setCode("BOOKING_CONFIRMED");
        def.setLifecycleStatus("ACTIVE");

        TemplateVersion currentActive = new TemplateVersion();
        currentActive.setId(10L);
        currentActive.setVersionNumber(1);
        currentActive.setStatus("ACTIVE");

        TemplateVersion targetDraft = new TemplateVersion();
        targetDraft.setId(11L);
        targetDraft.setVersionNumber(2);
        targetDraft.setStatus("DRAFT");

        when(templateDefinitionRepository.findByCode("BOOKING_CONFIRMED")).thenReturn(Optional.of(def));
        when(templateVersionRepository.findByTemplateDefinitionIdAndVersionNumber(1L, 2)).thenReturn(Optional.of(targetDraft));
        when(templateVersionRepository.findByTemplateDefinitionIdAndStatus(1L, "ACTIVE")).thenReturn(Optional.of(currentActive));

        ActivateVersionResponse response = service.activateVersion("BOOKING_CONFIRMED", 2, "mgr_01");

        assertThat(response.activatedVersionNumber()).isEqualTo(2);
        assertThat(response.deactivatedVersionNumber()).isEqualTo(1);
        assertThat(response.activatedBy()).isEqualTo("mgr_01");

        assertThat(currentActive.getStatus()).isEqualTo("DEACTIVATED");
        assertThat(targetDraft.getStatus()).isEqualTo("ACTIVE");
    }

    @Test
    @DisplayName("Should reject draft creation for EXTERNAL template (FR-002)")
    void shouldRejectDraftCreationForExternalTemplate() {
        TemplateDefinition def = new TemplateDefinition();
        def.setId(3L);
        def.setCode("AUTH_EMAIL_VERIFICATION");
        def.setLifecycleStatus("EXTERNAL");

        when(templateDefinitionRepository.findByCode("AUTH_EMAIL_VERIFICATION")).thenReturn(Optional.of(def));

        CreateTemplateVersionRequest req = CreateTemplateVersionRequest.builder()
                .subjectTemplate("Verify email")
                .htmlTemplate("<p>Verify</p>")
                .plainTextTemplate("Verify")
                .build();

        assertThatThrownBy(() -> service.createDraft("AUTH_EMAIL_VERIFICATION", req, "admin_user"))
                .isInstanceOf(NotificationManagementException.class)
                .hasMessageContaining("External templates are managed by an external provider");

        verify(templateVersionRepository, never()).save(any());
    }
}

