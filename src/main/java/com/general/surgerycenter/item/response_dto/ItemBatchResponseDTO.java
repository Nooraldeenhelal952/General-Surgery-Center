package com.general.surgerycenter.item.response_dto;

import com.general.surgerycenter.item.entity.BatchStatus;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ItemBatchResponseDTO {

    private Integer batchId;
    private String batchNumber;
    private String itemName;
    private LocalDate expiryDate;
    private LocalDate receivedDate;
    private BigDecimal purchasePrice;
    private BigDecimal minSalePrice;
    private BigDecimal quantity;
    private BigDecimal quantityReceived;
    private BatchStatus status;
    private String supplier;
    private String createdByUsername;
    private LocalDateTime createdAt;
}