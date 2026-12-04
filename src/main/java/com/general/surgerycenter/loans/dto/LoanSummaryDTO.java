package com.general.surgerycenter.loans.dto;

import lombok.*;

import java.math.BigDecimal;

@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class LoanSummaryDTO {

    private BigDecimal totalLoans;
    private BigDecimal totalPaid;
    private BigDecimal totalRemaining;
    private Long totalCount;
    private Long activeCount;
    private Long completedCount;
}