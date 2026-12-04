package com.general.surgerycenter.staff.dto;

import com.fasterxml.jackson.annotation.JsonFormat;
import com.general.surgerycenter.patients.entity.Gender;
import com.general.surgerycenter.staff.entity.Qualification;
import com.general.surgerycenter.staff.entity.StaffType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class StaffRequestDTO {

    @NotBlank(message = "الاسم الكامل مطلوب")
    @Size(max = 100, message = "الاسم لا يزيد عن 100 حرف")
    private String staffFullName;

    @NotBlank(message = "رقم الهاتف مطلوب")
    @Pattern(regexp = "^01\\d{9}$", message = "رقم الهاتف يجب أن يبدأ بـ 01 ويتكون من 11 رقمًا")
    private String staffPhone;

    @NotBlank(message = "الرقم القومي مطلوب")
    @Pattern(regexp = "^\\d{14}$", message = "الرقم القومي يجب أن يتكون من 14 رقمًا")
    private String staffNationalID;

    private String staffAddress;

    @NotNull(message = "تاريخ الميلاد مطلوب")
    @JsonFormat(pattern = "yyyy-MM-dd")
    private LocalDate staffDateOfBirth;

    @NotNull(message = "النوع مطلوب")
    private Gender staffGender;

    @NotNull(message = "نوع الموظف مطلوب")
    private StaffType staffType;

    private Boolean isActive;

    // ═══════════════════════════════════════════════════════════
    //  ✨ حقول جديدة
    // ═══════════════════════════════════════════════════════════

    private Qualification qualification;   // اختياري

    @Size(max = 100, message = "اسم جهة الطوارئ لا يزيد عن 100 حرف")
    private String emergencyContactName;

    @Pattern(regexp = "^01\\d{9}$", message = "رقم الطوارئ يجب أن يبدأ بـ 01 ويتكون من 11 رقمًا")
    private String emergencyContactPhone;

    @Size(max = 50, message = "رقم النقابة لا يزيد عن 50 حرف")
    private String syndicateNumber;

    @JsonFormat(pattern = "yyyy-MM-dd")
    private LocalDate licenseExpiryDate;

    @JsonFormat(pattern = "yyyy-MM-dd")
    private LocalDate hireDate;
}