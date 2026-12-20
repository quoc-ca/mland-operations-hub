package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao;

import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailShipmentProofPhoto;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

/** Proof photos of shop delivery steps (V240; FR-08-090, FR-08-092). */
public interface RetailShipmentProofPhotoRepository extends JpaRepository<RetailShipmentProofPhoto, String> {

    /** The photos of one shipment, oldest step first, then by position. */
    List<RetailShipmentProofPhoto> findAllByShipmentIdOrderByCreatedAtAscPositionAsc(String shipmentId);

    Optional<RetailShipmentProofPhoto> findByIdAndShipmentId(String id, String shipmentId);

    boolean existsByMediaIdIn(Collection<String> mediaIds);

    long countByShipmentId(String shipmentId);

    /** Photo count per history entry of one shipment, for the Staff history (FR-08-092). */
    @Query("select p.historyId, count(p) from RetailShipmentProofPhoto p where p.shipmentId = :shipmentId group by p.historyId")
    List<Object[]> countByHistory(String shipmentId);
}
