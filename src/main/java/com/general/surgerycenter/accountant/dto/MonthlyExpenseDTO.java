package com.general.surgerycenter.accountant.dto;

import lombok.*;
import java.math.BigDecimal;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class MonthlyExpenseDTO {
    private String month;
    private String monthLabel;
    private BigDecimal salaries;
    private BigDecimal purchases;
    private BigDecimal loans;
    private BigDecimal maintenance;
    private BigDecimal writeOffLoss;   // ✨ جديد
    private BigDecimal total;
}