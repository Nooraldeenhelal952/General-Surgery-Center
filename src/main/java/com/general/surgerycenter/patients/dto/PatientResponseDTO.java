package com.general.surgerycenter.patients.dto;

import com.fasterxml.jackson.annotation.JsonFormat;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.general.surgerycenter.patients.entity.BloodType;
import com.general.surgerycenter.patients.entity.Gender;
import com.general.surgerycenter.patients.entity.MaritalStatus;
import lombok.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Set;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PatientResponseDTO {

    // ✅ حل مشكلة patientId vs patientID — بنخلي Jackson يطلع "patientId"
    @JsonProperty("patientId")
    private Integer patientID;

    private String patientFullName;
    private String patientPhone;
    private String patientNationalID;
    private String patientAddress;

    @JsonFormat(pattern = "yyyy-MM-dd")
    private LocalDate patientDateOfBirth;

    private Gender patientGender;
    private Boolean isActive;

    private BloodType bloodType;
    private MaritalStatus maritalStatus;
    private String occupation;

    private String guardianName;
    private String guardianPhone;
    private String guardianRelation;

    private String notes;

    @JsonFormat(pattern = "yyyy-MM-dd")
    private LocalDate registrationDate;

    private Set<String> allergies;
    private Set<String> chronicDiseases;

    private Integer age;
    private Boolean isMinor;

    // ✨ جديد — جهات الطوارئ
    private List<PatientEmergencyContactResponseDTO> emergencyContacts;
}