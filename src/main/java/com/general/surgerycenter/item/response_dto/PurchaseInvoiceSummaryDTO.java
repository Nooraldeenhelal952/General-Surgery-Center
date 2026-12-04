package com.general.surgerycenter.item.response_dto;

import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PurchaseInvoiceSummaryDTO {
    private Integer purchaseId;
    private LocalDate purchaseDate;
    private String supplier;
    private String supplierInvoiceNumber;
    private BigDecimal totalAmount;
    private String createdByUsername;
    private Boolean deleted;
    private Long itemsCount;
}
