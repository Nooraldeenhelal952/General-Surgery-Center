package com.general.surgerycenter.accountant.dto;

import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class WriteOffExpenseRowDTO {

    private Integer transactionId;
    private LocalDate transactionDate;
    private Integer batchId;
    private String batchNumber;
    private String itemName;
    private BigDecimal quantity;
    private BigDecimal unitCostSnapshot;
    private BigDecimal totalValue;
    private String createdByUsername;
    private String notes;
}