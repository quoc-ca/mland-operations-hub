package edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade;

import java.util.List;
import java.util.Optional;

/**
 * Read-only view of the active administrative directory (V150/V166) for other features. Only rows stored in the
 * database count; the in-memory fallback of {@code AdministrativeDivisionService} is not used here because callers
 * (FE-08 inner-city wards, FR-08-054) must refuse any code that is not a row of the active directory.
 */
public interface AdministrativeDirectoryFacade {
    /** Version string of the active directory, e.g. {@code VN-2026-V1}. */
    String activeDirectoryVersion();

    /** Name of a province of the active directory, or empty when the code is unknown. */
    Optional<String> provinceName(String provinceCode);

    /** Every commune of a province of the active directory, ordered by name; empty for an unknown province. */
    List<AdministrativeCommuneFact> listCommunes(String provinceCode);

    /** A commune of the active directory by its code, or empty when the code is unknown. */
    Optional<AdministrativeCommuneFact> findCommune(String communeCode);
}
