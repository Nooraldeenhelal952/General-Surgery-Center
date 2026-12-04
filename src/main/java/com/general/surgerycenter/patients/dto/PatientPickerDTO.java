package com.general.surgerycenter.patients.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * ✨ DTO خفيف جداً للـ Picker
 * - مفيش relations
 * - مفيش EAGER loading
 * - استعلام واحد بس في SQL
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PatientPickerDTO {
    private Integer patientId;
    private String patientFullName;
    private String patientPhone;
    private String patientNationalID;
}