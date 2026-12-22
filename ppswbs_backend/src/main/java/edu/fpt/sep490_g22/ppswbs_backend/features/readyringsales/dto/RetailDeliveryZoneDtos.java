package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

/** Manager "Vùng giao nội thành" (FR-08-054, FR-08-078). */
public final class RetailDeliveryZoneDtos {
    private RetailDeliveryZoneDtos() { }

    /** A ward of the active directory; {@code name} is null when a saved code is no longer in it. */
    public record WardView(String code, String name) { }

    /**
     * {@code provinceCode}/{@code version} are null when the branch has no province yet: every delivery of the
     * branch then goes to GHTK and the list cannot be saved (FR-08-055). {@code provinceName} is null when the
     * branch's province code is not in the active directory. {@code selected} holds only wards saved under the active
     * directory version; {@code outdatedWardCount} counts wards saved under an earlier version, which no longer make
     * an address inner city until the Manager chooses again (FR-08-087).
     */
    public record DeliveryZoneView(Long locationId, String provinceCode, String provinceName, Long version,
                                   List<WardView> suggestions, List<WardView> selected, String updatedAt,
                                   int outdatedWardCount, long shopDeliveryFee, long defaultShopDeliveryFee) {
        /** View without the fee of FR-08-096 (the default 30,000 VND). */
        public DeliveryZoneView(Long locationId, String provinceCode, String provinceName, Long version,
                                List<WardView> suggestions, List<WardView> selected, String updatedAt, int outdatedWardCount) {
            this(locationId, provinceCode, provinceName, version, suggestions, selected, updatedAt, outdatedWardCount,
                30_000L, 30_000L);
        }
    }

    /**
     * Replaces the whole set; {@code expectedVersion} is the version the Manager loaded. {@code shopDeliveryFee}
     * (FR-08-096) is the branch's inner-city fee in VND; null keeps the current fee.
     */
    public record SaveDeliveryZoneRequest(@NotNull Long expectedVersion,
                                          @NotNull @Size(max = 1000) List<@NotBlank @Size(max = 64) String> communeCodes,
                                          Long shopDeliveryFee) {
        public SaveDeliveryZoneRequest(Long expectedVersion, List<String> communeCodes) {
            this(expectedVersion, communeCodes, null);
        }
    }
}
