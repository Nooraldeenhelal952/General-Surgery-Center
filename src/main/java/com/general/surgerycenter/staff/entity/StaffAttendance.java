package com.general.surgerycenter.staff.entity;

import com.general.surgerycenter.user.entity.UserAccount;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(
        name = "staff_attendance",
        uniqueConstraints = @UniqueConstraint(
                name = "uk_staff_date_shift",
                columnNames = {"Staff_ID", "attendance_date", "shift_type"}
        ),
        indexes = {
                @Index(name = "idx_attendance_staff_date", columnList = "Staff_ID, attendance_date"),
                @Index(name = "idx_attendance_date", columnList = "attendance_date")
        }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class StaffAttendance {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "Attendance_ID")
    private Integer attendanceId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "Staff_ID", nullable = false)
    private Staff staff;

    @Column(name = "attendance_date", nullable = false)
    private LocalDate attendanceDate;

    @Enumerated(EnumType.STRING)
    @Column(name = "shift_type", nullable = false, length = 20)
    private ShiftType shiftType;

    @Column(name = "shift_price", nullable = false, precision = 10, scale = 2)
    private BigDecimal shiftPrice;

    @Column(name = "status", length = 50)
    private String status;

    @Column(name = "is_flagged", nullable = false)
    @Builder.Default
    private boolean flagged = false;

    @Column(name = "notes", length = 500)
    private String notes;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "created_by")
    private UserAccount createdBy;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        this.createdAt = LocalDateTime.now();
        if (this.status == null) this.status = "Present";
    }
}