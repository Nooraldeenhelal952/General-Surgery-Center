package com.general.surgerycenter.patients.dto;

import com.fasterxml.jackson.annotation.JsonFormat;
import com.general.surgerycenter.patients.entity.BloodType;
import com.general.surgerycenter.patients.entity.Gender;
import com.general.surgerycenter.patients.entity.MaritalStatus;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import lombok.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Set;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PatientRequestDTO {

    @NotBlank(message = "اسم المريض مطلوب")
    @Size(max = 100, message = "الاسم لا يزيد عن 100 حرف")
    private String patientFullName;

    @NotBlank(message = "رقم الهاتف مطلوب")
    @Pattern(regexp = "^01\\d{9}$", message = "رقم الهاتف يجب أن يبدأ بـ 01 ويتكون من 11 رقمًا")
    private String patientPhone;

    @NotBlank(message = "الرقم القومي مطلوب")
    @Pattern(regexp = "^\\d{14}$", message = "الرقم القومي يجب أن يتكون من 14 رقمًا")
    private String patientNationalID;

    private String patientAddress;

    // ✨ إصلاح P6: @Past
    @NotNull(message = "تاريخ الميلاد مطلوب")
    @Past(message = "تاريخ الميلاد يجب أن يكون في الماضي")
    @JsonFormat(pattern = "yyyy-MM-dd")
    private LocalDate patientDateOfBirth;

    @NotNull(message = "النوع مطلوب")
    private Gender patientGender;

    private Boolean isActive;

    private BloodType bloodType;

    private MaritalStatus maritalStatus;

    @Size(max = 100, message = "المهنة لا تزيد عن 100 حرف")
    private String occupation;

    @Size(max = 100, message = "اسم ولي الأمر لا يزيد عن 100 حرف")
    private String guardianName;

    @Pattern(regexp = "^01\\d{9}$", message = "رقم ولي الأمر يجب أن يبدأ بـ 01 ويتكون من 11 رقمًا")
    private String guardianPhone;

    @Size(max = 50, message = "صلة القرابة لا تزيد عن 50 حرف")
    private String guardianRelation;

    private String notes;

    // ✨ إصلاح P5: @Size على الـ collection + على العناصر
    @Size(max = 50, message = "لا يمكن إضافة أكثر من 50 حساسية")
    private Set<@Size(max = 100, message = "كل حساسية لا تزيد عن 100 حرف") String> allergies;

    @Size(max = 50, message = "لا يمكن إضافة أكثر من 50 مرض مزمن")
    private Set<@Size(max = 100, message = "كل مرض لا يزيد عن 100 حرف") String> chronicDiseases;

    // ✨ إصلاح P9: حد أقصى 5 جهات اتصال
    @Size(max = 5, message = "لا يمكن إضافة أكثر من 5 جهات اتصال طوارئ")
    @Valid
    private List<PatientEmergencyContactRequestDTO> emergencyContacts;
}