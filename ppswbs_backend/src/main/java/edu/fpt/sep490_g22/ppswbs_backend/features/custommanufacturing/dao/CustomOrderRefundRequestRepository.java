package edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.dao;

import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.domain.CustomOrderRefundRequest;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface CustomOrderRefundRequestRepository extends JpaRepository<CustomOrderRefundRequest, Long> {

    Optional<CustomOrderRefundRequest> findByCustomOrderIdAndCause(String customOrderId, String cause);

    Optional<CustomOrderRefundRequest> findTopByCustomOrderIdOrderByCreatedAtDesc(String customOrderId);

    Optional<CustomOrderRefundRequest> findByRefundReference(String refundReference);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT r FROM CustomOrderRefundRequest r WHERE r.id = :id OR r.refundReference = :ref")
    Optional<CustomOrderRefundRequest> lockByIdOrReference(@Param("id") Long id, @Param("ref") String ref);

    List<CustomOrderRefundRequest> findAllByOrderByCreatedAtDesc();

    List<CustomOrderRefundRequest> findByStatusOrderByCreatedAtDesc(String status);
}
