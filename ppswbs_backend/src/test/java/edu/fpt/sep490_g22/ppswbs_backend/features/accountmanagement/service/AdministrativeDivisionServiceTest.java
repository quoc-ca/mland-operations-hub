package edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.dto.response.AdministrativeDivisionResponse;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.entity.AdministrativeCommune;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.entity.AdministrativeProvince;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class AdministrativeDivisionServiceTest {

    private final AdministrativeDivisionService service = new AdministrativeDivisionService(null, null, null);

    @Test
    void defaultDirectoryVersionIsVn2026V2() {
        assertThat(AdministrativeDivisionService.DEFAULT_DIRECTORY_VERSION).isEqualTo("VN-2026-V2");
        assertThat(service.getActiveDirectoryVersion()).isEqualTo("VN-2026-V2");
    }

    @Test
    void fallbackProvincesAndCommunesUseVn2026V2GsoCodes() {
        List<AdministrativeDivisionResponse> provinces = service.listProvinces();
        assertThat(provinces)
            .extracting(AdministrativeDivisionResponse::id)
            .containsExactly("01", "79", "48");

        AdministrativeProvince hanoi = service.resolveProvince("VN-2026-V2", "01");
        assertThat(hanoi.getName()).isEqualTo("Thành phố Hà Nội");

        AdministrativeCommune hoanKiem = service.resolveCommune("VN-2026-V2", "01", "00070");
        assertThat(hoanKiem.getName()).isEqualTo("Phường Hoàn Kiếm");

        List<AdministrativeDivisionResponse> hcmCommunes = service.listCommunes("79");
        assertThat(hcmCommunes)
            .extracting(AdministrativeDivisionResponse::id)
            .contains("25747");

        AdministrativeProvince danang = service.resolveProvince("VN-2026-V2", "48");
        assertThat(danang.getName()).isEqualTo("Thành phố Đà Nẵng");
    }

    @Test
    void legacyProvinceCodesAreRejectedInFallback() {
        assertThatThrownBy(() -> service.resolveProvince("VN-2026-V2", "HN"))
            .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.resolveProvince("VN-2026-V2", "HCM"))
            .isInstanceOf(IllegalArgumentException.class);
    }
}
