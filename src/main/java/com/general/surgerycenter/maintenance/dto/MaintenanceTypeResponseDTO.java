package com.general.surgerycenter.maintenance.dto;

import lombok.*;

import java.time.LocalDateTime;

@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class MaintenanceTypeResponseDTO {
    private Integer id;
    private String name;
    private Boolean isActive;
    private LocalDateTime createdAt;
}