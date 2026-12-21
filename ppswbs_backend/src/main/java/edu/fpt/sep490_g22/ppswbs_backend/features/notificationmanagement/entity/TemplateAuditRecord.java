package edu.fpt.sep490_g22.ppswbs_backend.features.notificationmanagement.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;

/**
 * Who deleted a draft, sent a test email or restored the default of a template (FR-039–FR-041). It keeps no rendered
 * content, sample data or full address, and has no link to the version row so it outlives a deleted draft.
 */
@Entity
@Table(name = "notification_template_audit")
@Getter
@Setter
@NoArgsConstructor
public class TemplateAuditRecord {

    public static final String DRAFT_DELETED = "DRAFT_DELETED";
    public static final String TEST_SENT = "TEST_SENT";
    public static final String DEFAULT_RESTORED = "DEFAULT_RESTORED";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "template_definition_id", nullable = false)
    private TemplateDefinition templateDefinition;

    @Column(name = "template_code", nullable = false, length = 64)
    private String templateCode;

    @Column(name = "version_number", nullable = false)
    private Integer versionNumber;

    @Column(name = "source_version_number")
    private Integer sourceVersionNumber;

    @Column(name = "action_type", nullable = false, length = 32)
    private String actionType;

    @Column(nullable = false, length = 32)
    private String outcome;

    @Column(name = "actor_account_id", nullable = false, length = 64)
    private String actorAccountId;

    @Column(name = "actor_role", nullable = false, length = 32)
    private String actorRole;

    @Column(name = "recipient_masked", length = 255)
    private String recipientMasked;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    protected void onCreate() {
        if (createdAt == null) {
            createdAt = Instant.now();
        }
    }
}
