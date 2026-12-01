package edu.fpt.sep490_g22.ppswbs_backend.features.personalization.dao;

import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.entity.MemberProductView;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;

public interface MemberProductViewRepository extends JpaRepository<MemberProductView, Long> {

    /** 30-minute duplicate check (FR-015). */
    boolean existsByMemberAccountIdAndProductIdAndViewedAtAfter(Long memberAccountId, Long productId, Instant since);

    /** Scoring signals inside the 90-day window, newest first. */
    List<MemberProductView> findByMemberAccountIdAndViewedAtAfterOrderByViewedAtDesc(Long memberAccountId,
                                                                                      Instant since);

    /** "Delete viewing history" (FR-021). Returns the number of removed rows. */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("DELETE FROM MemberProductView v WHERE v.memberAccountId = :memberAccountId")
    int deleteAllOfMember(@Param("memberAccountId") Long memberAccountId);

    /** Daily retention purge (FR-023). Returns the number of removed rows. */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("DELETE FROM MemberProductView v WHERE v.viewedAt < :cutoff")
    int deleteOlderThan(@Param("cutoff") Instant cutoff);
}
