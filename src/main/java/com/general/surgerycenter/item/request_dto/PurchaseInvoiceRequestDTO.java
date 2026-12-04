package com.general.surgerycenter.item.request_dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import lombok.*;

import java.time.LocalDate;
import java.util.List;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PurchaseInvoiceRequestDTO {

    @NotNull(message = "Purchase date is required")
    private LocalDate purchaseDate;

    @NotBlank(message = "Supplier is required")
    private String supplier;

    private String supplierInvoiceNumber;

    @NotEmpty(message = "At least one item must be added to the invoice")
    @Valid
    private List<PurchaseInvoiceItemRequestDTO> items;

}