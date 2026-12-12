package edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.dao.CustomOrderRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.dao.CustomOrderShipmentRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.dao.CustomOrderShipmentStatusHistoryRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.domain.CustomOrder;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.domain.CustomOrderShipment;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CustomOrderShipmentServiceTest {

    @Mock
    private CustomOrderShipmentRepository shipmentRepository;

    @Mock
    private CustomOrderRepository customOrderRepository;

    @Mock
    private CustomOrderShipmentStatusHistoryRepository historyRepository;

    private CustomOrderShipmentService shipmentService;

    private CustomOrder testOrder;
    private final String orderId = "order-uuid-101";
    private final String orderRef = "CO-AABBCCDD";
    private final Long memberId = 202L;

    @BeforeEach
    void setUp() {
        shipmentService = new CustomOrderShipmentService(
                shipmentRepository,
                customOrderRepository,
                historyRepository
        );

        testOrder = CustomOrder.builder()
                .id(orderId)
                .customOrderReference(orderRef)
                .memberAccountId(memberId)
                .shippingAddress("123 Le Loi, Da Nang")
                .status("READY_FOR_FULFILMENT")
                .productionStatus("COMPLETED")
                .fulfilmentStatus("READY_FOR_FULFILMENT")
                .createdAt(Instant.now())
                .updatedAt(Instant.now())
                .build();
    }

    @Test
    @DisplayName("createShipmentForOrder generates S-prefixed 10-digit tracking number and creates shipment")
    void createShipmentForOrder_Success_GeneratesTrackingNumberAndSaves() {
        when(shipmentRepository.findTopByCustomOrderReferenceOrderByCreatedAtDesc(orderRef)).thenReturn(Optional.empty());
        when(shipmentRepository.save(any(CustomOrderShipment.class))).thenAnswer(inv -> {
            CustomOrderShipment s = inv.getArgument(0);
            s.setId(1L);
            return s;
        });

        CustomOrderShipment result = shipmentService.createShipmentForOrder(testOrder);

        assertThat(result).isNotNull();
        assertThat(result.getTrackingNumber()).matches("^SHOP-\\d{10}$");
        assertThat(result.getCarrierService()).isEqualTo("SHOP_DELIVERY");
        assertThat(result.getStatus()).isEqualTo("PREPARING");
        assertThat(result.getShippingAddress()).isEqualTo("123 Le Loi, Da Nang");
        assertThat(result.getRecipientName()).contains(orderRef);
        verify(shipmentRepository).save(any(CustomOrderShipment.class));
    }

    @Test
    @DisplayName("createShipmentForOrder returns existing shipment if already created")
    void createShipmentForOrder_AlreadyExists_ReturnsExisting() {
        CustomOrderShipment existing = CustomOrderShipment.builder()
                .id(1L)
                .customOrderId(orderId)
                .customOrderReference(orderRef)
                .trackingNumber("S1234567890")
                .status("PREPARING")
                .build();
        when(shipmentRepository.findTopByCustomOrderReferenceOrderByCreatedAtDesc(orderRef)).thenReturn(Optional.of(existing));

        CustomOrderShipment result = shipmentService.createShipmentForOrder(testOrder);

        assertThat(result).isSameAs(existing);
        verify(shipmentRepository, never()).save(any());
    }

    @Test
    @DisplayName("createShipmentForOrder keeps readyAt null and copies shippingFeeVnd from order")
    void createShipmentForOrder_KeepsReadyAtNullAndCopiesFee() {
        testOrder.setShippingFeeVnd(35_000L);
        when(shipmentRepository.findTopByCustomOrderReferenceOrderByCreatedAtDesc(orderRef)).thenReturn(Optional.empty());
        when(shipmentRepository.save(any(CustomOrderShipment.class))).thenAnswer(inv -> {
            CustomOrderShipment s = inv.getArgument(0);
            s.setId(5L);
            return s;
        });

        CustomOrderShipment saved = shipmentService.createShipmentForOrder(testOrder);

        assertThat(saved.getReadyAt()).isNull();
        assertThat(saved.getShippingFeeVnd()).isEqualTo(35_000L);
        verify(historyRepository).save(argThat(h -> "PREPARING".equals(h.getStatus())));
    }
}
