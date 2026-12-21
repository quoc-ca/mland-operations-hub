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
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.*;

/** FR-08-054/055: who may read and save a branch's inner-city wards, and which wards are accepted. */
class RetailDeliveryZoneServiceTest {
    private static final long BRANCH = 1L;
    private final RetailBranchDeliveryZoneRepository zones = mock(RetailBranchDeliveryZoneRepository.class);
    private final RetailInnerCityWardRepository wards = mock(RetailInnerCityWardRepository.class);
    private final AdministrativeDirectoryFacade directory = mock(AdministrativeDirectoryFacade.class);
    private final RetailDeliveryZoneService service = new RetailDeliveryZoneService(zones, wards, directory);
    private final RetailBranchDeliveryZone zone = zone(3L);

    @Test
    void managerOfTheBranchSeesProvinceWardSuggestionsAndSelection() {
        directoryOfHanoi();
        when(zones.findById(BRANCH)).thenReturn(Optional.of(zone));
        when(wards.findByLocationIdOrderByCommuneCodeAsc(BRANCH)).thenReturn(List.of(new RetailInnerCityWard(BRANCH, "W1", "VN-2026-V1")));

        var view = service.view(manager(BRANCH), BRANCH);

        assertThat(view.provinceCode()).isEqualTo("HN");
        assertThat(view.provinceName()).isEqualTo("Hà Nội");
        assertThat(view.version()).isEqualTo(3L);
        // Only WARD rows are suggested; a COMMUNE (xã) or SPECIAL_ZONE is never inner city.
        assertThat(view.suggestions()).extracting(RetailDeliveryZoneDtos.WardView::code).containsExactly("W1", "W2");
        assertThat(view.selected()).containsExactly(new RetailDeliveryZoneDtos.WardView("W1", "Phường Cửa Nam"));
        assertThat(view.outdatedWardCount()).isZero();
    }

    @Test
    void wardsChosenFromAnEarlierDirectoryAreNotShownAsSelectedButCounted() {
        // FR-08-087: after the directory moves to a new version (e.g. the post-2025 wards) the old codes no longer count.
        directoryOfHanoi();
        when(zones.findById(BRANCH)).thenReturn(Optional.of(zone));
        when(wards.findByLocationIdOrderByCommuneCodeAsc(BRANCH)).thenReturn(List.of(
            new RetailInnerCityWard(BRANCH, "OLD1", "VN-2025-OLD"),
            new RetailInnerCityWard(BRANCH, "OLD2", "VN-2025-OLD"),
            new RetailInnerCityWard(BRANCH, "W2", "VN-2026-V1")));

        var view = service.view(manager(BRANCH), BRANCH);

        assertThat(view.selected()).containsExactly(new RetailDeliveryZoneDtos.WardView("W2", "Phường Hoàn Kiếm"));
        assertThat(view.outdatedWardCount()).isEqualTo(2);
    }

    @Test
    void aBranchProvinceMissingFromTheDirectoryHasNoNameAndNoSuggestions() {
        when(directory.activeDirectoryVersion()).thenReturn("VN-2026-V2");
        when(directory.provinceName("HN")).thenReturn(Optional.empty());
        when(directory.listCommunes("HN")).thenReturn(List.of());
        when(zones.findById(BRANCH)).thenReturn(Optional.of(zone));
        when(wards.findByLocationIdOrderByCommuneCodeAsc(BRANCH)).thenReturn(List.of(new RetailInnerCityWard(BRANCH, "W1", "VN-2026-V1")));

        var view = service.view(manager(BRANCH), BRANCH);

        assertThat(view.provinceCode()).isEqualTo("HN");
        assertThat(view.provinceName()).isNull();
        assertThat(view.suggestions()).isEmpty();
        assertThat(view.selected()).isEmpty();
        assertThat(view.outdatedWardCount()).isEqualTo(1);
    }

    @Test
    void branchWithoutProvinceShowsNothingToChoose() {
        when(zones.findById(BRANCH)).thenReturn(Optional.empty());
        var view = service.view(manager(BRANCH), BRANCH);
        assertThat(view.provinceCode()).isNull();
        assertThat(view.version()).isNull();
        assertThat(view.suggestions()).isEmpty();
    }

    @Test
    void staffMemberAndManagerOfAnotherBranchAreRefused() {
        assertThatThrownBy(() -> service.view(actor(ActorRole.STAFF, ActorStatus.ACTIVE, BRANCH), BRANCH))
            .isInstanceOf(RetailAccessDeniedException.class);
        assertThatThrownBy(() -> service.view(actor(ActorRole.MEMBER, ActorStatus.ACTIVE, BRANCH), BRANCH))
            .isInstanceOf(RetailAccessDeniedException.class);
        assertThatThrownBy(() -> service.save(manager(2L), BRANCH, request(3L, "W1")))
            .isInstanceOf(RetailAccessDeniedException.class);
        assertThatThrownBy(() -> service.save(actor(ActorRole.MANAGER, ActorStatus.SUSPENDED, BRANCH), BRANCH, request(3L, "W1")))
            .isInstanceOf(RetailAccessDeniedException.class);
        assertThatThrownBy(() -> service.view(null, BRANCH)).isInstanceOf(RetailUnauthorizedException.class);
        verifyNoInteractions(zones, wards);
    }

    @Test
    void savingReplacesTheSetWithWardsOfTheBranchProvince() {
        directoryOfHanoi();
        when(zones.lockById(BRANCH)).thenReturn(Optional.of(zone));
        when(zones.findById(BRANCH)).thenReturn(Optional.of(zone));

        service.save(manager(BRANCH), BRANCH, request(3L, "W2", "W1", "W2"));

        verify(wards).deleteByLocation(BRANCH);
        @SuppressWarnings("unchecked")
        var captor = org.mockito.ArgumentCaptor.forClass((Class<List<RetailInnerCityWard>>) (Class<?>) List.class);
        verify(wards).saveAll(captor.capture());
        assertThat(captor.getValue()).extracting(RetailInnerCityWard::getCommuneCode).containsExactly("W2", "W1");
        assertThat(captor.getValue()).allMatch(ward -> "VN-2026-V1".equals(ward.getDirectoryVersion()));
        assertThat(zone.getUpdatedByAccountId()).isEqualTo(99L);
        verify(zones).saveAndFlush(zone);
    }

    // FR-08-096, Session 2026-12-21: the branch's own inner-city fee, saved with the wards.
    @Test
    void theFeeDefaultsToTheSystemFeeUntilTheManagerSetsOne() {
        directoryOfHanoi();
        when(zones.findById(BRANCH)).thenReturn(Optional.of(zone));
        when(zones.lockById(BRANCH)).thenReturn(Optional.of(zone));

        assertThat(service.view(manager(BRANCH), BRANCH).shopDeliveryFee()).isEqualTo(30_000L);
        assertThat(service.storedShopDeliveryFee(BRANCH)).isEmpty();

        var saved = service.save(manager(BRANCH), BRANCH, new RetailDeliveryZoneDtos.SaveDeliveryZoneRequest(3L, List.of("W1"), 0L));

        assertThat(saved.shopDeliveryFee()).isZero();
        assertThat(saved.defaultShopDeliveryFee()).isEqualTo(30_000L);
        assertThat(service.storedShopDeliveryFee(BRANCH)).contains(0L);
    }

    @Test
    void savingWithoutAFeeKeepsTheCurrentOne() {
        directoryOfHanoi();
        zone.changeShopDeliveryFee(45_000L);
        when(zones.lockById(BRANCH)).thenReturn(Optional.of(zone));
        when(zones.findById(BRANCH)).thenReturn(Optional.of(zone));

        assertThat(service.save(manager(BRANCH), BRANCH, request(3L, "W1")).shopDeliveryFee()).isEqualTo(45_000L);
    }

    @Test
    void aNegativeFeeOrOneNotInThousandsIsRefusedBeforeAnythingChanges() {
        when(zones.lockById(BRANCH)).thenReturn(Optional.of(zone));
        for (long fee : new long[] {-1_000L, 30_500L, 250_001L}) {
            assertThatThrownBy(() -> service.save(manager(BRANCH), BRANCH,
                new RetailDeliveryZoneDtos.SaveDeliveryZoneRequest(3L, List.of("W1"), fee)))
                .isInstanceOf(RetailConflictException.class)
                .hasMessage("Phí giao nội thành phải là bội số của 1.000đ.");
        }
        verify(wards, never()).deleteByLocation(any());
        assertThat(zone.getShopDeliveryFee()).isNull();
        // No upper limit (Session 2026-12-21).
        assertThat(RetailBranchDeliveryZone.validShopDeliveryFee(250_000L)).isTrue();
        assertThat(RetailBranchDeliveryZone.validShopDeliveryFee(1_000_000L)).isTrue();
    }

    @Test
    void savingAnEmptySetIsAllowedAndSendsEveryDeliveryToGhtk() {
        directoryOfHanoi();
        when(zones.lockById(BRANCH)).thenReturn(Optional.of(zone));
        when(zones.findById(BRANCH)).thenReturn(Optional.of(zone));
        service.save(manager(BRANCH), BRANCH, request(3L));
        verify(wards).deleteByLocation(BRANCH);
        verify(wards).saveAll(List.of());
    }

    @Test
    void communeSpecialZoneOtherProvinceAndUnknownCodesAreRefused() {
        directoryOfHanoi();
        when(zones.lockById(BRANCH)).thenReturn(Optional.of(zone));
        when(directory.findCommune("C1")).thenReturn(Optional.of(fact("HN", "C1", "Xã Sóc Sơn", CommuneType.COMMUNE)));
        when(directory.findCommune("S1")).thenReturn(Optional.of(fact("HN", "S1", "Đặc khu", CommuneType.SPECIAL_ZONE)));
        when(directory.findCommune("D1")).thenReturn(Optional.of(fact("DN", "D1", "Phường Hải Châu", CommuneType.WARD)));
        when(directory.findCommune("ZZ")).thenReturn(Optional.empty());

        assertRefused("C1", "không phải phường");
        assertRefused("S1", "không phải phường");
        assertRefused("D1", "tỉnh/thành khác");
        assertRefused("ZZ", "không có trong danh mục");
        verify(wards, never()).deleteByLocation(any());
        verify(wards, never()).saveAll(anyList());
    }

    @Test
    void staleVersionIsRefused() {
        when(zones.lockById(BRANCH)).thenReturn(Optional.of(zone));
        assertThatThrownBy(() -> service.save(manager(BRANCH), BRANCH, request(2L, "W1")))
            .isInstanceOfSatisfying(RetailConflictException.class,
                exception -> assertThat(exception.code()).isEqualTo("RETAIL_ZONE_STALE"));
        verify(wards, never()).deleteByLocation(any());
    }

    @Test
    void branchWithoutProvinceCannotBeSaved() {
        when(zones.lockById(BRANCH)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.save(manager(BRANCH), BRANCH, request(0L, "W1")))
            .isInstanceOfSatisfying(RetailConflictException.class,
                exception -> assertThat(exception.code()).isEqualTo("RETAIL_ZONE_NO_PROVINCE"));
    }

    @Test
    void innerCityNeedsTheSameProvinceAndAListedWard() {
        when(directory.activeDirectoryVersion()).thenReturn("VN-2026-V1");
        when(zones.findById(BRANCH)).thenReturn(Optional.of(zone));
        when(wards.existsByLocationIdAndCommuneCodeAndDirectoryVersion(BRANCH, "W1", "VN-2026-V1")).thenReturn(true);
        assertThat(service.isInnerCity(BRANCH, "HN", "W1")).isTrue();
        assertThat(service.isInnerCity(BRANCH, "HN", "W2")).isFalse();
        assertThat(service.isInnerCity(BRANCH, "DN", "W1")).isFalse();
        when(zones.findById(2L)).thenReturn(Optional.empty());
        assertThat(service.isInnerCity(2L, "HN", "W1")).isFalse();
        assertThat(service.isInnerCity(BRANCH, null, "W1")).isFalse();
    }

    @Test
    void aWardSavedUnderAnEarlierDirectoryIsNoLongerInnerCity() {
        when(directory.activeDirectoryVersion()).thenReturn("VN-2026-V2");
        when(zones.findById(BRANCH)).thenReturn(Optional.of(zone));
        when(wards.existsByLocationIdAndCommuneCodeAndDirectoryVersion(BRANCH, "W1", "VN-2026-V1")).thenReturn(true);

        assertThat(service.isInnerCity(BRANCH, "HN", "W1")).isFalse();
        verify(wards).existsByLocationIdAndCommuneCodeAndDirectoryVersion(BRANCH, "W1", "VN-2026-V2");
    }

    private void assertRefused(String code, String why) {
        assertThatThrownBy(() -> service.save(manager(BRANCH), BRANCH, request(3L, "W1", code)))
            .isInstanceOfSatisfying(RetailConflictException.class, exception -> {
                assertThat(exception.code()).isEqualTo("RETAIL_ZONE_WARD_REFUSED");
                assertThat(exception.getMessage()).contains(code).contains(why);
            });
    }

    private void directoryOfHanoi() {
        when(directory.activeDirectoryVersion()).thenReturn("VN-2026-V1");
        when(directory.provinceName("HN")).thenReturn(Optional.of("Hà Nội"));
        when(directory.listCommunes("HN")).thenReturn(List.of(
            fact("HN", "W1", "Phường Cửa Nam", CommuneType.WARD),
            fact("HN", "W2", "Phường Hoàn Kiếm", CommuneType.WARD),
            fact("HN", "C1", "Xã Sóc Sơn", CommuneType.COMMUNE),
            fact("HN", "S1", "Đặc khu", CommuneType.SPECIAL_ZONE)));
    }

    private static AdministrativeCommuneFact fact(String province, String code, String name, CommuneType type) {
        return new AdministrativeCommuneFact("VN-2026-V1", province, code, name, type);
    }

    private static RetailBranchDeliveryZone zone(long version) {
        var zone = new RetailBranchDeliveryZone(BRANCH, "HN");
        ReflectionTestUtils.setField(zone, "version", version);
        return zone;
    }

    private static RetailDeliveryZoneDtos.SaveDeliveryZoneRequest request(long version, String... codes) {
        return new RetailDeliveryZoneDtos.SaveDeliveryZoneRequest(version, List.of(codes));
    }

    private static CurrentAccountActor manager(long location) {
        return actor(ActorRole.MANAGER, ActorStatus.ACTIVE, location);
    }

    private static CurrentAccountActor actor(ActorRole role, ActorStatus status, long location) {
        return new CurrentAccountActor(99L, role, status, true, List.of(location));
    }
}
