/**
 * Feature-011 Review Management: workshop and retail product reviews,
 * public realtime aggregates, Guest lookup with opaque handles,
 * Staff global moderation and Manager replies.
 */
@ApplicationModule(
        displayName = "Review Management (FE-11)",
        allowedDependencies = {"accountmanagement :: facade", "productmanagement :: facade"})
package edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement;

import org.springframework.modulith.ApplicationModule;

