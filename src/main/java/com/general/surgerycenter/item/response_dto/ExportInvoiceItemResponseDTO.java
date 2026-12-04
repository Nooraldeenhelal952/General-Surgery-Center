package com.general.surgerycenter.item.response_dto;

import lombok.*;

import java.math.BigDecimal;
import java.util.List;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ExportInvoiceItemResponseDTO {

    private Integer invoiceItemId;
    private Integer itemId;
    private String itemName;
    private BigDecimal quantity;
    private BigDecimal unitPrice;
    private BigDecimal subtotal;
    private List<ExportBatchDeductionResponseDTO> deductions;
}