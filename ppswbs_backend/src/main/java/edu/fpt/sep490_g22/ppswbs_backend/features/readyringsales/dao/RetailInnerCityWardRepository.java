package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao;

import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailInnerCityWard;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface RetailInnerCityWardRepository extends JpaRepository<RetailInnerCityWard, RetailInnerCityWard.Key> {
    List<RetailInnerCityWard> findByLocationIdOrderByCommuneCodeAsc(Long locationId);

    /** Only a ward saved under the given directory version counts (a directory change makes older rows inactive). */
    boolean existsByLocationIdAndCommuneCodeAndDirectoryVersion(Long locationId, String communeCode, String directoryVersion);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("delete from RetailInnerCityWard w where w.locationId = :locationId")
    int deleteByLocation(@Param("locationId") Long locationId);
}
