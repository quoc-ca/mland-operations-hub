package edu.fpt.sep490_g22.ppswbs_backend.features.personalization.dao;

import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.entity.PersonalizationAuditEvent;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface PersonalizationAuditEventRepository extends JpaRepository<PersonalizationAuditEvent, Long> {

    List<PersonalizationAuditEvent> findByMemberAccountIdOrderByIdAsc(Long memberAccountId);
}
