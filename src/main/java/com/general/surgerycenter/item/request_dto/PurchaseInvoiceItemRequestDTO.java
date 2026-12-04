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
public class PurchaseInvoiceItemRequestDTO {

    @NotNull(message = "Item ID is required")
    private Integer itemId;

    private String batchNumber;

    @NotNull(message = "Quantity is required")
    @Positive(message = "Quantity must be greater than zero")
    private BigDecimal quantity;

    @NotNull(message = "Unit purchase price is required")
    @Positive(message = "Unit purchase price must be greater than zero")
    private BigDecimal unitPurchasePrice;

    @NotNull(message = "Minimum sale price is required")
    @Positive(message = "Minimum sale price must be greater than zero")
    private BigDecimal minSalePrice;
}