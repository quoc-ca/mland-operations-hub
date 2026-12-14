package edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.domain;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

@Entity
@Table(name = "ring_difficulty_tier_recommendations")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class RingDifficultyTierRecommendation {

    @Id
    @Enumerated(EnumType.STRING)
    @Column(name = "difficulty_level", nullable = false, length = 32)
    private DifficultyLevel difficultyLevel;

    @Column(name = "package_reference", length = 128)
    private String packageReference;

    @Column(name = "updated_by", length = 128)
    private String updatedBy;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    @PreUpdate
    protected void touch() {
        if (updatedAt == null) {
            updatedAt = Instant.now();
        }
    }
}
