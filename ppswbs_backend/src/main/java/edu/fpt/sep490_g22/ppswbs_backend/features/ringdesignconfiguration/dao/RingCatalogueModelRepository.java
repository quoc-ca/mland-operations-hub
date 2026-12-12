package edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.dao;

import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.domain.RingCatalogueModel;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface RingCatalogueModelRepository extends JpaRepository<RingCatalogueModel, Long> {

    Optional<RingCatalogueModel> findByModelCode(String modelCode);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT m FROM RingCatalogueModel m WHERE m.modelCode = :modelCode")
    Optional<RingCatalogueModel> findByModelCodeForUpdate(@Param("modelCode") String modelCode);

    List<RingCatalogueModel> findAllByOrderByIdAsc();

    List<RingCatalogueModel> findAllByRenderModeOrderByIdAsc(String renderMode);

    List<RingCatalogueModel> findAllByIsActiveTrue();

    List<RingCatalogueModel> findAllByRenderModeAndIsActiveTrueOrderByIdAsc(String renderMode);
}

