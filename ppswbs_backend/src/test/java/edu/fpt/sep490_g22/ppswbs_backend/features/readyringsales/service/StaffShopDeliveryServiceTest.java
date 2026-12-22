package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.StaffContactFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.RetailRefundRequestRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.RetailShipmentRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto.StaffRetailShipmentSummary.TransitionRequest;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.GroupedCheckout;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailDeliverySlot;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.PaymentState;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailOrder;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailRefundCause;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailRefundRequest;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailShipment;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailShipmentStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailShipmentStatusHistory;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Session 2026-12-09 Slice B (T099): the Staff steps of a shop delivery, FR-08-059 to FR-08-064 and FR-08-076. */
class StaffShopDeliveryServiceTest {
    /** Thursday 2026-12-10, 9:00 in Vietnam. */
    private static final Clock NINE_AM = Clock.fixed(Instant.parse("2026-12-10T02:00:00Z"), ZoneOffset.UTC);
    private static final LocalDate TODAY = LocalDate.of(2026, 12, 10);
    private static final String ORDER_ID = "order-shop-1";

    private final RetailShipmentRepository repository = mock(RetailShipmentRepository.class);
    private final StaffContactFacade contacts = mock(StaffContactFacade.class);
    private final RetailRefundRequestRepository refundRows = mock(RetailRefundRequestRepository.class);
    private final RetailRefundService refunds = new RetailRefundService(refundRows, contacts, NINE_AM);
    private final RetailStockReturnService stockReturns = mock(RetailStockReturnService.class);
    private final RetailProofPhotoService proofs = mock(RetailProofPhotoService.class);
    private static final UUID PHOTO_1 = UUID.fromString("00000000-0000-0000-0000-000000000001");
    private static final UUID PHOTO_2 = UUID.fromString("00000000-0000-0000-0000-000000000002");
    private static final UUID PHOTO_3 = UUID.fromString("00000000-0000-0000-0000-000000000003");
    private static final UUID PHOTO_4 = UUID.fromString("00000000-0000-0000-0000-000000000004");
    private StaffShopDeliveryService service;
    private RetailShipment shipment;
    private RetailOrder order;
    private GroupedCheckout checkout;

    private static CurrentAccountActor staff(long id) {
        return new CurrentAccountActor(id, ActorRole.STAFF, ActorStatus.ACTIVE, true, List.of(5L));
    }

    private static CurrentAccountActor manager(long id) {
        return new CurrentAccountActor(id, ActorRole.MANAGER, ActorStatus.ACTIVE, true, List.of(5L));
    }

    @BeforeEach
    void setUp() {
        service = new StaffShopDeliveryService(repository, contacts, refunds, stockReturns, null, proofs, NINE_AM);
        when(refundRows.save(any(RetailRefundRequest.class))).thenAnswer(call -> call.getArgument(0));
        shipment = shopShipment("ANY_TIME");
        when(repository.lockById("ship-1")).thenReturn(Optional.of(shipment));
        when(contacts.findContact(21L)).thenReturn(Optional.of(new StaffContactFacade.StaffContact(21L, "Trần Văn Giao", "0912345678")));
        when(contacts.findContact(22L)).thenReturn(Optional.of(new StaffContactFacade.StaffContact(22L, "Lê Thị B", "0987654321")));
        when(contacts.findContact(23L)).thenReturn(Optional.of(new StaffContactFacade.StaffContact(23L, "Không Số", null)));
    }

    private RetailShipment shopShipment(String window) {
        checkout = new GroupedCheckout(1L, "key", 0, BigDecimal.valueOf(2_030_000), BigDecimal.ZERO, BigDecimal.ZERO);
        order = new RetailOrder(checkout, 5L, "SHOP_DELIVERY", BigDecimal.valueOf(2_000_000), BigDecimal.valueOf(30_000),
            BigDecimal.ZERO); // discount
        ReflectionTestUtils.setField(order, "id", ORDER_ID);
        order.useDeliveryWindow(window);
        order.markPaid(); // A shop delivery is paid by VNPay before it is packed.
        return new RetailShipment(checkout, order, "S0000000001", "Nguyễn Văn A", "0901234567", "12 Lý Thường Kiệt",
            "Thành phố Hà Nội", null, "Phường Cửa Nam");
    }

    private void act(CurrentAccountActor actor, TransitionRequest body) {
        service.act(actor, "ship-1", body);
    }

    private static TransitionRequest step(String action) {
        return new TransitionRequest(null, 0, null, action, null, null, null, null, null, null, null);
    }

    private static TransitionRequest appointment(String action, LocalDate date, String slot, String reason) {
        return new TransitionRequest(null, 0, null, action, date, slot, reason, null, null, null, null);
    }

    private static TransitionRequest fail(String reason) {
        return new TransitionRequest(null, 0, "ghi chú", "FAIL", null, null, reason, null, null, null, null);
    }

    private static TransitionRequest delivered(Boolean inspected, Boolean byRecipient, String receiver, String code) {
        return new TransitionRequest(null, 0, null, "DELIVERED", null, null, null, inspected, byRecipient, receiver, code,
            List.of(PHOTO_1));
    }

    /** PREPARING → AWAITING_SHIPPER → SCHEDULING (taken by Staff 21) → SCHEDULED this morning, so the Staff may depart at 9:00. */
    private void scheduled() {
        act(manager(9L), step("PACKED"));
        act(staff(21L), step("TAKE"));
        act(staff(21L), appointment("SCHEDULE", TODAY, "MORNING", null));
    }

    private static String code(Throwable error) {
        return ((RetailConflictException) error).code();
    }

    @Test
    void packingThenTakingSnapshotsTheShipperOnceAndTheOrderFollows() {
        act(manager(9L), step("PACKED"));
        assertThat(shipment.getStatus()).isEqualTo(RetailShipmentStatus.AWAITING_SHIPPER);
        assertThat(order.getFulfilmentState()).isEqualTo("AWAITING_SHIPPER");

        act(staff(21L), step("TAKE"));
        assertThat(shipment.getStatus()).isEqualTo(RetailShipmentStatus.SCHEDULING);
        assertThat(shipment.getShipperAccountId()).isEqualTo(21L);
        assertThat(shipment.getShipperName()).isEqualTo("Trần Văn Giao");
        assertThat(shipment.getShipperPhone()).isEqualTo("0912345678");
        assertThat(StaffRetailShipmentService.shopDelivery(shipment, 21L).takenByMe()).isTrue();
        assertThat(StaffRetailShipmentService.shopDelivery(shipment, 22L).takenByMe()).isFalse();

        // Taken once: a second "Nhận giao" (another Staff) is refused and the snapshot does not change.
        assertThatThrownBy(() -> act(staff(22L), step("TAKE"))).isInstanceOf(RetailConflictException.class);
        assertThat(shipment.getShipperName()).isEqualTo("Trần Văn Giao");
    }

    @Test
    void aManagerNeverDeliversAndAStaffWithoutPhoneCannotTake() {
        act(manager(9L), step("PACKED"));
        assertThatThrownBy(() -> act(manager(9L), step("TAKE"))).isInstanceOf(RetailAccessDeniedException.class);
        assertThatThrownBy(() -> act(staff(23L), step("TAKE")))
            .satisfies(error -> assertThat(code(error)).isEqualTo("RETAIL_SHIPPER_PHONE_REQUIRED"));
        assertThat(shipment.getStatus()).isEqualTo(RetailShipmentStatus.AWAITING_SHIPPER);
        assertThat(shipment.getShipperAccountId()).isNull();
    }

    @Test
    void appointmentDateRunsFromTodayToThreeDaysAhead() {
        act(manager(9L), step("PACKED"));
        act(staff(21L), step("TAKE"));
        assertThatThrownBy(() -> act(staff(21L), appointment("SCHEDULE", TODAY.minusDays(1), "MORNING", null)))
            .satisfies(error -> assertThat(code(error)).isEqualTo("RETAIL_APPOINTMENT_DATE"));
        assertThatThrownBy(() -> act(staff(21L), appointment("SCHEDULE", TODAY.plusDays(4), "MORNING", null)))
            .satisfies(error -> assertThat(code(error)).isEqualTo("RETAIL_APPOINTMENT_DATE"));
        assertThatThrownBy(() -> act(staff(21L), appointment("SCHEDULE", TODAY, null, null)))
            .satisfies(error -> assertThat(code(error)).isEqualTo("RETAIL_APPOINTMENT_REQUIRED"));

        // Any Staff of the branch may record the appointment; the actual actor is stored.
        act(staff(22L), appointment("SCHEDULE", TODAY.plusDays(3), "EVENING", null));
        assertThat(shipment.getStatus()).isEqualTo(RetailShipmentStatus.SCHEDULED);
        assertThat(shipment.getAppointmentDate()).isEqualTo(TODAY.plusDays(3));
        assertThat(shipment.getAppointmentSlot()).isEqualTo(RetailDeliverySlot.EVENING);
        RetailShipmentStatusHistory last = shipment.getHistory().get(shipment.getHistory().size() - 1);
        assertThat(last.getActorId()).isEqualTo(22L);
        assertThat(last.getAction()).isEqualTo("SCHEDULE");
        assertThat(last.getPreviousStatus()).isEqualTo(RetailShipmentStatus.SCHEDULING);
        assertThat(last.getAppointmentSlot()).isEqualTo(RetailDeliverySlot.EVENING);
    }

    @Test
    void officeHoursAllowOnlyWeekdayMorningOrAfternoonAndAPassedSlotIsRefused() {
        shipment = shopShipment("OFFICE_HOURS");
        when(repository.lockById("ship-1")).thenReturn(Optional.of(shipment));
        act(manager(9L), step("PACKED"));
        act(staff(21L), step("TAKE"));
        assertThatThrownBy(() -> act(staff(21L), appointment("SCHEDULE", TODAY.plusDays(1), "EVENING", null)))
            .satisfies(error -> assertThat(code(error)).isEqualTo("RETAIL_APPOINTMENT_OUTSIDE_WINDOW"));
        // 2026-12-12 is a Saturday.
        assertThatThrownBy(() -> act(staff(21L), appointment("SCHEDULE", LocalDate.of(2026, 12, 12), "MORNING", null)))
            .satisfies(error -> assertThat(code(error)).isEqualTo("RETAIL_APPOINTMENT_OUTSIDE_WINDOW"));

        service = new StaffShopDeliveryService(repository, contacts, refunds, stockReturns,
            Clock.fixed(Instant.parse("2026-12-10T06:00:00Z"), ZoneOffset.UTC)); // 13:00 in Vietnam
        assertThatThrownBy(() -> act(staff(21L), appointment("SCHEDULE", TODAY, "MORNING", null)))
            .satisfies(error -> assertThat(code(error)).isEqualTo("RETAIL_APPOINTMENT_PASSED"));
        act(staff(21L), appointment("SCHEDULE", TODAY, "AFTERNOON", null));
        assertThat(shipment.getStatus()).isEqualTo(RetailShipmentStatus.SCHEDULED);
    }

    @Test
    void twoCustomerReschedulesAreAllowedAndTheThirdRequestIsACountedFailure() {
        scheduled();
        act(staff(21L), appointment("RESCHEDULE_CUSTOMER", TODAY.plusDays(2), "MORNING", null));
        act(staff(21L), appointment("RESCHEDULE_CUSTOMER", TODAY.plusDays(3), "MORNING", null));
        assertThat(shipment.getCustomerReschedules()).isEqualTo(2);
        assertThat(shipment.getStatus()).isEqualTo(RetailShipmentStatus.SCHEDULED);

        assertThatThrownBy(() -> act(staff(21L), appointment("RESCHEDULE_CUSTOMER", TODAY.plusDays(3), "AFTERNOON", null)))
            .satisfies(error -> assertThat(code(error)).isEqualTo("RETAIL_RESCHEDULE_LIMIT"));
        act(staff(21L), fail("CUSTOMER_RESCHEDULED_TOO_OFTEN"));
        assertThat(shipment.getStatus()).isEqualTo(RetailShipmentStatus.SCHEDULING);
        assertThat(shipment.getFailedAttempts()).isEqualTo(1);
        assertThat(shipment.getAppointmentDate()).isNull();
        RetailShipmentStatusHistory last = shipment.getHistory().get(shipment.getHistory().size() - 1);
        assertThat(last.getReason()).isEqualTo("CUSTOMER_RESCHEDULED_TOO_OFTEN");
        assertThat(last.getAttemptNumber()).isEqualTo(1);
        assertThat(last.getNote()).isEqualTo("ghi chú");
    }

    @Test
    void aShopChangeKeepsItsReasonAndIsNeverCounted() {
        scheduled();
        assertThatThrownBy(() -> act(staff(21L), appointment("RESCHEDULE_SHOP", TODAY.plusDays(2), "MORNING", null)))
            .satisfies(error -> assertThat(code(error)).isEqualTo("RETAIL_REASON_REQUIRED"));
        act(staff(21L), appointment("RESCHEDULE_SHOP", TODAY.plusDays(2), "MORNING", "SHIPPER_UNAVAILABLE"));
        assertThat(shipment.getCustomerReschedules()).isZero();
        assertThat(shipment.getFailedAttempts()).isZero();
        assertThat(shipment.getAppointmentDate()).isEqualTo(TODAY.plusDays(2));
        assertThat(shipment.getHistory().get(shipment.getHistory().size() - 1).getReason()).isEqualTo("SHIPPER_UNAVAILABLE");
    }

    @Test
    void failureReasonsFollowTheStateAndTheThirdFailureReturnsTheGoods() {
        scheduled();
        // On arrival or after departure only.
        assertThatThrownBy(() -> act(staff(21L), fail("CUSTOMER_ABSENT"))).isInstanceOf(RetailConflictException.class);
        assertThatThrownBy(() -> act(staff(21L), fail("WHATEVER")))
            .satisfies(error -> assertThat(code(error)).isEqualTo("RETAIL_REASON_REQUIRED"));

        act(staff(21L), step("DEPART"));
        assertThat(shipment.getStatus()).isEqualTo(RetailShipmentStatus.OUT_FOR_DELIVERY);
        assertThat(order.getFulfilmentState()).isEqualTo("OUT_FOR_DELIVERY");
        assertThat(shipment.getHistory().get(shipment.getHistory().size() - 1).getAttemptNumber()).isEqualTo(1);
        act(staff(21L), fail("CUSTOMER_ABSENT"));
        assertThat(shipment.getStatus()).isEqualTo(RetailShipmentStatus.SCHEDULING);

        // NO_ANSWER is allowed while scheduling.
        act(staff(21L), fail("NO_ANSWER"));
        assertThat(shipment.getFailedAttempts()).isEqualTo(2);
        assertThat(shipment.getStatus()).isEqualTo(RetailShipmentStatus.SCHEDULING);

        act(staff(22L), appointment("SCHEDULE", TODAY, "MORNING", null));
        act(staff(22L), step("DEPART"));
        assertThat(shipment.getHistory().get(shipment.getHistory().size() - 1).getAttemptNumber()).isEqualTo(3);
        // FR-08-088 (amended 2026-12-20): the third failure sends the goods back, so it needs a photo.
        act(staff(22L), withPhotos("FAIL", "CUSTOMER_POSTPONED", List.of(PHOTO_1)));
        assertThat(shipment.getFailedAttempts()).isEqualTo(3);
        assertThat(shipment.getStatus()).isEqualTo(RetailShipmentStatus.RETURNING);
        assertThat(order.getFulfilmentState()).isEqualTo("RETURNING");
        // T103 (FR-08-067): the order is cancelled, stays PAID, and the goods paid are to be refunded.
        assertThat(order.getPaymentState()).isEqualTo(PaymentState.PAID);
        assertThat(order.getCancellationCause()).isEqualTo("DELIVERY_FAILED");
        assertThat(order.getCancelledAt()).isEqualTo(NINE_AM.instant());
        assertThat(savedRefund().getAmount()).isEqualByComparingTo("2000000");
        assertThat(savedRefund().getCause()).isEqualTo(RetailRefundCause.DELIVERY_FAILED);
        // No fourth attempt.
        assertThatThrownBy(() -> act(staff(22L), appointment("SCHEDULE", TODAY.plusDays(1), "MORNING", null)))
            .isInstanceOf(RetailConflictException.class);
    }

    /** FR-08-063 (Thinh, 2026-12-22): no departure or delivery before the appointment date and the start of its slot. */
    @Test
    void theStaffCannotDepartOrDeliverBeforeTheAppointment() {
        act(manager(9L), step("PACKED"));
        act(staff(21L), step("TAKE"));
        act(staff(21L), appointment("SCHEDULE", TODAY.plusDays(2), "EVENING", null));
        assertThatThrownBy(() -> act(staff(21L), step("DEPART")))
            .satisfies(error -> assertThat(code(error)).isEqualTo("RETAIL_BEFORE_APPOINTMENT"))
            .hasMessageContaining("12/12/2026");
        assertThat(shipment.getStatus()).isEqualTo(RetailShipmentStatus.SCHEDULED);

        // The customer wants it today: a customer reschedule first, then 9:00 is still before the afternoon slot.
        act(staff(21L), appointment("RESCHEDULE_CUSTOMER", TODAY, "AFTERNOON", null));
        assertThatThrownBy(() -> act(staff(21L), step("DEPART")))
            .satisfies(error -> assertThat(code(error)).isEqualTo("RETAIL_BEFORE_APPOINTMENT"))
            .hasMessageContaining("12:00");

        // 12:00 in Vietnam: the slot has started.
        service = new StaffShopDeliveryService(repository, contacts, refunds, stockReturns, null, proofs,
            Clock.fixed(Instant.parse("2026-12-10T05:00:00Z"), ZoneOffset.UTC));
        act(staff(21L), step("DEPART"));
        act(staff(21L), delivered(true, true, null, null));
        assertThat(shipment.getStatus()).isEqualTo(RetailShipmentStatus.DELIVERED);
    }

    @Test
    void aMissedAppointmentCanStillBeDelivered() {
        scheduled();
        // The next day: the morning appointment of 2026-12-10 was missed, the Staff may still go.
        service = new StaffShopDeliveryService(repository, contacts, refunds, stockReturns, null, proofs,
            Clock.fixed(Instant.parse("2026-12-11T01:00:00Z"), ZoneOffset.UTC)); // 8:00 on 2026-12-11
        act(staff(21L), step("DEPART"));
        assertThat(shipment.getStatus()).isEqualTo(RetailShipmentStatus.OUT_FOR_DELIVERY);
    }

    @Test
    void successNeedsTheJointInspectionAndAReceiverOtherThanTheRecipientGivesTheOrderCode() {
        scheduled();
        act(staff(21L), step("DEPART"));
        assertThatThrownBy(() -> act(staff(21L), delivered(false, true, null, null)))
            .satisfies(error -> assertThat(code(error)).isEqualTo("RETAIL_INSPECTION_REQUIRED"));
        assertThatThrownBy(() -> act(staff(21L), delivered(true, null, null, null)))
            .satisfies(error -> assertThat(code(error)).isEqualTo("RETAIL_RECEIVER_REQUIRED"));
        assertThatThrownBy(() -> act(staff(21L), delivered(true, false, "  ", null)))
            .satisfies(error -> assertThat(code(error)).isEqualTo("RETAIL_RECEIVER_REQUIRED"));
        assertThatThrownBy(() -> act(staff(21L), delivered(true, false, "Chị Hoa", "SAI-MA")))
            .satisfies(error -> assertThat(code(error)).isEqualTo("RETAIL_ORDER_CODE_MISMATCH"));
        assertThat(shipment.getStatus()).isEqualTo(RetailShipmentStatus.OUT_FOR_DELIVERY);

        String orderCode = RetailOrderCodes.of(ORDER_ID, checkout.getCreatedAt());
        act(staff(22L), delivered(true, false, "Chị Hoa", " " + orderCode.toLowerCase() + " "));
        assertThat(shipment.getStatus()).isEqualTo(RetailShipmentStatus.DELIVERED);
        assertThat(shipment.getReceiverName()).isEqualTo("Chị Hoa");
        assertThat(order.getFulfilmentState()).isEqualTo("DELIVERED");
        assertThat(order.getCompletedAt()).isNotNull();
        assertThat(shipment.getHistory().get(shipment.getHistory().size() - 1).getActorId()).isEqualTo(22L);
        // Terminal: nothing more.
        assertThatThrownBy(() -> act(staff(22L), fail("NO_ANSWER"))).isInstanceOf(RetailConflictException.class);
    }

    @Test
    void theRecipientReceivingNeedsNoCode() {
        scheduled();
        act(staff(21L), step("DEPART"));
        act(staff(21L), delivered(true, true, null, null));
        assertThat(shipment.getStatus()).isEqualTo(RetailShipmentStatus.DELIVERED);
        assertThat(shipment.getReceiverName()).isNull();
    }

    @Test
    void aStaleVersionAnotherBranchOrASkippedStepHasNoEffect() {
        assertThatThrownBy(() -> service.act(staff(21L), "ship-1",
            new TransitionRequest(null, 5, null, "PACKED", null, null, null, null, null, null, null)))
            .satisfies(error -> assertThat(code(error)).isEqualTo("RETAIL_SHIPMENT_STALE"));
        var otherBranch = new CurrentAccountActor(21L, ActorRole.STAFF, ActorStatus.ACTIVE, true, List.of(7L));
        assertThatThrownBy(() -> act(otherBranch, step("PACKED"))).isInstanceOf(RetailAccessDeniedException.class);
        assertThatThrownBy(() -> act(staff(21L), step("TAKE"))).isInstanceOf(RetailConflictException.class);
        assertThatThrownBy(() -> act(staff(21L), step("DEPART"))).isInstanceOf(RetailConflictException.class);
        assertThatThrownBy(() -> act(staff(21L), step("FLY"))).isInstanceOf(RetailConflictException.class);
        assertThat(shipment.getStatus()).isEqualTo(RetailShipmentStatus.PREPARING);
        assertThat(shipment.getHistory()).isEmpty();
    }

    @Test
    void aGhtkShipmentIsOnlyPackedHereAndKeepsItsMoves() {
        var ghtkCheckout = new GroupedCheckout(1L, "key", 0, BigDecimal.valueOf(200), BigDecimal.ZERO, BigDecimal.ZERO);
        var ghtkOrder = new RetailOrder(ghtkCheckout, 5L, "GHTK", BigDecimal.valueOf(200), BigDecimal.ZERO, BigDecimal.ZERO);
        var ghtk = new RetailShipment(ghtkCheckout, ghtkOrder, "S0000000002", "A", "0900", "x", "Hà Nội", null, "Cửa Nam");
        when(repository.lockById("ship-1")).thenReturn(Optional.of(ghtk));
        assertThatThrownBy(() -> act(staff(21L), step("TAKE"))).isInstanceOf(RetailConflictException.class);
        // Session 2026-12-12: without GHTK the packing is refused instead of moving to a simulated partner step.
        assertThatThrownBy(() -> act(staff(21L), step("PACKED"))).isInstanceOf(RetailIntegrationUnavailableException.class);
        assertThat(ghtk.getStatus()).isEqualTo(RetailShipmentStatus.PREPARING);
        var gateway = mock(GhtkShipmentService.class);
        service = new StaffShopDeliveryService(repository, contacts, refunds, stockReturns, gateway, NINE_AM);
        act(staff(21L), step("PACKED"));
        verify(gateway).createAtPacking(ghtk, 21L, "STAFF#21");
        assertThat(StaffRetailShipmentService.shopDelivery(ghtk, 21L)).isNull();

        // The GHTK path and the stored order of the first five states are unchanged.
        assertThat(RetailShipmentStatus.values()).startsWith(RetailShipmentStatus.PREPARING, RetailShipmentStatus.READY_FOR_CARRIER,
            RetailShipmentStatus.HANDED_TO_CARRIER, RetailShipmentStatus.IN_TRANSIT, RetailShipmentStatus.DELIVERED);
        assertThat(RetailShipmentStatus.PREPARING.canAdvanceTo(RetailShipmentStatus.AWAITING_SHIPPER)).isFalse();
        assertThat(RetailShipmentStatus.PREPARING.canAdvanceTo("SHOP_DELIVERY", RetailShipmentStatus.READY_FOR_CARRIER)).isFalse();
        assertThat(RetailShipmentStatus.RETURNED.isTerminal()).isTrue();
        assertThat(RetailShipmentStatus.SWITCHED_TO_PICKUP.isTerminal()).isTrue();
    }

    private RetailRefundRequest savedRefund() {
        ArgumentCaptor<RetailRefundRequest> saved = ArgumentCaptor.forClass(RetailRefundRequest.class);
        verify(refundRows).save(saved.capture());
        return saved.getValue();
    }

    private static TransitionRequest inspection(String reason) {
        return new TransitionRequest(null, 0, "ghi chú", "INSPECTION_FAILED", null, null, reason, null, null, null, null,
            List.of(PHOTO_1, PHOTO_2));
    }

    // T103 (FR-08-065, Session 2026-12-10): "Đồng kiểm không đạt" with its reason, the shop's fault.
    @Test
    void failedInspectionReturnsTheGoodsCancelsTheOrderAndRefundsTheFullPayable() {
        scheduled();
        assertThatThrownBy(() -> act(staff(21L), inspection("WRONG_SIZE")))
            .satisfies(error -> assertThat(code(error)).isEqualTo("RETAIL_SHIPMENT_STEP_REFUSED"));
        act(staff(21L), step("DEPART"));
        assertThatThrownBy(() -> act(staff(21L), inspection("CUSTOMER_CHANGED_MIND")))
            .satisfies(error -> assertThat(code(error)).isEqualTo("RETAIL_REASON_REQUIRED"));
        assertThatThrownBy(() -> act(manager(9L), inspection("WRONG_SIZE"))).isInstanceOf(RetailAccessDeniedException.class);
        verify(refundRows, never()).save(any());

        act(staff(22L), inspection("wrong_size"));

        assertThat(shipment.getStatus()).isEqualTo(RetailShipmentStatus.RETURNING);
        assertThat(shipment.getFailedAttempts()).isZero();
        assertThat(shipment.getAppointmentDate()).isNull();
        RetailShipmentStatusHistory last = shipment.getHistory().get(shipment.getHistory().size() - 1);
        assertThat(last.getAction()).isEqualTo("INSPECTION_FAILED");
        assertThat(last.getReason()).isEqualTo("WRONG_SIZE");
        assertThat(last.getAttemptNumber()).isEqualTo(1);
        assertThat(last.getActorId()).isEqualTo(22L);
        assertThat(order.getFulfilmentState()).isEqualTo("RETURNING");
        assertThat(order.getCancellationCause()).isEqualTo("INSPECTION_FAILED");
        assertThat(order.getPaymentState()).isEqualTo(PaymentState.PAID);
        assertThat(savedRefund().getAmount()).isEqualByComparingTo("2030000");
        // Nothing more can happen on the way back but "Đã nhận lại hàng" (T104).
        assertThatThrownBy(() -> act(staff(22L), inspection("DAMAGED"))).isInstanceOf(RetailConflictException.class);
        assertThatThrownBy(() -> act(staff(22L), fail("CUSTOMER_ABSENT"))).isInstanceOf(RetailConflictException.class);
    }

    // T104 (FR-08-073, Session 2026-12-10): "Đã nhận lại hàng" by Staff returns the goods to the branch stock once.
    @Test
    void staffReceivingTheGoodsBackEndsTheReturnAndPutsTheStockBack() {
        scheduled();
        assertThatThrownBy(() -> act(staff(21L), step("RECEIVED_BACK")))
            .satisfies(error -> assertThat(code(error)).isEqualTo("RETAIL_SHIPMENT_STEP_REFUSED"));
        act(staff(21L), step("DEPART"));
        act(staff(21L), inspection("DAMAGED"));
        assertThatThrownBy(() -> act(manager(9L), step("RECEIVED_BACK"))).isInstanceOf(RetailAccessDeniedException.class);
        verify(stockReturns, never()).returnStock(any());

        act(staff(22L), step("RECEIVED_BACK"));

        assertThat(shipment.getStatus()).isEqualTo(RetailShipmentStatus.RETURNED);
        assertThat(order.getFulfilmentState()).isEqualTo("RETURNED");
        RetailShipmentStatusHistory last = shipment.getHistory().get(shipment.getHistory().size() - 1);
        assertThat(last.getAction()).isEqualTo("RECEIVED_BACK");
        assertThat(last.getActorId()).isEqualTo(22L);
        verify(stockReturns, times(1)).returnStock(order);
        // RETURNED is the end: a second confirmation is refused and returns nothing more.
        assertThatThrownBy(() -> act(staff(22L), step("RECEIVED_BACK"))).isInstanceOf(RetailConflictException.class);
        verify(stockReturns, times(1)).returnStock(order);
    }

    // T132 (FR-08-088, FR-08-090, Session 2026-12-19): proof photos per step, checked before anything changes.
    private static TransitionRequest withPhotos(String action, String reason, List<UUID> photos) {
        return new TransitionRequest(null, 0, null, action, null, null, reason, "DELIVERED".equals(action) ? true : null,
            "DELIVERED".equals(action) ? true : null, null, null, photos);
    }

    @Test
    void deliveredNeedsOnePhotoAndInspectionTwoWithoutAnyChangeWhenTooFew() {
        scheduled();
        act(staff(21L), step("DEPART"));
        int entries = shipment.getHistory().size();

        assertThatThrownBy(() -> act(staff(21L), withPhotos("DELIVERED", null, null)))
            .satisfies(error -> assertThat(code(error)).isEqualTo("RETAIL_PROOF_PHOTOS_REQUIRED"));
        assertThatThrownBy(() -> act(staff(21L), withPhotos("INSPECTION_FAILED", "WRONG_ITEM", List.of(PHOTO_1))))
            .satisfies(error -> assertThat(code(error)).isEqualTo("RETAIL_PROOF_PHOTOS_REQUIRED"));

        assertThat(shipment.getStatus()).isEqualTo(RetailShipmentStatus.OUT_FOR_DELIVERY);
        assertThat(shipment.getHistory()).hasSize(entries);
        verify(proofs, never()).attach(any(), any(), any(), any(), any());
        verify(refundRows, never()).save(any());
    }

    @Test
    void moreThanThreeOrARepeatedPhotoIsABadRequest() {
        scheduled();
        act(staff(21L), step("DEPART"));
        assertThatThrownBy(() -> act(staff(21L), withPhotos("DELIVERED", null, List.of(PHOTO_1, PHOTO_2, PHOTO_3, PHOTO_4))))
            .isInstanceOfSatisfying(RetailProofPhotoException.class,
                error -> assertThat(error.status()).isEqualTo(org.springframework.http.HttpStatus.BAD_REQUEST));
        assertThatThrownBy(() -> act(staff(21L), withPhotos("DELIVERED", null, List.of(PHOTO_1, PHOTO_1))))
            .isInstanceOf(RetailProofPhotoException.class);
        assertThat(shipment.getStatus()).isEqualTo(RetailShipmentStatus.OUT_FOR_DELIVERY);
    }

    @Test
    void photosOnAnotherStepOrOnGhtkAreRefused() {
        scheduled();
        assertThatThrownBy(() -> act(staff(21L), withPhotos("DEPART", null, List.of(PHOTO_1))))
            .satisfies(error -> assertThat(code(error)).isEqualTo("RETAIL_PROOF_PHOTOS_NOT_ALLOWED"));
        assertThat(shipment.getStatus()).isEqualTo(RetailShipmentStatus.SCHEDULED);

        var ghtkCheckout = new GroupedCheckout(1L, "key", 0, BigDecimal.valueOf(200), BigDecimal.ZERO, BigDecimal.ZERO);
        var ghtkOrder = new RetailOrder(ghtkCheckout, 5L, "GHTK", BigDecimal.valueOf(200), BigDecimal.ZERO, BigDecimal.ZERO);
        var ghtk = new RetailShipment(ghtkCheckout, ghtkOrder, "S0000000002", "A", "0900", "x", "Hà Nội", null, "Cửa Nam");
        when(repository.lockById("ship-1")).thenReturn(Optional.of(ghtk));
        assertThatThrownBy(() -> act(staff(21L), withPhotos("PACKED", null, List.of(PHOTO_1))))
            .satisfies(error -> assertThat(code(error)).isEqualTo("RETAIL_PROOF_PHOTOS_NOT_ALLOWED"));
    }

    @Test
    void theStepAttachesItsPhotosToItsOwnHistoryEntryAfterFlushing() {
        scheduled();
        act(staff(21L), step("DEPART"));
        act(staff(22L), withPhotos("DELIVERED", null, List.of(PHOTO_1, PHOTO_2)));

        ArgumentCaptor<RetailShipmentStatusHistory> step = ArgumentCaptor.forClass(RetailShipmentStatusHistory.class);
        var inOrder = org.mockito.Mockito.inOrder(repository, proofs);
        inOrder.verify(repository).flush();
        inOrder.verify(proofs).attach(any(), org.mockito.ArgumentMatchers.eq(shipment), step.capture(),
            org.mockito.ArgumentMatchers.eq(List.of(PHOTO_1, PHOTO_2)), any());
        assertThat(step.getValue().getAction()).isEqualTo("DELIVERED");
        assertThat(step.getValue().getActorId()).isEqualTo(22L);
    }

    // FR-08-088 (amended 2026-12-20): a first or second failure takes no photo; the third, which sends the goods back,
    // needs one to three.
    @Test
    void onlyTheFailureThatSendsTheGoodsBackTakesPhotosAndNeedsOne() {
        scheduled();
        assertThatThrownBy(() -> act(staff(21L), withPhotos("FAIL", "NO_ANSWER", List.of(PHOTO_1))))
            .satisfies(error -> assertThat(code(error)).isEqualTo("RETAIL_PROOF_PHOTOS_NOT_ALLOWED"));
        assertThat(shipment.getFailedAttempts()).isZero();
        act(staff(21L), fail("NO_ANSWER"));
        act(staff(21L), fail("NO_ANSWER"));
        verify(proofs, never()).attach(any(), any(), any(), any(), any());
        assertThat(shipment.getFailedAttempts()).isEqualTo(2);

        act(staff(21L), appointment("SCHEDULE", TODAY, "MORNING", null));
        act(staff(21L), step("DEPART"));
        assertThatThrownBy(() -> act(staff(21L), fail("CUSTOMER_ABSENT")))
            .satisfies(error -> assertThat(code(error)).isEqualTo("RETAIL_PROOF_PHOTOS_REQUIRED"));
        assertThat(shipment.getStatus()).isEqualTo(RetailShipmentStatus.OUT_FOR_DELIVERY);
        assertThat(shipment.getFailedAttempts()).isEqualTo(2);

        act(staff(21L), withPhotos("FAIL", "CUSTOMER_ABSENT", List.of(PHOTO_3)));
        ArgumentCaptor<RetailShipmentStatusHistory> step = ArgumentCaptor.forClass(RetailShipmentStatusHistory.class);
        verify(proofs).attach(any(), any(), step.capture(), org.mockito.ArgumentMatchers.eq(List.of(PHOTO_3)), any());
        assertThat(step.getValue().getAction()).isEqualTo("FAIL");
        assertThat(step.getValue().getReason()).isEqualTo("CUSTOMER_ABSENT");
        assertThat(shipment.getStatus()).isEqualTo(RetailShipmentStatus.RETURNING);
    }

    @Test
    void aPhotoThatCannotBeAttachedFailsTheStep() {
        scheduled();
        act(staff(21L), step("DEPART"));
        org.mockito.Mockito.doThrow(new RetailConflictException("RETAIL_PROOF_PHOTO_INVALID", "x"))
            .when(proofs).attach(any(), any(), any(), any(), any());
        // The transaction rolls the in-memory move back in production; here the refusal reaches the caller.
        assertThatThrownBy(() -> act(staff(21L), withPhotos("DELIVERED", null, List.of(PHOTO_1))))
            .satisfies(error -> assertThat(code(error)).isEqualTo("RETAIL_PROOF_PHOTO_INVALID"));
    }
}
