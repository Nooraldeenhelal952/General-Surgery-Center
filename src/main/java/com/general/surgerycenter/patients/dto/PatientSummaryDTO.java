package com.general.surgerycenter.patients.dto;

import com.general.surgerycenter.patients.entity.BloodType;
import com.general.surgerycenter.patients.entity.Gender;
import lombok.*;

import java.time.LocalDate;
import java.time.Period;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PatientSummaryDTO {

    private Integer patientId;
    private String patientFullName;
    private String patientPhone;
    private String patientNationalID;
    private LocalDate patientDateOfBirth;
    private Gender patientGender;
    private BloodType bloodType;
    private String occupation;
    private Boolean isActive;

    // ✅ FIX: Integer بدل Long عشان SIZE() في JPQL ترجع Integer
    private Integer allergyCount;
    private Integer chronicDiseaseCount;
    private Integer emergencyContactsCount;

    private Integer age;
    private Boolean isMinor;

    // ✅ Constructor المطلوب للـ JPQL projection (12 params, types مطابقة)
    public PatientSummaryDTO(
            Integer patientId,
            String patientFullName,
            String patientPhone,
            String patientNationalID,
            LocalDate patientDateOfBirth,
            Gender patientGender,
            BloodType bloodType,
            String occupation,
            Boolean isActive,
            Integer allergyCount,
            Integer chronicDiseaseCount,
            Integer emergencyContactsCount) {
        this.patientId = patientId;
        this.patientFullName = patientFullName;
        this.patientPhone = patientPhone;
        this.patientNationalID = patientNationalID;
        this.patientDateOfBirth = patientDateOfBirth;
        this.patientGender = patientGender;
        this.bloodType = bloodType;
        this.occupation = occupation;
        this.isActive = isActive;
        this.allergyCount = allergyCount;
        this.chronicDiseaseCount = chronicDiseaseCount;
        this.emergencyContactsCount = emergencyContactsCount;

        if (patientDateOfBirth != null) {
            this.age = Period.between(patientDateOfBirth, LocalDate.now()).getYears();
            this.isMinor = this.age < 18;
        }
    }
}