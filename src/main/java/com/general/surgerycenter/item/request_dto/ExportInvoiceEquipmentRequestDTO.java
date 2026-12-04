package com.general.surgerycenter.item.request_dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.*;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ExportInvoiceEquipmentRequestDTO {

    @NotNull(message = "Equipment ID is required")
    private Integer equipmentId;

    @NotNull(message = "Minutes used is required")
    @Min(value = 1, message = "Minutes used must be at least 1")
    private Integer minutesUsed;
}