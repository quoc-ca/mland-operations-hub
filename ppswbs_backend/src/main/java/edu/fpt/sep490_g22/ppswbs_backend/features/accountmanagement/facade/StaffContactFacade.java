package edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade;

import java.util.Optional;

/**
 * Read-only contact facts of an account for features that must show who serves a customer
 * (FE-08 FR-08-060: the shop shipper's name and phone are snapshotted when a Staff takes a delivery).
 * Added by FE-08 with the FE-01 owner's approval (2026-12-10); it never changes account data.
 */
public interface StaffContactFacade {

    /** Trimmed full name and phone from the account profile; either part may be null when not set. */
    Optional<StaffContact> findContact(Long accountId);

    record StaffContact(Long accountId, String fullName, String phone) { }
}
