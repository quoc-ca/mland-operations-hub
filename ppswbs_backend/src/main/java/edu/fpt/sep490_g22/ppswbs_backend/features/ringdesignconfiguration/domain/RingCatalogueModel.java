package edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.domain;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "ring_catalogue_models")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class RingCatalogueModel {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "model_code", nullable = false, unique = true, length = 64)
    private String modelCode;

    @Column(name = "render_mode", nullable = false, updatable = false, length = 8)
    @Builder.Default
    private String renderMode = "2D";

    @Column(name = "name", nullable = false, length = 255)
    private String name;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    @Column(name = "material_reference", nullable = false, length = 64)
    private String materialReference;

    @Column(name = "shape_reference", nullable = false, length = 64)
    private String shapeReference;

    @Column(name = "default_components", columnDefinition = "JSON")
    private String defaultComponents;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "default_3d_config_json", columnDefinition = "JSON")
    private String default3dConfigJson;

    @Column(name = "img_url", columnDefinition = "TEXT")
    private String imgUrl;

    @JdbcTypeCode(SqlTypes.CHAR)
    @Column(name = "image_media_id", length = 36)
    private UUID imageMediaId;

    @Column(name = "is_active", nullable = false)
    @Builder.Default
    private Boolean isActive = true;

    @Enumerated(EnumType.STRING)
    @Column(name = "edit_status", nullable = false, length = 16)
    @Builder.Default
    private RingModelEditStatus editStatus = RingModelEditStatus.IDLE;

    @Column(name = "locked_by", length = 128)
    private String lockedBy;

    @Column(name = "locked_by_name", length = 160)
    private String lockedByName;

    @Column(name = "locked_at")
    private Instant lockedAt;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "pending_draft_json", columnDefinition = "JSON")
    private String pendingDraftJson;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    protected void onCreate() {
        Instant now = Instant.now();
        if (createdAt == null) createdAt = now;
        if (updatedAt == null) updatedAt = now;
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = Instant.now();
    }
}

