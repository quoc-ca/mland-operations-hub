package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.facade;

import java.util.Optional;

/**
 * Read-only port exposing Feature-008 branch inner-city ward zones and flat shop delivery fee
 * for sibling modules (e.g. Custom Manufacturing FE-004).
 */
public interface RetailDeliveryZoneLookupPort {

    Optional<Long> findFirstInnerCityLocationId(String provinceCode, String communeCode);

    long shopDeliveryFeeVnd();
}
