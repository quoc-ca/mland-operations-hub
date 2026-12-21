package edu.fpt.sep490_g22.ppswbs_backend.features.notificationmanagement;

import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.notificationmanagement.controller.NotificationTemplateController;
import edu.fpt.sep490_g22.ppswbs_backend.features.notificationmanagement.controller.dto.TemplateDetailResponseDto;
import edu.fpt.sep490_g22.ppswbs_backend.features.notificationmanagement.controller.dto.TemplateTestSendRequest;
import edu.fpt.sep490_g22.ppswbs_backend.features.notificationmanagement.controller.dto.TemplateTestSendResponse;
import edu.fpt.sep490_g22.ppswbs_backend.features.notificationmanagement.service.NotificationManagementException;
import edu.fpt.sep490_g22.ppswbs_backend.features.notificationmanagement.service.TemplateManagementService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/** Transport and role checks of the template-maintenance endpoints (FR-039–FR-041, contract §1.7–§1.9). */
@ExtendWith(MockitoExtension.class)
class NotificationTemplateControllerTest {

    @Mock
    private TemplateManagementService service;

    private CurrentAccountActor signIn(ActorRole role) {
        CurrentAccountActor actor = new CurrentAccountActor(7L, role, ActorStatus.ACTIVE, true, List.of());
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(actor, null, List.of()));
        return actor;
    }

    @AfterEach
    void signOut() {
        SecurityContextHolder.clearContext();
    }

    @Test
    @DisplayName("DELETE draft answers 204 for an Admin")
    void deleteDraftAnswers204() {
        CurrentAccountActor admin = signIn(ActorRole.ADMIN);
        NotificationTemplateController controller = new NotificationTemplateController(service);

        ResponseEntity<Void> response = controller.deleteDraft("BOOKING_CONFIRMED", 3);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.NO_CONTENT);
        verify(service).deleteDraft("BOOKING_CONFIRMED", 3, admin);
    }

    @Test
    @DisplayName("test-send answers 200 with the masked recipient for a Manager")
    void testSendAnswers200() {
        CurrentAccountActor manager = signIn(ActorRole.MANAGER);
        NotificationTemplateController controller = new NotificationTemplateController(service);
        TemplateTestSendRequest body = TemplateTestSendRequest.builder().build();
        TemplateTestSendResponse sent = TemplateTestSendResponse.builder().versionNumber(3).recipientMasked("m***r@x.vn").build();
        when(service.testSend("BOOKING_CONFIRMED", 3, body, manager)).thenReturn(sent);

        ResponseEntity<TemplateTestSendResponse> response = controller.testSend("BOOKING_CONFIRMED", 3, body);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(response.getBody()).isEqualTo(sent);
    }

    @Test
    @DisplayName("restore-default answers 201 with the new draft")
    void restoreDefaultAnswers201() {
        CurrentAccountActor manager = signIn(ActorRole.MANAGER);
        NotificationTemplateController controller = new NotificationTemplateController(service);
        TemplateDetailResponseDto.TemplateVersionDto draft =
                TemplateDetailResponseDto.TemplateVersionDto.builder().versionNumber(5).status("DRAFT").build();
        when(service.restoreDefault("BOOKING_CONFIRMED", manager)).thenReturn(draft);

        ResponseEntity<TemplateDetailResponseDto.TemplateVersionDto> response = controller.restoreDefault("BOOKING_CONFIRMED");

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(response.getBody()).isEqualTo(draft);
    }

    @ParameterizedTest
    @EnumSource(value = ActorRole.class, names = {"MEMBER", "STAFF"})
    @DisplayName("Member and Staff are refused with 403 before the service runs")
    void memberAndStaffRefused(ActorRole role) {
        signIn(role);
        NotificationTemplateController controller = new NotificationTemplateController(service);

        for (Runnable call : List.<Runnable>of(
                () -> controller.deleteDraft("BOOKING_CONFIRMED", 3),
                () -> controller.testSend("BOOKING_CONFIRMED", 3, null),
                () -> controller.restoreDefault("BOOKING_CONFIRMED"))) {
            Throwable thrown = catchThrowable(call::run);
            assertThat(thrown).isInstanceOf(NotificationManagementException.class);
            assertThat(((NotificationManagementException) thrown).getStatus()).isEqualTo(HttpStatus.FORBIDDEN);
        }
        verifyNoInteractions(service);
    }

    @Test
    @DisplayName("a service refusal keeps its status (409, 429)")
    void serviceRefusalPassesThrough() {
        CurrentAccountActor admin = signIn(ActorRole.ADMIN);
        NotificationTemplateController controller = new NotificationTemplateController(service);
        doThrow(NotificationManagementException.conflict("CANNOT_DELETE_VERSION", "no"))
                .when(service).deleteDraft("BOOKING_CONFIRMED", 1, admin);
        when(service.testSend(any(), anyInt(), any(), any()))
                .thenThrow(NotificationManagementException.tooManyRequests("TEMPLATE_TEST_SEND_RATE_LIMITED", "slow"));

        Throwable delete = catchThrowable(() -> controller.deleteDraft("BOOKING_CONFIRMED", 1));
        Throwable test = catchThrowable(() -> controller.testSend("BOOKING_CONFIRMED", 1, null));

        assertThat(((NotificationManagementException) delete).getStatus()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(((NotificationManagementException) test).getStatus()).isEqualTo(HttpStatus.TOO_MANY_REQUESTS);
    }
}
