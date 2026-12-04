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
public class BatchDeductionRequestDTO {

    @NotNull(message = "Batch ID is required")
    private Integer batchId;

    @NotNull(message = "Quantity from this batch is required")
    @Positive(message = "Quantity must be greater than zero")
    private BigDecimal quantityFromBatch;
}