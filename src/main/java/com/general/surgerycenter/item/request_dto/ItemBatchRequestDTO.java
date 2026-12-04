package com.general.surgerycenter.item.request_dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import lombok.*;

import java.math.BigDecimal;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ItemBatchRequestDTO {

    @NotNull(message = "Item ID is required")
    private Integer itemId;

    //    @NotBlank(message = "Batch number is required")
    private String batchNumber;

    @NotNull(message = "Purchase price is required")
    @Positive(message = "Purchase price must be greater than zero")
    private BigDecimal purchasePrice;

    @NotNull(message = "Minimum sale price is required")
    @Positive(message = "Minimum sale price must be greater than zero")
    private BigDecimal minSalePrice;

    @NotNull(message = "Quantity received is required")
    @Positive(message = "Quantity received must be greater than zero")
    private BigDecimal quantityReceived;

    private String supplier;

    // expiryDate is NOT included here — it's auto-computed
    // as invoiceDate + item.shelfLifeValue/Unit in the service layer
}