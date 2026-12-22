package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.EqualsAndHashCode;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.io.Serializable;

/** One inner-city ward of a branch: a WARD of the branch's province in the active directory (FR-08-054). */
@Entity
@Table(name = "retail_inner_city_wards")
@IdClass(RetailInnerCityWard.Key.class)
@Getter
@NoArgsConstructor
public class RetailInnerCityWard {
    @Id @Column(name = "location_id") private Long locationId;
    @Id @Column(name = "commune_code", length = 64) private String communeCode;
    @Column(name = "directory_version", nullable = false, length = 64) private String directoryVersion;

    public RetailInnerCityWard(Long locationId, String communeCode, String directoryVersion) {
        this.locationId = locationId; this.communeCode = communeCode; this.directoryVersion = directoryVersion;
    }

    @NoArgsConstructor @AllArgsConstructor @EqualsAndHashCode
    public static class Key implements Serializable {
        private Long locationId;
        private String communeCode;
    }
}
