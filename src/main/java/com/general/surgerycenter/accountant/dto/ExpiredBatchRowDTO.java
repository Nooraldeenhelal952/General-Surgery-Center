package com.general.surgerycenter.accountant.dto;

import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ExpiredBatchRowDTO {

    private Integer batchId;
    private String batchNumber;
    private String itemName;
    private LocalDate expiryDate;
    private BigDecimal quantity;
    private BigDecimal purchasePrice;
    private BigDecimal totalValue;
    private String supplier;
}