package edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.dto.request;

import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.entity.enums.AccountRole;

/**
 * Roles allowed when provisioning an internal account via
 * {@code POST /api/v1/internal-accounts} or {@code POST /api/v1/admin/accounts/internal}.
 */
public enum InternalProvisionableRole {
    STAFF,
    MANAGER;

    public AccountRole toAccountRole() {
        return switch (this) {
            case STAFF -> AccountRole.STAFF;
            case MANAGER -> AccountRole.MANAGER;
        };
    }
}
