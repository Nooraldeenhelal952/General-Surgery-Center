package com.general.surgerycenter.accountant.dto;

import lombok.*;

import java.math.BigDecimal;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class LoansSummaryDTO {

    /** صافي السلف = إجمالي السلف − السدادات (قد يكون سالبًا) */
    private BigDecimal totalLoans;

    /** إجمالي السلف الممنوحة */
    private BigDecimal totalLoanAmount;

    /** إجمالي السدادات */
    private BigDecimal totalRepayments;

    /** عدد السلف في الفترة */
    private Long loansCount;
}