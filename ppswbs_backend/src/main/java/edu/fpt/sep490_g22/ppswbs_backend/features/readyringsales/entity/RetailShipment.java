package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OneToOne;
import jakarta.persistence.OrderBy;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;

/**
 * A fictional GHTK shipment for one GHTK branch order. The fee that funded this shipment was already a
 * real (or real-shaped) GHTK quote collected at checkout time; everything from here on, including the
 * mock tracking number and every status transition, is a Staff-driven simulation with no real GHTK
 * shipment-creation or webhook call behind it. See {@code ghtk-integration.md}: automatic real shipment
 * creation stays behind its own go-live gate and is out of scope for this slice.
 */
@Entity
@Table(name = "retail_shipments")
@Getter
@NoArgsConstructor
public class RetailShipment {

    public static final String SIMULATED = "SIMULATED";
    public static final String LIVE_GHTK = "GHTK";
    /** Actor label of the history entries written from GHTK's status (FR-08-082). */
    public static final String GHTK_ACTOR = "GHTK";

    @Id
    @Column(length = 36)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "grouped_checkout_id", nullable = false)
    private GroupedCheckout groupedCheckout;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "branch_order_id", nullable = false, unique = true)
    private RetailOrder branchOrder;

    /** Stable identifier for Staff/Member display; equals the branch order id but kept distinct from the FK. */
    @Column(name = "branch_order_identifier", nullable = false, length = 36)
    private String branchOrderIdentifier;

    @Column(name = "location_id", nullable = false)
    private Long locationId;

    @Column(name = "fulfilment_method", nullable = false, length = 16)
    private String fulfilmentMethod;

    @Column(name = "mock_tracking_number", nullable = false, length = 32, unique = true)
    private String mockTrackingNumber;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private RetailShipmentStatus status;

    @Column(name = "recipient_name", length = 255)
    private String recipientName;

    @Column(name = "recipient_phone", length = 32)
    private String recipientPhone;

    @Column(name = "recipient_address", length = 512)
    private String recipientAddress;

    @Column(name = "province_name", length = 128)
    private String provinceName;

    @Column(name = "district_name", length = 128)
    private String districtName;

    @Column(name = "ward_name", length = 128)
    private String wardName;

    /** Shop delivery (V229, FR-08-060): the Staff in charge, taken once, with a name and phone snapshot. */
    @Column(name = "shipper_account_id")
    private Long shipperAccountId;

    @Column(name = "shipper_name", length = 400)
    private String shipperName;

    @Column(name = "shipper_phone", length = 30)
    private String shipperPhone;

    /** Current appointment (FR-08-061); cleared when an attempt fails. */
    @Column(name = "appointment_date")
    private LocalDate appointmentDate;

    @Enumerated(EnumType.STRING)
    @Column(name = "appointment_slot", length = 16)
    private RetailDeliverySlot appointmentSlot;

    /** Counted failures, at most 3 (FR-08-063). */
    @Column(name = "failed_attempts", nullable = false)
    private int failedAttempts;

    /** Customer reschedules used, at most 2 (FR-08-062). */
    @Column(name = "customer_reschedules", nullable = false)
    private int customerReschedules;

    /** Name of the person who received the parcel when not the recipient on the order (FR-08-064). */
    @Column(name = "receiver_name", length = 255)
    private String receiverName;

    /** Live GHTK (V231, FR-08-079 to FR-08-085): SIMULATED (partner portal) or GHTK (a real GHTK order). */
    @Column(name = "carrier_mode", nullable = false, length = 16)
    private String carrierMode = SIMULATED;

    @Column(name = "ghtk_partner_order_id", length = 64, unique = true)
    private String ghtkPartnerOrderId;

    @Column(name = "ghtk_creation_round", nullable = false)
    private int ghtkCreationRound = 1;

    /** CREATED, FAILED (GHTK refused, message kept) or UNKNOWN (no clear answer; read by partner id first). */
    @Column(name = "ghtk_creation_state", length = 16)
    private String ghtkCreationState;

    @Column(name = "ghtk_creation_error", length = 255)
    private String ghtkCreationError;

    @Column(name = "ghtk_label", length = 64, unique = true)
    private String ghtkLabel;

    @Column(name = "ghtk_status_code")
    private Integer ghtkStatusCode;

    @Column(name = "ghtk_reason_code", length = 16)
    private String ghtkReasonCode;

    @Column(name = "ghtk_status_at")
    private Instant ghtkStatusAt;

    @Column(name = "ghtk_synced_at")
    private Instant ghtkSyncedAt;

    @Column(name = "ghtk_fee", precision = 19, scale = 2)
    private BigDecimal ghtkFee;

    @Column(name = "ghtk_estimated_pick", length = 64)
    private String ghtkEstimatedPick;

    @Column(name = "ghtk_estimated_delivery", length = 64)
    private String ghtkEstimatedDelivery;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @Version
    private int version;

    @OneToMany(mappedBy = "shipment", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("createdAt ASC")
    private final List<RetailShipmentStatusHistory> history = new ArrayList<>();

    public RetailShipment(GroupedCheckout groupedCheckout, RetailOrder branchOrder, String mockTrackingNumber,
                          String recipientName, String recipientPhone, String recipientAddress,
                          String provinceName, String districtName, String wardName) {
        this.groupedCheckout = groupedCheckout;
        this.branchOrder = branchOrder;
        this.branchOrderIdentifier = branchOrder.getId();
        this.locationId = branchOrder.getLocationId();
        this.fulfilmentMethod = branchOrder.getFulfilmentMethod();
        this.mockTrackingNumber = mockTrackingNumber;
        this.status = RetailShipmentStatus.PREPARING;
        this.recipientName = recipientName;
        this.recipientPhone = recipientPhone;
        this.recipientAddress = recipientAddress;
        this.provinceName = provinceName;
        this.districtName = districtName;
        this.wardName = wardName;
    }

    @PrePersist
    void assignId() {
        if (id == null) {
            id = UUID.randomUUID().toString();
        }
    }

    /** Appends a new, allowed transition. Rejects a skipped step, a repeat, or any move after delivery. */
    public RetailShipmentStatusHistory advanceTo(RetailShipmentStatus next, Long actorAccountId, String actorLabel, String note) {
        if (status.isTerminal()) {
            throw new IllegalStateException("Shipment already delivered; no further transition is possible");
        }
        if (!status.canAdvanceTo(fulfilmentMethod, next)) {
            throw new IllegalStateException("Cannot move shipment from " + status + " to " + next);
        }
        RetailShipmentStatus previous = status;
        this.status = next;
        RetailShipmentStatusHistory entry = new RetailShipmentStatusHistory(this, previous, next, null, actorAccountId,
            actorLabel, null, note, null, null, null);
        history.add(entry);
        return entry;
    }

    // ---- Live GHTK (Session 2026-12-11, FR-08-079 to FR-08-085). The caller talks to GHTK and checks the actor. ----

    public boolean isLiveGhtk() {
        return LIVE_GHTK.equals(carrierMode);
    }

    /** FR-08-079, FR-08-080: <branch order id>-<round>, kept for every retry of the round. */
    public String ghtkPartnerOrderIdForRound() {
        requireGhtkPreparing();
        if (ghtkPartnerOrderId == null) ghtkPartnerOrderId = branchOrderIdentifier + "-" + ghtkCreationRound;
        return ghtkPartnerOrderId;
    }

    /** FR-08-079: GHTK has the order (created now, or found by partner id): the parcel waits for the courier. */
    public RetailShipmentStatusHistory ghtkCreated(String label, BigDecimal fee, String estimatedPick, String estimatedDelivery,
                                                   Integer statusCode, Instant at, Long actorId, String actorLabel) {
        requireGhtkPreparing();
        if (label == null || label.isBlank()) throw new IllegalArgumentException("A GHTK order needs its label");
        carrierMode = LIVE_GHTK;
        ghtkCreationState = "CREATED";
        ghtkCreationError = null;
        ghtkLabel = label;
        ghtkFee = fee;
        ghtkEstimatedPick = cut(estimatedPick, 64);
        ghtkEstimatedDelivery = cut(estimatedDelivery, 64);
        ghtkStatusCode = statusCode;
        ghtkReasonCode = null;
        ghtkStatusAt = at;
        ghtkSyncedAt = at;
        RetailShipmentStatus previous = status;
        status = RetailShipmentStatus.READY_FOR_CARRIER;
        RetailShipmentStatusHistory entry = new RetailShipmentStatusHistory(this, previous, status, "GHTK_CREATED", actorId,
            actorLabel, null, label, null, null, null);
        history.add(entry);
        return entry;
    }

    /** FR-08-080: GHTK refused the order; nothing exists at GHTK, the shipment stays PREPARING. */
    public void ghtkCreationFailed(String message) {
        requireGhtkPreparing();
        ghtkCreationState = "FAILED";
        ghtkCreationError = cut(message == null || message.isBlank() ? "GHTK từ chối tạo đơn." : message, 255);
    }

    /** FR-08-080: no clear answer; the order may exist at GHTK, so it is live and is read by partner id first. */
    public void ghtkCreationUnknown() {
        requireGhtkPreparing();
        carrierMode = LIVE_GHTK;
        ghtkCreationState = "UNKNOWN";
        ghtkCreationError = null;
    }

    public boolean isGhtkCreationUnknown() {
        return "UNKNOWN".equals(ghtkCreationState);
    }

    /** FR-08-082: what GHTK reports now, with or without a move. */
    public void ghtkReported(int statusCode, String reasonCode, Instant statusAt, Instant readAt) {
        if (!isLiveGhtk()) throw new IllegalStateException("Only a live GHTK shipment has a GHTK status");
        ghtkStatusCode = statusCode;
        ghtkReasonCode = cut(reasonCode, 16);
        if (statusAt != null) ghtkStatusAt = statusAt;
        ghtkSyncedAt = readAt;
    }

    public void ghtkRead(Instant readAt) {
        ghtkSyncedAt = readAt;
    }

    /** FR-08-082: one forward move GHTK reported; RETURNED and the switch to pickup never come from GHTK. */
    public RetailShipmentStatusHistory ghtkMove(RetailShipmentStatus next, int statusCode, String reasonCode) {
        if (!isLiveGhtk() || next == RetailShipmentStatus.RETURNED || next == RetailShipmentStatus.SWITCHED_TO_PICKUP
            || !status.canAdvanceTo(fulfilmentMethod, next)) {
            throw new IllegalStateException("Cannot move shipment from " + status + " to " + next + " on GHTK's status");
        }
        RetailShipmentStatus previous = status;
        status = next;
        RetailShipmentStatusHistory entry = new RetailShipmentStatusHistory(this, previous, status, "GHTK_STATUS", null,
            GHTK_ACTOR, ghtkCodes(statusCode, reasonCode), null, null, null, null);
        history.add(entry);
        return entry;
    }

    /**
     * FR-08-081: GHTK cancelled the order before pickup without the shop asking. Back to PREPARING with a new round, so
     * Staff create it again with "Đã chuẩn bị xong".
     */
    public RetailShipmentStatusHistory ghtkCancelled(String reasonCode) {
        if (!isLiveGhtk() || status != RetailShipmentStatus.READY_FOR_CARRIER) {
            throw new IllegalStateException("Only a live GHTK order waiting for the courier goes back to preparing");
        }
        String oldLabel = ghtkLabel;
        RetailShipmentStatus previous = status;
        status = RetailShipmentStatus.PREPARING;
        ghtkCreationRound += 1;
        ghtkPartnerOrderId = null;
        ghtkLabel = null;
        ghtkCreationState = null;
        ghtkCreationError = null;
        ghtkFee = null;
        ghtkEstimatedPick = null;
        ghtkEstimatedDelivery = null;
        RetailShipmentStatusHistory entry = new RetailShipmentStatusHistory(this, previous, status, "GHTK_CANCELLED", null,
            GHTK_ACTOR, ghtkCodes(-1, reasonCode), oldLabel, null, null, null);
        history.add(entry);
        return entry;
    }

    /** Action of the history entry that records a Member switch waiting for GHTK to show the cancel (FR-08-081). */
    public static final String SWITCH_REQUESTED = "SWITCH_REQUESTED";

    /**
     * FR-08-081 (Session 2026-12-14): the Member asked to switch to pickup and the GHTK order {@code label} was cancelled,
     * but GHTK does not show -1 yet. The request is kept so that GHTK's -1 finishes the switch instead of sending the
     * parcel back to "Đang chuẩn bị hàng". A repeated request for the same label adds nothing.
     */
    public void switchCancelRequested(String label, Long memberId, String actorLabel) {
        if (!isLiveGhtk() || label == null || switchRequestedBy(label).isPresent()) return;
        history.add(new RetailShipmentStatusHistory(this, status, status, SWITCH_REQUESTED, memberId, actorLabel, null, label,
            null, null, null));
    }

    /** The Member whose switch to pickup is waiting for GHTK to cancel the order {@code label}, if any. */
    public Optional<Long> switchRequestedBy(String label) {
        if (label == null) return Optional.empty();
        for (int i = history.size() - 1; i >= 0; i--) {
            RetailShipmentStatusHistory entry = history.get(i);
            if (SWITCH_REQUESTED.equals(entry.getAction()) && Objects.equals(entry.getNote(), label)) {
                return Optional.ofNullable(entry.getActorId());
            }
        }
        return Optional.empty();
    }

    private void requireGhtkPreparing() {
        if (!"GHTK".equalsIgnoreCase(fulfilmentMethod) || status != RetailShipmentStatus.PREPARING) {
            throw new IllegalStateException("Chỉ tạo đơn GHTK khi đơn đang chuẩn bị.");
        }
    }

    private static String ghtkCodes(int statusCode, String reasonCode) {
        return "GHTK " + statusCode + (reasonCode == null || reasonCode.isBlank() ? "" : "/" + reasonCode);
    }

    private static String cut(String value, int max) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.length() <= max ? trimmed : trimmed.substring(0, max);
    }

    public boolean isShopDelivery() {
        return "SHOP_DELIVERY".equalsIgnoreCase(fulfilmentMethod);
    }

    // ---- Shop delivery (Session 2026-12-09, FR-08-059 to FR-08-064). The caller checks actor, version and dates. ----

    /** "Đã đóng gói": PREPARING to AWAITING_SHIPPER. */
    public RetailShipmentStatusHistory pack(Long actorId, String actorLabel, String note) {
        return shopMove(RetailShipmentStatus.PREPARING, RetailShipmentStatus.AWAITING_SHIPPER, "PACKED", actorId, actorLabel,
            null, note, null);
    }

    /** "Nhận giao": becomes the Staff in charge once (FR-08-060). */
    public RetailShipmentStatusHistory take(Long shipperId, String name, String phone, String actorLabel) {
        if (shipperAccountId != null) throw new IllegalStateException("Đơn đã có người nhận giao.");
        if (shipperId == null || isBlank(name) || isBlank(phone)) {
            throw new IllegalArgumentException("A shipper needs an account, a name and a phone");
        }
        RetailShipmentStatusHistory entry = shopMove(RetailShipmentStatus.AWAITING_SHIPPER, RetailShipmentStatus.SCHEDULING,
            "TAKE", shipperId, actorLabel, null, null, null);
        this.shipperAccountId = shipperId;
        this.shipperName = name.strip();
        this.shipperPhone = phone.strip();
        return entry;
    }

    /** First appointment after calling the customer: SCHEDULING to SCHEDULED (FR-08-061). */
    public RetailShipmentStatusHistory schedule(LocalDate date, RetailDeliverySlot slot, Long actorId, String actorLabel,
                                                String note) {
        requireAppointment(date, slot);
        RetailShipmentStatusHistory entry = shopMove(RetailShipmentStatus.SCHEDULING, RetailShipmentStatus.SCHEDULED,
            "SCHEDULE", actorId, actorLabel, null, note, null, date, slot);
        appoint(date, slot);
        return entry;
    }

    /**
     * New appointment before departure (FR-08-062). A customer reschedule uses one of two; a shop-caused change
     * keeps its reason and is never counted.
     */
    public RetailShipmentStatusHistory reschedule(boolean byCustomer, String shopReason, LocalDate date,
                                                  RetailDeliverySlot slot, Long actorId, String actorLabel, String note) {
        requireAppointment(date, slot);
        if (byCustomer && customerReschedules >= 2) {
            throw new IllegalStateException("Khách đã dời lịch 2 lần; lần xin dời thứ 3 phải ghi là giao thất bại.");
        }
        if (!byCustomer && isBlank(shopReason)) throw new IllegalArgumentException("A shop change needs its reason");
        RetailShipmentStatusHistory entry = shopMove(RetailShipmentStatus.SCHEDULED, RetailShipmentStatus.SCHEDULED,
            byCustomer ? "RESCHEDULE_CUSTOMER" : "RESCHEDULE_SHOP", actorId, actorLabel,
            byCustomer ? null : shopReason, note, null, date, slot);
        if (byCustomer) customerReschedules++;
        appoint(date, slot);
        return entry;
    }

    /** "Bắt đầu giao": SCHEDULED to OUT_FOR_DELIVERY, attempt n = counted failures + 1 (FR-08-063). */
    public RetailShipmentStatusHistory depart(Long actorId, String actorLabel, String note) {
        return shopMove(RetailShipmentStatus.SCHEDULED, RetailShipmentStatus.OUT_FOR_DELIVERY, "DEPART", actorId, actorLabel,
            null, note, failedAttempts + 1, appointmentDate, appointmentSlot);
    }

    /** "Giao thành công" after the joint inspection and signature (FR-08-064). */
    public RetailShipmentStatusHistory deliver(String receiverNameOrNull, Long actorId, String actorLabel, String note) {
        RetailShipmentStatusHistory entry = shopMove(RetailShipmentStatus.OUT_FOR_DELIVERY, RetailShipmentStatus.DELIVERED,
            "DELIVERED", actorId, actorLabel, null, note, failedAttempts + 1, appointmentDate, appointmentSlot);
        this.receiverName = isBlank(receiverNameOrNull) ? null : receiverNameOrNull.strip();
        return entry;
    }

    /** Whether the next counted failure is the third, which sends the goods back (FR-08-063; its photos, FR-08-088). */
    public boolean nextFailureReturns() {
        return failedAttempts + 1 >= 3;
    }

    /**
     * A counted failure (FR-08-063): the first and second go back to SCHEDULING without an appointment, the third
     * to RETURNING, where the service cancels the branch order and requests the goods-only refund (T103).
     */
    public RetailShipmentStatusHistory fail(RetailDeliveryFailureReason reason, Long actorId, String actorLabel, String note) {
        if (reason == null) throw new IllegalArgumentException("A failure needs its reason");
        if (!isShopDelivery()) throw new IllegalStateException("Only a shop delivery records attempts");
        if (!reason.allowedIn(status, customerReschedules)) {
            throw new IllegalStateException(reason.refusal());
        }
        int attempt = failedAttempts + 1;
        RetailShipmentStatus next = nextFailureReturns() ? RetailShipmentStatus.RETURNING : RetailShipmentStatus.SCHEDULING;
        RetailShipmentStatusHistory entry = shopMove(status, next, "FAIL", actorId, actorLabel, reason.name(), note, attempt,
            appointmentDate, appointmentSlot);
        failedAttempts = attempt;
        appointmentDate = null;
        appointmentSlot = null;
        return entry;
    }

    /**
     * "Đồng kiểm không đạt" during an attempt (FR-08-065): OUT_FOR_DELIVERY to RETURNING with the reason; the attempt is
     * not a counted failure. The service cancels the branch order and requests the full refund.
     */
    public RetailShipmentStatusHistory failInspection(RetailInspectionFailureReason reason, Long actorId, String actorLabel,
                                                      String note) {
        if (reason == null) throw new IllegalArgumentException("A failed inspection needs its reason");
        RetailShipmentStatusHistory entry = shopMove(RetailShipmentStatus.OUT_FOR_DELIVERY, RetailShipmentStatus.RETURNING,
            "INSPECTION_FAILED", actorId, actorLabel, reason.name(), note, failedAttempts + 1, appointmentDate, appointmentSlot);
        appointmentDate = null;
        appointmentSlot = null;
        return entry;
    }

    /**
     * "Đã nhận lại hàng" (FR-08-073): RETURNING to RETURNED for a shop delivery or a GHTK shipment. The service returns
     * the goods to the branch's stock in the same transaction.
     */
    public RetailShipmentStatusHistory receiveBack(Long actorId, String actorLabel, String note) {
        if (status != RetailShipmentStatus.RETURNING || !status.canAdvanceTo(fulfilmentMethod, RetailShipmentStatus.RETURNED)) {
            throw new IllegalStateException("Chỉ ghi nhận lại hàng khi đơn đang hoàn về shop.");
        }
        RetailShipmentStatus previous = status;
        this.status = RetailShipmentStatus.RETURNED;
        RetailShipmentStatusHistory entry = new RetailShipmentStatusHistory(this, previous, status, "RECEIVED_BACK", actorId,
            actorLabel, null, note, null, null, null);
        history.add(entry);
        return entry;
    }

    /**
     * "Chuyển sang nhận tại cửa hàng" by the Member (FR-08-068): allowed while a shop delivery is PREPARING,
     * AWAITING_SHIPPER, SCHEDULING or SCHEDULED, or a GHTK shipment is PREPARING or READY_FOR_CARRIER. Ends the shipment.
     */
    public RetailShipmentStatusHistory switchToPickup(Long memberId, String actorLabel) {
        if (!status.canAdvanceTo(fulfilmentMethod, RetailShipmentStatus.SWITCHED_TO_PICKUP)) {
            throw new IllegalStateException("Đơn không còn chuyển sang nhận tại cửa hàng được.");
        }
        RetailShipmentStatus previous = status;
        this.status = RetailShipmentStatus.SWITCHED_TO_PICKUP;
        RetailShipmentStatusHistory entry = new RetailShipmentStatusHistory(this, previous, status, "SWITCH_TO_PICKUP", memberId,
            actorLabel, null, null, null, appointmentDate, appointmentSlot);
        history.add(entry);
        appointmentDate = null;
        appointmentSlot = null;
        return entry;
    }

    private RetailShipmentStatusHistory shopMove(RetailShipmentStatus from, RetailShipmentStatus to, String action,
                                                 Long actorId, String actorLabel, String reason, String note,
                                                 Integer attempt) {
        return shopMove(from, to, action, actorId, actorLabel, reason, note, attempt, null, null);
    }

    private RetailShipmentStatusHistory shopMove(RetailShipmentStatus from, RetailShipmentStatus to, String action,
                                                 Long actorId, String actorLabel, String reason, String note,
                                                 Integer attempt, LocalDate date, RetailDeliverySlot slot) {
        if (!isShopDelivery()) throw new IllegalStateException("Only a shop delivery has this step");
        if (status.isTerminal()) throw new IllegalStateException("Đơn giao đã kết thúc.");
        if (status != from || !status.canAdvanceTo(fulfilmentMethod, to)) {
            throw new IllegalStateException("Không thể " + action + " khi đơn đang ở trạng thái " + status + ".");
        }
        this.status = to;
        RetailShipmentStatusHistory entry = new RetailShipmentStatusHistory(this, from, to, action, actorId, actorLabel,
            reason, note, attempt, date, slot);
        history.add(entry);
        return entry;
    }

    private void appoint(LocalDate date, RetailDeliverySlot slot) {
        this.appointmentDate = date;
        this.appointmentSlot = slot;
    }

    private static void requireAppointment(LocalDate date, RetailDeliverySlot slot) {
        if (date == null || slot == null) throw new IllegalArgumentException("An appointment needs a date and a slot");
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
