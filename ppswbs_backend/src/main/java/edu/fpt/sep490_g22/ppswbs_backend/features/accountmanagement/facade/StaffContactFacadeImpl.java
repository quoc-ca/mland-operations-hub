package edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade;

import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.dao.AccountProfileRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;

@Service
@RequiredArgsConstructor
public class StaffContactFacadeImpl implements StaffContactFacade {
    private final AccountProfileRepository profiles;

    @Override
    @Transactional(readOnly = true)
    public Optional<StaffContact> findContact(Long accountId) {
        if (accountId == null) return Optional.empty();
        return profiles.findByAccountId(accountId)
            .map(profile -> new StaffContact(accountId, trimmed(profile.getFullName()), trimmed(profile.getPhone())));
    }

    private static String trimmed(String value) {
        if (value == null) return null;
        String text = value.strip();
        return text.isEmpty() ? null : text;
    }
}
