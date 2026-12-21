package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AdministrativeCommuneFact;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AdministrativeDirectoryFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CommuneType;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.RetailBranchDeliveryZoneRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.RetailInnerCityWardRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto.RetailDeliveryZoneDtos;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailBranchDeliveryZone;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailInnerCityWard;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

/**
 * Inner-city wards of a branch (FR-08-054, FR-08-055). Only a Manager assigned to the branch reads or saves them;
 * only a {@code WARD} of the branch's province in the active directory may be saved. Saved wards are tied to the
 * directory version they were chosen from: after the directory changes (for example to the post-2025 wards) they stop
 * counting until the Manager saves the list again (FR-08-087).
 */
@Service
public class RetailDeliveryZoneService {
    private final RetailBranchDeliveryZoneRepository zones;
    private final RetailInnerCityWardRepository wards;
    private final AdministrativeDirectoryFacade directory;
    /** The fee of a branch whose Manager has not set one (FR-08-096): the system default of FR-08-056. */
    private final long defaultShopDeliveryFee;

    @org.springframework.beans.factory.annotation.Autowired
    public RetailDeliveryZoneService(RetailBranchDeliveryZoneRepository zones, RetailInnerCityWardRepository wards,
                                     AdministrativeDirectoryFacade directory,
                                     @org.springframework.beans.factory.annotation.Value("${retail.shop-delivery.fee:30000}") long defaultShopDeliveryFee) {
        this.zones = zones; this.wards = wards; this.directory = directory;
        this.defaultShopDeliveryFee = defaultShopDeliveryFee;
    }

    /** Tests: the default fee of 30,000 VND. */
    public RetailDeliveryZoneService(RetailBranchDeliveryZoneRepository zones, RetailInnerCityWardRepository wards,
                                     AdministrativeDirectoryFacade directory) {
        this(zones, wards, directory, 30_000L);
    }

    /**
     * FR-08-096: the inner-city delivery fee the Manager set for the branch, empty when none was set (the caller then
     * uses the system default).
     */
    @Transactional(readOnly = true)
    public java.util.Optional<Long> storedShopDeliveryFee(Long locationId) {
        if (locationId == null) return java.util.Optional.empty();
        return zones.findById(locationId).map(RetailBranchDeliveryZone::getShopDeliveryFee);
    }

    @Transactional(readOnly = true)
    public RetailDeliveryZoneDtos.DeliveryZoneView view(CurrentAccountActor actor, Long locationId) {
        requireManagerOf(actor, locationId);
        return zones.findById(locationId).map(this::toView).orElseGet(() -> noProvince(locationId));
    }

    @Transactional
    public RetailDeliveryZoneDtos.DeliveryZoneView save(CurrentAccountActor actor, Long locationId,
                                                        RetailDeliveryZoneDtos.SaveDeliveryZoneRequest request) {
        requireManagerOf(actor, locationId);
        if (request == null || request.expectedVersion() == null || request.communeCodes() == null) {
            throw new RetailConflictException("The current zone version and the ward list are required");
        }
        RetailBranchDeliveryZone zone = zones.lockById(locationId).orElseThrow(() -> new RetailConflictException(
            "RETAIL_ZONE_NO_PROVINCE", "Chi nhánh chưa được cấu hình tỉnh/thành nên chưa thể chọn phường nội thành."));
        if (zone.getVersion() != request.expectedVersion()) {
            throw new RetailConflictException("RETAIL_ZONE_STALE",
                "Danh sách phường nội thành vừa được người khác thay đổi. Tải lại rồi lưu lại.");
        }
        Long fee = request.shopDeliveryFee();
        if (fee != null && !RetailBranchDeliveryZone.validShopDeliveryFee(fee)) {
            throw new RetailConflictException("RETAIL_ZONE_FEE_INVALID",
                "Phí giao nội thành phải là bội số của 1.000đ.");
        }
        Map<String, AdministrativeCommuneFact> provinceWards = wardsOf(zone.getProvinceCode());
        Set<String> codes = new LinkedHashSet<>();
        for (String raw : request.communeCodes()) {
            String code = raw == null ? "" : raw.trim();
            if (!provinceWards.containsKey(code)) throw refused(code, zone.getProvinceCode());
            codes.add(code);
        }
        wards.deleteByLocation(locationId);
        String version = directory.activeDirectoryVersion();
        wards.saveAll(codes.stream().map(code -> new RetailInnerCityWard(locationId, code, version)).toList());
        // The bulk delete cleared the persistence context, so the zone is read again before it is changed.
        RetailBranchDeliveryZone current = zones.findById(locationId).orElseThrow();
        if (fee != null) current.changeShopDeliveryFee(fee); // FR-08-096: new orders only; placed orders keep theirs
        current.recordWardSave(actor.accountId(), Instant.now().truncatedTo(ChronoUnit.MICROS));
        zones.saveAndFlush(current);
        return toView(current);
    }

    /**
     * True when the address is one of the branch's inner-city wards: same province as the branch and its commune code
     * in the branch's list for the active directory version (FR-08-053, FR-08-087). A branch without a province or
     * without wards is never inner city (FR-08-055).
     */
    @Transactional(readOnly = true)
    public boolean isInnerCity(Long locationId, String provinceCode, String communeCode) {
        if (locationId == null || provinceCode == null || communeCode == null) return false;
        return zones.findById(locationId)
            .filter(zone -> zone.getProvinceCode().equals(provinceCode.trim()))
            .map(zone -> wards.existsByLocationIdAndCommuneCodeAndDirectoryVersion(
                locationId, communeCode.trim(), directory.activeDirectoryVersion()))
            .orElse(false);
    }

    /**
     * Returns the lowest-id branch location whose configured inner-city wards contain (provinceCode, communeCode).
     */
    @Transactional(readOnly = true)
    public java.util.Optional<Long> findFirstInnerCityLocationId(String provinceCode, String communeCode) {
        if (provinceCode == null || provinceCode.isBlank() || communeCode == null || communeCode.isBlank()) {
            return java.util.Optional.empty();
        }
        String prov = provinceCode.trim();
        String comm = communeCode.trim();
        String activeVersion = directory.activeDirectoryVersion();
        return zones.findAll().stream()
            .filter(z -> prov.equals(z.getProvinceCode()))
            .sorted(java.util.Comparator.comparing(RetailBranchDeliveryZone::getLocationId))
            .map(RetailBranchDeliveryZone::getLocationId)
            .filter(locId -> wards.existsByLocationIdAndCommuneCodeAndDirectoryVersion(locId, comm, activeVersion))
            .findFirst();
    }

    private RetailConflictException refused(String code, String provinceCode) {
        var found = directory.findCommune(code);
        String why;
        if (found.isEmpty()) why = "không có trong danh mục hành chính đang dùng";
        else if (found.get().type() != CommuneType.WARD) why = "không phải phường (xã và đặc khu luôn ngoài vùng nội thành)";
        else if (!Objects.equals(found.get().provinceCode(), provinceCode)) why = "thuộc tỉnh/thành khác với chi nhánh";
        else why = "không hợp lệ";
        return new RetailConflictException("RETAIL_ZONE_WARD_REFUSED", "Mã " + code + " " + why + ".");
    }

    private Map<String, AdministrativeCommuneFact> wardsOf(String provinceCode) {
        Map<String, AdministrativeCommuneFact> result = new LinkedHashMap<>();
        for (AdministrativeCommuneFact commune : directory.listCommunes(provinceCode)) {
            if (commune.type() == CommuneType.WARD && Objects.equals(commune.provinceCode(), provinceCode)) {
                result.put(commune.code(), commune);
            }
        }
        return result;
    }

    private RetailDeliveryZoneDtos.DeliveryZoneView toView(RetailBranchDeliveryZone zone) {
        Map<String, AdministrativeCommuneFact> suggestions = wardsOf(zone.getProvinceCode());
        String activeVersion = directory.activeDirectoryVersion();
        List<RetailInnerCityWard> saved = wards.findByLocationIdOrderByCommuneCodeAsc(zone.getLocationId());
        List<RetailDeliveryZoneDtos.WardView> selected = saved.stream()
            .filter(ward -> Objects.equals(ward.getDirectoryVersion(), activeVersion))
            .map(ward -> {
                var fact = suggestions.get(ward.getCommuneCode());
                return new RetailDeliveryZoneDtos.WardView(ward.getCommuneCode(), fact == null ? null : fact.name());
            }).toList();
        int outdated = saved.size() - selected.size();
        return new RetailDeliveryZoneDtos.DeliveryZoneView(zone.getLocationId(), zone.getProvinceCode(),
            directory.provinceName(zone.getProvinceCode()).orElse(null), zone.getVersion(),
            suggestions.values().stream().map(fact -> new RetailDeliveryZoneDtos.WardView(fact.code(), fact.name())).toList(),
            selected, zone.getUpdatedAt() == null ? null : zone.getUpdatedAt().toString(), outdated,
            zone.getShopDeliveryFee() == null ? defaultShopDeliveryFee : zone.getShopDeliveryFee(), defaultShopDeliveryFee);
    }

    private RetailDeliveryZoneDtos.DeliveryZoneView noProvince(Long locationId) {
        return new RetailDeliveryZoneDtos.DeliveryZoneView(locationId, null, null, null, List.of(), List.of(), null, 0,
            defaultShopDeliveryFee, defaultShopDeliveryFee);
    }

    private static void requireManagerOf(CurrentAccountActor actor, Long locationId) {
        if (actor == null) throw new RetailUnauthorizedException("Authentication is required");
        if (actor.status() != ActorStatus.ACTIVE || actor.role() != ActorRole.MANAGER) {
            throw new RetailAccessDeniedException("Active Manager access is required");
        }
        if (locationId == null || !actor.activeLocationIds().contains(locationId)) {
            throw new RetailAccessDeniedException("Location is outside the assigned locations");
        }
    }
}
