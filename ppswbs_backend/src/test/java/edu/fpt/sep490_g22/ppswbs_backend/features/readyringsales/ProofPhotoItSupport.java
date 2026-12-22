package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales;

import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.service.MediaStoragePort;
import org.springframework.jdbc.core.JdbcTemplate;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.util.Optional;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

/**
 * T132 MySQL ITs: proof photos go through the real FE-02 {@code SharedMediaFacade} (media rows, references) while the
 * Cloudinary storage is replaced by a mock, as in the catalogue media ITs. Each test deletes its photos, references,
 * media objects and upload audit rows.
 */
final class ProofPhotoItSupport {
    private ProofPhotoItSupport() {
    }

    /** A real 2×2 PNG, since FE-02 checks the image header. */
    static byte[] png() {
        try (ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            ImageIO.write(new BufferedImage(2, 2, BufferedImage.TYPE_INT_RGB), "png", out);
            return out.toByteArray();
        } catch (IOException ex) {
            throw new UncheckedIOException(ex);
        }
    }

    static void stubStorage(MediaStoragePort storage) {
        when(storage.storageKeyFor(any())).thenAnswer(call -> "it-proof/" + call.getArgument(0));
        when(storage.putIfAbsent(any(), any())).thenAnswer(call ->
            new MediaStoragePort.StoredObject(call.getArgument(0), "asset-" + UUID.randomUUID(), "1", "png"));
        when(storage.verifyReadable(any())).thenReturn(MediaStoragePort.Availability.READABLE);
        when(storage.open(any())).thenAnswer(call -> Optional.of(new ByteArrayInputStream(png())));
    }

    static void cleanUp(JdbcTemplate jdbc, String shipmentId, long... uploaders) {
        jdbc.update("DELETE FROM retail_shipment_proof_photos WHERE shipment_id = ?", shipmentId);
        jdbc.update("DELETE FROM catalogue_media_references WHERE owner_module = 'readyringsales' AND owner_record_ref = ?",
            "retail-shipment:" + shipmentId);
        for (long uploader : uploaders) {
            String actor = String.valueOf(uploader);
            jdbc.update("DELETE FROM catalogue_audit_events WHERE actor_id = ? AND resource_type = 'media'", actor);
            jdbc.update("DELETE FROM catalogue_media_objects WHERE uploaded_by = ?", actor);
        }
    }
}
