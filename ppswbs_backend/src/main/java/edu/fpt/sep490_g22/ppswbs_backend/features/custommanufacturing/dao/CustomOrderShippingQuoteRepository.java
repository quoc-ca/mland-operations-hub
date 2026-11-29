package edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.dao;

import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.domain.CustomOrderShippingQuote;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface CustomOrderShippingQuoteRepository extends JpaRepository<CustomOrderShippingQuote, Long> {
    Optional<CustomOrderShippingQuote> findByIdAndCustomOrderId(Long id, String customOrderId);
}
