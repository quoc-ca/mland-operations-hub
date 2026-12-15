package edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/** 003.2 FR-075: exactly one row, id 1, seeded by V217. */
@Entity
@Table(name = "workshop_booking_settings")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class WorkshopBookingSettings {

    public static final int SINGLETON_ID = 1;

    @Id
    @JdbcTypeCode(SqlTypes.TINYINT)
    private Integer id;

    @Column(name = "late_booking_limit_minutes", nullable = false)
    private int lateBookingLimitMinutes;

    @Column(name = "furthest_booking_days", nullable = false)
    private int furthestBookingDays;

    @Column(name = "deposit_per_ticket_vnd", nullable = false)
    private long depositPerTicketVnd;

    @Version
    @Column(name = "version", nullable = false)
    private Long version;
}
