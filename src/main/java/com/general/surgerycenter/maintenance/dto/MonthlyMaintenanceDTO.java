package com.general.surgerycenter.maintenance.dto;

import lombok.*;

import java.math.BigDecimal;

@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class MonthlyMaintenanceDTO {
    private String month;        // "2026-01"
    private String monthLabel;   // "يناير 2026"
    private BigDecimal cost;
    private Long count;
}