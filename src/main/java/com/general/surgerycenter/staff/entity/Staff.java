package com.general.surgerycenter.staff.entity;

import com.fasterxml.jackson.annotation.JsonFormat;
import com.general.surgerycenter.patients.entity.Gender;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

@NoArgsConstructor
@AllArgsConstructor
@Getter
@Setter
@Builder
@Entity
@Table(name = "staff")
public class Staff {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Setter(AccessLevel.NONE)
    @Column(name = "Staff_ID")
    private Integer staffId;

    @Column(name = "Staff_Full_Name", nullable = false, length = 100)
    private String staffFullName;

    @Column(name = "Staff_Phone", nullable = false, length = 11, unique = true)
    private String staffPhone;

    @Column(name = "Staff_National_ID", nullable = false, length = 14, unique = true)
    private String staffNationalID;

    @Column(name = "Staff_Address", columnDefinition = "TEXT")
    private String staffAddress;

    @JsonFormat(pattern = "yyyy-MM-dd")
    @Column(name = "Staff_Date_of_Birth", nullable = false)
    private LocalDate staffDateOfBirth;

    @Enumerated(EnumType.STRING)
    @Column(name = "Staff_Gender", nullable = false)
    private Gender staffGender;

    @Enumerated(EnumType.STRING)
    @Column(name = "Staff_Type", nullable = false)
    private StaffType staffType;

    // ═══════════════════════════════════════════════════════════
    //  ✨ حقول جديدة
    // ═══════════════════════════════════════════════════════════

    @Enumerated(EnumType.STRING)
    @Column(name = "Qualification", length = 30)
    private Qualification qualification;   // المؤهل (اختياري)

    @Column(name = "Emergency_Contact_Name", length = 100)
    private String emergencyContactName;

    @Column(name = "Emergency_Contact_Phone", length = 11)
    private String emergencyContactPhone;

    @Column(name = "Syndicate_Number", length = 50)
    private String syndicateNumber;        // رقم النقابة / الترخيص

    @Column(name = "License_Expiry_Date")
    private LocalDate licenseExpiryDate;   // تاريخ انتهاء الترخيص

    // ═══════════════════════════════════════════════════════════

    @Column(name = "Hire_Date")
    private LocalDate hireDate;

    @Builder.Default                       // ✨ أضفنا ده
    @Column(name = "Is_Active", nullable = false)
    private Boolean isActive = true;

    @OneToMany(mappedBy = "staff", cascade = CascadeType.ALL, fetch = FetchType.LAZY)
    @Builder.Default
    private List<StaffSalary> salaries = new ArrayList<>();
}