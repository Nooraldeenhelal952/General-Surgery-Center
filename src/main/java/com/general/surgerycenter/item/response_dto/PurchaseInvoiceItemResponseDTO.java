package com.general.surgerycenter.item.response_dto;

import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PurchaseInvoiceItemResponseDTO {

    private Integer purchaseItemId;
    private Integer itemId;            // ✨ جديد — عشان الفرونت يعرف يعرض الصنف في التعديل
    private Integer batchId;
    private String batchNumber;
    private String itemName;
    private LocalDate expiryDate;
    private BigDecimal quantity;
    private BigDecimal unitPurchasePrice;
    private BigDecimal minSalePrice;
    private BigDecimal subtotal;
}