package edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.dao;

import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.entity.HomepageBannerSlide;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.UUID;

public interface HomepageBannerSlideRepository extends JpaRepository<HomepageBannerSlide, Long> {

    List<HomepageBannerSlide> findByBannerSetIdOrderByDisplayOrderAsc(Long bannerSetId);

    List<HomepageBannerSlide> findByBannerSetIdAndActiveTrueOrderByDisplayOrderAsc(Long bannerSetId);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("delete from HomepageBannerSlide s where s.bannerSetId = :bannerSetId")
    void deleteByBannerSetId(@Param("bannerSetId") Long bannerSetId);

    @Query("""
            select count(s) > 0 from HomepageBannerSlide s, HomepageBannerSet b
            where s.bannerSetId = b.id and b.workspaceRole = 'PUBLISHED' and s.active = true
              and (s.primaryMediaId = :mediaId or s.phoneMediaId = :mediaId)
            """)
    boolean existsPublishedActiveSlideWithMedia(@Param("mediaId") UUID mediaId);
}
