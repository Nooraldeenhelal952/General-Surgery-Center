package com.general.surgerycenter.surgery.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SurgeryTypeRequestDTO {

    @NotBlank(message = "اسم نوع العملية مطلوب")
    private String surgeryTypeName;

    @NotNull(message = "معرف التخصص مطلوب")
    private Integer specializationId;

    private Boolean isActive;
}