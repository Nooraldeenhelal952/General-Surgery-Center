package com.general.surgerycenter.accountant.dto;

import lombok.*;

import java.math.BigDecimal;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class MaintenanceSummaryDTO {

    /** إجمالي تكلفة الصيانات في الفترة */
    private BigDecimal totalMaintenance;

    /** عدد سجلات الصيانة */
    private Long maintenanceCount;
}