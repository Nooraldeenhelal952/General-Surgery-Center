package com.general.surgerycenter.staff.dto;

import com.fasterxml.jackson.annotation.JsonFormat;
import com.general.surgerycenter.patients.entity.Gender;
import com.general.surgerycenter.staff.entity.Qualification;
import com.general.surgerycenter.staff.entity.StaffType;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class StaffResponseDTO {

    private Integer staffId;
    private String staffFullName;
    private String staffPhone;
    private String staffNationalID;
    private String staffAddress;

    @JsonFormat(pattern = "yyyy-MM-dd")
    private LocalDate staffDateOfBirth;

    private Gender staffGender;
    private StaffType staffType;
    private Boolean isActive;

    // ═══════════════════════════════════════════════════════════
    //  ✨ حقول جديدة
    // ═══════════════════════════════════════════════════════════

    private Qualification qualification;

    private String emergencyContactName;
    private String emergencyContactPhone;

    private String syndicateNumber;

    @JsonFormat(pattern = "yyyy-MM-dd")
    private LocalDate licenseExpiryDate;

    @JsonFormat(pattern = "yyyy-MM-dd")
    private LocalDate hireDate;

    // ✨ العمر (محسوب — مش متخزن)
    private Integer age;

    // ✨ مدة الخدمة بالسنين (محسوبة)
    private Integer yearsOfService;

    // ✅ الراتب الحالي مدمج (بدل N+1 requests)
    private StaffSalaryResponseDTO currentSalary;
}