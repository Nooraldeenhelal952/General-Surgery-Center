package com.general.surgerycenter.maintenance.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.*;

@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class MaintenanceTypeRequestDTO {

    @NotBlank(message = "اسم النوع مطلوب")
    @Size(max = 100, message = "اسم النوع طويل جداً")
    private String name;


    private Boolean isActive;
}