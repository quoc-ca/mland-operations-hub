package edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.dao;

import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.entity.BannerWorkspaceRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.entity.HomepageBannerSet;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface HomepageBannerSetRepository extends JpaRepository<HomepageBannerSet, Long> {

    Optional<HomepageBannerSet> findByWorkspaceRole(BannerWorkspaceRole workspaceRole);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from HomepageBannerSet s where s.workspaceRole = :role")
    Optional<HomepageBannerSet> findByWorkspaceRoleForUpdate(@Param("role") BannerWorkspaceRole role);
}
