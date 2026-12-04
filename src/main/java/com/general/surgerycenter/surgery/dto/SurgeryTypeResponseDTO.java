package com.general.surgerycenter.surgery.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SurgeryTypeResponseDTO {

    private Integer surgeryTypeId;
    private String surgeryTypeName;
    private Integer specializationId;
    private String specializationName; // لسهولة العرض
    private Boolean isActive;
}