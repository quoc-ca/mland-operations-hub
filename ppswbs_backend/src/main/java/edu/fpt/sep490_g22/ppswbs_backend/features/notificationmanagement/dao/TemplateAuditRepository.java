package edu.fpt.sep490_g22.ppswbs_backend.features.notificationmanagement.dao;

import edu.fpt.sep490_g22.ppswbs_backend.features.notificationmanagement.entity.TemplateAuditRecord;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.Instant;

@Repository
public interface TemplateAuditRepository extends JpaRepository<TemplateAuditRecord, Long> {

    long countByActorAccountIdAndActionTypeAndCreatedAtAfter(String actorAccountId, String actionType, Instant after);
}
