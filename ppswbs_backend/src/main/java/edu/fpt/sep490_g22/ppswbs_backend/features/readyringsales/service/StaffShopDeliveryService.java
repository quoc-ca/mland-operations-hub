package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.StaffContactFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.RetailShipmentRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto.StaffRetailShipmentSummary;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto.StaffRetailShipmentTransitionResult;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailDeliveryFailureReason;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailDeliverySlot;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailInspectionFailureReason;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailRefundCause;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailShipment;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailShipmentStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailShipmentStatusHistory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.time.ZonedDateTime;
import java.util.Locale;
import java.util.Set;

/**
 * Staff steps of a branch order shipment by action (Session 2026-12-09, FR-08-059 to FR-08-064, FR-08-076).
 *
 * <p>PACKED packs a GHTK or a shop delivery shipment (Staff or Manager, as before). The delivery steps of a shop
 * delivery (TAKE, SCHEDULE, RESCHEDULE_CUSTOMER, RESCHEDULE_SHOP, DEPART, DELIVERED, FAIL) are recorded by any active
 * Staff of the branch, never by a Manager; each step stores its actual actor. Every step locks the shipment, checks
 * the expected version (a stale or repeated command has no second effect) and mirrors the state onto the order.
 *
 * <p>Slice C (T103): the third counted failure and "Đồng kiểm không đạt" move the shipment to RETURNING, cancel the
 * paid branch order and request its refund in the same transaction (FR-08-065, FR-08-067, FR-08-071).
 */
@Service
public class StaffShopDeliveryService {
    static final Set<String> SHOP_CHANGE_REASONS = Set.of("SHIPPER_UNAVAILABLE", "SHOP_MISSED_APPOINTMENT");
    static final Set<String> ACTIONS = Set.of("PACKED", "TAKE", "SCHEDULE", "RESCHEDULE_CUSTOMER", "RESCHEDULE_SHOP",
        "DEPART", "DELIVERED", "FAIL", "INSPECTION_FAILED", "RECEIVED_BACK");

    private final RetailShipmentRepository shipments;
    private final StaffContactFacade contacts;
    private final RetailRefundService refunds;
    private final RetailStockReturnService stock;
    private final GhtkShipmentService ghtk;
    private final RetailProofPhotoService proofs;
    private final Clock clock;

    @Autowired
    public StaffShopDeliveryService(RetailShipmentRepository shipments, StaffContactFacade contacts, RetailRefundService refunds,
                                    RetailStockReturnService stock, GhtkShipmentService ghtk, RetailProofPhotoService proofs) {
        this(shipments, contacts, refunds, stock, ghtk, proofs, Clock.systemUTC());
    }

    /** Tests without live GHTK (Session 2026-12-11). */
    StaffShopDeliveryService(RetailShipmentRepository shipments, StaffContactFacade contacts, RetailRefundService refunds,
                             RetailStockReturnService stock, Clock clock) {
        this(shipments, contacts, refunds, stock, null, clock);
    }

    /** Tests fix the time; the appointment rules read it in Vietnam time. */
    StaffShopDeliveryService(RetailShipmentRepository shipments, StaffContactFacade contacts, RetailRefundService refunds,
                             RetailStockReturnService stock, GhtkShipmentService ghtk, Clock clock) {
        this(shipments, contacts, refunds, stock, ghtk, null, clock);
    }

    /** Tests with proof photos (Session 2026-12-19). */
    StaffShopDeliveryService(RetailShipmentRepository shipments, StaffContactFacade contacts, RetailRefundService refunds,
                             RetailStockReturnService stock, GhtkShipmentService ghtk, RetailProofPhotoService proofs,
                             Clock clock) {
        this.proofs = proofs;
        this.shipments = shipments;
        this.contacts = contacts;
        this.refunds = refunds;
        this.stock = stock;
        this.ghtk = ghtk;
        this.clock = clock;
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public StaffRetailShipmentTransitionResult act(CurrentAccountActor actor, String shipmentId,
                                                  StaffRetailShipmentSummary.TransitionRequest body) {
        requireActiveStaffOrManager(actor);
        String action = body.action() == null ? "" : body.action().strip().toUpperCase(Locale.ROOT);
        if (!ACTIONS.contains(action)) throw new RetailConflictException("Unknown shipment action");
        if (body.expectedVersion() == null) throw new RetailConflictException("The current shipment version is required");
        RetailShipment shipment = shipments.lockById(shipmentId)
            .orElseThrow(() -> new RetailNotFoundException("Retail shipment does not exist"));
        if (!actor.activeLocationIds().contains(shipment.getLocationId())) {
            throw new RetailAccessDeniedException("Shipment is outside the assigned location");
        }
        if (shipment.getVersion() != body.expectedVersion()) {
            throw new RetailConflictException("RETAIL_SHIPMENT_STALE", "Đơn vừa được cập nhật, hãy tải lại rồi thử lại.");
        }
        // FR-08-088: the photo count is checked before the step changes anything.
        RetailProofPhotoService.requireCount(action, shipment.isShopDelivery(), shipment.nextFailureReturns(), body.proofPhotoIds());
        String label = actorLabel(actor);
        try {
            if ("RECEIVED_BACK".equals(action)) {
                // FR-08-073: Staff of the branch confirm the goods are back, for a shop delivery or a GHTK return.
                if (actor.role() != ActorRole.STAFF) throw new RetailAccessDeniedException("Chỉ Nhân viên của chi nhánh ghi nhận đã nhận lại hàng.");
                shipment.receiveBack(actor.accountId(), label, body.note());
                stock.returnStock(shipment.getBranchOrder());
            } else if (!shipment.isShopDelivery()) {
                // GHTK: Staff only packs; GHTK records the pickup and the delivery (FR-08-079, Session 2026-12-12).
                if (!"PACKED".equals(action)) throw new RetailConflictException("Bước này do GHTK cập nhật.");
                if (ghtk == null) throw new RetailIntegrationUnavailableException("GHTK chưa được cấu hình đủ để tạo đơn.");
                ghtk.createAtPacking(shipment, actor.accountId(), label);
            } else {
                if (!"PACKED".equals(action) && actor.role() != ActorRole.STAFF) {
                    throw new RetailAccessDeniedException("Chỉ Nhân viên của chi nhánh ghi nhận các bước giao hàng.");
                }
                RetailShipmentStatusHistory step = shopStep(action, actor, shipment, body, label);
                cancelWhenReturning(action, shipment);
                attachProofPhotos(actor, shipment, step, body.proofPhotoIds());
            }
        } catch (IllegalStateException | IllegalArgumentException ex) {
            throw new RetailConflictException("RETAIL_SHIPMENT_STEP_REFUSED", ex.getMessage());
        }
        shipment.getBranchOrder().syncShipmentFulfilmentState(shipment.getStatus());
        shipments.flush();
        return new StaffRetailShipmentTransitionResult(shipment.getId(), shipment.getStatus(), shipment.getVersion(),
            shipment.getUpdatedAt());
    }

    /**
     * FR-08-090: the step's photos are attached in this transaction after its history entry is written; a failure
     * throws and rolls the whole step back.
     */
    private void attachProofPhotos(CurrentAccountActor actor, RetailShipment shipment, RetailShipmentStatusHistory step,
                                   java.util.List<java.util.UUID> ids) {
        if (ids == null || ids.isEmpty()) return;
        if (proofs == null || step == null) throw new IllegalStateException("Proof photos cannot be attached to this step");
        shipments.flush();
        proofs.attach(actor, shipment, step, ids, Instant.now(clock));
    }

    /** Records the step; returns its history entry (null for TAKE, whose entry is not needed for photos). */
    private RetailShipmentStatusHistory shopStep(String action, CurrentAccountActor actor, RetailShipment shipment,
                          StaffRetailShipmentSummary.TransitionRequest body, String label) {
        Long actorId = actor.accountId();
        RetailShipmentStatusHistory step = null;
        switch (action) {
            case "PACKED" -> step = shipment.pack(actorId, label, body.note());
            case "TAKE" -> take(actor, shipment, label);
            case "SCHEDULE" -> {
                RetailDeliverySlot slot = bookable(shipment, body);
                step = shipment.schedule(body.date(), slot, actorId, label, body.note());
            }
            case "RESCHEDULE_CUSTOMER" -> {
                if (shipment.getStatus() == RetailShipmentStatus.SCHEDULED && shipment.getCustomerReschedules() >= 2) {
                    throw new RetailConflictException("RETAIL_RESCHEDULE_LIMIT",
                        "Khách đã dời lịch 2 lần; lần xin dời thứ 3 phải ghi là giao thất bại.");
                }
                RetailDeliverySlot slot = bookable(shipment, body);
                step = shipment.reschedule(true, null, body.date(), slot, actorId, label, body.note());
            }
            case "RESCHEDULE_SHOP" -> {
                String reason = body.reason() == null ? "" : body.reason().strip().toUpperCase(Locale.ROOT);
                if (!SHOP_CHANGE_REASONS.contains(reason)) {
                    throw new RetailConflictException("RETAIL_REASON_REQUIRED", "Vui lòng chọn lý do đổi lịch từ phía shop.");
                }
                RetailDeliverySlot slot = bookable(shipment, body);
                step = shipment.reschedule(false, reason, body.date(), slot, actorId, label, body.note());
            }
            case "DEPART" -> {
                appointmentReached(shipment);
                step = shipment.depart(actorId, label, body.note());
            }
            case "DELIVERED" -> {
                appointmentReached(shipment);
                step = shipment.deliver(receiver(shipment, body), actorId, label, body.note());
            }
            case "FAIL" -> step = shipment.fail(failureReason(body.reason()), actorId, label, body.note());
            case "INSPECTION_FAILED" -> step = shipment.failInspection(inspectionReason(body.reason()), actorId, label, body.note());
            default -> throw new RetailConflictException("Unknown shipment action");
        }
        return step;
    }

    /**
     * FR-08-065/067: a failed inspection or the third counted failure cancels the paid branch order (it stays PAID with
     * its cause) and requests its refund once: the full branch payable, or the goods paid after three failures.
     */
    private void cancelWhenReturning(String action, RetailShipment shipment) {
        if (shipment.getStatus() != RetailShipmentStatus.RETURNING) return;
        RetailRefundCause cause = "INSPECTION_FAILED".equals(action) ? RetailRefundCause.INSPECTION_FAILED
            : "FAIL".equals(action) ? RetailRefundCause.DELIVERY_FAILED : null;
        if (cause == null) return;
        Instant now = Instant.now(clock);
        shipment.getBranchOrder().cancelAfterPayment(cause, now);
        refunds.request(shipment.getBranchOrder(), cause, now);
    }

    /** "Nhận giao" (FR-08-060): the calling Staff becomes the Staff in charge with a name and phone snapshot. */
    private void take(CurrentAccountActor actor, RetailShipment shipment, String label) {
        var contact = contacts.findContact(actor.accountId()).orElse(null);
        if (contact == null || contact.phone() == null) {
            throw new RetailConflictException("RETAIL_SHIPPER_PHONE_REQUIRED",
                "Hãy cập nhật số điện thoại trong hồ sơ trước khi nhận giao.");
        }
        String name = contact.fullName() != null ? contact.fullName() : "Nhân viên #" + actor.accountId();
        shipment.take(actor.accountId(), name, contact.phone(), label);
    }

    /** FR-08-063: no departure or delivery before the appointment date and slot start (Vietnam time). */
    private void appointmentReached(RetailShipment shipment) {
        ShopDeliveryAppointmentRules.requireReached(shipment.getAppointmentDate(), shipment.getAppointmentSlot(),
            ZonedDateTime.now(clock));
    }

    private RetailDeliverySlot bookable(RetailShipment shipment, StaffRetailShipmentSummary.TransitionRequest body) {
        RetailDeliverySlot slot = ShopDeliveryAppointmentRules.parseSlot(body.slot());
        ShopDeliveryAppointmentRules.requireBookable(body.date(), slot, shipment.getBranchOrder().getDeliveryWindow(),
            ZonedDateTime.now(clock));
        return slot;
    }

    /**
     * FR-08-064: the joint inspection and signature are confirmed; a receiver other than the recipient gives the
     * order code and their name. Returns the receiver name to store, null when the recipient received it.
     */
    private String receiver(RetailShipment shipment, StaffRetailShipmentSummary.TransitionRequest body) {
        if (!Boolean.TRUE.equals(body.inspectionConfirmed())) {
            throw new RetailConflictException("RETAIL_INSPECTION_REQUIRED",
                "Xác nhận khách đã đồng kiểm và ký nhận trước khi ghi giao thành công.");
        }
        if (body.receivedByRecipient() == null) {
            throw new RetailConflictException("RETAIL_RECEIVER_REQUIRED", "Cho biết ai là người nhận hàng.");
        }
        if (body.receivedByRecipient()) return null;
        if (body.receiverName() == null || body.receiverName().isBlank()) {
            throw new RetailConflictException("RETAIL_RECEIVER_REQUIRED", "Nhập tên người nhận thay.");
        }
        String expected = RetailOrderCodes.of(shipment.getBranchOrder().getId(), shipment.getGroupedCheckout().getCreatedAt());
        String given = body.orderCode() == null ? "" : body.orderCode().strip();
        if (!expected.equalsIgnoreCase(given)) {
            throw new RetailConflictException("RETAIL_ORDER_CODE_MISMATCH", "Mã đơn người nhận thay đưa ra không đúng.");
        }
        return body.receiverName();
    }

    private static RetailDeliveryFailureReason failureReason(String raw) {
        try {
            return RetailDeliveryFailureReason.valueOf(raw == null ? "" : raw.strip().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            throw new RetailConflictException("RETAIL_REASON_REQUIRED", "Vui lòng chọn lý do giao không thành công.");
        }
    }

    private static RetailInspectionFailureReason inspectionReason(String raw) {
        try {
            return RetailInspectionFailureReason.valueOf(raw == null ? "" : raw.strip().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            throw new RetailConflictException("RETAIL_REASON_REQUIRED", "Vui lòng chọn lý do đồng kiểm không đạt.");
        }
    }

    private static void requireActiveStaffOrManager(CurrentAccountActor actor) {
        if (actor == null || actor.accountId() == null) {
            throw new RetailUnauthorizedException("An authenticated staff actor is required");
        }
        if (actor.status() != ActorStatus.ACTIVE
            || (actor.role() != ActorRole.STAFF && actor.role() != ActorRole.MANAGER)) {
            throw new RetailAccessDeniedException("Only active Staff or Manager can manage retail shipments");
        }
        if (actor.activeLocationIds().isEmpty()) {
            throw new RetailAccessDeniedException("No assigned branch location for this actor");
        }
    }

    private static String actorLabel(CurrentAccountActor actor) {
        return (actor.role() == ActorRole.MANAGER ? "MANAGER" : "STAFF") + "#" + actor.accountId();
    }
}
