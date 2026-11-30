package edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.dao.CustomOrderRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.dao.CustomOrderShipmentRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.dao.CustomOrderShipmentStatusHistoryRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.domain.CustomOrder;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.domain.CustomOrderShipment;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.domain.CustomOrderShipmentStatusHistory;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.facade.CarrierShipmentDtos;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.facade.CustomShipmentCarrierPort;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

/**
 * Service managing custom order fulfillment via Mock GHTK (Method 1B).
 * Enforces role boundaries:
 * - Workshop Staff prepares & advances to READY_FOR_CARRIER.
 * - Carrier (role CARRIER) performs PICKED_UP and DELIVERED.
 * - DELIVERED automatically synchronizes CustomOrder to CLOSED.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class CustomOrderShipmentService implements CustomShipmentCarrierPort {

    private static final SecureRandom RANDOM = new SecureRandom();
    public static final String CUSTOM_SHIPMENT_PREFIX = "CUST_SHIP_";

    private final CustomOrderShipmentRepository shipmentRepository;
    private final CustomOrderRepository customOrderRepository;
    private final CustomOrderShipmentStatusHistoryRepository historyRepository;

    /**
     * Creates a custom order shipment record in PREPARING status with a GHTK tracking number (prefix 'S' + 10 digits).
     * Idempotent: returns existing shipment if already created for this order.
     */
    @Transactional
    public CustomOrderShipment createShipmentForOrder(CustomOrder order) {
        Optional<CustomOrderShipment> existing = shipmentRepository
                .findTopByCustomOrderReferenceOrderByCreatedAtDesc(order.getCustomOrderReference());
        if (existing.isPresent()) {
            return existing.get();
        }

        String trackingNumber = generateGhtkTrackingNumber();
        String shippingAddr = order.getShippingAddress() != null && !order.getShippingAddress().isBlank()
                ? order.getShippingAddress()
                : "Địa chỉ nhận mặc định của khách hàng";
        String recipientName = order.getRecipientName() != null && !order.getRecipientName().isBlank()
                ? order.getRecipientName()
                : "Khách hàng đơn " + order.getCustomOrderReference();
        long shippingFee = order.getShippingFeeVnd() != null ? order.getShippingFeeVnd() : 0L;
        Instant now = Instant.now();

        CustomOrderShipment shipment = CustomOrderShipment.builder()
                .customOrderId(order.getId())
                .customOrderReference(order.getCustomOrderReference())
                .trackingNumber(trackingNumber)
                .carrierService("GHTK")
                .shippingAddress(shippingAddr)
                .recipientName(recipientName)
                .recipientPhone(order.getRecipientPhone())
                .shippingFeeVnd(shippingFee)
                .status("PREPARING")
                .version(1)
                .readyAt(null)
                .createdAt(now)
                .updatedAt(now)
                .build();

        CustomOrderShipment saved = shipmentRepository.save(shipment);
        historyRepository.save(CustomOrderShipmentStatusHistory.builder()
                .shipmentId(saved.getId())
                .status("PREPARING")
                .actorAccountId(null)
                .actorRole("SYSTEM")
                .note("Khởi tạo vận đơn GHTK cho đơn gia công")
                .changedAt(now)
                .build());

        log.info("Created custom order shipment: id={}, tracking={}, orderRef={}",
                saved.getId(), saved.getTrackingNumber(), order.getCustomOrderReference());
        return saved;
    }

    /**
     * Workshop Staff action: pack parcel and advance shipment to READY_FOR_CARRIER ("Chờ GHTK lấy hàng").
     */
    @Transactional
    public CustomOrderShipment staffAdvanceToReadyForCarrier(String customOrderReference) {
        return staffAdvanceToReadyForCarrier(customOrderReference, null);
    }

    @Transactional
    public CustomOrderShipment staffAdvanceToReadyForCarrier(String customOrderReference, Long staffAccountId) {
        CustomOrderShipment found = shipmentRepository
                .findTopByCustomOrderReferenceOrderByCreatedAtDesc(customOrderReference)
                .orElseThrow(() -> new IllegalStateException("Không tìm thấy vận đơn cho đơn " + customOrderReference));
        CustomOrderShipment shipment = shipmentRepository.lockById(found.getId())
                .orElse(found);

        if (!"PREPARING".equalsIgnoreCase(shipment.getStatus())) {
            log.info("Shipment for {} is already at status {}", customOrderReference, shipment.getStatus());
            return shipment;
        }

        Instant now = Instant.now();
        shipment.setStatus("READY_FOR_CARRIER");
        shipment.setReadyAt(now);
        shipment.setUpdatedAt(now);
        CustomOrderShipment updated = shipmentRepository.save(shipment);

        historyRepository.save(CustomOrderShipmentStatusHistory.builder()
                .shipmentId(updated.getId())
                .status("READY_FOR_CARRIER")
                .actorAccountId(staffAccountId)
                .actorRole("STAFF")
                .note("Đóng gói xong & bàn giao bưu tá GHTK")
                .changedAt(now)
                .build());

        log.info("Staff advanced custom shipment {} to READY_FOR_CARRIER", customOrderReference);
        return updated;
    }

    /**
     * Resolves shipment details by order reference.
     */
    @Transactional(readOnly = true)
    public Optional<CustomOrderShipment> findByCustomOrderReference(String customOrderReference) {
        return shipmentRepository.findTopByCustomOrderReferenceOrderByCreatedAtDesc(customOrderReference);
    }

    /**
     * Lists custom shipments converted to CarrierShipmentDtos.Shipment for unified carrier portal view.
     */
    @Transactional(readOnly = true, isolation = Isolation.READ_COMMITTED)
    public List<CarrierShipmentDtos.Shipment> listForCarrier() {
        return shipmentRepository.findAllByOrderByCreatedAtDesc().stream()
                .map(this::toCarrierDto)
                .toList();
    }

    /**
     * Checks if a shipment ID belongs to custom order shipments.
     */
    public boolean isCustomShipment(String shipmentId) {
        if (shipmentId == null) return false;
        if (shipmentId.startsWith(CUSTOM_SHIPMENT_PREFIX)) return true;
        try {
            Long id = Long.parseLong(shipmentId);
            return shipmentRepository.existsById(id);
        } catch (NumberFormatException ignored) {
            return false;
        }
    }

    /**
     * Transitions a custom shipment through courier actions:
     * - PICKED_UP ("Đã lấy hàng"): READY_FOR_CARRIER -> HANDED_TO_CARRIER
     * - DELIVERED ("Giao thành công"): HANDED_TO_CARRIER -> DELIVERED -> synchronizes CustomOrder to CLOSED.
     */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public CarrierShipmentDtos.TransitionResult transitionCustomShipment(
            String shipmentId,
            String action,
            Integer expectedVersion
    ) {
        Long rawId = parseShipmentId(shipmentId);
        CustomOrderShipment shipment = shipmentRepository.lockById(rawId)
                .orElseThrow(() -> new IllegalArgumentException("Custom shipment does not exist: " + shipmentId));

        if (expectedVersion != null && !expectedVersion.equals(shipment.getVersion())) {
            throw new IllegalStateException("Đơn vừa được cập nhật, hãy tải lại danh sách.");
        }

        String currentStatus = shipment.getStatus();
        String nextStatus;
        Instant now = Instant.now();

        switch (action == null ? "" : action) {
            case "PICKED_UP" -> {
                if (!"READY_FOR_CARRIER".equalsIgnoreCase(currentStatus)) {
                    throw new IllegalStateException("Chỉ lấy được hàng khi xưởng đã chuẩn bị xong (READY_FOR_CARRIER).");
                }
                nextStatus = "HANDED_TO_CARRIER";
                shipment.setPickedUpAt(now);
            }
            case "DELIVERED" -> {
                if (!"HANDED_TO_CARRIER".equalsIgnoreCase(currentStatus)) {
                    throw new IllegalStateException("Chỉ giao thành công được đơn đang trên đường giao (HANDED_TO_CARRIER).");
                }
                nextStatus = "DELIVERED";
                shipment.setDeliveredAt(now);
            }
            default -> throw new IllegalArgumentException("Hành động của bưu tá không hợp lệ: " + action);
        }

        shipment.setStatus(nextStatus);
        shipment.setUpdatedAt(now);
        shipmentRepository.saveAndFlush(shipment);

        historyRepository.save(CustomOrderShipmentStatusHistory.builder()
                .shipmentId(shipment.getId())
                .status(nextStatus)
                .actorAccountId(null)
                .actorRole("CARRIER")
                .note("PICKED_UP".equals(action) ? "Bưu tá GHTK đã lấy hàng" : "Bưu tá GHTK đã giao hàng thành công")
                .changedAt(now)
                .build());

        // Sync with CustomOrder lifecycle
        if ("HANDED_TO_CARRIER".equals(nextStatus)) {
            customOrderRepository.findByCustomOrderReference(shipment.getCustomOrderReference())
                    .ifPresent(order -> {
                        order.setStatus("DELIVERING");
                        order.setFulfilmentStatus("HANDED_TO_CARRIER");
                        order.setUpdatedAt(now);
                        customOrderRepository.save(order);
                        log.info("CustomOrder {} updated to DELIVERING upon courier PICKED_UP confirmation",
                                order.getCustomOrderReference());
                    });
        } else if ("DELIVERED".equals(nextStatus)) {
            customOrderRepository.findByCustomOrderReference(shipment.getCustomOrderReference())
                    .ifPresent(order -> {
                        order.setStatus("CLOSED");
                        order.setFulfilmentStatus("DELIVERED");
                        order.setUpdatedAt(now);
                        customOrderRepository.save(order);
                        log.info("CustomOrder {} successfully CLOSED upon carrier DELIVERED confirmation",
                                order.getCustomOrderReference());
                    });
        }

        return new CarrierShipmentDtos.TransitionResult(
                shipmentId,
                nextStatus,
                shipment.getVersion(),
                shipment.getUpdatedAt()
        );
    }

    public CarrierShipmentDtos.Shipment toCarrierDto(CustomOrderShipment shipment) {
        String carrierId = CUSTOM_SHIPMENT_PREFIX + shipment.getId();
        ParsedAddress address = parseAddress(shipment.getShippingAddress());
        return new CarrierShipmentDtos.Shipment(
                carrierId,
                shipment.getTrackingNumber(),
                shipment.getStatus(),
                shipment.getVersion() != null ? shipment.getVersion() : 1,
                shipment.getCustomOrderReference(),
                1L, // pickupLocationId: Mland Central Workshop (HN-HOANKIEM, id = 1)
                shipment.getRecipientName() != null ? shipment.getRecipientName() : "Khách hàng Mland",
                shipment.getRecipientPhone() != null ? shipment.getRecipientPhone() : "---",
                address.street(),
                address.ward(),
                address.district(),
                address.province(),
                1, // itemQuantity
                String.valueOf(shipment.getShippingFeeVnd() != null ? shipment.getShippingFeeVnd() : 0L),
                shipment.getCreatedAt(),
                shipment.getReadyAt(),
                shipment.getPickedUpAt(),
                shipment.getDeliveredAt(),
                shipment.getUpdatedAt()
        );
    }

    private record ParsedAddress(String street, String ward, String district, String province) {}

    private static ParsedAddress parseAddress(String rawAddress) {
        if (rawAddress == null || rawAddress.isBlank()) {
            return new ParsedAddress("Địa chỉ nhận mặc định của khách hàng", null, null, null);
        }
        String[] parts = java.util.Arrays.stream(rawAddress.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .toArray(String[]::new);
        if (parts.length >= 4) {
            String province = parts[parts.length - 1];
            String district = parts[parts.length - 2];
            String ward = parts[parts.length - 3];
            String street = String.join(", ", java.util.Arrays.copyOfRange(parts, 0, parts.length - 3));
            return new ParsedAddress(street, ward, district, province);
        } else if (parts.length == 3) {
            String province = parts[2];
            String ward = parts[1];
            String street = parts[0];
            return new ParsedAddress(street, ward, null, province);
        }
        return new ParsedAddress(rawAddress, null, null, null);
    }

    private Long parseShipmentId(String shipmentId) {
        if (shipmentId.startsWith(CUSTOM_SHIPMENT_PREFIX)) {
            return Long.parseLong(shipmentId.substring(CUSTOM_SHIPMENT_PREFIX.length()));
        }
        return Long.parseLong(shipmentId);
    }

    private String generateGhtkTrackingNumber() {
        // GHTK standard format: prefix 'S' followed by 10 digits
        long digits = 1_000_000_000L + (long) (RANDOM.nextDouble() * 8_999_999_999L);
        return "S" + digits;
    }
}
