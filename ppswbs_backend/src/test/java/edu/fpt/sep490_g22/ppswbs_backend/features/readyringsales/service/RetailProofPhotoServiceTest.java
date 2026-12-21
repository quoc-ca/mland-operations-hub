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
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.GroupedCheckout;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailOrder;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailShipment;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailShipmentProofPhoto;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailShipmentStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailShipmentStatusHistory;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;

import java.io.ByteArrayInputStream;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** T132 (Session 2026-12-19, FR-08-088 to FR-08-094): upload, attach and read of shop delivery proof photos. */
class RetailProofPhotoServiceTest {
    private static final String KEY = "6f1f7a4e-3b1c-4d5e-9f00-000000000001";
    private static final UUID MEDIA_1 = UUID.fromString("00000000-0000-0000-0000-0000000000a1");
    private static final UUID MEDIA_2 = UUID.fromString("00000000-0000-0000-0000-0000000000a2");
    private static final byte[] JPEG = {1, 2, 3};

    private final SharedMediaFacade media = mock(SharedMediaFacade.class);
    private final RetailShipmentRepository shipments = mock(RetailShipmentRepository.class);
    private final RetailShipmentProofPhotoRepository photos = mock(RetailShipmentProofPhotoRepository.class);
    private final RetailOrderRepository orders = mock(RetailOrderRepository.class);
    private final StaffContactFacade contacts = mock(StaffContactFacade.class);
    private final RetailProofPhotoService service = new RetailProofPhotoService(media, shipments, photos, orders, contacts);
    private RetailShipment shipment;
    private RetailOrder order;

    private static CurrentAccountActor actor(long id, ActorRole role, List<Long> locations) {
        return new CurrentAccountActor(id, role, ActorStatus.ACTIVE, true, locations);
    }

    private static CurrentAccountActor staff(long id) {
        return actor(id, ActorRole.STAFF, List.of(5L));
    }

    @BeforeEach
    void setUp() {
        var checkout = new GroupedCheckout(1L, "key", 0, BigDecimal.valueOf(2_030_000), BigDecimal.ZERO, BigDecimal.ZERO);
        ReflectionTestUtils.setField(checkout, "createdAt", Instant.parse("2026-12-19T03:00:00Z"));
        order = new RetailOrder(checkout, 5L, "SHOP_DELIVERY", BigDecimal.valueOf(2_000_000), BigDecimal.valueOf(30_000),
            BigDecimal.ZERO);
        ReflectionTestUtils.setField(order, "id", "order-1");
        shipment = new RetailShipment(checkout, order, "S0000000001", "Nguyễn Văn A", "0901234567", "12 Lý Thường Kiệt",
            "Thành phố Hà Nội", null, "Phường Cửa Nam");
        ReflectionTestUtils.setField(shipment, "id", "ship-1");
        ReflectionTestUtils.setField(shipment, "status", RetailShipmentStatus.OUT_FOR_DELIVERY);
        when(shipments.findByIdAndLocationIdIn(eq("ship-1"), anyList())).thenAnswer(call ->
            ((List<?>) call.getArgument(1)).contains(5L) ? Optional.of(shipment) : Optional.empty());
        when(media.upload(anyString(), any(), anyString(), any()))
            .thenReturn(new SharedMediaFacade.UploadResult(MEDIA_1, "READY", "image/jpeg", 3));
        when(contacts.findContact(21L)).thenReturn(Optional.of(new StaffContactFacade.StaffContact(21L, "Trần Văn Giao", "0912")));
    }

    @Test
    void staffOfTheBranchUploadsAndNothingIsAttached() {
        var result = service.upload(staff(21L), "ship-1", KEY, "image/jpeg", JPEG);

        assertThat(result.mediaId()).isEqualTo(MEDIA_1);
        verify(media).upload("21", UUID.fromString(KEY), "image/jpeg", JPEG);
        verify(media, never()).attachOwned(any(), any(), any(), any());
        verify(photos, never()).save(any());
    }

    @Test
    void uploadIsOnlyForStaffOfTheBranchOnAnOpenShopDelivery() {
        assertThatThrownBy(() -> service.upload(actor(9L, ActorRole.MANAGER, List.of(5L)), "ship-1", KEY, "image/jpeg", JPEG))
            .isInstanceOf(RetailAccessDeniedException.class);
        assertThatThrownBy(() -> service.upload(actor(1L, ActorRole.MEMBER, List.of(5L)), "ship-1", KEY, "image/jpeg", JPEG))
            .isInstanceOf(RetailAccessDeniedException.class);
        assertThatThrownBy(() -> service.upload(actor(21L, ActorRole.STAFF, List.of(7L)), "ship-1", KEY, "image/jpeg", JPEG))
            .isInstanceOf(RetailNotFoundException.class);
        assertThatThrownBy(() -> service.upload(null, "ship-1", KEY, "image/jpeg", JPEG))
            .isInstanceOf(RetailUnauthorizedException.class);

        ReflectionTestUtils.setField(shipment, "status", RetailShipmentStatus.DELIVERED);
        assertThatThrownBy(() -> service.upload(staff(21L), "ship-1", KEY, "image/jpeg", JPEG))
            .satisfies(error -> assertThat(((RetailConflictException) error).code()).isEqualTo("RETAIL_SHIPMENT_STEP_REFUSED"));
        ReflectionTestUtils.setField(shipment, "status", RetailShipmentStatus.AWAITING_SHIPPER);
        assertThatThrownBy(() -> service.upload(staff(21L), "ship-1", KEY, "image/jpeg", JPEG))
            .isInstanceOf(RetailConflictException.class);
        verify(media, never()).upload(any(), any(), any(), any());
    }

    @Test
    void aGhtkShipmentTakesNoPhoto() {
        ReflectionTestUtils.setField(order, "fulfilmentMethod", "GHTK");
        ReflectionTestUtils.setField(shipment, "fulfilmentMethod", "GHTK");
        assertThatThrownBy(() -> service.upload(staff(21L), "ship-1", KEY, "image/jpeg", JPEG))
            .isInstanceOf(RetailConflictException.class);
    }

    @Test
    void uploadRefusalsHaveTheirOwnStatusAndCode() {
        assertProofError(() -> service.upload(staff(21L), "ship-1", "not-a-uuid", "image/jpeg", JPEG),
            HttpStatus.BAD_REQUEST, "RETAIL_PROOF_PHOTO_INVALID");
        assertProofError(() -> service.upload(staff(21L), "ship-1", KEY, "image/jpeg", new byte[0]),
            HttpStatus.BAD_REQUEST, "RETAIL_PROOF_PHOTO_INVALID");
        failUpload(SharedMediaException.Reason.MEDIA_TOO_LARGE);
        assertProofError(() -> service.upload(staff(21L), "ship-1", KEY, "image/jpeg", JPEG),
            HttpStatus.PAYLOAD_TOO_LARGE, "RETAIL_PROOF_PHOTO_TOO_LARGE");
        failUpload(SharedMediaException.Reason.INVALID_MEDIA);
        assertProofError(() -> service.upload(staff(21L), "ship-1", KEY, "image/gif", JPEG),
            HttpStatus.BAD_REQUEST, "RETAIL_PROOF_PHOTO_INVALID");
        failUpload(SharedMediaException.Reason.IDEMPOTENCY_CONFLICT);
        assertProofError(() -> service.upload(staff(21L), "ship-1", KEY, "image/jpeg", JPEG),
            HttpStatus.CONFLICT, "RETAIL_PROOF_PHOTO_IDEMPOTENCY_CONFLICT");
        failUpload(SharedMediaException.Reason.DEPENDENCY_UNAVAILABLE);
        assertProofError(() -> service.upload(staff(21L), "ship-1", KEY, "image/jpeg", JPEG),
            HttpStatus.SERVICE_UNAVAILABLE, "RETAIL_PROOF_PHOTO_STORAGE_UNAVAILABLE");
    }

    @Test
    void attachLinksEachPhotoToTheStepWithItsPositionAndTheStaffName() {
        var step = historyEntry("hist-1");
        Instant at = Instant.parse("2026-12-19T04:00:00Z");

        service.attach(staff(21L), shipment, step, List.of(MEDIA_1, MEDIA_2), at);

        verify(media).attachOwned("21", "readyringsales", "retail-shipment:ship-1", MEDIA_1);
        verify(media).attachOwned("21", "readyringsales", "retail-shipment:ship-1", MEDIA_2);
        ArgumentCaptor<RetailShipmentProofPhoto> saved = ArgumentCaptor.forClass(RetailShipmentProofPhoto.class);
        verify(photos, times(2)).save(saved.capture());
        assertThat(saved.getAllValues()).extracting(RetailShipmentProofPhoto::getPosition).containsExactly(1, 2);
        assertThat(saved.getAllValues()).allSatisfy(photo -> {
            assertThat(photo.getHistoryId()).isEqualTo("hist-1");
            assertThat(photo.getShipmentId()).isEqualTo("ship-1");
            assertThat(photo.getRecordedByAccountId()).isEqualTo(21L);
            assertThat(photo.getRecordedByName()).isEqualTo("Trần Văn Giao");
            assertThat(photo.getCreatedAt()).isEqualTo(at);
        });
    }

    @Test
    void aStaffWithoutANameIsKeptAsTheAccountNumberSoTheCaptionReadsNhanVienHash() {
        when(contacts.findContact(21L)).thenReturn(Optional.empty());

        service.attach(staff(21L), shipment, historyEntry("hist-1"), List.of(MEDIA_1), Instant.parse("2026-12-19T04:00:00Z"));

        ArgumentCaptor<RetailShipmentProofPhoto> saved = ArgumentCaptor.forClass(RetailShipmentProofPhoto.class);
        verify(photos).save(saved.capture());
        assertThat(saved.getValue().getRecordedByName()).isEqualTo("#21");
    }

    @Test
    void aForeignExpiredOrUsedPhotoIsRefused() {
        var step = historyEntry("hist-1");
        when(photos.existsByMediaIdIn(List.of(MEDIA_1.toString()))).thenReturn(true);
        assertThatThrownBy(() -> service.attach(staff(21L), shipment, step, List.of(MEDIA_1), Instant.now()))
            .satisfies(error -> assertThat(((RetailConflictException) error).code()).isEqualTo("RETAIL_PROOF_PHOTO_INVALID"));
        verify(media, never()).attachOwned(any(), any(), any(), any());

        doThrow(new SharedMediaException(SharedMediaException.Reason.NOT_FOUND, null))
            .when(media).attachOwned("21", "readyringsales", "retail-shipment:ship-1", MEDIA_2);
        assertThatThrownBy(() -> service.attach(staff(21L), shipment, step, List.of(MEDIA_2), Instant.now()))
            .satisfies(error -> assertThat(((RetailConflictException) error).code()).isEqualTo("RETAIL_PROOF_PHOTO_INVALID"));
        verify(photos, never()).save(any());
    }

    @Test
    void staffAndTheManagerOfTheBranchSeeThePhotosWithTheOverlayFacts() {
        var step = historyEntry("hist-1");
        shipment.getHistory().add(step);
        var photo = new RetailShipmentProofPhoto("ship-1", "hist-1", MEDIA_1, 1, 21L, "Trần Văn Giao",
            Instant.parse("2026-12-19T04:00:00Z"));
        ReflectionTestUtils.setField(photo, "id", "photo-1");
        when(photos.findAllByShipmentIdOrderByCreatedAtAscPositionAsc("ship-1")).thenReturn(List.of(photo));

        for (CurrentAccountActor viewer : List.of(staff(22L), actor(9L, ActorRole.MANAGER, List.of(5L)))) {
            ProofPhotoDtos.PhotoList list = service.listForStaff(viewer, "ship-1");
            assertThat(list.photos()).singleElement().satisfies(item -> {
                assertThat(item.id()).isEqualTo("photo-1");
                assertThat(item.historyId()).isEqualTo("hist-1");
                assertThat(item.action()).isEqualTo("DELIVERED");
                assertThat(item.orderCode()).isEqualTo(RetailOrderCodes.of("order-1", Instant.parse("2026-12-19T03:00:00Z")));
                assertThat(item.recordedAt()).isEqualTo(step.getCreatedAt());
                assertThat(item.recordedByName()).isEqualTo("Trần Văn Giao");
            });
        }
        assertThatThrownBy(() -> service.listForStaff(actor(21L, ActorRole.STAFF, List.of(7L)), "ship-1"))
            .isInstanceOf(RetailNotFoundException.class);
        assertThatThrownBy(() -> service.listForStaff(actor(1L, ActorRole.MEMBER, List.of(5L)), "ship-1"))
            .isInstanceOf(RetailAccessDeniedException.class);
    }

    @Test
    void theImageIsOpenedOnlyThroughTheShipmentsOwnerRecord() {
        var photo = new RetailShipmentProofPhoto("ship-1", "hist-1", MEDIA_1, 1, 21L, "A", Instant.now());
        when(photos.findByIdAndShipmentId("photo-1", "ship-1")).thenReturn(Optional.of(photo));
        when(media.open("readyringsales", "retail-shipment:ship-1", MEDIA_1))
            .thenReturn(new SharedMediaFacade.Content("image/jpeg", new ByteArrayInputStream(JPEG)));

        assertThat(service.openForStaff(staff(22L), "ship-1", "photo-1").contentType()).isEqualTo("image/jpeg");
        assertThatThrownBy(() -> service.openForStaff(staff(22L), "ship-1", "photo-of-another-shipment"))
            .isInstanceOf(RetailNotFoundException.class);
        assertThatThrownBy(() -> service.openForStaff(actor(21L, ActorRole.STAFF, List.of(7L)), "ship-1", "photo-1"))
            .isInstanceOf(RetailNotFoundException.class);
    }

    @Test
    void onlyTheMemberWhoPlacedTheOrderSeesItsPhotos() {
        when(orders.findOwnedOrder(1L, "order-1")).thenReturn(Optional.of(order));
        when(orders.findOwnedOrder(2L, "order-1")).thenReturn(Optional.empty());
        when(shipments.findWithHistoryByBranchOrderId("order-1")).thenReturn(Optional.of(shipment));
        var photo = new RetailShipmentProofPhoto("ship-1", "hist-1", MEDIA_1, 1, 21L, "A", Instant.now());
        when(photos.findByIdAndShipmentId("photo-1", "ship-1")).thenReturn(Optional.of(photo));
        when(media.open("readyringsales", "retail-shipment:ship-1", MEDIA_1))
            .thenReturn(new SharedMediaFacade.Content("image/webp", new ByteArrayInputStream(JPEG)));

        assertThat(service.openForMember(1L, "order-1", "photo-1").contentType()).isEqualTo("image/webp");
        assertThat(service.listForMember(1L, "order-1").photos()).isEmpty();
        assertThatThrownBy(() -> service.listForMember(2L, "order-1")).isInstanceOf(RetailNotFoundException.class);
        assertThatThrownBy(() -> service.openForMember(2L, "order-1", "photo-1")).isInstanceOf(RetailNotFoundException.class);
    }

    @Test
    void anOwnPickupOrderHasNoPhotos() {
        when(orders.findOwnedOrder(1L, "order-1")).thenReturn(Optional.of(order));
        when(shipments.findWithHistoryByBranchOrderId("order-1")).thenReturn(Optional.empty());
        assertThat(service.listForMember(1L, "order-1").photos()).isEmpty();
        assertThatThrownBy(() -> service.openForMember(1L, "order-1", "photo-1")).isInstanceOf(RetailNotFoundException.class);
    }

    private RetailShipmentStatusHistory historyEntry(String id) {
        RetailShipmentStatusHistory entry = shipment.deliver(null, 21L, "STAFF#21", null);
        shipment.getHistory().remove(entry);
        ReflectionTestUtils.setField(entry, "id", id);
        ReflectionTestUtils.setField(entry, "createdAt", Instant.parse("2026-12-19T04:00:00Z"));
        ReflectionTestUtils.setField(shipment, "status", RetailShipmentStatus.OUT_FOR_DELIVERY);
        return entry;
    }

    private void failUpload(SharedMediaException.Reason reason) {
        org.mockito.Mockito.reset(media);
        doThrow(new SharedMediaException(reason, null)).when(media).upload(anyString(), any(), anyString(), any());
    }

    private static void assertProofError(org.assertj.core.api.ThrowableAssert.ThrowingCallable call, HttpStatus status,
                                         String code) {
        assertThatThrownBy(call).isInstanceOfSatisfying(RetailProofPhotoException.class, error -> {
            assertThat(error.status()).isEqualTo(status);
            assertThat(error.code()).isEqualTo(code);
        });
    }
}
