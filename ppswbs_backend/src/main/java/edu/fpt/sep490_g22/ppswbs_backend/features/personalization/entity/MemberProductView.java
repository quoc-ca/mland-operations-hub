package edu.fpt.sep490_g22.ppswbs_backend.features.personalization.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.Objects;

/** One product view by an opted-in Member. Holds only Member, product and time (FR-014). */
@Entity
@Table(name = "member_product_views")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class MemberProductView {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "member_account_id", nullable = false, updatable = false)
    private Long memberAccountId;

    @Column(name = "product_id", nullable = false, updatable = false)
    private Long productId;

    @Column(name = "viewed_at", nullable = false, updatable = false)
    private Instant viewedAt;

    public static MemberProductView of(long memberAccountId, long productId, Instant viewedAt) {
        MemberProductView view = new MemberProductView();
        view.memberAccountId = memberAccountId;
        view.productId = productId;
        view.viewedAt = Objects.requireNonNull(viewedAt, "viewedAt");
        return view;
    }
}
