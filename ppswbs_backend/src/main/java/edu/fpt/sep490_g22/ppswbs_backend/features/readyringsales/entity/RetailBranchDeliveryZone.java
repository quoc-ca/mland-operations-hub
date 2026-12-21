package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;

/** A branch's province (system-set, FR-08-055); its inner-city wards are {@link RetailInnerCityWard} rows. */
@Entity
@Table(name = "retail_branch_delivery_zones")
@Getter
@NoArgsConstructor
public class RetailBranchDeliveryZone {
    @Id @Column(name = "location_id") private Long locationId;
    @Column(name = "province_code", nullable = false, length = 64) private String provinceCode;
    /** The branch's inner-city delivery fee in VND (FR-08-096); null keeps the system default. */
    @Column(name = "shop_delivery_fee") private Long shopDeliveryFee;
    @Version @Column(nullable = false) private long version;
    @Column(name = "updated_by_account_id") private Long updatedByAccountId;
    @Column(name = "updated_at", nullable = false) private Instant updatedAt;

    public RetailBranchDeliveryZone(Long locationId, String provinceCode) {
        this.locationId = locationId; this.provinceCode = provinceCode; this.updatedAt = Instant.now();
    }

    /** Marks a Manager save of the ward set; the change also bumps the version that guards the next save. */
    public void recordWardSave(Long accountId, Instant at) {
        this.updatedByAccountId = accountId; this.updatedAt = at;
    }

    /** FR-08-096: 0 VND or more, a multiple of 1,000 VND (no upper limit, Session 2026-12-21); the caller has checked it. */
    public void changeShopDeliveryFee(long fee) {
        if (!validShopDeliveryFee(fee)) throw new IllegalArgumentException("Invalid inner-city delivery fee");
        this.shopDeliveryFee = fee;
    }

    public static boolean validShopDeliveryFee(long fee) {
        return fee >= 0 && fee % 1_000 == 0;
    }
}
