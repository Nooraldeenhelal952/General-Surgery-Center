package com.general.surgerycenter.accountant.dto;

import lombok.*;
import java.math.BigDecimal;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class MonthlyRevenueDTO {
    private String month;
    private String monthLabel;
    private BigDecimal warehouseRevenue;   // الإجمالي
    private BigDecimal surgeryRevenue;     // ✨ جديد
    private BigDecimal freeSaleRevenue;    // ✨ جديد
    private BigDecimal receptionRevenue;
    private BigDecimal total;
}