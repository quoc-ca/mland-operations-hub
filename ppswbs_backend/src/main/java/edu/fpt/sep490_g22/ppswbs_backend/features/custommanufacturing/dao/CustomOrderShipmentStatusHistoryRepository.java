package edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.dao;

import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.domain.CustomOrderShipmentStatusHistory;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface CustomOrderShipmentStatusHistoryRepository extends JpaRepository<CustomOrderShipmentStatusHistory, Long> {
    List<CustomOrderShipmentStatusHistory> findByShipmentIdOrderByChangedAtAsc(Long shipmentId);
}
