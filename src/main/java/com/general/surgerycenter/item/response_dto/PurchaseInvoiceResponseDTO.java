package com.general.surgerycenter.item.response_dto;

import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PurchaseInvoiceResponseDTO {

    private Integer purchaseId;
    private LocalDate purchaseDate;
    private String supplier;
    private String supplierInvoiceNumber;
    private BigDecimal totalAmount;
    private String createdByUsername;
    private List<PurchaseInvoiceItemResponseDTO> items;
    private Boolean deleted;
}