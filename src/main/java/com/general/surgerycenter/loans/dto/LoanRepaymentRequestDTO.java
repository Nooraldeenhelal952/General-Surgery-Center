package com.general.surgerycenter.loans.dto;

import jakarta.validation.constraints.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;

@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class LoanRepaymentRequestDTO {

    @NotNull(message = "مبلغ السداد مطلوب")
    @Positive(message = "مبلغ السداد يجب أن يكون أكبر من صفر")
    private BigDecimal repaymentAmount;

    @NotNull(message = "تاريخ السداد مطلوب")
    @PastOrPresent(message = "تاريخ السداد لا يمكن أن يكون في المستقبل")
    private LocalDate repaymentDate;

    @Size(max = 255)
    private String notes;
}