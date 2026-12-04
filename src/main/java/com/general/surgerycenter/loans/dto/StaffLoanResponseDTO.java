package com.general.surgerycenter.loans.dto;

import com.general.surgerycenter.loans.entity.LoanStatus;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class StaffLoanResponseDTO {

    private Integer loanId;
    private Integer staffId;
    private String staffName;
    private String staffType;
    private String staffTypeLabel;

    private BigDecimal loanAmount;
    private BigDecimal paidAmount;
    private BigDecimal remainingAmount;

    private LocalDateTime loanDate;
    private LoanStatus status;
    private String statusLabel;

    private String notes;

    private List<LoanRepaymentResponseDTO> repayments;
}