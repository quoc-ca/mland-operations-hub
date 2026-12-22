package edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.dao;

import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.entity.HomepageBannerIdempotencyRecord;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface HomepageBannerIdempotencyRepository extends JpaRepository<HomepageBannerIdempotencyRecord, Long> {

    Optional<HomepageBannerIdempotencyRecord> findByActorIdAndActionAndIdempotencyKey(
            String actorId, String action, String idempotencyKey);
}
