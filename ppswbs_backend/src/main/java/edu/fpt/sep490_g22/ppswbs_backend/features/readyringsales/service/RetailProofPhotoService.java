package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.StaffContactFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.SharedMediaException;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.SharedMediaFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.RetailOrderRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.RetailShipmentProofPhotoRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.RetailShipmentRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto.ProofPhotoDtos;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailShipment;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailShipmentProofPhoto;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailShipmentStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailShipmentStatusHistory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Proof photos of shop delivery steps (Session 2026-12-19, FR-08-088 to FR-08-094) through FE-02
 * {@link SharedMediaFacade}: Staff upload an image as soon as they choose it (attached to nothing; FE-02 cleanup
 * deletes it after 24 hours), the step attaches its photos in its own transaction, and the photos are read only by the
 * Staff and Manager of the branch and the Member who placed the order. Image bytes and links are never logged.
 */
@Service
public class RetailProofPhotoService {
    public static final String OWNER_MODULE = "readyringsales";
    static final int MAX_PHOTOS = 3;
    /** States from which DELIVERED, INSPECTION_FAILED or FAIL can still be recorded (FR-08-089). */
    static final Set<RetailShipmentStatus> UPLOAD_STATES = EnumSet.of(RetailShipmentStatus.SCHEDULING,
        RetailShipmentStatus.SCHEDULED, RetailShipmentStatus.OUT_FOR_DELIVERY);

    private final SharedMediaFacade media;
    private final RetailShipmentRepository shipments;
    private final RetailShipmentProofPhotoRepository photos;
    private final RetailOrderRepository orders;
    private final StaffContactFacade contacts;

    public RetailProofPhotoService(SharedMediaFacade media, RetailShipmentRepository shipments,
                                   RetailShipmentProofPhotoRepository photos, RetailOrderRepository orders,
                                   StaffContactFacade contacts) {
        this.media = media;
        this.shipments = shipments;
        this.photos = photos;
        this.orders = orders;
        this.contacts = contacts;
    }

    /** FR-08-089: stores one image for a later step of a shop delivery; nothing is attached yet. */
    public ProofPhotoDtos.UploadResult upload(CurrentAccountActor actor, String shipmentId, String idempotencyKey,
                                              String contentType, byte[] bytes) {
        requireActive(actor, Set.of(ActorRole.STAFF), "Chỉ Nhân viên của chi nhánh tải ảnh giao hàng.");
        RetailShipment shipment = shipments.findByIdAndLocationIdIn(shipmentId, actor.activeLocationIds())
            .orElseThrow(() -> new RetailNotFoundException("Retail shipment does not exist"));
        if (!shipment.isShopDelivery() || !UPLOAD_STATES.contains(shipment.getStatus())) {
            throw new RetailConflictException("RETAIL_SHIPMENT_STEP_REFUSED",
                "Chỉ tải ảnh cho đơn shop tự giao đang chờ hẹn, đã hẹn hoặc đang giao.");
        }
        UUID commandId = parseKey(idempotencyKey);
        if (bytes == null || bytes.length == 0) throw invalid("Tệp ảnh trống.");
        try {
            SharedMediaFacade.UploadResult stored = media.upload(String.valueOf(actor.accountId()), commandId, contentType, bytes);
            return new ProofPhotoDtos.UploadResult(stored.mediaId(), stored.contentType(), stored.byteCount());
        } catch (SharedMediaException ex) {
            throw switch (ex.reason()) {
                case MEDIA_TOO_LARGE -> tooLarge();
                case INVALID_MEDIA -> invalid("Chỉ nhận ảnh JPEG, PNG hoặc WebP.");
                case IDEMPOTENCY_CONFLICT -> new RetailProofPhotoException(HttpStatus.CONFLICT,
                    "RETAIL_PROOF_PHOTO_IDEMPOTENCY_CONFLICT", "Khóa Idempotency-Key đã dùng cho một ảnh khác.");
                case DEPENDENCY_UNAVAILABLE, NOT_FOUND -> storageUnavailable();
            };
        }
    }

    /**
     * FR-08-088 (amended 2026-12-20): the photo count of a step, checked before the step changes anything, on a shop
     * delivery: DELIVERED 1–3, INSPECTION_FAILED 2–3, the FAIL that sends the goods back (the third counted failure,
     * {@code failureReturns}) 1–3. A first or second FAIL, every other action and a GHTK shipment take none.
     */
    public static void requireCount(String action, boolean shopDelivery, boolean failureReturns, List<UUID> ids) {
        int count = ids == null ? 0 : ids.size();
        if (count > MAX_PHOTOS || (ids != null && (ids.stream().anyMatch(java.util.Objects::isNull)
            || new HashSet<>(ids).size() != count))) {
            throw new RetailProofPhotoException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "proofPhotoIds is invalid");
        }
        int minimum = switch (action) {
            case "DELIVERED" -> 1;
            case "INSPECTION_FAILED" -> 2;
            case "FAIL" -> failureReturns ? 1 : -1;
            default -> -1;
        };
        if (count > 0 && (minimum < 0 || !shopDelivery)) {
            throw new RetailConflictException("RETAIL_PROOF_PHOTOS_NOT_ALLOWED", "Bước này không đính kèm ảnh.");
        }
        if (shopDelivery && count < minimum) {
            throw new RetailConflictException("RETAIL_PROOF_PHOTOS_REQUIRED", minimum == 2
                ? "Cần ít nhất 2 ảnh: tem kiện hàng và chỗ sai hoặc hỏng."
                : "FAIL".equals(action)
                    ? "Lần giao không thành công thứ 3 sẽ hoàn hàng về shop, cần ít nhất 1 ảnh làm bằng chứng."
                    : "Cần ít nhất 1 ảnh giao hàng.");
        }
    }

    /**
     * FR-08-090: attaches the step's photos in the caller's transaction, after the history entry was flushed. Any
     * failure is thrown, so the whole step rolls back.
     */
    @Transactional(propagation = org.springframework.transaction.annotation.Propagation.MANDATORY)
    public void attach(CurrentAccountActor actor, RetailShipment shipment, RetailShipmentStatusHistory step,
                       List<UUID> ids, Instant at) {
        if (ids == null || ids.isEmpty()) return;
        if (photos.existsByMediaIdIn(ids.stream().map(UUID::toString).toList())) throw invalidPhoto();
        String actorId = String.valueOf(actor.accountId());
        String name = staffName(actor.accountId());
        for (int i = 0; i < ids.size(); i++) {
            try {
                media.attachOwned(actorId, OWNER_MODULE, ownerRef(shipment.getId()), ids.get(i));
            } catch (SharedMediaException ex) {
                if (ex.reason() == SharedMediaException.Reason.DEPENDENCY_UNAVAILABLE) throw storageUnavailable();
                throw invalidPhoto();
            }
            photos.save(new RetailShipmentProofPhoto(shipment.getId(), step.getId(), ids.get(i), i + 1,
                actor.accountId(), name, at));
        }
        try {
            photos.flush();
        } catch (DataIntegrityViolationException ex) {
            // Another step attached the same image at the same time (unique media_id).
            throw invalidPhoto();
        }
    }

    /** Photo count per history entry id of one shipment (Staff history, FR-08-092). */
    public Map<String, Integer> countsByHistory(String shipmentId) {
        Map<String, Integer> counts = new HashMap<>();
        for (Object[] row : photos.countByHistory(shipmentId)) {
            counts.put((String) row[0], ((Number) row[1]).intValue());
        }
        return counts;
    }

    public int countForShipment(String shipmentId) {
        return (int) photos.countByShipmentId(shipmentId);
    }

    /** FR-08-092: Staff or a Manager of the branch; a shipment of another branch is 404. */
    @Transactional(readOnly = true)
    public ProofPhotoDtos.PhotoList listForStaff(CurrentAccountActor actor, String shipmentId) {
        return list(staffShipment(actor, shipmentId));
    }

    public ProofPhotoDtos.Content openForStaff(CurrentAccountActor actor, String shipmentId, String photoId) {
        return open(staffShipment(actor, shipmentId).getId(), photoId);
    }

    /** FR-08-092: only the Member who placed the order; anyone else gets 404. */
    @Transactional(readOnly = true)
    public ProofPhotoDtos.PhotoList listForMember(Long memberId, String orderId) {
        RetailShipment shipment = memberShipment(memberId, orderId);
        return shipment == null ? new ProofPhotoDtos.PhotoList(List.of()) : list(shipment);
    }

    public ProofPhotoDtos.Content openForMember(Long memberId, String orderId, String photoId) {
        RetailShipment shipment = memberShipment(memberId, orderId);
        if (shipment == null) throw new RetailNotFoundException("Proof photo does not exist");
        return open(shipment.getId(), photoId);
    }

    static String ownerRef(String shipmentId) {
        return "retail-shipment:" + shipmentId;
    }

    private ProofPhotoDtos.PhotoList list(RetailShipment shipment) {
        Map<String, RetailShipmentStatusHistory> steps = shipment.getHistory().stream()
            .collect(Collectors.toMap(RetailShipmentStatusHistory::getId, Function.identity(), (first, second) -> first));
        String orderCode = RetailOrderCodes.of(shipment.getBranchOrder().getId(), shipment.getGroupedCheckout().getCreatedAt());
        List<ProofPhotoDtos.Photo> list = photos.findAllByShipmentIdOrderByCreatedAtAscPositionAsc(shipment.getId()).stream()
            .map(photo -> {
                RetailShipmentStatusHistory step = steps.get(photo.getHistoryId());
                return new ProofPhotoDtos.Photo(photo.getId(), photo.getHistoryId(), step == null ? null : step.getAction(),
                    step == null ? null : step.getReason(), photo.getPosition(), orderCode,
                    step == null ? photo.getCreatedAt() : step.getCreatedAt(), photo.getRecordedByName());
            })
            .toList();
        return new ProofPhotoDtos.PhotoList(list);
    }

    private ProofPhotoDtos.Content open(String shipmentId, String photoId) {
        RetailShipmentProofPhoto photo = photos.findByIdAndShipmentId(photoId, shipmentId)
            .orElseThrow(() -> new RetailNotFoundException("Proof photo does not exist"));
        try {
            SharedMediaFacade.Content content = media.open(OWNER_MODULE, ownerRef(shipmentId), photo.mediaUuid());
            return new ProofPhotoDtos.Content(content.contentType(), content.content());
        } catch (SharedMediaException ex) {
            if (ex.reason() == SharedMediaException.Reason.DEPENDENCY_UNAVAILABLE) throw storageUnavailable();
            throw new RetailNotFoundException("Proof photo does not exist");
        }
    }

    private RetailShipment staffShipment(CurrentAccountActor actor, String shipmentId) {
        requireActive(actor, Set.of(ActorRole.STAFF, ActorRole.MANAGER), "Only active Staff or Manager can view proof photos");
        return shipments.findByIdAndLocationIdIn(shipmentId, actor.activeLocationIds())
            .orElseThrow(() -> new RetailNotFoundException("Retail shipment does not exist"));
    }

    /** The shipment of the Member's own order; null for an own order without a shipment (pickup). */
    private RetailShipment memberShipment(Long memberId, String orderId) {
        orders.findOwnedOrder(memberId, orderId).orElseThrow(() -> new RetailNotFoundException("Retail order does not exist"));
        return shipments.findWithHistoryByBranchOrderId(orderId).orElse(null);
    }

    private String staffName(Long accountId) {
        return contacts.findContact(accountId).map(StaffContactFacade.StaffContact::fullName)
            .filter(name -> name != null && !name.isBlank()).orElse("#" + accountId); // caption: "Nhân viên #12"
    }

    private static void requireActive(CurrentAccountActor actor, Set<ActorRole> roles, String refusal) {
        if (actor == null || actor.accountId() == null) {
            throw new RetailUnauthorizedException("An authenticated staff actor is required");
        }
        if (actor.status() != ActorStatus.ACTIVE || !roles.contains(actor.role())) {
            throw new RetailAccessDeniedException(refusal);
        }
        if (actor.activeLocationIds().isEmpty()) {
            throw new RetailAccessDeniedException("No assigned branch location for this actor");
        }
    }

    private static UUID parseKey(String key) {
        try {
            return UUID.fromString(key == null ? "" : key.strip());
        } catch (IllegalArgumentException ex) {
            throw invalid("Idempotency-Key phải là UUID.");
        }
    }

    private static RetailProofPhotoException invalid(String message) {
        return new RetailProofPhotoException(HttpStatus.BAD_REQUEST, "RETAIL_PROOF_PHOTO_INVALID", message);
    }

    static RetailProofPhotoException tooLarge() {
        return new RetailProofPhotoException(HttpStatus.PAYLOAD_TOO_LARGE, "RETAIL_PROOF_PHOTO_TOO_LARGE",
            "Ảnh vượt quá 5 MB.");
    }

    private static RetailProofPhotoException storageUnavailable() {
        return new RetailProofPhotoException(HttpStatus.SERVICE_UNAVAILABLE, "RETAIL_PROOF_PHOTO_STORAGE_UNAVAILABLE",
            "Kho ảnh tạm thời không dùng được. Vui lòng thử lại sau.");
    }

    private static RetailConflictException invalidPhoto() {
        return new RetailConflictException("RETAIL_PROOF_PHOTO_INVALID",
            "Ảnh không hợp lệ, đã hết hạn hoặc đã dùng cho bước khác. Hãy tải lại ảnh.");
    }
}
