package com.general.surgerycenter.loans.dto;

import com.general.surgerycenter.loans.entity.PaymentMethod;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;

@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class LoanRepaymentResponseDTO {
    private Integer repaymentId;
    private Integer loanId;
    private BigDecimal repaymentAmount;
    private LocalDate repaymentDate;
    private PaymentMethod paymentMethod;   // ✅ جديد — للعرض في الفرونت
    private String notes;
}