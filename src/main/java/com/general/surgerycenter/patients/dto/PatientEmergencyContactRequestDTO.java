package com.general.surgerycenter.patients.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PatientEmergencyContactRequestDTO {

    @NotBlank(message = "اسم جهة الاتصال مطلوب")
    private String fullName;

    // ✨ إصلاح P4: validation على رقم الهاتف
    @NotBlank(message = "رقم هاتف جهة الاتصال مطلوب")
    @Pattern(regexp = "^01\\d{9}$",
            message = "رقم هاتف جهة الاتصال يجب أن يبدأ بـ 01 ويتكون من 11 رقمًا")
    private String phone;

    private String address;
}