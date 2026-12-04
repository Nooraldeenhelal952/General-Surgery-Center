package com.general.surgerycenter.item.request_dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import lombok.*;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ExportInvoiceRequestDTO {

    @NotNull(message = "Surgery ID is required")
    private Integer surgeryId;

    @NotNull(message = "Export date is required")
    private LocalDate exportDate;

    @NotEmpty(message = "At least one item must be added for dispensing")
    @Valid
    private List<ExportInvoiceItemRequestDTO> items;

    // ✅ جديد: المعدات المستخدمة (اختياري)
    @Valid
    @Builder.Default
    private List<ExportInvoiceEquipmentRequestDTO> equipmentUsages = new ArrayList<>();
}