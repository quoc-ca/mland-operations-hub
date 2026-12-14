package edu.fpt.sep490_g22.ppswbs_backend.features.consultationchat;

import edu.fpt.sep490_g22.ppswbs_backend.features.consultationchat.application.ConsultationException;
import edu.fpt.sep490_g22.ppswbs_backend.features.consultationchat.application.ConsultationMediaService;
import edu.fpt.sep490_g22.ppswbs_backend.features.consultationchat.domain.AccountActorPort;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.SharedMediaException;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.SharedMediaFacade;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.SimpleTransactionStatus;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ConsultationMediaServiceTest {

    @Mock private SharedMediaFacade sharedMediaFacade;
    @Mock private PlatformTransactionManager transactionManager;

    private ConsultationMediaService mediaService;

    @BeforeEach
    void setUp() {
        lenient().when(transactionManager.getTransaction(any())).thenReturn(new SimpleTransactionStatus());
        mediaService = new ConsultationMediaService(sharedMediaFacade, new TransactionTemplate(transactionManager));
    }

    @Test
    @DisplayName("uploadChatMedia fails closed with 503 CHAT_IMAGE_STORAGE_UNAVAILABLE on storage outage")
    void uploadChatMedia_dependencyUnavailableThrows503() {
        var caller = new AccountActorPort.CallerActor(10L, "MEMBER", "ACTIVE", true, List.of());
        UUID cmd = UUID.randomUUID();
        when(sharedMediaFacade.upload(eq("10"), eq(cmd), eq("image/jpeg"), any()))
                .thenThrow(new SharedMediaException(SharedMediaException.Reason.DEPENDENCY_UNAVAILABLE, new RuntimeException("Cloudinary down")));

        assertThatThrownBy(() -> mediaService.uploadChatMedia("CONV-1", caller, cmd, "image/jpeg", new byte[]{1, 2, 3}))
                .isInstanceOf(ConsultationException.class)
                .satisfies(ex -> {
                    ConsultationException ce = (ConsultationException) ex;
                    assertThat(ce.getStatus()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
                    assertThat(ce.getCode()).isEqualTo("CHAT_IMAGE_STORAGE_UNAVAILABLE");
                });
    }

    @Test
    @DisplayName("attachMessageImages rejects data:image base64, >3 images, and >10MB total payload")
    void attachMessageImages_rejectsBase64Over3AndOver10Mb() {
        assertThatThrownBy(() -> mediaService.attachMessageImages(
                "CONV-1", "10", List.of("data:image/png;base64,iVBORw0KGgo=")))
                .isInstanceOf(ConsultationException.class)
                .satisfies(ex -> assertThat(((ConsultationException) ex).getCode()).isEqualTo("CHAT_IMAGE_BASE64_NOT_ALLOWED"));

        assertThatThrownBy(() -> mediaService.attachMessageImages(
                "CONV-1", "10", List.of(
                        "/api/v1/consultations/CONV-1/media/" + UUID.randomUUID(),
                        "/api/v1/consultations/CONV-1/media/" + UUID.randomUUID(),
                        "/api/v1/consultations/CONV-1/media/" + UUID.randomUUID(),
                        "/api/v1/consultations/CONV-1/media/" + UUID.randomUUID())))
                .isInstanceOf(ConsultationException.class)
                .satisfies(ex -> assertThat(((ConsultationException) ex).getCode()).isEqualTo("CHAT_MEDIA_LIMIT_EXCEEDED"));

        UUID m1 = UUID.randomUUID();
        UUID m2 = UUID.randomUUID();
        UUID m3 = UUID.randomUUID();
        when(sharedMediaFacade.findByteCount(m1)).thenReturn(Optional.of(4L * 1024 * 1024));
        when(sharedMediaFacade.findByteCount(m2)).thenReturn(Optional.of(4L * 1024 * 1024));
        when(sharedMediaFacade.findByteCount(m3)).thenReturn(Optional.of(3L * 1024 * 1024)); // total 11 MB > 10 MB

        assertThatThrownBy(() -> mediaService.attachMessageImages(
                "CONV-1", "10", List.of(
                        "/api/v1/consultations/CONV-1/media/" + m1,
                        "/api/v1/consultations/CONV-1/media/" + m2,
                        "/api/v1/consultations/CONV-1/media/" + m3)))
                .isInstanceOf(ConsultationException.class)
                .satisfies(ex -> assertThat(((ConsultationException) ex).getCode()).isEqualTo("CHAT_MEDIA_TOO_LARGE"));
    }
}
