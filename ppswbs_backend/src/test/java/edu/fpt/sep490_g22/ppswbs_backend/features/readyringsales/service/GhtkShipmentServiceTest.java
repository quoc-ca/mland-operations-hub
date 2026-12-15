package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.RetailShipmentRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.GroupedCheckout;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.OrderItem;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailOrder;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailRefundCause;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailShipment;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailShipmentStatus;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Queue;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Session 2026-12-11, T116, T117, T120: creation, GHTK's status and the switch to pickup on live GHTK shipments. */
class GhtkShipmentServiceTest {
    private static final Instant NOW = Instant.parse("2026-12-11T03:00:00Z");

    private final FakeGateway gateway = new FakeGateway();
    private final GhtkShipmentProperties properties = new GhtkShipmentProperties();
    private final GhtkQuoteProperties connection = new GhtkQuoteProperties();
    private final RetailShipmentRepository repository = mock(RetailShipmentRepository.class);
    private final RetailRefundService refunds = mock(RetailRefundService.class);
    private final GhtkShipmentService service = new GhtkShipmentService(gateway, properties, connection, repository, refunds,
        Clock.fixed(NOW, ZoneOffset.UTC));
    private RetailShipment shipment;

    @BeforeEach
    void configuredAndPaid() {
        properties.setEnabled(true);
        properties.setSwitchCancelWaitMs(0);
        properties.setPickupName("Mland");
        properties.setPickupTel("0911222333");
        connection.setToken("token");
        connection.setPickupAddress("83 Mã Mây");
        connection.setPickupProvince("Hà Nội");
        connection.setPickupWard("Phường Hàng Buồm");
        var checkout = new GroupedCheckout(1L, "key", 0, BigDecimal.valueOf(1_000_000), BigDecimal.valueOf(30_000), BigDecimal.ZERO);
        var order = new RetailOrder(checkout, 5L, "GHTK", BigDecimal.valueOf(1_000_000), BigDecimal.valueOf(30_000), BigDecimal.ZERO);
        ReflectionTestUtils.setField(order, "id", "order-1");
        order.addItem(new OrderItem(order, 7L, 2, BigDecimal.valueOf(500_000)));
        order.markPaid();
        shipment = new RetailShipment(checkout, order, "S1234567890", "Khách", "0900000000", "12 Lý Thường Kiệt",
            "Hà Nội", null, "Phường Cửa Nam");
        ReflectionTestUtils.setField(shipment, "id", "ship-1");
        when(repository.lockById("ship-1")).thenReturn(Optional.of(shipment));
    }

    private void created() {
        gateway.creates.add(new GhtkShipmentGateway.Created("S1.A1.100", BigDecimal.valueOf(20_000), "Sáng 2026-12-11",
            "Chiều 2026-12-11", 1));
        service.createAtPacking(shipment, 9L, "STAFF#9");
    }

    @Test
    void packingCreatesTheGhtkOrderWithThePartnerIdOfTheRound() {
        created();

        assertThat(shipment.getStatus()).isEqualTo(RetailShipmentStatus.READY_FOR_CARRIER);
        assertThat(shipment.isLiveGhtk()).isTrue();
        assertThat(shipment.getGhtkLabel()).isEqualTo("S1.A1.100");
        assertThat(shipment.getGhtkPartnerOrderId()).isEqualTo("order-1-1");
        assertThat(shipment.getGhtkEstimatedDelivery()).isEqualTo("Chiều 2026-12-11");
        var request = gateway.requests.getFirst();
        assertThat(request.ringCount()).isEqualTo(2);
        assertThat(request.declaredValue()).isEqualByComparingTo("1000000");
        assertThat(request.ward()).isEqualTo("Phường Cửa Nam");
        var entry = shipment.getHistory().getLast();
        assertThat(entry.getAction()).isEqualTo("GHTK_CREATED");
        assertThat(entry.getActorLabel()).isEqualTo("STAFF#9");
    }

    @Test
    void aRefusalKeepsTheOrderPreparingWithGhtksMessage() {
        gateway.creates.add(new GhtkShipmentGateway.Refused("Đơn hàng thiếu thông tin địa chỉ (Đường hoặc Phường)."));

        service.createAtPacking(shipment, 9L, "STAFF#9");

        assertThat(shipment.getStatus()).isEqualTo(RetailShipmentStatus.PREPARING);
        assertThat(shipment.getGhtkCreationState()).isEqualTo("FAILED");
        assertThat(shipment.getGhtkCreationError()).contains("thiếu thông tin địa chỉ");
        assertThat(shipment.isLiveGhtk()).isFalse();
    }

    @Test
    void anUnclearAnswerIsReadByPartnerIdBeforeCreatingAgain() {
        gateway.creates.add(new GhtkShipmentGateway.Unknown("timeout"));
        service.createAtPacking(shipment, 9L, "STAFF#9");
        assertThat(shipment.getGhtkCreationState()).isEqualTo("UNKNOWN");
        assertThat(shipment.isLiveGhtk()).isTrue();

        gateway.byPartnerId.put("order-1-1", new GhtkShipmentGateway.Status("S1.A1.100", "order-1-1", 2, NOW));
        properties.setEnabled(false); // already at GHTK: the switch no longer decides
        assertThat(service.handles(shipment)).isTrue();
        service.createAtPacking(shipment, 9L, "STAFF#9");

        assertThat(gateway.requests).hasSize(1);
        assertThat(shipment.getGhtkLabel()).isEqualTo("S1.A1.100");
        assertThat(shipment.getStatus()).isEqualTo(RetailShipmentStatus.READY_FOR_CARRIER);
    }

    @Test
    void anAdoptedOrderKeepsGhtksFeeAndDates() {
        gateway.creates.add(new GhtkShipmentGateway.Unknown("timeout"));
        service.createAtPacking(shipment, 9L, "STAFF#9");
        gateway.byPartnerId.put("order-1-1", new GhtkShipmentGateway.Status("S1.A1.100", "order-1-1", 1, NOW,
            java.math.BigDecimal.valueOf(10_000), "12/12/2026", "14/12/2026"));

        service.sync("ship-1");

        assertThat(shipment.getGhtkLabel()).isEqualTo("S1.A1.100");
        assertThat(shipment.getGhtkFee()).isEqualByComparingTo("10000");
        assertThat(shipment.getGhtkEstimatedPick()).isEqualTo("12/12/2026");
        assertThat(shipment.getGhtkEstimatedDelivery()).isEqualTo("14/12/2026");
    }

    @Test
    void aRepeatedPartnerIdAdoptsTheExistingLabel() {
        gateway.creates.add(new GhtkShipmentGateway.AlreadyExists("S1.A1.100"));
        service.createAtPacking(shipment, 9L, "STAFF#9");
        assertThat(shipment.getGhtkLabel()).isEqualTo("S1.A1.100");
        assertThat(shipment.getGhtkCreationState()).isEqualTo("CREATED");
    }

    @Test
    void missingConfigurationRefusesWithoutCallingGhtk() {
        properties.setPickupTel(" ");
        assertThatThrownBy(() -> service.createAtPacking(shipment, 9L, "STAFF#9"))
            .isInstanceOf(RetailIntegrationUnavailableException.class);
        assertThat(gateway.requests).isEmpty();
        assertThat(shipment.getStatus()).isEqualTo(RetailShipmentStatus.PREPARING);
    }

    @Test
    void theSwitchOnlyDecidesNewCreations() {
        // Session 2026-12-12: retail GHTK orders have no simulated portal any more, so the packing goes to GHTK
        // even when the switch is off, and is refused there (503) without sending anything.
        properties.setEnabled(false);
        assertThat(service.handles(shipment)).isTrue();
        assertThatThrownBy(() -> service.createAtPacking(shipment, 7L, "STAFF#7"))
            .isInstanceOf(RetailIntegrationUnavailableException.class).hasMessageContaining("đang tắt");
        assertThat(gateway.requests).isEmpty();
        assertThat(shipment.getStatus()).isEqualTo(RetailShipmentStatus.PREPARING);
    }

    @Test
    void aDeliveredReportJumpsThroughThePickupAndNeverGoesBack() {
        created();
        gateway.byLabel.put("S1.A1.100", new GhtkShipmentGateway.Status("S1.A1.100", "order-1-1", 5, NOW));

        service.sync("ship-1");

        assertThat(shipment.getStatus()).isEqualTo(RetailShipmentStatus.DELIVERED);
        assertThat(shipment.getBranchOrder().getFulfilmentState()).isEqualTo("DELIVERED");
        assertThat(shipment.getHistory()).extracting(entry -> entry.getStatus() + ":" + entry.getActorLabel() + ":" + entry.getReason())
            .endsWith("HANDED_TO_CARRIER:GHTK:GHTK 5", "DELIVERED:GHTK:GHTK 5");
        int entries = shipment.getHistory().size();

        service.apply(shipment, 3, null, NOW, NOW);
        assertThat(shipment.getStatus()).isEqualTo(RetailShipmentStatus.DELIVERED);
        assertThat(shipment.getHistory()).hasSize(entries);
    }

    @Test
    void aReturnCancelsThePaidOrderWithTheGoodsOnlyRefund() {
        created();
        service.apply(shipment, 3, null, NOW, NOW);
        service.apply(shipment, 20, null, NOW, NOW);

        assertThat(shipment.getStatus()).isEqualTo(RetailShipmentStatus.RETURNING);
        assertThat(shipment.getBranchOrder().getCancellationCause()).isEqualTo("CARRIER_RETURNED");
        verify(refunds).request(eq(shipment.getBranchOrder()), eq(RetailRefundCause.CARRIER_RETURNED), eq(NOW));

        service.apply(shipment, 21, null, NOW, NOW); // "Đã trả hàng": still waiting for Staff "Đã nhận lại hàng"
        assertThat(shipment.getStatus()).isEqualTo(RetailShipmentStatus.RETURNING);
    }

    @Test
    void notesAndUnmappedCodesMoveNothing() {
        created();
        service.apply(shipment, 123, "1200", NOW, NOW);
        assertThat(shipment.getGhtkStatusCode()).isEqualTo(1);
        service.apply(shipment, 13, null, NOW, NOW);
        assertThat(shipment.getGhtkStatusCode()).isEqualTo(13);
        assertThat(shipment.getStatus()).isEqualTo(RetailShipmentStatus.READY_FOR_CARRIER);
        service.apply(shipment, 9, "130", NOW, NOW);
        assertThat(shipment.getStatus()).isEqualTo(RetailShipmentStatus.HANDED_TO_CARRIER);
        assertThat(shipment.getGhtkReasonCode()).isEqualTo("130");
        verify(refunds, never()).request(any(), any(), any());
    }

    @Test
    void aCancellationByGhtkBeforePickupStartsANewRound() {
        created();
        service.apply(shipment, -1, null, NOW, NOW);

        assertThat(shipment.getStatus()).isEqualTo(RetailShipmentStatus.PREPARING);
        assertThat(shipment.getGhtkLabel()).isNull();
        assertThat(shipment.getHistory().getLast().getAction()).isEqualTo("GHTK_CANCELLED");
        assertThat(shipment.ghtkPartnerOrderIdForRound()).isEqualTo("order-1-2");
        assertThat(shipment.getBranchOrder().getFulfilmentState()).isEqualTo("SHIPMENT_PENDING");
    }

    @Test
    void theWebhookKeepsTheReasonOnlyWhenGhtkConfirmsTheStatus() {
        created();
        when(repository.findIdByGhtkLabel("S1.A1.100")).thenReturn(Optional.of("ship-1"));
        gateway.byLabel.put("S1.A1.100", new GhtkShipmentGateway.Status("S1.A1.100", "order-1-1", 9, NOW));

        service.onWebhook("S1.A1.100", "order-1-1", 5, "999"); // the body claims "delivered"; GHTK says 9
        assertThat(shipment.getStatus()).isEqualTo(RetailShipmentStatus.HANDED_TO_CARRIER);
        assertThat(shipment.getGhtkReasonCode()).isNull();

        service.onWebhook("S1.A1.100", null, 9, "131");
        assertThat(shipment.getGhtkReasonCode()).isEqualTo("131");

        service.onWebhook("S9.UNKNOWN", null, 5, null);
        assertThat(shipment.getStatus()).isEqualTo(RetailShipmentStatus.HANDED_TO_CARRIER);
    }

    @Test
    void theJobFailsAnOrderGhtkNeverReceived() {
        gateway.creates.add(new GhtkShipmentGateway.Unknown("timeout"));
        service.createAtPacking(shipment, 9L, "STAFF#9");

        service.sync("ship-1");

        assertThat(shipment.getGhtkCreationState()).isEqualTo("FAILED");
        assertThat(shipment.getStatus()).isEqualTo(RetailShipmentStatus.PREPARING);
    }

    @Test
    void aSwitchCancelsAtGhtkAndIsRefusedOnceGhtkHasTheParcel() {
        created();
        gateway.byLabel.put("S1.A1.100", new GhtkShipmentGateway.Status("S1.A1.100", "order-1-1", 2, NOW));
        gateway.afterCancel = -1;
        service.releaseForSwitch(shipment);
        assertThat(gateway.cancelled).containsExactly("S1.A1.100");

        gateway.byLabel.put("S1.A1.100", new GhtkShipmentGateway.Status("S1.A1.100", "order-1-1", 12, NOW));
        gateway.afterCancel = 3;
        assertThatThrownBy(() -> service.releaseForSwitch(shipment)).isInstanceOf(RetailConflictException.class)
            .hasMessageContaining("GHTK đã lấy hàng");
    }

    @Test
    void aSwitchWaitsForGhtkToShowTheCancelInsteadOfSayingGhtkHasTheParcel() {
        created();
        gateway.byLabel.put("S1.A1.100", new GhtkShipmentGateway.Status("S1.A1.100", "order-1-1", 2, NOW));
        gateway.afterCancelReads.addAll(List.of(2, 2, -1));

        service.releaseForSwitch(shipment);

        assertThat(gateway.cancelled).containsExactly("S1.A1.100");
        assertThat(gateway.afterCancelReads).isEmpty();
    }

    @Test
    void aCancelGhtkHasNotShownYetAsksToTryAgainLaterAndNeverSaysGhtkHasTheParcel() {
        created();
        gateway.byLabel.put("S1.A1.100", new GhtkShipmentGateway.Status("S1.A1.100", "order-1-1", 2, NOW));
        gateway.afterCancelReads.addAll(List.of(2, 2, 12, 2));

        assertThatThrownBy(() -> service.releaseForSwitch(shipment)).isInstanceOf(RetailConflictException.class)
            .satisfies(ex -> assertThat(((RetailConflictException) ex).code()).isEqualTo("RETAIL_SWITCH_PENDING"))
            .hasMessageContaining("GHTK chưa xác nhận");
        assertThat(gateway.afterCancelReads).isEmpty();

        // A later press finds the order cancelled at GHTK and switches without cancelling again.
        gateway.byLabel.put("S1.A1.100", new GhtkShipmentGateway.Status("S1.A1.100", "order-1-1", -1, NOW));
        service.releaseForSwitch(shipment);
        assertThat(gateway.cancelled).containsExactly("S1.A1.100");
    }

    @Test
    void aSwitchWaitingForGhtkIsFinishedByGhtksCancelInsteadOfGoingBackToPreparing() {
        created();
        gateway.byLabel.put("S1.A1.100", new GhtkShipmentGateway.Status("S1.A1.100", "order-1-1", 2, NOW));
        gateway.afterCancelReads.addAll(List.of(2, 2, 2, 2));
        assertThatThrownBy(() -> service.releaseForSwitch(shipment)).isInstanceOf(RetailSwitchPendingException.class);
        assertThat(shipment.switchRequestedBy("S1.A1.100")).contains(1L);

        // Minutes later the status job reads -1: the Member's switch is finished, Staff never pack it again.
        gateway.byLabel.put("S1.A1.100", new GhtkShipmentGateway.Status("S1.A1.100", "order-1-1", -1, NOW));
        service.sync("ship-1");

        assertThat(shipment.getStatus()).isEqualTo(RetailShipmentStatus.SWITCHED_TO_PICKUP);
        assertThat(shipment.getGhtkCreationRound()).isEqualTo(1);
        assertThat(shipment.getBranchOrder().getSwitchedToPickupAt()).isNotNull();
        assertThat(shipment.getBranchOrder().getFulfilmentState()).isEqualTo("READY_FOR_PICKUP");
        assertThat(shipment.getBranchOrder().isPickupReadyConfirmed()).isTrue();
        verify(refunds).request(shipment.getBranchOrder(), RetailRefundCause.SWITCHED_TO_PICKUP, NOW);
    }

    @Test
    void aCancelTheShopNeverAskedForStillGoesBackToPreparing() {
        created();
        gateway.byLabel.put("S1.A1.100", new GhtkShipmentGateway.Status("S1.A1.100", "order-1-1", -1, NOW));

        service.sync("ship-1");

        assertThat(shipment.getStatus()).isEqualTo(RetailShipmentStatus.PREPARING);
        assertThat(shipment.getBranchOrder().getSwitchedToPickupAt()).isNull();
    }

    @Test
    void aParcelGhtkAlreadyHasIsRefusedWithoutSendingACancel() {
        created();
        gateway.byLabel.put("S1.A1.100", new GhtkShipmentGateway.Status("S1.A1.100", "order-1-1", 3, NOW));

        assertThatThrownBy(() -> service.releaseForSwitch(shipment)).isInstanceOf(RetailConflictException.class)
            .satisfies(ex -> assertThat(((RetailConflictException) ex).code()).isEqualTo("RETAIL_SWITCH_NOT_ALLOWED"));
        assertThat(gateway.cancelled).isEmpty();
    }

    @Test
    void aSwitchCancelsAnOrderGhtkShowedOnlyAfterTheJobMarkedItFailed() {
        gateway.creates.add(new GhtkShipmentGateway.Unknown("timeout"));
        service.createAtPacking(shipment, 9L, "STAFF#9");
        service.sync("ship-1");
        assertThat(shipment.getGhtkCreationState()).isEqualTo("FAILED");

        // GHTK had the order after all: the switch finds it by partner id and cancels it.
        gateway.byPartnerId.put("order-1-1", new GhtkShipmentGateway.Status("S1.A1.100", "order-1-1", 2, NOW));
        gateway.byLabel.put("S1.A1.100", new GhtkShipmentGateway.Status("S1.A1.100", "order-1-1", 2, NOW));
        gateway.afterCancel = -1;

        service.releaseForSwitch(shipment);

        assertThat(gateway.cancelled).containsExactly("S1.A1.100");
    }

    @Test
    void aSimulatedShipmentNeverCallsGhtkOnASwitch() {
        service.releaseForSwitch(shipment);
        assertThat(gateway.cancelled).isEmpty();
        assertThat(gateway.reads).isZero();
    }

    /** In-memory GHTK. */
    static final class FakeGateway implements GhtkShipmentGateway {
        final Queue<CreateOutcome> creates = new ArrayDeque<>();
        final List<CreateRequest> requests = new ArrayList<>();
        final Map<String, Status> byLabel = new HashMap<>();
        final Map<String, Status> byPartnerId = new HashMap<>();
        final List<String> cancelled = new ArrayList<>();
        Integer afterCancel;
        int reads;

        @Override public CreateOutcome create(CreateRequest request) { requests.add(request); return creates.remove(); }
        /** Statuses GHTK shows on the reads after a cancel, one per read (its status lags behind the cancel). */
        final Queue<Integer> afterCancelReads = new ArrayDeque<>();
        @Override public Optional<Status> findByLabel(String label) {
            reads++;
            if (cancelled.contains(label) && !afterCancelReads.isEmpty()) byLabel.put(label, new Status(label, null, afterCancelReads.remove(), NOW));
            return Optional.ofNullable(byLabel.get(label));
        }
        @Override public Optional<Status> findByPartnerOrderId(String id) { reads++; return Optional.ofNullable(byPartnerId.get(id)); }
        @Override public void cancel(String label) {
            cancelled.add(label);
            if (afterCancel != null) byLabel.put(label, new Status(label, null, afterCancel, NOW));
        }
    }
}
