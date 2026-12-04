package com.general.surgerycenter.maintenance.dto;

import lombok.*;

import java.math.BigDecimal;
import java.util.List;

@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class MaintenanceSummaryDTO {
    private BigDecimal totalCost;
    private Long totalCount;
    private BigDecimal thisMonthCost;
    private Long thisMonthCount;
    private List<MonthlyMaintenanceDTO> monthly;
}