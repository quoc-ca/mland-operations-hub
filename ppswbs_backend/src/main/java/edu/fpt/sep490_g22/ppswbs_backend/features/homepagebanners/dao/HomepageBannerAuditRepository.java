package edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.dao;

import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.entity.HomepageBannerAuditEvent;
import org.springframework.data.jpa.repository.JpaRepository;

public interface HomepageBannerAuditRepository extends JpaRepository<HomepageBannerAuditEvent, Long> {
}
