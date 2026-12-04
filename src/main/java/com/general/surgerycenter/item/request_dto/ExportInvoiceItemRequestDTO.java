package com.general.surgerycenter.item.request_dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import lombok.*;

import java.math.BigDecimal;
import java.util.List;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ExportInvoiceItemRequestDTO {

    @NotNull(message = "Item ID is required")
    private Integer itemId;

    @NotNull(message = "Sale price is required")
    @Positive(message = "Sale price must be greater than zero")
    private BigDecimal unitPrice;

    @NotEmpty(message = "At least one batch must be specified for dispensing")
    @Valid
    private List<BatchDeductionRequestDTO> batchDeductions;
}