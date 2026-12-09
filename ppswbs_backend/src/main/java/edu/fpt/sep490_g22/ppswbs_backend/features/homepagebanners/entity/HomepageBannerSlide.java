package edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.util.UUID;

@Entity
@Table(name = "homepage_banner_slides")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class HomepageBannerSlide {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "banner_set_id", nullable = false)
    private Long bannerSetId;

    @Column(name = "slide_key", nullable = false, length = 36)
    private String slideKey;

    @Column(name = "display_order", nullable = false)
    private Integer displayOrder;

    @Column(name = "is_active", nullable = false)
    @Builder.Default
    private boolean active = true;

    @JdbcTypeCode(SqlTypes.CHAR)
    @Column(name = "primary_media_id", length = 36)
    private UUID primaryMediaId;

    @JdbcTypeCode(SqlTypes.CHAR)
    @Column(name = "phone_media_id", length = 36)
    private UUID phoneMediaId;

    @Column(name = "scrim_opacity", nullable = false)
    @Builder.Default
    private Integer scrimOpacity = 35;

    @Enumerated(EnumType.STRING)
    @Column(name = "layout_mode", nullable = false, length = 16)
    @Builder.Default
    private BannerLayoutMode layoutMode = BannerLayoutMode.SHARED;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "grid_config_json", nullable = false, columnDefinition = "JSON")
    private String gridConfigJson;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "content_json", nullable = false, columnDefinition = "JSON")
    private String contentJson;
}
