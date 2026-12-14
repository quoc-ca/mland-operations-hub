package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.RetailShipmentRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.PaymentState;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailOrder;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailRefundCause;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailShipment;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailShipmentStatus;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;

import static edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailShipmentStatus.DELIVERED;
import static edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailShipmentStatus.HANDED_TO_CARRIER;
import static edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailShipmentStatus.IN_TRANSIT;
import static edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailShipmentStatus.PREPARING;
import static edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailShipmentStatus.READY_FOR_CARRIER;
import static edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailShipmentStatus.RETURNING;

/**
 * Live GHTK shipments (Session 2026-12-11, FR-08-079 to FR-08-084). Every method works on a locked shipment inside the
 * caller's or its own transaction; GHTK is called while the row is locked so a Staff step, the webhook, the job and a
 * Member switch never act on the same order at once.
 */
@Service
public class GhtkShipmentService {
    /** GHTK marks these as shipper notes, not statuses (FR-08-082). */
    static final Set<Integer> INFORMATIONAL = Set.of(45, 49, 123, 127, 128, 410);
    /** Statuses whose GHTK status is still read. */
    static final Set<RetailShipmentStatus> FOLLOWED = Set.of(READY_FOR_CARRIER, HANDED_TO_CARRIER, IN_TRANSIT);

    private final GhtkShipmentGateway gateway;
    private final GhtkShipmentProperties properties;
    private final GhtkQuoteProperties connection;
    private final RetailShipmentRepository shipments;
    private final RetailRefundService refunds;
    private final Clock clock;

    @Autowired
    public GhtkShipmentService(GhtkShipmentGateway gateway, GhtkShipmentProperties properties, GhtkQuoteProperties connection,
                               RetailShipmentRepository shipments, RetailRefundService refunds) {
        this(gateway, properties, connection, shipments, refunds, Clock.systemUTC());
    }

    GhtkShipmentService(GhtkShipmentGateway gateway, GhtkShipmentProperties properties, GhtkQuoteProperties connection,
                        RetailShipmentRepository shipments, RetailRefundService refunds, Clock clock) {
        this.gateway = gateway;
        this.properties = properties;
        this.connection = connection;
        this.shipments = shipments;
        this.refunds = refunds;
        this.clock = clock;
    }

    /**
     * "Đã chuẩn bị xong" of every GHTK shipment goes to GHTK (Session 2026-12-12): retail GHTK orders no longer use the
     * simulated partner portal, so with the switch off or without GHTK configuration the packing answers 503 instead
     * of a simulated step.
     */
    public boolean handles(RetailShipment shipment) {
        return !shipment.isShopDelivery();
    }

    /**
     * FR-08-079, FR-08-080. A refusal or an unclear answer keeps the shipment PREPARING and is committed, so Staff see
     * it on the card; only a refused token or missing configuration fails the request (nothing sent or created).
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public void createAtPacking(RetailShipment shipment, Long actorId, String actorLabel) {
        if (!properties.canCreate(connection)) {
            throw new RetailIntegrationUnavailableException("GHTK chưa được cấu hình đủ để tạo đơn.");
        }
        String partnerOrderId = shipment.ghtkPartnerOrderIdForRound();
        Instant now = clock.instant();
        if (shipment.isGhtkCreationUnknown()) {
            Optional<GhtkShipmentGateway.Status> existing = gateway.findByPartnerOrderId(partnerOrderId);
            if (existing.isPresent()) {
                adopt(shipment, existing.get(), actorId, actorLabel, now);
                return;
            }
        }
        // The switch only stops new creations; an order already at GHTK is still adopted above and followed (sync, webhook).
        if (!properties.isEnabled()) {
            throw new RetailIntegrationUnavailableException("Tạo đơn GHTK đang tắt.");
        }
        switch (gateway.create(request(shipment, partnerOrderId))) {
            case GhtkShipmentGateway.Created created -> shipment.ghtkCreated(created.label(), created.fee(),
                created.estimatedPick(), created.estimatedDelivery(), created.statusCode(), now, actorId, actorLabel);
            case GhtkShipmentGateway.AlreadyExists exists ->
                shipment.ghtkCreated(exists.label(), null, null, null, null, now, actorId, actorLabel);
            case GhtkShipmentGateway.Refused refused -> shipment.ghtkCreationFailed(refused.message());
            case GhtkShipmentGateway.Unknown unknown -> shipment.ghtkCreationUnknown();
        }
    }

    /** FR-08-084: one shipment of the status job. */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void sync(String shipmentId) {
        shipments.lockById(shipmentId).filter(RetailShipment::isLiveGhtk).ifPresent(shipment -> {
            refresh(shipment, null, null);
            shipments.flush();
        });
    }

    /**
     * FR-08-083: GHTK called the webhook. The body is only a hint of which order changed; the status applied is the
     * one read back from GHTK. The reason code of the body is kept only when GHTK confirms the same status.
     */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void onWebhook(String label, String partnerOrderId, Integer statusId, String reasonCode) {
        Optional<String> id = (hasText(label) ? shipments.findIdByGhtkLabel(label) : Optional.<String>empty())
            .or(() -> hasText(partnerOrderId) ? shipments.findIdByGhtkPartnerOrderId(partnerOrderId) : Optional.empty());
        id.flatMap(shipments::lockById).filter(RetailShipment::isLiveGhtk).ifPresent(shipment -> {
            refresh(shipment, statusId, reasonCode);
            shipments.flush();
        });
    }

    /** GHTK statuses before the shipper has the parcel (FR-08-082: the shipment stays READY_FOR_CARRIER). */
    static final Set<Integer> NOT_PICKED_UP = Set.of(1, 2, 7, 8, 12);

    /**
     * FR-08-081: before a live GHTK order turns into a pickup, GHTK must have cancelled it. GHTK's answer to a cancel is
     * not reliable and its status may lag behind the cancel, so the status is read a few times; only -1 lets the switch
     * go on. A status after pickup refuses the switch before any cancel is sent. When GHTK still shows a status before
     * pickup (or none) after the cancel, the switch request is kept and {@link RetailSwitchPendingException} is thrown
     * without rolling back: GHTK's -1 then finishes the switch (Session 2026-12-14).
     */
    @Transactional(propagation = Propagation.MANDATORY, noRollbackFor = RetailSwitchPendingException.class)
    public void releaseForSwitch(RetailShipment shipment) {
        if (shipment.isShopDelivery() || !shipment.isLiveGhtk()
            || !shipment.getStatus().canAdvanceTo(shipment.getFulfilmentMethod(), RetailShipmentStatus.SWITCHED_TO_PICKUP)) {
            return;
        }
        String label = shipment.getGhtkLabel();
        // A creation left UNKNOWN, or turned FAILED by the job before GHTK showed it, may still exist at GHTK: look it up by
        // partner id so a switch never leaves a live GHTK order behind (review 2026-12-14).
        if (label == null && shipment.getGhtkPartnerOrderId() != null) {
            label = gateway.findByPartnerOrderId(shipment.getGhtkPartnerOrderId()).map(GhtkShipmentGateway.Status::label).orElse(null);
        }
        if (label == null) return;
        int status = statusOf(label);
        if (status == -1) return;
        if (status != Integer.MIN_VALUE && !NOT_PICKED_UP.contains(status)) throw switchNotAllowed();
        gateway.cancel(label);
        status = statusOf(label);
        for (int read = 1; read < Math.max(1, properties.getSwitchCancelReads()) && status != -1
            && (status == Integer.MIN_VALUE || NOT_PICKED_UP.contains(status)); read++) {
            pause(properties.getSwitchCancelWaitMs());
            status = statusOf(label);
        }
        if (status == -1) return;
        if (status == Integer.MIN_VALUE || NOT_PICKED_UP.contains(status)) {
            Long memberId = shipment.getGroupedCheckout().getMemberAccountId();
            shipment.switchCancelRequested(label, memberId, "MEMBER#" + memberId);
            throw new RetailSwitchPendingException();
        }
        throw switchNotAllowed();
    }

    private static RetailConflictException switchNotAllowed() {
        return new RetailConflictException("RETAIL_SWITCH_NOT_ALLOWED",
            "GHTK đã lấy hàng, đơn không còn chuyển sang nhận tại cửa hàng được.");
    }

    /**
     * FR-08-081 (Session 2026-12-14): GHTK shows -1 for an order the Member asked to switch to pickup, so the switch the
     * Member asked for is finished here, as {@link RetailPickupSwitchService} would: the parcel is packed, so the order
     * is ready for pickup at once with its delivery-fee refund. False when the order can no longer switch.
     */
    private boolean finishRequestedSwitch(RetailShipment shipment, Long memberId, Instant now) {
        RetailOrder order = shipment.getBranchOrder();
        if (memberId == null || order.getPaymentState() != PaymentState.PAID || order.getCancelledAt() != null
            || order.isPickup()) {
            return false;
        }
        shipment.switchToPickup(memberId, "MEMBER#" + memberId);
        order.switchToPickup(now, true);
        refunds.request(order, RetailRefundCause.SWITCHED_TO_PICKUP, now);
        return true;
    }

    private static void pause(long millis) {
        if (millis <= 0) return;
        try {
            Thread.sleep(millis);
        } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
        }
    }

    private int statusOf(String label) {
        return gateway.findByLabel(label).map(GhtkShipmentGateway.Status::statusCode).orElse(Integer.MIN_VALUE);
    }

    private void refresh(RetailShipment shipment, Integer hintedStatus, String hintedReason) {
        Instant now = clock.instant();
        if (shipment.getStatus() == PREPARING && shipment.isGhtkCreationUnknown()) {
            Optional<GhtkShipmentGateway.Status> found = gateway.findByPartnerOrderId(shipment.ghtkPartnerOrderIdForRound());
            if (found.isPresent()) adopt(shipment, found.get(), null, RetailShipment.GHTK_ACTOR, now);
            else shipment.ghtkCreationFailed("GHTK chưa nhận đơn này. Hãy bấm \"Đã chuẩn bị xong\" lại.");
            return;
        }
        if (shipment.getGhtkLabel() == null || !FOLLOWED.contains(shipment.getStatus())) {
            shipment.ghtkRead(now);
            return;
        }
        Optional<GhtkShipmentGateway.Status> status = gateway.findByLabel(shipment.getGhtkLabel());
        if (status.isEmpty()) {
            shipment.ghtkRead(now);
            return;
        }
        int code = status.get().statusCode();
        apply(shipment, code, Objects.equals(hintedStatus, code) ? hintedReason : null, status.get().modifiedAt(), now);
    }

    private void adopt(RetailShipment shipment, GhtkShipmentGateway.Status status, Long actorId, String actorLabel, Instant now) {
        String label = status.label() != null ? status.label() : shipment.getGhtkPartnerOrderId();
        shipment.ghtkCreated(label, status.fee(), status.estimatedPick(), status.estimatedDelivery(), status.statusCode(), now,
            actorId, actorLabel);
        apply(shipment, status.statusCode(), null, status.modifiedAt(), now);
    }

    /** FR-08-082: GHTK's status mapped forward only; a jump applies the moves in between. */
    void apply(RetailShipment shipment, int code, String reasonCode, Instant statusAt, Instant now) {
        if (INFORMATIONAL.contains(code)) {
            shipment.ghtkRead(now);
            return;
        }
        shipment.ghtkReported(code, reasonCode, statusAt, now);
        RetailOrder order = shipment.getBranchOrder();
        if (code == -1) {
            if (shipment.getStatus() == READY_FOR_CARRIER) {
                Long requestedBy = shipment.switchRequestedBy(shipment.getGhtkLabel()).orElse(null);
                if (requestedBy != null && finishRequestedSwitch(shipment, requestedBy, now)) return;
                shipment.ghtkCancelled(reasonCode);
                order.syncShipmentFulfilmentState(shipment.getStatus());
            }
            return;
        }
        RetailShipmentStatus target = target(code);
        if (target == null || !FOLLOWED.contains(shipment.getStatus()) || rank(target) <= rank(shipment.getStatus())) return;
        while (rank(shipment.getStatus()) < rank(target)) {
            shipment.ghtkMove(shipment.getStatus() == READY_FOR_CARRIER ? HANDED_TO_CARRIER : target, code, reasonCode);
        }
        if (shipment.getStatus() == RETURNING && !order.isCancelledAfterPayment()) {
            // Session 2026-12-11: a parcel GHTK returns is CARRIER_RETURNED, goods-only refund (FR-08-071).
            order.cancelAfterPayment(RetailRefundCause.CARRIER_RETURNED, now);
            refunds.request(order, RetailRefundCause.CARRIER_RETURNED, now);
        }
        order.syncShipmentFulfilmentState(shipment.getStatus());
    }

    static RetailShipmentStatus target(int code) {
        return switch (code) {
            case 1, 2, 7, 8, 12 -> READY_FOR_CARRIER;
            case 3, 4, 9, 10 -> HANDED_TO_CARRIER;
            case 5, 6 -> DELIVERED;
            case 11, 20, 21 -> RETURNING;
            default -> null;
        };
    }

    private static int rank(RetailShipmentStatus status) {
        return switch (status) {
            case PREPARING -> 0;
            case READY_FOR_CARRIER -> 1;
            case HANDED_TO_CARRIER, IN_TRANSIT -> 2;
            default -> 3;
        };
    }

    private static GhtkShipmentGateway.CreateRequest request(RetailShipment shipment, String partnerOrderId) {
        RetailOrder order = shipment.getBranchOrder();
        int rings = order.getItems().stream().mapToInt(item -> item.getQuantity()).sum();
        return new GhtkShipmentGateway.CreateRequest(partnerOrderId, rings, order.getSubtotal(), shipment.getRecipientName(),
            shipment.getRecipientPhone(), shipment.getRecipientAddress(), shipment.getWardName(), shipment.getDistrictName(),
            shipment.getProvinceName());
    }

    private static boolean hasText(String value) {
        return value != null && !value.isBlank();
    }
}
