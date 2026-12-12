package edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.service;

import edu.fpt.sep490_g22.ppswbs_backend.designreview.application.DesignReviewException;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.web.DesignReviewDtos.CustomOrderShipmentTransitionRequestDto;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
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

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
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

    @Test
    @DisplayName("staffTransitionShipment enforces branch scope for STAFF and MANAGER")
    void staffTransitionShipment_EnforcesBranchScope() {
        CustomOrderShipment shipment = CustomOrderShipment.builder()
                .id(10L)
                .customOrderId(orderId)
                .customOrderReference(orderRef)
                .carrierService("SHOP_DELIVERY")
                .pickupLocationId(2L)
                .status("PREPARING")
                .build();
        when(customOrderRepository.findByCustomOrderReference(orderRef)).thenReturn(Optional.of(testOrder));
        when(shipmentRepository.findTopByCustomOrderReferenceOrderByCreatedAtDesc(orderRef)).thenReturn(Optional.of(shipment));
        when(shipmentRepository.lockById(10L)).thenReturn(Optional.of(shipment));

        CurrentAccountActor otherBranchStaff = new CurrentAccountActor(
                11L, ActorRole.STAFF, ActorStatus.ACTIVE, true, List.of(1L));
        CurrentAccountActor otherBranchManager = new CurrentAccountActor(
                12L, ActorRole.MANAGER, ActorStatus.ACTIVE, true, List.of(1L));
        CustomOrderShipmentTransitionRequestDto req = CustomOrderShipmentTransitionRequestDto.builder()
                .action("PACKED")
                .build();

        assertThatThrownBy(() -> shipmentService.staffTransitionShipment(orderRef, otherBranchStaff, req))
                .isInstanceOf(DesignReviewException.class)
                .satisfies(ex -> assertThat(((DesignReviewException) ex).getCode()).isEqualTo("ACCESS_DENIED"));

        assertThatThrownBy(() -> shipmentService.staffTransitionShipment(orderRef, otherBranchManager, req))
                .isInstanceOf(DesignReviewException.class)
                .satisfies(ex -> assertThat(((DesignReviewException) ex).getCode()).isEqualTo("ACCESS_DENIED"));
    }

    @Test
    @DisplayName("SCHEDULE rejects same-day slot that has already ended and allows upcoming slot")
    void schedule_RejectsPassedSameDaySlot_AllowsUpcomingSlot() {
        shipmentService.setClock(Clock.fixed(Instant.parse("2026-12-13T06:00:00Z"), ZoneId.of("Asia/Ho_Chi_Minh"))); // 13:00 VN
        CustomOrderShipment shipment = CustomOrderShipment.builder()
                .id(11L)
                .customOrderId(orderId)
                .customOrderReference(orderRef)
                .carrierService("SHOP_DELIVERY")
                .deliveryWindow("ANY_TIME")
                .pickupLocationId(1L)
                .status("SCHEDULING")
                .build();
        when(customOrderRepository.findByCustomOrderReference(orderRef)).thenReturn(Optional.of(testOrder));
        when(shipmentRepository.findTopByCustomOrderReferenceOrderByCreatedAtDesc(orderRef)).thenReturn(Optional.of(shipment));
        when(shipmentRepository.lockById(11L)).thenReturn(Optional.of(shipment));

        CurrentAccountActor staff = new CurrentAccountActor(
                11L, ActorRole.STAFF, ActorStatus.ACTIVE, true, List.of(1L));

        CustomOrderShipmentTransitionRequestDto morningReq = CustomOrderShipmentTransitionRequestDto.builder()
                .action("SCHEDULE")
                .appointmentDate("2026-12-13")
                .appointmentSlot("MORNING")
                .build();
        assertThatThrownBy(() -> shipmentService.staffTransitionShipment(orderRef, staff, morningReq))
                .isInstanceOf(DesignReviewException.class)
                .satisfies(ex -> assertThat(((DesignReviewException) ex).getCode()).isEqualTo("APPOINTMENT_SLOT_PASSED"));

        when(shipmentRepository.saveAndFlush(any(CustomOrderShipment.class))).thenAnswer(inv -> inv.getArgument(0));
        when(customOrderRepository.save(any(CustomOrder.class))).thenAnswer(inv -> inv.getArgument(0));
        CustomOrderShipmentTransitionRequestDto afternoonReq = CustomOrderShipmentTransitionRequestDto.builder()
                .action("SCHEDULE")
                .appointmentDate("2026-12-13")
                .appointmentSlot("AFTERNOON")
                .build();
        CustomOrderShipment updated = shipmentService.staffTransitionShipment(orderRef, staff, afternoonReq);
        assertThat(updated.getStatus()).isEqualTo("SCHEDULED");
        assertThat(updated.getAppointmentSlot()).isEqualTo("AFTERNOON");
    }

    @Test
    @DisplayName("RESCHEDULE_SHOP enforces FE-008 enum reason and RESCHEDULE_CUSTOMER throws 409 after 2 reschedules")
    void rescheduleRules_MatchFeature008() {
        shipmentService.setClock(Clock.fixed(Instant.parse("2026-12-13T01:00:00Z"), ZoneId.of("Asia/Ho_Chi_Minh"))); // 08:00 VN
        CustomOrderShipment shipment = CustomOrderShipment.builder()
                .id(12L)
                .customOrderId(orderId)
                .customOrderReference(orderRef)
                .carrierService("SHOP_DELIVERY")
                .deliveryWindow("ANY_TIME")
                .pickupLocationId(1L)
                .status("SCHEDULED")
                .customerReschedules(2)
                .build();
        when(customOrderRepository.findByCustomOrderReference(orderRef)).thenReturn(Optional.of(testOrder));
        when(shipmentRepository.findTopByCustomOrderReferenceOrderByCreatedAtDesc(orderRef)).thenReturn(Optional.of(shipment));
        when(shipmentRepository.lockById(12L)).thenReturn(Optional.of(shipment));

        CurrentAccountActor staff = new CurrentAccountActor(
                11L, ActorRole.STAFF, ActorStatus.ACTIVE, true, List.of(1L));

        CustomOrderShipmentTransitionRequestDto thirdCustomerReschedule = CustomOrderShipmentTransitionRequestDto.builder()
                .action("RESCHEDULE_CUSTOMER")
                .appointmentDate("2026-12-14")
                .appointmentSlot("MORNING")
                .build();
        assertThatThrownBy(() -> shipmentService.staffTransitionShipment(orderRef, staff, thirdCustomerReschedule))
                .isInstanceOf(DesignReviewException.class)
                .satisfies(ex -> assertThat(((DesignReviewException) ex).getCode()).isEqualTo("CUSTOM_ORDER_RESCHEDULE_LIMIT"));

        CustomOrderShipmentTransitionRequestDto invalidShopReason = CustomOrderShipmentTransitionRequestDto.builder()
                .action("RESCHEDULE_SHOP")
                .reason("FREE_TEXT_NOT_ALLOWED")
                .appointmentDate("2026-12-14")
                .appointmentSlot("MORNING")
                .build();
        assertThatThrownBy(() -> shipmentService.staffTransitionShipment(orderRef, staff, invalidShopReason))
                .isInstanceOf(DesignReviewException.class)
                .satisfies(ex -> assertThat(((DesignReviewException) ex).getCode()).isEqualTo("INVALID_RESCHEDULE_REASON"));

        when(shipmentRepository.saveAndFlush(any(CustomOrderShipment.class))).thenAnswer(inv -> inv.getArgument(0));
        when(customOrderRepository.save(any(CustomOrder.class))).thenAnswer(inv -> inv.getArgument(0));
        CustomOrderShipmentTransitionRequestDto validShopReason = CustomOrderShipmentTransitionRequestDto.builder()
                .action("RESCHEDULE_SHOP")
                .reason("SHIPPER_UNAVAILABLE")
                .appointmentDate("2026-12-14")
                .appointmentSlot("MORNING")
                .build();
        CustomOrderShipment rescheduled = shipmentService.staffTransitionShipment(orderRef, staff, validShopReason);
        assertThat(rescheduled.getStatus()).isEqualTo("SCHEDULED");
    }
}
