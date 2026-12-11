package edu.fpt.sep490_g22.ppswbs_backend.designreview.infrastructure;

import edu.fpt.sep490_g22.ppswbs_backend.designreview.domain.DesignRequest;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.domain.ReviewStatus;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface DesignRequestRepository extends JpaRepository<DesignRequest, String> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT r FROM DesignRequest r WHERE r.id = :id")
    Optional<DesignRequest> findByIdForUpdate(@Param("id") String id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT r FROM DesignRequest r WHERE r.requestReference = :requestReference")
    Optional<DesignRequest> findByRequestReferenceForUpdate(@Param("requestReference") String requestReference);

    Optional<DesignRequest> findByOwnerAccountIdAndRequestVersionAndIdempotencyKey(
            Long ownerAccountId, Integer requestVersion, String idempotencyKey);

    Optional<DesignRequest> findByIdempotencyKey(String idempotencyKey);

    Optional<DesignRequest> findByGuestSessionIdAndIdempotencyKey(String guestSessionId, String idempotencyKey);

    List<DesignRequest> findByOwnerAccountIdOrderByCreatedAtDesc(Long ownerAccountId);

    List<DesignRequest> findByReviewStatusOrderByCreatedAtAsc(ReviewStatus reviewStatus);

    List<DesignRequest> findAllByOrderByCreatedAtDesc();

    List<DesignRequest> findByReviewStatusOrderByCreatedAtDesc(ReviewStatus reviewStatus);

    Optional<DesignRequest> findByRequestReference(String requestReference);

    Optional<DesignRequest> findByTrackingToken(String trackingToken);

    Optional<DesignRequest> findByTrackingTokenHash(String trackingTokenHash);
}
