package com.general.surgerycenter.loans.dto;

import jakarta.validation.constraints.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;

@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class StaffLoanRequestDTO {

    @NotNull(message = "الموظف مطلوب")
    private Integer staffId;

    @NotNull(message = "مبلغ السلفة مطلوب")
    @Positive(message = "مبلغ السلفة يجب أن يكون أكبر من صفر")
    private BigDecimal loanAmount;

    private LocalDate loanDate;   // اختياري — الافتراضي: اليوم

    @Size(max = 255, message = "الملاحظات طويلة جداً")
    private String notes;
}