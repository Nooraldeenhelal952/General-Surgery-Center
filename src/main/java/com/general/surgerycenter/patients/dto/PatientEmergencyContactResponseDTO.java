package com.general.surgerycenter.patients.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PatientEmergencyContactResponseDTO {
    private Integer contactId;
    private String fullName;
    private String phone;
    private String address;
}