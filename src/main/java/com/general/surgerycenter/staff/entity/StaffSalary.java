package com.general.surgerycenter.staff.entity;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;

@NoArgsConstructor
@AllArgsConstructor
@Getter
@Setter
@Builder
@Entity
@Table(name = "staff_salaries")
public class StaffSalary {

    @Id
    @Setter(AccessLevel.NONE)
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "Staff_Salary_ID")
    private Integer staffSalaryId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "Staff_ID", nullable = false)
    private Staff staff;

    @Column(name = "Shift_Morning_Salary", nullable = false)
    private BigDecimal shiftMorningSalary;

    @Column(name = "Shift_Mid_Salary", nullable = false)
    private BigDecimal shiftMidSalary;

    @Column(name = "Shift_Night_Salary", nullable = false)
    private BigDecimal shiftNightSalary;

    @Column(name = "Effective_Date", nullable = false)
    private LocalDate effectiveDate;

    @Column(name = "Is_Current", nullable = false)
    @Builder.Default                       // ✨ أضفنا ده
    private Boolean isCurrent = false;
}