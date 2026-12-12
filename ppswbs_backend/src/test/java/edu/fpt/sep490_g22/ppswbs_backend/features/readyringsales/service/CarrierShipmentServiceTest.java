package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailShipmentStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.facade.CarrierShipmentDtos;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.facade.CustomShipmentCarrierPort;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * The simulated GHTK partner portal serves only FE-07 custom-order shipments since Session 2026-12-12: retail GHTK
 * orders are created at GHTK when packed and move by GHTK, so the portal neither lists nor moves them.
 */
class CarrierShipmentServiceTest {

    private static final CurrentAccountActor CARRIER = new CurrentAccountActor(50L, ActorRole.CARRIER, ActorStatus.ACTIVE, true, List.of());
    private final CustomShipmentCarrierPort custom = mock(CustomShipmentCarrierPort.class);
    private final CarrierShipmentService service = new CarrierShipmentService(custom);

    private static CarrierShipmentDtos.Shipment customShipment(String id, String status, Instant createdAt) {
        return new CarrierShipmentDtos.Shipment(id, "CO-" + id, status, 0, "DH-" + id, 1L, "Nguyen A", "0900", "12 Addr",
            "Phường Hoàn Kiếm", null, "Hà Nội", 1, "30000", createdAt, null, null, null, createdAt);
    }

    @Test
    void staffMembersAndManagersCannotUseTheCourierPortal() {
        for (ActorRole role : List.of(ActorRole.MEMBER, ActorRole.STAFF, ActorRole.MANAGER, ActorRole.ADMIN)) {
            var actor = new CurrentAccountActor(7L, role, ActorStatus.ACTIVE, true, List.of(5L));
            assertThatThrownBy(() -> service.list(actor, null, 0, 20)).isInstanceOf(RetailAccessDeniedException.class);
            assertThatThrownBy(() -> service.transition(actor, "CUST_SHIP_1", "PICKED_UP", 0))
                .isInstanceOf(RetailAccessDeniedException.class);
        }
        var suspended = new CurrentAccountActor(50L, ActorRole.CARRIER, ActorStatus.SUSPENDED, true, List.of());
        assertThatThrownBy(() -> service.list(suspended, null, 0, 20)).isInstanceOf(RetailAccessDeniedException.class);
        assertThatThrownBy(() -> service.list(null, null, 0, 20)).isInstanceOf(RetailUnauthorizedException.class);
        verify(custom, never()).listForCarrier();
        verify(custom, never()).transitionCustomShipment(anyString(), anyString(), any());
    }

    @Test
    void theListHoldsOnlyCustomOrderShipmentsNewestFirstAndFilteredByStatus() {
        Instant now = Instant.now();
        when(custom.listForCarrier()).thenReturn(List.of(
            customShipment("CUST_SHIP_1", "READY_FOR_CARRIER", now.minusSeconds(60)),
            customShipment("CUST_SHIP_2", "HANDED_TO_CARRIER", now),
            customShipment("CUST_SHIP_3", "DELIVERED", now.minusSeconds(120))));

        var all = service.list(CARRIER, null, 0, 20);
        assertThat(all.items()).extracting(CarrierShipmentDtos.Shipment::id).containsExactly("CUST_SHIP_2", "CUST_SHIP_1", "CUST_SHIP_3");
        assertThat(all.totalElements()).isEqualTo(3);
        assertThat(all.totalPages()).isEqualTo(1);

        var ready = service.list(CARRIER, RetailShipmentStatus.READY_FOR_CARRIER, 0, 20);
        assertThat(ready.items()).extracting(CarrierShipmentDtos.Shipment::id).containsExactly("CUST_SHIP_1");

        var secondPage = service.list(CARRIER, null, 1, 2);
        assertThat(secondPage.items()).extracting(CarrierShipmentDtos.Shipment::id).containsExactly("CUST_SHIP_3");
        assertThat(secondPage.totalPages()).isEqualTo(2);
    }

    @Test
    void aCustomOrderShipmentIsMovedByItsOwnModule() {
        var result = new CarrierShipmentDtos.TransitionResult("CUST_SHIP_1", "HANDED_TO_CARRIER", 1, Instant.now());
        when(custom.isCustomShipment("CUST_SHIP_1")).thenReturn(true);
        when(custom.transitionCustomShipment("CUST_SHIP_1", "PICKED_UP", 0)).thenReturn(result);

        assertThat(service.transition(CARRIER, "CUST_SHIP_1", "PICKED_UP", 0)).isEqualTo(result);
    }

    @Test
    void aRetailGhtkShipmentIsUnknownToThePortal() {
        when(custom.isCustomShipment("ship-1")).thenReturn(false);
        for (String action : List.of("PICKED_UP", "DELIVERED", "CARRIER_RETURNED", "INSPECTION_FAILED")) {
            assertThatThrownBy(() -> service.transition(CARRIER, "ship-1", action, 0)).isInstanceOf(RetailNotFoundException.class);
        }
        verify(custom, never()).transitionCustomShipment(anyString(), anyString(), any());
    }

    @Test
    void withoutTheCustomOrderModuleThePortalIsEmpty() {
        var portal = new CarrierShipmentService(null);
        assertThat(portal.list(CARRIER, null, 0, 20).items()).isEmpty();
        assertThatThrownBy(() -> portal.transition(CARRIER, "CUST_SHIP_1", "PICKED_UP", 0)).isInstanceOf(RetailNotFoundException.class);
    }

    @Test
    void anActiveCarrierAccountMayUseThePortal() {
        assertThat(CarrierShipmentService.isActiveCarrier(CARRIER)).isTrue();
        assertThat(CarrierShipmentService.isActiveCarrier(new CurrentAccountActor(50L, ActorRole.STAFF, ActorStatus.ACTIVE, true, List.of())))
            .isFalse();
    }
}
