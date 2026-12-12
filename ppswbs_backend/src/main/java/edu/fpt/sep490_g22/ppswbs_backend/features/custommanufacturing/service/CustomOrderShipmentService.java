package edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.service;

import edu.fpt.sep490_g22.ppswbs_backend.designreview.application.DesignReviewException;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.web.DesignReviewDtos.CustomOrderShipmentTransitionRequestDto;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.dao.CustomOrderQuoteRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.dao.CustomOrderRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.dao.CustomOrderShipmentRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.dao.CustomOrderShipmentStatusHistoryRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.domain.CustomOrder;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.domain.CustomOrderQuote;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.domain.CustomOrderShipment;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.domain.CustomOrderShipmentStatusHistory;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Clock;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

/**
 * Service managing custom order fulfillment:
 * - Store Pickup (PICKUP): indefinite hold, no expiry, no refund if uncollected.
 * - Inner-City Shop Delivery (SHOP_DELIVERY): FE-008 FR-08-059..068 lifecycle (3 attempts + inspection).
 *   * Attempt 3 fail -> RETURNING -> RETURNED -> switches order to indefinite PICKUP (no refund).
 *   * Inspection failed -> RETURNING -> RETURNED + cancels order + 100% manual refund for Manager.
 *   * Member switch to pickup -> holds indefinitely, refunds 30k if attempt 1 never started.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class CustomOrderShipmentService {

    private static final SecureRandom RANDOM = new SecureRandom();
    private static final ZoneId VN_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final Set<String> ALLOWED_SLOTS = Set.of("MORNING", "AFTERNOON", "EVENING");
    private static final Map<String, LocalTime> SLOT_END_TIMES = Map.of(
            "MORNING", LocalTime.of(12, 0),
            "AFTERNOON", LocalTime.of(17, 0),
            "EVENING", LocalTime.of(20, 0)
    );
    private static final Set<String> SHOP_RESCHEDULE_REASONS = Set.of(
            "SHIPPER_UNAVAILABLE", "SHOP_MISSED_APPOINTMENT");
    private static final Set<String> ALLOWED_FAILURE_REASONS = Set.of(
            "NO_ANSWER", "CUSTOMER_POSTPONED", "CUSTOMER_ABSENT");

    private Clock clock = Clock.system(VN_ZONE);

    void setClock(Clock clock) {
        this.clock = clock;
    }

    private final CustomOrderShipmentRepository shipmentRepository;
    private final CustomOrderRepository customOrderRepository;
    private final CustomOrderShipmentStatusHistoryRepository historyRepository;

    private AccountFacade accountFacade;
    private CustomOrderRefundService refundService;
    private CustomOrderQuoteRepository quoteRepository;

    @Autowired(required = false)
    public void setAccountFacade(AccountFacade accountFacade) {
        this.accountFacade = accountFacade;
    }

    @Autowired(required = false)
    public void setRefundService(CustomOrderRefundService refundService) {
        this.refundService = refundService;
    }

    @Autowired(required = false)
    public void setQuoteRepository(CustomOrderQuoteRepository quoteRepository) {
        this.quoteRepository = quoteRepository;
    }

    @Transactional
    public CustomOrderShipment createShipmentForOrder(CustomOrder order) {
        Optional<CustomOrderShipment> existing = shipmentRepository
                .findTopByCustomOrderReferenceOrderByCreatedAtDesc(order.getCustomOrderReference());
        if (existing.isPresent()) {
            return existing.get();
        }

        boolean isPickup = "PICKUP".equalsIgnoreCase(order.getFulfilmentMethod());
        String carrierService = isPickup ? "PICKUP" : "SHOP_DELIVERY";
        String initialStatus = isPickup ? "READY_FOR_PICKUP" : "PREPARING";
        String trackingPrefix = isPickup ? "PICK-" : "SHOP-";
        String trackingNumber = generateTrackingNumber(trackingPrefix);

        String shippingAddr = order.getShippingAddress() != null && !order.getShippingAddress().isBlank()
                ? order.getShippingAddress()
                : (isPickup ? "Nhận tại cửa hàng" : "Địa chỉ giao nội thành");
        String recipientName = order.getRecipientName() != null && !order.getRecipientName().isBlank()
                ? order.getRecipientName()
                : "Khách hàng đơn " + order.getCustomOrderReference();
        long shippingFee = order.getShippingFeeVnd() != null ? order.getShippingFeeVnd() : 0L;
        Instant now = Instant.now();

        CustomOrderShipment shipment = CustomOrderShipment.builder()
                .customOrderId(order.getId())
                .customOrderReference(order.getCustomOrderReference())
                .trackingNumber(trackingNumber)
                .carrierService(carrierService)
                .pickupLocationId(order.getPickupLocationId() != null ? order.getPickupLocationId() : 1L)
                .deliveryWindow(order.getDeliveryWindow())
                .shippingAddress(shippingAddr)
                .recipientName(recipientName)
                .recipientPhone(order.getRecipientPhone())
                .shippingFeeVnd(shippingFee)
                .status(initialStatus)
                .version(1)
                .readyAt(isPickup ? now : null)
                .switchedToPickupAt(order.getSwitchedToPickupAt())
                .createdAt(now)
                .updatedAt(now)
                .build();

        CustomOrderShipment saved = shipmentRepository.save(shipment);
        historyRepository.save(CustomOrderShipmentStatusHistory.builder()
                .shipmentId(saved.getId())
                .status(initialStatus)
                .actorAccountId(null)
                .actorRole("SYSTEM")
                .note(isPickup ? "Sẵn sàng nhận tại cửa hàng (giữ vô thời hạn)"
                        : "Khởi tạo vận đơn giao nội thành")
                .changedAt(now)
                .build());

        if (isPickup) {
            order.setStatus("READY_FOR_PICKUP");
            order.setFulfilmentStatus("READY_FOR_PICKUP");
            order.setUpdatedAt(now);
            customOrderRepository.save(order);
        }

        return saved;
    }

    @Transactional
    public CustomOrderShipment staffTransitionShipment(
            String customOrderReference,
            CurrentAccountActor actor,
            CustomOrderShipmentTransitionRequestDto req) {
        if (actor == null || actor.status() != ActorStatus.ACTIVE
                || (actor.role() != ActorRole.STAFF && actor.role() != ActorRole.MANAGER)) {
            throw DesignReviewException.forbidden("REVIEW_NOT_AUTHORIZED",
                    "Chỉ nhân viên hoặc quản lý đang hoạt động mới có quyền thao tác vận đơn.");
        }
        String action = req != null && req.getAction() != null
                ? req.getAction().trim().toUpperCase(Locale.ROOT)
                : "";

        CustomOrder order = customOrderRepository.findByCustomOrderReference(customOrderReference)
                .orElseThrow(() -> DesignReviewException.notFound("NOT_FOUND", "Không tìm thấy đơn hàng tùy chỉnh."));

        CustomOrderShipment found = shipmentRepository
                .findTopByCustomOrderReferenceOrderByCreatedAtDesc(order.getCustomOrderReference())
                .orElseThrow(() -> DesignReviewException.conflict("CUSTOM_ORDER_STATUS_CONFLICT",
                        "Đơn hàng chưa khởi tạo vận đơn (cần chuyển sang READY_FOR_FULFILMENT trước)."));
        CustomOrderShipment shipment = shipmentRepository.lockById(found.getId()).orElse(found);

        if (shipment.getPickupLocationId() != null
                && (actor.activeLocationIds() == null
                || !actor.activeLocationIds().contains(shipment.getPickupLocationId()))) {
            throw DesignReviewException.forbidden("ACCESS_DENIED",
                    "Bạn không có quyền thao tác vận đơn của chi nhánh khác.");
        }

        if (req != null && req.getExpectedVersion() != null && !req.getExpectedVersion().equals(shipment.getVersion())) {
            throw DesignReviewException.conflict("STALE_SHIPMENT_VERSION",
                    "Vận đơn vừa được người khác cập nhật. Vui lòng tải lại.");
        }

        Instant now = Instant.now();
        String cur = shipment.getStatus();
        String note = req != null && req.getNote() != null ? req.getNote().trim() : null;

        switch (action) {
            case "PACKED" -> {
                if (!"PREPARING".equalsIgnoreCase(cur)) {
                    throw DesignReviewException.conflict("CUSTOM_ORDER_STATUS_CONFLICT",
                            "Chỉ có thể đóng gói khi vận đơn đang ở PREPARING.");
                }
                shipment.setStatus("AWAITING_SHIPPER");
                shipment.setReadyAt(now);
                order.setFulfilmentStatus("AWAITING_SHIPPER");
            }
            case "TAKE" -> {
                if (actor.role() != ActorRole.STAFF) {
                    throw DesignReviewException.forbidden("MANAGER_CANNOT_TAKE_SHIPPER",
                            "Quản lý không được nhận giao trực tiếp thay nhân viên.");
                }
                if (!"AWAITING_SHIPPER".equalsIgnoreCase(cur)) {
                    throw DesignReviewException.conflict("CUSTOM_ORDER_STATUS_CONFLICT",
                            "Chỉ có thể nhận giao khi đơn đang ở trạng thái Chờ nhận giao (AWAITING_SHIPPER).");
                }
                if (shipment.getShipperAccountId() != null) {
                    throw DesignReviewException.conflict("SHIPPER_ALREADY_ASSIGNED",
                            "Đơn hàng đã có nhân viên nhận giao.");
                }
                String phone = accountFacade != null
                        ? accountFacade.findAccountPhoneNumber(actor.accountId()).orElse(null)
                        : null;
                if (phone == null || phone.isBlank()) {
                    throw DesignReviewException.unprocessable("SHIPPER_PHONE_REQUIRED",
                            "Tài khoản nhân viên cần cập nhật số điện thoại trước khi nhận giao hàng.");
                }
                String name = accountFacade != null
                        ? accountFacade.findAccountFullName(actor.accountId()).orElse("Nhân viên Mland")
                        : "Nhân viên Mland";
                shipment.setShipperAccountId(actor.accountId());
                shipment.setShipperName(name);
                shipment.setShipperPhone(phone);
                shipment.setStatus("SCHEDULING");
                order.setFulfilmentStatus("SCHEDULING");
            }
            case "SCHEDULE" -> {
                if (!"SCHEDULING".equalsIgnoreCase(cur)) {
                    throw DesignReviewException.conflict("CUSTOM_ORDER_STATUS_CONFLICT",
                            "Chỉ có thể hẹn lịch giao khi đơn ở trạng thái Chờ hẹn giao (SCHEDULING).");
                }
                LocalDate apptDate = parseAndValidateAppointmentDate(req != null ? req.getAppointmentDate() : null);
                String slot = validateSlotForWindow(req != null ? req.getAppointmentSlot() : null, apptDate, shipment.getDeliveryWindow());
                shipment.setAppointmentDate(apptDate);
                shipment.setAppointmentSlot(slot);
                shipment.setStatus("SCHEDULED");
                order.setFulfilmentStatus("SCHEDULED");
            }
            case "RESCHEDULE_CUSTOMER" -> {
                if (!"SCHEDULED".equalsIgnoreCase(cur)) {
                    throw DesignReviewException.conflict("CUSTOM_ORDER_STATUS_CONFLICT",
                            "Chỉ có thể dời lịch khi đơn đang ở SCHEDULED.");
                }
                int used = shipment.getCustomerReschedules() != null ? shipment.getCustomerReschedules() : 0;
                if (used >= 2) {
                    throw DesignReviewException.conflict("CUSTOM_ORDER_RESCHEDULE_LIMIT",
                            "Khách đã dời lịch 2 lần; lần xin dời thứ 3 phải ghi nhận giao thất bại (FAIL).");
                }
                LocalDate apptDate = parseAndValidateAppointmentDate(req != null ? req.getAppointmentDate() : null);
                String slot = validateSlotForWindow(req != null ? req.getAppointmentSlot() : null, apptDate, shipment.getDeliveryWindow());
                shipment.setCustomerReschedules(used + 1);
                shipment.setAppointmentDate(apptDate);
                shipment.setAppointmentSlot(slot);
                shipment.setStatus("SCHEDULED");
            }
            case "RESCHEDULE_SHOP" -> {
                if (!"SCHEDULED".equalsIgnoreCase(cur)) {
                    throw DesignReviewException.conflict("CUSTOM_ORDER_STATUS_CONFLICT",
                            "Chỉ có thể đổi lịch do cửa hàng khi đơn đang ở SCHEDULED.");
                }
                String reason = req != null && req.getReason() != null
                        ? req.getReason().trim().toUpperCase(Locale.ROOT)
                        : "";
                if (!SHOP_RESCHEDULE_REASONS.contains(reason)) {
                    throw DesignReviewException.badRequest("INVALID_RESCHEDULE_REASON",
                            "Lý do dời lịch từ phía cửa hàng phải là SHIPPER_UNAVAILABLE hoặc SHOP_MISSED_APPOINTMENT.");
                }
                LocalDate apptDate = parseAndValidateAppointmentDate(req.getAppointmentDate());
                String slot = validateSlotForWindow(req.getAppointmentSlot(), apptDate, shipment.getDeliveryWindow());
                shipment.setAppointmentDate(apptDate);
                shipment.setAppointmentSlot(slot);
                shipment.setStatus("SCHEDULED");
            }
            case "DEPART" -> {
                if (!"SCHEDULED".equalsIgnoreCase(cur)) {
                    throw DesignReviewException.conflict("CUSTOM_ORDER_STATUS_CONFLICT",
                            "Chỉ có thể xuất phát giao khi đã có lịch hẹn (SCHEDULED).");
                }
                shipment.setStatus("OUT_FOR_DELIVERY");
                shipment.setPickedUpAt(now);
                order.setStatus("DELIVERING");
                order.setFulfilmentStatus("OUT_FOR_DELIVERY");
            }
            case "DELIVERED" -> {
                if (!"OUT_FOR_DELIVERY".equalsIgnoreCase(cur)) {
                    throw DesignReviewException.conflict("CUSTOM_ORDER_STATUS_CONFLICT",
                            "Chỉ có thể xác nhận giao thành công khi đang đi giao (OUT_FOR_DELIVERY).");
                }
                if (req == null || !Boolean.TRUE.equals(req.getInspectionPassed()) || !Boolean.TRUE.equals(req.getSigned())) {
                    throw DesignReviewException.badRequest("DELIVERY_CONFIRMATION_INCOMPLETE",
                            "Cần xác nhận khách đã đồng kiểm và ký nhận trước khi hoàn tất giao.");
                }
                String receiver = req.getReceiverName() != null ? req.getReceiverName().trim() : shipment.getRecipientName();
                if (shipment.getRecipientName() != null && receiver != null
                        && !receiver.equalsIgnoreCase(shipment.getRecipientName().trim())) {
                    if (req.getOrderCode() == null || !order.getCustomOrderReference().equalsIgnoreCase(req.getOrderCode().trim())) {
                        throw DesignReviewException.badRequest("RECEIVER_ORDER_CODE_MISMATCH",
                                "Người nhận hộ phải cung cấp đúng mã đơn hàng (" + order.getCustomOrderReference() + ").");
                    }
                }
                shipment.setInspectionPassed(true);
                shipment.setReceiverName(receiver);
                shipment.setStatus("DELIVERED");
                shipment.setDeliveredAt(now);
                order.setStatus("CLOSED");
                order.setFulfilmentStatus("DELIVERED");
            }
            case "FAIL" -> {
                String reason = req != null && req.getReason() != null ? req.getReason().trim().toUpperCase(Locale.ROOT) : "";
                if (!ALLOWED_FAILURE_REASONS.contains(reason)) {
                    throw DesignReviewException.badRequest("FAILURE_REASON_INVALID",
                            "Lý do giao thất bại không hợp lệ.");
                }
                boolean allowedState = "NO_ANSWER".equals(reason)
                        ? ("SCHEDULING".equalsIgnoreCase(cur) || "SCHEDULED".equalsIgnoreCase(cur) || "OUT_FOR_DELIVERY".equalsIgnoreCase(cur))
                        : "OUT_FOR_DELIVERY".equalsIgnoreCase(cur);
                if (!allowedState) {
                    throw DesignReviewException.conflict("CUSTOM_ORDER_STATUS_CONFLICT",
                            "Không thể ghi nhận thất bại với lý do này ở trạng thái hiện tại.");
                }
                applyFailedAttempt(order, shipment, reason, note, now);
            }
            case "INSPECTION_FAILED" -> {
                if (!"OUT_FOR_DELIVERY".equalsIgnoreCase(cur)) {
                    throw DesignReviewException.conflict("CUSTOM_ORDER_STATUS_CONFLICT",
                            "Chỉ ghi nhận đồng kiểm không đạt khi đang giao (OUT_FOR_DELIVERY).");
                }
                shipment.setInspectionPassed(false);
                shipment.setLastFailureReason("INSPECTION_FAILED");
                shipment.setLastFailureNote(note);
                shipment.setStatus("RETURNING");
                order.setStatus("CANCELLED");
                order.setFulfilmentStatus("RETURNING");
                order.setCancelledAt(now);
                order.setCancellationReason("INSPECTION_FAILED");
                if (refundService != null) {
                    long quoted = resolveQuotedAmount(order);
                    long fee = shipment.getShippingFeeVnd() != null ? shipment.getShippingFeeVnd() : 0L;
                    refundService.createRefundIfPositive(order, "INSPECTION_FAILED", Math.addExact(quoted, fee));
                }
            }
            case "RECEIVED_BACK" -> {
                if (!"RETURNING".equalsIgnoreCase(cur)) {
                    throw DesignReviewException.conflict("CUSTOM_ORDER_STATUS_CONFLICT",
                            "Chỉ xác nhận đã nhận lại hàng khi vận đơn đang ở trạng thái Chờ nhận lại (RETURNING).");
                }
                shipment.setReturnedAt(now);
                if ("CANCELLED".equalsIgnoreCase(order.getStatus())) {
                    shipment.setStatus("RETURNED");
                    order.setFulfilmentStatus("RETURNED");
                } else {
                    // 3rd delivery failure returned to branch -> hold indefinitely for store pickup (no refund)
                    shipment.setStatus("READY_FOR_PICKUP");
                    shipment.setSwitchedToPickupAt(now);
                    order.setFulfilmentMethod("PICKUP");
                    order.setSwitchedToPickupAt(now);
                    order.setStatus("READY_FOR_PICKUP");
                    order.setFulfilmentStatus("READY_FOR_PICKUP");
                }
            }
            case "PICKED_UP" -> {
                if (!"READY_FOR_PICKUP".equalsIgnoreCase(cur) && !"SWITCHED_TO_PICKUP".equalsIgnoreCase(cur)) {
                    throw DesignReviewException.conflict("CUSTOM_ORDER_STATUS_CONFLICT",
                            "Chỉ xác nhận đã nhận tại cửa hàng khi đơn đang Sẵn sàng nhận tại cửa hàng (READY_FOR_PICKUP).");
                }
                shipment.setStatus("PICKED_UP");
                shipment.setDeliveredAt(now);
                order.setStatus("CLOSED");
                order.setFulfilmentStatus("PICKED_UP");
            }
            default -> throw DesignReviewException.badRequest("SHIPMENT_ACTION_INVALID",
                    "Hành động vận đơn không hợp lệ: " + action);
        }

        shipment.setUpdatedAt(now);
        CustomOrderShipment saved = shipmentRepository.saveAndFlush(shipment);
        order.setUpdatedAt(now);
        customOrderRepository.save(order);

        historyRepository.save(CustomOrderShipmentStatusHistory.builder()
                .shipmentId(saved.getId())
                .status(saved.getStatus())
                .actorAccountId(actor.accountId())
                .actorRole(actor.role().name())
                .note(note != null && !note.isBlank() ? note : action)
                .changedAt(now)
                .build());

        return saved;
    }

    @Transactional
    public void switchDeliveryOrderToPickup(CustomOrder order, Long memberAccountId) {
        if (!"SHOP_DELIVERY".equalsIgnoreCase(order.getFulfilmentMethod())) {
            throw DesignReviewException.conflict("SWITCH_TO_PICKUP_INVALID",
                    "Chỉ đơn giao nội thành mới có thể chuyển sang nhận tại cửa hàng.");
        }
        Set<String> preShipmentStatuses = Set.of("PAID", "IN_PRODUCTION");
        Optional<CustomOrderShipment> existingOpt = shipmentRepository
                .findTopByCustomOrderReferenceOrderByCreatedAtDesc(order.getCustomOrderReference());

        Instant now = Instant.now();
        boolean eligibleForShippingRefund;
        if (existingOpt.isEmpty()) {
            if (!preShipmentStatuses.contains(order.getStatus().toUpperCase(Locale.ROOT))) {
                throw DesignReviewException.conflict("SWITCH_TO_PICKUP_INVALID",
                        "Không thể chuyển sang nhận tại cửa hàng ở trạng thái hiện tại.");
            }
            eligibleForShippingRefund = true;
            order.setFulfilmentMethod("PICKUP");
            order.setSwitchedToPickupAt(now);
        } else {
            CustomOrderShipment shipment = shipmentRepository.lockById(existingOpt.get().getId()).orElse(existingOpt.get());
            Set<String> allowedShipStatuses = Set.of("PREPARING", "AWAITING_SHIPPER", "SCHEDULING", "SCHEDULED");
            if (!allowedShipStatuses.contains(shipment.getStatus().toUpperCase(Locale.ROOT))) {
                throw DesignReviewException.conflict("SWITCH_TO_PICKUP_INVALID",
                        "Không thể chuyển sang nhận tại cửa hàng sau khi shipper đã xuất phát hoặc kết thúc giao.");
            }
            int failures = shipment.getFailedAttempts() != null ? shipment.getFailedAttempts() : 0;
            eligibleForShippingRefund = failures == 0;
            shipment.setStatus("READY_FOR_PICKUP");
            shipment.setSwitchedToPickupAt(now);
            shipment.setReadyAt(now);
            shipment.setUpdatedAt(now);
            shipmentRepository.saveAndFlush(shipment);
            historyRepository.save(CustomOrderShipmentStatusHistory.builder()
                    .shipmentId(shipment.getId())
                    .status("SWITCHED_TO_PICKUP")
                    .actorAccountId(memberAccountId)
                    .actorRole("MEMBER")
                    .note("Khách chuyển sang nhận tại cửa hàng")
                    .changedAt(now)
                    .build());

            order.setFulfilmentMethod("PICKUP");
            order.setSwitchedToPickupAt(now);
            order.setStatus("READY_FOR_PICKUP");
            order.setFulfilmentStatus("READY_FOR_PICKUP");
        }

        if (eligibleForShippingRefund && refundService != null) {
            long fee = order.getShippingFeeVnd() != null ? order.getShippingFeeVnd() : 0L;
            if (fee > 0) {
                refundService.createRefundIfPositive(order, "SWITCHED_TO_PICKUP", fee);
            }
        }
        order.setUpdatedAt(now);
        customOrderRepository.save(order);
    }

    private void applyFailedAttempt(CustomOrder order, CustomOrderShipment shipment, String reason, String note, Instant now) {
        int nextAttempts = (shipment.getFailedAttempts() != null ? shipment.getFailedAttempts() : 0) + 1;
        shipment.setFailedAttempts(nextAttempts);
        shipment.setLastFailureReason(reason);
        shipment.setLastFailureNote(note);
        shipment.setAppointmentDate(null);
        shipment.setAppointmentSlot(null);
        if (nextAttempts >= 3) {
            shipment.setStatus("RETURNING");
            order.setFulfilmentStatus("RETURNING");
        } else {
            shipment.setStatus("SCHEDULING");
            order.setStatus("READY_FOR_FULFILMENT");
            order.setFulfilmentStatus("SCHEDULING");
        }
    }

    private long resolveQuotedAmount(CustomOrder order) {
        if (quoteRepository == null) return 0L;
        return quoteRepository.findTopByCustomOrderIdOrderByQuoteGenerationDesc(order.getId())
                .map(CustomOrderQuote::getTotalAmount)
                .orElse(0L);
    }

    private LocalDate parseAndValidateAppointmentDate(String rawDate) {
        if (rawDate == null || rawDate.isBlank()) {
            throw DesignReviewException.badRequest("APPOINTMENT_DATE_REQUIRED", "Vui lòng chọn ngày hẹn giao.");
        }
        LocalDate date;
        try {
            date = LocalDate.parse(rawDate.trim());
        } catch (Exception ex) {
            throw DesignReviewException.badRequest("APPOINTMENT_DATE_INVALID", "Định dạng ngày hẹn không hợp lệ (yyyy-MM-dd).");
        }
        LocalDate today = LocalDate.now(clock);
        if (date.isBefore(today) || date.isAfter(today.plusDays(3))) {
            throw DesignReviewException.badRequest("APPOINTMENT_DATE_OUT_OF_RANGE",
                    "Ngày hẹn giao phải từ hôm nay đến tối đa 3 ngày tới.");
        }
        return date;
    }

    private String validateSlotForWindow(String rawSlot, LocalDate date, String deliveryWindow) {
        String slot = rawSlot == null ? "" : rawSlot.trim().toUpperCase(Locale.ROOT);
        if (!ALLOWED_SLOTS.contains(slot)) {
            throw DesignReviewException.badRequest("APPOINTMENT_SLOT_INVALID",
                    "Ca giao hàng phải là MORNING, AFTERNOON hoặc EVENING.");
        }
        LocalDate today = LocalDate.now(clock);
        LocalTime slotEnd = SLOT_END_TIMES.get(slot);
        if (date.equals(today) && slotEnd != null && !LocalTime.now(clock).isBefore(slotEnd)) {
            throw DesignReviewException.badRequest("APPOINTMENT_SLOT_PASSED",
                    "Khung giờ hẹn trong ngày đã qua giờ kết thúc ca.");
        }
        if ("OFFICE_HOURS".equalsIgnoreCase(deliveryWindow)) {
            DayOfWeek dow = date.getDayOfWeek();
            if (dow == DayOfWeek.SATURDAY || dow == DayOfWeek.SUNDAY || "EVENING".equals(slot)) {
                throw DesignReviewException.badRequest("APPOINTMENT_WINDOW_MISMATCH",
                        "Khung giờ hành chính chỉ nhận giao sáng/chiều từ Thứ 2 đến Thứ 6.");
            }
        }
        return slot;
    }

    @Transactional(readOnly = true)
    public Optional<CustomOrderShipment> findByCustomOrderReference(String customOrderReference) {
        return shipmentRepository.findTopByCustomOrderReferenceOrderByCreatedAtDesc(customOrderReference);
    }

    private String generateTrackingNumber(String prefix) {
        long digits = 1_000_000_000L + (long) (RANDOM.nextDouble() * 8_999_999_999L);
        return prefix + digits;
    }
}
