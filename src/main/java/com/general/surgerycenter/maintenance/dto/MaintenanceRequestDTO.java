package com.general.surgerycenter.maintenance.dto;

import jakarta.validation.constraints.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;

@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class MaintenanceRequestDTO {

    @NotNull(message = "نوع الصيانة مطلوب")
    private Integer maintenanceTypeId;

    @NotNull(message = "التاريخ مطلوب")
    private LocalDate maintenanceDate;

    @NotNull(message = "السعر مطلوب")
    @PositiveOrZero(message = "السعر يجب أن يكون صفراً أو أكبر")
    private BigDecimal price;

    private Integer roomId;

    @Size(max = 500)
    private String notes;
}