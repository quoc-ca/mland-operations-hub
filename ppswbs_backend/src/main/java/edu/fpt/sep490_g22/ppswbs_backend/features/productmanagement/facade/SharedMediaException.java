package edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade;

/** Safe failure of {@link SharedMediaFacade}. */
public class SharedMediaException extends RuntimeException {

    public enum Reason {
        /** Unknown, not ready, being deleted, uploaded by someone else, or not referenced by this owner. */
        NOT_FOUND,
        /** The uploaded file is invalid, corrupted, or uses an unsupported media type. */
        INVALID_MEDIA,
        /** The uploaded file exceeds the maximum allowed byte size. */
        MEDIA_TOO_LARGE,
        /** The idempotency key was reused with different payload bytes. */
        IDEMPOTENCY_CONFLICT,
        /** The storage provider cannot be reached right now. */
        DEPENDENCY_UNAVAILABLE
    }

    private final Reason reason;

    public SharedMediaException(Reason reason, Throwable cause) {
        super(reason.name(), cause);
        this.reason = reason;
    }

    public Reason reason() {
        return reason;
    }
}
