package com.general.surgerycenter.maintenance.dto;

import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class MaintenanceResponseDTO {
    private Integer id;
    private Integer maintenanceTypeId;
    private String maintenanceTypeName;
    private LocalDate maintenanceDate;
    private BigDecimal price;
    private Integer roomId;
    private String roomNumber;
    private String roomClass;
    private String notes;
    private LocalDateTime createdAt;
}