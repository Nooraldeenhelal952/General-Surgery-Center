package com.general.surgerycenter.item.response_dto;

import lombok.*;

import java.math.BigDecimal;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ExportInvoiceEquipmentResponseDTO {

    private Integer usageId;
    private Integer equipmentId;
    private String equipmentName;
    private BigDecimal feeSnapshot;
    private Integer minutesUsed;
    private BigDecimal totalFee;
}