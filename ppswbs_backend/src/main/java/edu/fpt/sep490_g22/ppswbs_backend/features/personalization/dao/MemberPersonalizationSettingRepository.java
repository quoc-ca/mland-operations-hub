package edu.fpt.sep490_g22.ppswbs_backend.features.personalization.dao;

import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.entity.MemberPersonalizationSetting;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface MemberPersonalizationSettingRepository extends JpaRepository<MemberPersonalizationSetting, Long> {

    /** Exclusive per-Member lock taken by every personalization write (research R5). */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT s FROM MemberPersonalizationSetting s WHERE s.memberAccountId = :memberAccountId")
    Optional<MemberPersonalizationSetting> findForUpdate(@Param("memberAccountId") Long memberAccountId);
}
