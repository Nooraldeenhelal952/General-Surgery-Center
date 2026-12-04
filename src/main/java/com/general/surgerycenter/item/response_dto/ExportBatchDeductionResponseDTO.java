package com.general.surgerycenter.item.response_dto;

import com.general.surgerycenter.item.entity.DeductionStatus;
import lombok.*;

import java.math.BigDecimal;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ExportBatchDeductionResponseDTO {

    private Integer deductionId;
    private Integer batchId;
    private String batchNumber;
    private BigDecimal quantityDeducted;
    private BigDecimal unitCostSnapshot;
    private BigDecimal capitalUsed;
    private BigDecimal profit;
    private DeductionStatus status;
}