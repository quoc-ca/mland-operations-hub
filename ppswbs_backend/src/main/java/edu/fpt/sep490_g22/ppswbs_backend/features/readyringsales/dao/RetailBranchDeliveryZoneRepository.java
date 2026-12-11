package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao;

import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailBranchDeliveryZone;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface RetailBranchDeliveryZoneRepository extends JpaRepository<RetailBranchDeliveryZone, Long> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select z from RetailBranchDeliveryZone z where z.locationId = :locationId")
    Optional<RetailBranchDeliveryZone> lockById(@Param("locationId") Long locationId);
}
