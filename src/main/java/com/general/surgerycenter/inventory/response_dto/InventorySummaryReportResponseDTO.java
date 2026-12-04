package com.general.surgerycenter.inventory.response_dto;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class InventorySummaryReportResponseDTO {

    private Integer itemId;
    private LocalDate fromDate;
    private LocalDate toDate;
    private BigDecimal currentCapitalValue; // رأس المال المستثمر حالياً بالمخزون
    private BigDecimal totalRevenue;        // إجمالي المبيعات
    private BigDecimal totalProfit;         // إجمالي الأرباح الفعلية
}