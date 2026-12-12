package edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration;

import com.fasterxml.jackson.databind.ObjectMapper;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.dao.RingCatalogueModelRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.dao.RingDesignRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.domain.RingDesign;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.domain.RingDesignOwnerType;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.domain.RingDesignStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.dto.EngravingInputDto;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.dto.SaveDesignVersionRequest;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.rules.DesignOptionRulesPort;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.service.GuestDesignSessionService;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.service.RingDesignException;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.service.RingDesignIdempotencyService;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.service.WorkshopRingDesignApplicationService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class WorkshopRingDesign3dServiceUnitTest {

    @Mock private RingDesignRepository designRepository;
    @Mock private RingCatalogueModelRepository catalogueModelRepository;
    @Mock private GuestDesignSessionService guestSessionService;
    @Mock private RingDesignIdempotencyService idempotencyService;
    @Mock private DesignOptionRulesPort rulesPort;

    private WorkshopRingDesignApplicationService service;

    @BeforeEach
    void setUp() {
        service = new WorkshopRingDesignApplicationService(
                designRepository,
                catalogueModelRepository,
                guestSessionService,
                idempotencyService,
                rulesPort,
                new ObjectMapper()
        );
    }

    @Test
    @DisplayName("UTC-012-008: saveVersion rejects converting persisted 3D design into 2D mode")
    void saveVersion_ShouldReject2dTo3dConversionWithImmutableMode() {
        RingDesign existing3d = RingDesign.builder()
                .designReference("DSG-3D-UNIT-008")
                .designVersion(1)
                .ownerType(RingDesignOwnerType.MEMBER)
                .ownerReference("101")
                .status(RingDesignStatus.SAVED)
                .componentSnapshot("{\"renderMode\":\"3D\",\"sectorCount\":2}")
                .build();

        when(idempotencyService.checkReplay(any(), any(), any(), any())).thenReturn(Optional.empty());
        when(designRepository.findLatestByDesignReference("DSG-3D-UNIT-008")).thenReturn(Optional.of(existing3d));

        SaveDesignVersionRequest convertReq = SaveDesignVersionRequest.builder()
                .renderMode("2D")
                .materialReference("MAT-SILVER-925")
                .shapeReference("SHP-CLASSIC-ROUND")
                .ringSize("10")
                .components(List.of())
                .attachments(List.of())
                .engraving(EngravingInputDto.builder().enabled(false).build())
                .build();

        assertThatThrownBy(() -> service.saveVersion(
                "DSG-3D-UNIT-008", convertReq, 101L, null, 1L, "IDEMP-UTC-008"))
                .isInstanceOf(RingDesignException.class)
                .satisfies(ex -> assertThat(((RingDesignException) ex).getCode()).isEqualTo("RENDER_MODE_IMMUTABLE"));
    }
}
