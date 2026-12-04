package com.general.surgerycenter.item.response_dto;

import com.general.surgerycenter.item.entity.InvoiceType;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ExportInvoiceSummaryDTO {
    private Integer invoiceId;
    private LocalDate exportDate;
    private Integer surgeryId;
    private String patientFullName;
    private String doctorFullName;
    private String surgeryType;
    private String roomNumber;
    private InvoiceType invoiceType;
    private Integer customerId;
    private String customerName;
    private String customerPhone;
    private BigDecimal totalAmount;
    private String createdByUsername;
    private Boolean deleted;
    private Long itemsCount;
    private Long equipmentCount;
}