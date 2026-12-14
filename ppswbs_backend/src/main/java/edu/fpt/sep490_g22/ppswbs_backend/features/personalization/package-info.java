/**
 * Feature 015 Personalized Product Recommendations.
 *
 * <p>Owns the Member personalization setting, product-view records and their audit trail. Reads
 * catalogue and retail data only through the named facades of {@code productmanagement} and
 * {@code readyringsales}, and the current actor through {@code accountmanagement :: facade}. No
 * other module depends on this one. Source: ppswbs-spec/features/015-personalized-recommendations.
 */
@ApplicationModule(
        displayName = "Personalized Product Recommendations (FE-15)",
        allowedDependencies = {
                "accountmanagement :: facade",
                "productmanagement :: facade",
                "readyringsales :: facade"})
package edu.fpt.sep490_g22.ppswbs_backend.features.personalization;

import org.springframework.modulith.ApplicationModule;
