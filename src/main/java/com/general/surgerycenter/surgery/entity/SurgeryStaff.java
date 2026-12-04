package com.general.surgerycenter.surgery.entity;

import com.general.surgerycenter.doctor.entity.Doctor;
import com.general.surgerycenter.staff.entity.Staff;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Table(name = "surgery_staff")
public class SurgeryStaff {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Setter(AccessLevel.NONE)
    @Column(name = "Assignment_ID")
    private Integer assignmentId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "Surgery_ID", nullable = false, updatable = false)
    private Surgery surgery;

    // ✅ nullable — بيكون موجود لو عضو الطاقم موظف
    //    (ممرض، عامل نظافة، فني تخدير)
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "Staff_ID", nullable = true, updatable = false)
    private Staff staff;

    // ✨ جديد — بيكون موجود لو عضو الطاقم دكتور
    //    (طبيب تخدير)
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "Doctor_ID", nullable = true, updatable = false)
    private Doctor doctor;

    @Enumerated(EnumType.STRING)
    @Column(name = "role", nullable = false)
    private Roleinsurgery role;
}