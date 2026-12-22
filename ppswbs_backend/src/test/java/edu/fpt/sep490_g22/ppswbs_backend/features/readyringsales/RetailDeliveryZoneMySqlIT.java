package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales;

import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.support.CatalogueTestSupport;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto.RetailDeliveryZoneDtos;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailConflictException;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailDeliveryZoneService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.*;

/**
 * FE-08 T093/T094 on the MySQL 8.4 test database: V225 schema and seed, the wards read from the real administrative
 * directory, and two Managers saving the same zone at once. The test zone uses a location id no branch has and is
 * deleted afterwards.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.NONE)
@ActiveProfiles(CatalogueTestSupport.MYSQL_PROFILE)
class RetailDeliveryZoneMySqlIT {
    private static final long LOCATION = 990_223L;

    @Autowired private RetailDeliveryZoneService zones;
    @Autowired private JdbcTemplate jdbc;

    @BeforeEach
    void zoneInHanoi() {
        cleanUp();
        jdbc.update("INSERT INTO retail_branch_delivery_zones (location_id, province_code) VALUES (?, '01')", LOCATION);
    }

    @AfterEach
    void cleanUp() {
        jdbc.update("DELETE FROM retail_branch_delivery_zones WHERE location_id = ?", LOCATION);
    }

    @Test
    /** V225 seeds the branch provinces; V232 moves them to the VN-2026-V2 codes (Hà Nội '01', Đà Nẵng '48'). */
    void migrationSeedsBranchProvincesAndGuardsTheShopDeliveryWindow() {
        List<String> seeded = jdbc.queryForList("""
            SELECT CONCAT(l.code, '=', z.province_code) FROM retail_branch_delivery_zones z
            JOIN workshop_locations l ON l.id = z.location_id ORDER BY l.code""", String.class);
        assertThat(seeded).containsExactlyElementsOf(jdbc.queryForList("""
            SELECT CONCAT(code, '=', CASE code WHEN 'DN-HAICHAU' THEN '48' ELSE '01' END) FROM workshop_locations
            WHERE code IN ('HN-HOANKIEM', 'HN-TAYHO', 'DN-HAICHAU') ORDER BY code""", String.class));
        List<String> checks = jdbc.queryForList("""
            SELECT CHECK_CLAUSE FROM information_schema.CHECK_CONSTRAINTS
            WHERE CONSTRAINT_SCHEMA = DATABASE()
              AND CONSTRAINT_NAME IN ('chk_retail_quote_branch_method', 'chk_retail_orders_delivery_window')""", String.class);
        assertThat(checks).hasSize(2).allMatch(clause -> clause.contains("SHOP_DELIVERY"));
        assertThat(jdbc.queryForObject("""
            SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'retail_orders'
              AND COLUMN_NAME IN ('delivery_window', 'pickup_deadline', 'switched_to_pickup_at', 'cancellation_cause',
                                  'cancelled_at', 'benefit_restoration_state')""", Integer.class)).isEqualTo(6);
    }

    @Test
    void savesWardsOfTheProvinceAndRefusesAnyOtherCommune() {
        var view = zones.view(manager(), LOCATION);
        assertThat(view.provinceCode()).isEqualTo("01");
        assertThat(view.suggestions()).isNotEmpty();
        List<String> hanoiWards = jdbc.queryForList("""
            SELECT c.code FROM administrative_communes c
            JOIN administrative_directory_versions v ON v.version = c.directory_version AND v.status = 'ACTIVE'
            WHERE c.province_code = '01' AND c.type = 'WARD' ORDER BY c.code LIMIT 2""", String.class);
        assertThat(hanoiWards).hasSize(2);
        assertThat(view.suggestions()).extracting(RetailDeliveryZoneDtos.WardView::code).containsAll(hanoiWards);

        var saved = zones.save(manager(), LOCATION, new RetailDeliveryZoneDtos.SaveDeliveryZoneRequest(view.version(), hanoiWards));
        assertThat(saved.version()).isGreaterThan(view.version());
        assertThat(saved.selected()).extracting(RetailDeliveryZoneDtos.WardView::code).containsExactlyInAnyOrderElementsOf(hanoiWards);
        assertThat(zones.isInnerCity(LOCATION, "01", hanoiWards.getFirst())).isTrue();
        assertThat(zones.isInnerCity(LOCATION, "48", hanoiWards.getFirst())).isFalse();

        List<String> notInnerCity = jdbc.queryForList("""
            (SELECT c.code FROM administrative_communes c
             JOIN administrative_directory_versions v ON v.version = c.directory_version AND v.status = 'ACTIVE'
             WHERE c.province_code = '01' AND c.type <> 'WARD' LIMIT 1)
            UNION ALL
            (SELECT c.code FROM administrative_communes c
             JOIN administrative_directory_versions v ON v.version = c.directory_version AND v.status = 'ACTIVE'
             WHERE c.province_code <> '01' AND c.type = 'WARD' LIMIT 1)""", String.class);
        assertThat(notInnerCity).hasSize(2);
        List<String> refused = new ArrayList<>(notInnerCity);
        refused.add("NO-SUCH-CODE");
        for (String code : refused) {
            assertThatThrownBy(() -> zones.save(manager(), LOCATION,
                new RetailDeliveryZoneDtos.SaveDeliveryZoneRequest(saved.version(), List.of(code))))
                .isInstanceOfSatisfying(RetailConflictException.class,
                    exception -> assertThat(exception.code()).isEqualTo("RETAIL_ZONE_WARD_REFUSED"));
        }
        // A refused save leaves the earlier set in place.
        assertThat(zones.view(manager(), LOCATION).selected()).hasSize(2);

        // FR-08-087: a ward saved under an earlier directory version no longer counts and is reported as outdated.
        jdbc.update("UPDATE retail_inner_city_wards SET directory_version = 'VN-2026-V1' WHERE location_id = ? AND commune_code = ?",
            LOCATION, hanoiWards.getFirst());
        assertThat(zones.isInnerCity(LOCATION, "01", hanoiWards.getFirst())).isFalse();
        var afterChange = zones.view(manager(), LOCATION);
        assertThat(afterChange.selected()).hasSize(1);
        assertThat(afterChange.outdatedWardCount()).isEqualTo(1);
    }

    @Test
    void twoManagersSavingTheSameVersionAtOnceKeepOnlyOneSet() throws Exception {
        long version = zones.view(manager(), LOCATION).version();
        List<String> wards = jdbc.queryForList("""
            SELECT c.code FROM administrative_communes c
            JOIN administrative_directory_versions v ON v.version = c.directory_version AND v.status = 'ACTIVE'
            WHERE c.province_code = '01' AND c.type = 'WARD' ORDER BY c.code LIMIT 2""", String.class);
        CountDownLatch start = new CountDownLatch(1);
        List<Throwable> failures = Collections.synchronizedList(new ArrayList<>());
        ExecutorService pool = Executors.newFixedThreadPool(2);
        try {
            List<Future<?>> runs = new ArrayList<>();
            for (String ward : wards) {
                runs.add(pool.submit(() -> {
                    start.await();
                    try {
                        zones.save(manager(), LOCATION, new RetailDeliveryZoneDtos.SaveDeliveryZoneRequest(version, List.of(ward)));
                    } catch (Throwable failure) {
                        failures.add(failure);
                    }
                    return null;
                }));
            }
            start.countDown();
            for (Future<?> run : runs) run.get(30, TimeUnit.SECONDS);
        } finally {
            pool.shutdownNow();
        }
        assertThat(failures).singleElement().isInstanceOfSatisfying(RetailConflictException.class,
            exception -> assertThat(exception.code()).isEqualTo("RETAIL_ZONE_STALE"));
        var view = zones.view(manager(), LOCATION);
        assertThat(view.version()).isEqualTo(version + 1);
        assertThat(view.selected()).hasSize(1);
    }

    private static CurrentAccountActor manager() {
        return new CurrentAccountActor(1L, ActorRole.MANAGER, ActorStatus.ACTIVE, true, List.of(LOCATION));
    }
}
