package com.general.surgerycenter.item.request_dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.*;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class FreeSaleRequestDTO {

    private Integer customerId;

    @Size(max = 100, message = "اسم العميل لا يمكن أن يتجاوز 100 حرف")
    private String customerName;

    @Pattern(
            regexp = "^$|^01[0-9]{9}$",
            message = "رقم الهاتف يجب أن يبدأ بـ 01 ويتكون من 11 رقم بالظبط"
    )
    private String customerPhone;

    // ✨ جديد: الرقم القومي
    @Pattern(
            regexp = "^$|^[0-9]{14}$",
            message = "الرقم القومي يجب أن يتكون من 14 رقم بالظبط"
    )
    private String customerNationalId;

    @NotNull(message = "Export date is required")
    private LocalDate exportDate;

    @NotEmpty(message = "At least one item must be added")
    @Valid
    private List<ExportInvoiceItemRequestDTO> items;

    @Valid
    @Builder.Default
    private List<ExportInvoiceEquipmentRequestDTO> equipmentUsages = new ArrayList<>();
}