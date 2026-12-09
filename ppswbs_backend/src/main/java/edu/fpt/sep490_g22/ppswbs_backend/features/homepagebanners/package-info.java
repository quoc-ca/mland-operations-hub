/**
 * Feature-016 Homepage Banner Studio:
 * Two-layer Manager Banner Studio (creator-locked Draft/Publish lifecycle,
 * authenticated draft media preview) and public homepage banner delivery.
 */
@ApplicationModule(
    displayName = "Homepage Banner Studio (FE-16)",
    allowedDependencies = {
        "accountmanagement :: facade",
        "productmanagement :: facade",
        "workshopoperations :: facade"
    }
)
package edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners;

import org.springframework.modulith.ApplicationModule;
