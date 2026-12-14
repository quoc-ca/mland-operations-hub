package edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.dao.CatalogueMediaRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.dao.MediaReferenceRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.entity.CatalogueMediaObject;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.entity.MediaReference;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.SharedMediaException;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.SharedMediaFacade;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Supplier;

/** {@link SharedMediaFacade} over the media reference registry and the application-streamed media read. */
@Service
@RequiredArgsConstructor
public class SharedMediaService implements SharedMediaFacade {

    private final MediaReferenceService references;
    private final MediaReferenceRepository referenceRows;
    private final PublicMediaService media;
    private final CatalogueMediaService catalogueMediaService;
    private final CatalogueMediaRepository catalogueMediaRepository;

    @Override
    public UploadResult upload(String actorId, UUID commandId, String contentType, byte[] bytes) {
        return translate(() -> {
            CatalogueMediaService.UploadResult result =
                    catalogueMediaService.upload(actorId, commandId, contentType, bytes);
            return new UploadResult(result.mediaId(), result.state(), result.contentType(), result.byteCount());
        });
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public void attachOwned(String actorId, String ownerModule, String ownerRecordRef, UUID mediaId) {
        translate(() -> {
            references.attachOwnedMedia(actorId, ownerModule, ownerRecordRef, List.of(mediaId), now());
            return null;
        });
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public void release(String ownerModule, String ownerRecordRef, UUID mediaId) {
        translate(() -> {
            references.release(ownerModule, ownerRecordRef, List.of(mediaId), now());
            return null;
        });
    }

    @Override
    public Content open(String ownerModule, String ownerRecordRef, UUID mediaId) {
        return translate(() -> {
            PublicMediaService.PublicMedia image = media.openOwned(mediaId.toString(), () -> referenceRows
                    .findByMediaObjectIdAndOwnerModuleAndOwnerRecordRef(mediaId, ownerModule, ownerRecordRef)
                    .map(MediaReference::isActive)
                    .orElse(false));
            return new Content(image.contentType(), image.content());
        });
    }

    @Override
    public Optional<Long> findByteCount(UUID mediaId) {
        if (mediaId == null) {
            return Optional.empty();
        }
        return catalogueMediaRepository.findById(mediaId).map(CatalogueMediaObject::getByteCount);
    }

    private static <T> T translate(Supplier<T> work) {
        try {
            return work.get();
        } catch (CatalogueException failure) {
            SharedMediaException.Reason reason = switch (failure.code()) {
                case MEDIA_DEPENDENCY_UNAVAILABLE -> SharedMediaException.Reason.DEPENDENCY_UNAVAILABLE;
                case MEDIA_TOO_LARGE -> SharedMediaException.Reason.MEDIA_TOO_LARGE;
                case MEDIA_TYPE_UNSUPPORTED, VALIDATION_ERROR -> SharedMediaException.Reason.INVALID_MEDIA;
                case IDEMPOTENCY_KEY_REUSED -> SharedMediaException.Reason.IDEMPOTENCY_CONFLICT;
                default -> SharedMediaException.Reason.NOT_FOUND;
            };
            throw new SharedMediaException(reason, failure);
        }
    }

    private static Instant now() {
        return CatalogueValues.toStoredInstant(Instant.now());
    }
}
