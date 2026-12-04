package com.general.surgerycenter.inventory.response_dto;

import com.general.surgerycenter.item.entity.BatchStatus;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class BatchBreakdownResponseDTO {

    private Integer batchId;
    private String batchNumber;
    private Integer itemId;
    private String itemName;
    private BigDecimal currentQuantityRemaining;
    private BigDecimal purchasePrice;
    private BigDecimal minSalePrice;
    private BigDecimal capitalTiedUp;        // (currentQuantityRemaining * purchasePrice)
    private BigDecimal totalProfitGenerated;   // إجمالي الأرباح المحققة من الدفعة
    private BatchStatus status;
    private LocalDate expiryDate;
    private LocalDate receivedDate;
}