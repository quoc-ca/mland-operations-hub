package edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.service;

import edu.fpt.sep490_g22.ppswbs_backend.common.notification.NotificationIntentPort;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.application.DesignReviewException;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.infrastructure.CustomDesignReferenceSnapshotRepository;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.infrastructure.DesignRequestImageRepository;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.infrastructure.DesignRequestRepository;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.infrastructure.HumanReviewDecisionRepository;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.web.DesignReviewDtos.CustomOrderShippingQuoteRequestDto;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.web.DesignReviewDtos.CustomOrderShipmentTransitionRequestDto;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountId;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CommuneType;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.MemberAddressSnapshot;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.dao.CustomOrderIdempotencyRecordRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.dao.CustomOrderPaymentContextRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.dao.CustomOrderQuoteRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.dao.CustomOrderRefundRequestRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.dao.CustomOrderRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.dao.CustomOrderShipmentRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.dao.CustomOrderShipmentStatusHistoryRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.dao.CustomOrderShippingQuoteRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.domain.CustomOrder;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.domain.CustomOrderQuote;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.domain.CustomOrderRefundRequest;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.domain.CustomOrderShipment;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.domain.CustomOrderShippingQuote;
import edu.fpt.sep490_g22.ppswbs_backend.common.payment.PaymentGatewayCheckoutPort;
import edu.fpt.sep490_g22.ppswbs_backend.features.paymentintegration.facade.PaymentOwnerRegistry;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.facade.RetailDeliveryZoneLookupPort;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.facade.WorkshopLocationSnapshot;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.facade.WorkshopOperationsFacade;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CustomOrderInnerCityDeliveryRedesignTest {

    @Mock private CustomOrderRepository customOrderRepository;
    @Mock private CustomOrderQuoteRepository quoteRepository;
    @Mock private CustomOrderPaymentContextRepository paymentContextRepository;
    @Mock private CustomOrderIdempotencyRecordRepository idempotencyRecordRepository;
    @Mock private CustomOrderShippingQuoteRepository shippingQuoteRepository;
    @Mock private DesignRequestRepository designRequestRepository;
    @Mock private DesignRequestImageRepository designRequestImageRepository;
    @Mock private CustomDesignReferenceSnapshotRepository snapshotRepository;
    @Mock private HumanReviewDecisionRepository humanReviewDecisionRepository;
    @Mock private PaymentOwnerRegistry paymentOwnerRegistry;
    @Mock private PaymentGatewayCheckoutPort vnpayAdapter;
    @Mock private AccountFacade accountFacade;
    @Mock private NotificationIntentPort notificationIntentPort;
    @Mock private RetailDeliveryZoneLookupPort retailDeliveryZoneLookupPort;
    @Mock private WorkshopOperationsFacade workshopOperationsFacade;
    @Mock private CustomOrderShipmentRepository shipmentRepository;
    @Mock private CustomOrderShipmentStatusHistoryRepository historyRepository;
    @Mock private CustomOrderRefundRequestRepository refundRepository;

    private CustomOrderRefundService refundService;
    private CustomOrderShipmentService shipmentService;
    private CustomOrderService orderService;

    private static final ZoneId VN = ZoneId.of("Asia/Ho_Chi_Minh");

    @BeforeEach
    void setUp() {
        refundService = new CustomOrderRefundService(refundRepository, paymentContextRepository);
        shipmentService = new CustomOrderShipmentService(shipmentRepository, customOrderRepository, historyRepository);
        shipmentService.setAccountFacade(accountFacade);
        shipmentService.setRefundService(refundService);
        shipmentService.setQuoteRepository(quoteRepository);

        orderService = new CustomOrderService(
                customOrderRepository,
                quoteRepository,
                paymentContextRepository,
                idempotencyRecordRepository,
                shippingQuoteRepository,
                designRequestRepository,
                designRequestImageRepository,
                snapshotRepository,
                humanReviewDecisionRepository,
                paymentOwnerRegistry,
                vnpayAdapter,
                accountFacade,
                shipmentService,
                notificationIntentPort
        );
        orderService.setRetailDeliveryZoneLookupPort(retailDeliveryZoneLookupPort);
        orderService.setWorkshopOperationsFacade(workshopOperationsFacade);
        orderService.setCustomOrderRefundService(refundService);
    }

    @Test
    void calculateShippingQuote_rejectsOutOfZoneForShopDelivery_andSupportsPickupZeroFee() {
        CustomOrder order = pendingOrder("CO-Z1", 100L, 5_000_000L);
        MemberAddressSnapshot farAddress = new MemberAddressSnapshot(
                20L, "Nguyen Van B", "0909000111", "79", "TP.HCM", "99999", "Xã Xa", CommuneType.WARD, "99 Xa", "VN", null, 1L);
        when(accountFacade.findShippingAddressById(new AccountId(100L), 20L)).thenReturn(Optional.of(farAddress));
        when(retailDeliveryZoneLookupPort.findFirstInnerCityLocationId("79", "99999")).thenReturn(Optional.empty());

        CustomOrderShippingQuoteRequestDto outZoneReq = CustomOrderShippingQuoteRequestDto.builder()
                .fulfilmentMethod("SHOP_DELIVERY")
                .deliveryWindow("OFFICE_HOURS")
                .addressId(20L)
                .build();

        assertThatThrownBy(() -> orderService.calculateShippingQuote(100L, "CO-Z1", outZoneReq))
                .isInstanceOf(DesignReviewException.class)
                .satisfies(ex -> assertThat(((DesignReviewException) ex).getCode()).isEqualTo("CUSTOM_DELIVERY_OUT_OF_ZONE"));

        when(workshopOperationsFacade.findLocationById(2L))
                .thenReturn(Optional.of(new WorkshopLocationSnapshot(2L, "HN-02", "Mland Cầu Giấy", true)));
        when(shippingQuoteRepository.save(any(CustomOrderShippingQuote.class))).thenAnswer(inv -> {
            CustomOrderShippingQuote q = inv.getArgument(0);
            q.setId(88L);
            return q;
        });

        CustomOrderShippingQuoteRequestDto pickupReq = CustomOrderShippingQuoteRequestDto.builder()
                .fulfilmentMethod("PICKUP")
                .pickupLocationId(2L)
                .build();
        var res = orderService.calculateShippingQuote(100L, "CO-Z1", pickupReq);
        assertThat(res.getShippingFeeVnd()).isZero();
        assertThat(res.getFulfilmentMethod()).isEqualTo("PICKUP");
        assertThat(res.getPickupLocationName()).isEqualTo("Mland Cầu Giấy");
    }

    @Test
    void pickupOrderStartsIndefiniteReadyForPickup_andPickedUpClosesOrder() {
        CustomOrder pickupOrder = CustomOrder.builder()
                .id("co-p1")
                .customOrderReference("CO-PICK1")
                .memberAccountId(100L)
                .fulfilmentMethod("PICKUP")
                .pickupLocationId(2L)
                .shippingFeeVnd(0L)
                .status("READY_FOR_FULFILMENT")
                .productionStatus("COMPLETED")
                .fulfilmentStatus("READY_FOR_FULFILMENT")
                .createdAt(Instant.now())
                .build();
        when(shipmentRepository.findTopByCustomOrderReferenceOrderByCreatedAtDesc("CO-PICK1")).thenReturn(Optional.empty());
        when(shipmentRepository.save(any())).thenAnswer(inv -> {
            CustomOrderShipment s = inv.getArgument(0);
            s.setId(12L);
            return s;
        });

        CustomOrderShipment created = shipmentService.createShipmentForOrder(pickupOrder);
        assertThat(created.getStatus()).isEqualTo("READY_FOR_PICKUP");
        assertThat(pickupOrder.getStatus()).isEqualTo("READY_FOR_PICKUP");

        CurrentAccountActor staff = new CurrentAccountActor(200L, ActorRole.STAFF, ActorStatus.ACTIVE, true, List.of(2L));
        when(shipmentRepository.findTopByCustomOrderReferenceOrderByCreatedAtDesc("CO-PICK1")).thenReturn(Optional.of(created));
        when(shipmentRepository.lockById(12L)).thenReturn(Optional.of(created));
        when(customOrderRepository.findByCustomOrderReference("CO-PICK1")).thenReturn(Optional.of(pickupOrder));
        when(shipmentRepository.saveAndFlush(any())).thenAnswer(inv -> inv.getArgument(0));

        CustomOrderShipment pickedUp = shipmentService.staffTransitionShipment(
                "CO-PICK1",
                staff,
                CustomOrderShipmentTransitionRequestDto.builder().action("PICKED_UP").build());
        assertThat(pickedUp.getStatus()).isEqualTo("PICKED_UP");
        assertThat(pickupOrder.getStatus()).isEqualTo("CLOSED");
        assertThat(pickupOrder.getFulfilmentStatus()).isEqualTo("PICKED_UP");
    }

    @Test
    void takeEnforcesStaffRoleAndPhone_scheduleEnforcesOfficeHoursWeekday_rescheduleCustomerCapsAtTwo() {
        CustomOrder order = shopOrder("CO-SH1");
        CustomOrderShipment shipment = CustomOrderShipment.builder()
                .id(15L)
                .customOrderId(order.getId())
                .customOrderReference("CO-SH1")
                .carrierService("SHOP_DELIVERY")
                .deliveryWindow("OFFICE_HOURS")
                .status("AWAITING_SHIPPER")
                .version(1)
                .build();

        when(customOrderRepository.findByCustomOrderReference("CO-SH1")).thenReturn(Optional.of(order));
        when(shipmentRepository.findTopByCustomOrderReferenceOrderByCreatedAtDesc("CO-SH1")).thenReturn(Optional.of(shipment));
        when(shipmentRepository.lockById(15L)).thenReturn(Optional.of(shipment));
        when(shipmentRepository.saveAndFlush(any())).thenAnswer(inv -> inv.getArgument(0));

        CurrentAccountActor manager = new CurrentAccountActor(301L, ActorRole.MANAGER, ActorStatus.ACTIVE, true, List.of(1L));
        assertThatThrownBy(() -> shipmentService.staffTransitionShipment(
                "CO-SH1", manager, CustomOrderShipmentTransitionRequestDto.builder().action("TAKE").build()))
                .isInstanceOf(DesignReviewException.class)
                .satisfies(ex -> assertThat(((DesignReviewException) ex).getCode()).isEqualTo("MANAGER_CANNOT_TAKE_SHIPPER"));

        CurrentAccountActor staffNoPhone = new CurrentAccountActor(201L, ActorRole.STAFF, ActorStatus.ACTIVE, true, List.of(1L));
        when(accountFacade.findAccountPhoneNumber(201L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> shipmentService.staffTransitionShipment(
                "CO-SH1", staffNoPhone, CustomOrderShipmentTransitionRequestDto.builder().action("TAKE").build()))
                .isInstanceOf(DesignReviewException.class)
                .satisfies(ex -> assertThat(((DesignReviewException) ex).getCode()).isEqualTo("SHIPPER_PHONE_REQUIRED"));

        when(accountFacade.findAccountPhoneNumber(201L)).thenReturn(Optional.of("0912345678"));
        when(accountFacade.findAccountFullName(201L)).thenReturn(Optional.of("Staff Giao Hang"));
        CustomOrderShipment taken = shipmentService.staffTransitionShipment(
                "CO-SH1", staffNoPhone, CustomOrderShipmentTransitionRequestDto.builder().action("TAKE").build());
        assertThat(taken.getStatus()).isEqualTo("SCHEDULING");
        assertThat(taken.getShipperPhone()).isEqualTo("0912345678");

        shipmentService.setClock(Clock.fixed(Instant.parse("2026-12-09T01:00:00Z"), VN)); // Wed 2026-12-09 08:00 ICT
        assertThatThrownBy(() -> shipmentService.staffTransitionShipment(
                "CO-SH1", staffNoPhone, CustomOrderShipmentTransitionRequestDto.builder()
                        .action("SCHEDULE")
                        .appointmentDate("2026-12-12") // Sat (+3d): in 3-day range, weekend rejected by OFFICE_HOURS
                        .appointmentSlot("MORNING")
                        .build()))
                .isInstanceOf(DesignReviewException.class)
                .satisfies(ex -> assertThat(((DesignReviewException) ex).getCode()).isEqualTo("APPOINTMENT_WINDOW_MISMATCH"));

        shipmentService.staffTransitionShipment("CO-SH1", staffNoPhone, CustomOrderShipmentTransitionRequestDto.builder()
                .action("SCHEDULE").appointmentDate("2026-12-10").appointmentSlot("MORNING").build());
        shipmentService.staffTransitionShipment("CO-SH1", staffNoPhone, CustomOrderShipmentTransitionRequestDto.builder()
                .action("RESCHEDULE_CUSTOMER").appointmentDate("2026-12-11").appointmentSlot("AFTERNOON").build());
        shipmentService.staffTransitionShipment("CO-SH1", staffNoPhone, CustomOrderShipmentTransitionRequestDto.builder()
                .action("RESCHEDULE_CUSTOMER").appointmentDate("2026-12-11").appointmentSlot("MORNING").build());
        assertThatThrownBy(() -> shipmentService.staffTransitionShipment("CO-SH1", staffNoPhone,
                CustomOrderShipmentTransitionRequestDto.builder()
                        .action("RESCHEDULE_CUSTOMER").appointmentDate("2026-12-11").appointmentSlot("MORNING").build()))
                .isInstanceOf(DesignReviewException.class)
                .satisfies(ex -> assertThat(((DesignReviewException) ex).getCode()).isEqualTo("CUSTOM_ORDER_RESCHEDULE_LIMIT"));
    }

    @Test
    void thirdDeliveryFailureReturnsToIndefinitePickupWithNoRefund_andRejectsLegacyInspectionOrOtherReasons() {
        CustomOrder failOrder = shopOrder("CO-F3");
        failOrder.setShippingFeeVnd(30_000L);
        CustomOrderShipment failShip = CustomOrderShipment.builder()
                .id(20L)
                .customOrderId(failOrder.getId())
                .customOrderReference("CO-F3")
                .carrierService("SHOP_DELIVERY")
                .status("OUT_FOR_DELIVERY")
                .failedAttempts(2)
                .shippingFeeVnd(30_000L)
                .build();
        CurrentAccountActor staff = new CurrentAccountActor(202L, ActorRole.STAFF, ActorStatus.ACTIVE, true, List.of(1L));
        when(customOrderRepository.findByCustomOrderReference("CO-F3")).thenReturn(Optional.of(failOrder));
        when(shipmentRepository.findTopByCustomOrderReferenceOrderByCreatedAtDesc("CO-F3")).thenReturn(Optional.of(failShip));
        when(shipmentRepository.lockById(20L)).thenReturn(Optional.of(failShip));
        when(shipmentRepository.saveAndFlush(any())).thenAnswer(inv -> inv.getArgument(0));

        // Legacy failure reasons (NO_ANSWER / CUSTOMER_ABSENT) & INSPECTION_FAILED action are rejected
        assertThatThrownBy(() -> shipmentService.staffTransitionShipment("CO-F3", staff,
                CustomOrderShipmentTransitionRequestDto.builder().action("FAIL").reason("CUSTOMER_ABSENT").build()))
                .isInstanceOf(DesignReviewException.class)
                .satisfies(ex -> assertThat(((DesignReviewException) ex).getCode()).isEqualTo("FAILURE_REASON_INVALID"));

        assertThatThrownBy(() -> shipmentService.staffTransitionShipment("CO-F3", staff,
                CustomOrderShipmentTransitionRequestDto.builder().action("INSPECTION_FAILED").note("Móp nhẫn").build()))
                .isInstanceOf(DesignReviewException.class)
                .satisfies(ex -> assertThat(((DesignReviewException) ex).getCode()).isEqualTo("SHIPMENT_ACTION_INVALID"));

        // Only DELIVERY_FAILED is accepted -> 3rd failure moves to RETURNING -> RECEIVED_BACK -> READY_FOR_PICKUP indefinite (no refund)
        shipmentService.staffTransitionShipment("CO-F3", staff,
                CustomOrderShipmentTransitionRequestDto.builder().action("FAIL").reason("DELIVERY_FAILED").build());
        assertThat(failShip.getStatus()).isEqualTo("RETURNING");
        assertThat(failShip.getFailedAttempts()).isEqualTo(3);

        shipmentService.staffTransitionShipment("CO-F3", staff,
                CustomOrderShipmentTransitionRequestDto.builder().action("RECEIVED_BACK").build());
        assertThat(failShip.getStatus()).isEqualTo("READY_FOR_PICKUP");
        assertThat(failOrder.getFulfilmentMethod()).isEqualTo("PICKUP");
        assertThat(failOrder.getStatus()).isEqualTo("READY_FOR_PICKUP");
        verify(refundRepository, never()).save(any());
    }

    @Test
    void departBlockedBeforeAppointment_andSameDayDeliveredSucceedsWithoutInspectionOrProxy() {
        CustomOrder order = shopOrder("CO-NOW1");
        CustomOrderShipment ship = CustomOrderShipment.builder()
                .id(25L)
                .customOrderId(order.getId())
                .customOrderReference("CO-NOW1")
                .carrierService("SHOP_DELIVERY")
                .deliveryWindow("ANY_TIME")
                .status("SCHEDULING")
                .build();
        CurrentAccountActor staff = new CurrentAccountActor(202L, ActorRole.STAFF, ActorStatus.ACTIVE, true, List.of(1L));
        when(customOrderRepository.findByCustomOrderReference("CO-NOW1")).thenReturn(Optional.of(order));
        when(shipmentRepository.findTopByCustomOrderReferenceOrderByCreatedAtDesc("CO-NOW1")).thenReturn(Optional.of(ship));
        when(shipmentRepository.lockById(25L)).thenReturn(Optional.of(ship));
        when(shipmentRepository.saveAndFlush(any())).thenAnswer(inv -> inv.getArgument(0));

        // 07:30 VN on 2026-12-22: schedule same-day AFTERNOON (12:00-17:00)
        shipmentService.setClock(Clock.fixed(Instant.parse("2026-12-22T00:30:00Z"), VN));
        shipmentService.staffTransitionShipment("CO-NOW1", staff,
                CustomOrderShipmentTransitionRequestDto.builder()
                        .action("SCHEDULE")
                        .appointmentDate("2026-12-22")
                        .appointmentSlot("AFTERNOON")
                        .build());
        assertThat(ship.getStatus()).isEqualTo("SCHEDULED");

        // Departing at 07:30 (before 12:00 AFTERNOON slot) is blocked
        assertThatThrownBy(() -> shipmentService.staffTransitionShipment("CO-NOW1", staff,
                CustomOrderShipmentTransitionRequestDto.builder().action("DEPART").build()))
                .isInstanceOf(DesignReviewException.class)
                .satisfies(ex -> assertThat(((DesignReviewException) ex).getCode()).isEqualTo("DELIVERY_BEFORE_APPOINTMENT"));

        // At 12:05 VN, DEPART and direct DELIVERED (no inspectionPassed/signed/receiverName/orderCode) succeed
        shipmentService.setClock(Clock.fixed(Instant.parse("2026-12-22T05:05:00Z"), VN));
        shipmentService.staffTransitionShipment("CO-NOW1", staff,
                CustomOrderShipmentTransitionRequestDto.builder().action("DEPART").build());
        assertThat(ship.getStatus()).isEqualTo("OUT_FOR_DELIVERY");

        shipmentService.staffTransitionShipment("CO-NOW1", staff,
                CustomOrderShipmentTransitionRequestDto.builder().action("DELIVERED").build());
        assertThat(ship.getStatus()).isEqualTo("DELIVERED");
        assertThat(order.getStatus()).isEqualTo("CLOSED");
        assertThat(order.getFulfilmentStatus()).isEqualTo("DELIVERED");
    }

    @Test
    void switchToPickupBeforeAttempt1Creates30kShippingRefund_andManagerConfirmsRefundTx() {
        CustomOrder order = shopOrder("CO-SW1");
        order.setShippingFeeVnd(30_000L);
        CustomOrderShipment ship = CustomOrderShipment.builder()
                .id(30L)
                .customOrderId(order.getId())
                .customOrderReference("CO-SW1")
                .carrierService("SHOP_DELIVERY")
                .status("SCHEDULED")
                .failedAttempts(0)
                .build();

        when(customOrderRepository.findById("CO-SW1")).thenReturn(Optional.of(order));
        when(shipmentRepository.findTopByCustomOrderReferenceOrderByCreatedAtDesc("CO-SW1")).thenReturn(Optional.of(ship));
        when(shipmentRepository.lockById(30L)).thenReturn(Optional.of(ship));
        when(shipmentRepository.saveAndFlush(any())).thenAnswer(inv -> inv.getArgument(0));
        when(refundRepository.findByCustomOrderIdAndCause(order.getId(), "SWITCHED_TO_PICKUP")).thenReturn(Optional.empty());
        when(refundRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        orderService.switchToPickup(100L, "CO-SW1");
        assertThat(order.getFulfilmentMethod()).isEqualTo("PICKUP");
        assertThat(order.getStatus()).isEqualTo("READY_FOR_PICKUP");

        ArgumentCaptor<CustomOrderRefundRequest> cap = ArgumentCaptor.forClass(CustomOrderRefundRequest.class);
        verify(refundRepository).save(cap.capture());
        CustomOrderRefundRequest created = cap.getValue();
        assertThat(created.getRefundAmountVnd()).isEqualTo(30_000L);
        assertThat(created.getStatus()).isEqualTo("PENDING");

        CurrentAccountActor manager = new CurrentAccountActor(300L, ActorRole.MANAGER, ActorStatus.ACTIVE, true, List.of(1L));
        when(refundRepository.lockByIdOrReference(null, created.getRefundReference())).thenReturn(Optional.of(created));
        var confirmed = refundService.confirmRefunded(manager, created.getRefundReference(), "VNP-REF-999");
        assertThat(confirmed.getStatus()).isEqualTo("REFUNDED");
        assertThat(confirmed.getRefundTxCode()).isEqualTo("VNP-REF-999");
    }

    private CustomOrder pendingOrder(String ref, Long memberId, long amount) {
        CustomOrder o = CustomOrder.builder()
                .id("id-" + ref)
                .customOrderReference(ref)
                .memberAccountId(memberId)
                .status("FULL_PAYMENT_PENDING")
                .createdAt(Instant.now())
                .build();
        when(customOrderRepository.findById(ref)).thenReturn(Optional.of(o));
        when(quoteRepository.findTopByCustomOrderIdOrderByQuoteGenerationDesc(o.getId())).thenReturn(Optional.of(
                CustomOrderQuote.builder()
                        .id("q-" + ref)
                        .totalAmount(amount)
                        .status("QUOTE_READY")
                        .approvedByManager(true)
                        .expiresAt(Instant.now().plus(2, ChronoUnit.DAYS))
                        .build()));
        return o;
    }

    private CustomOrder shopOrder(String ref) {
        return CustomOrder.builder()
                .id("id-" + ref)
                .customOrderReference(ref)
                .memberAccountId(100L)
                .pickupLocationId(1L)
                .fulfilmentMethod("SHOP_DELIVERY")
                .status("READY_FOR_FULFILMENT")
                .productionStatus("COMPLETED")
                .fulfilmentStatus("READY_FOR_FULFILMENT")
                .createdAt(Instant.now())
                .build();
    }
}
