package com.general.surgerycenter.item.response_dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ExportInvoiceResponseDTO {

    private Integer invoiceId;
    private LocalDate exportDate;

    // Surgery-related
    private Integer surgeryId;
    private String patientFullName;
    private String doctorFullName;
    private String surgeryType;
    private String roomNumber;

    // "SURGERY" | "FREE_SALE"
    private String invoiceType;

    // Customer (FREE_SALE only)
    private Integer customerId;
    private String customerName;
    private String customerPhone;

    // ✨ FIX: كان ناقص — بيستخدمه تعديل البيع الحر
    private String customerNationalId;

    private BigDecimal totalAmount;
    private String createdByUsername;
    private Boolean deleted;

    private List<ExportInvoiceItemResponseDTO> items;
    private List<ExportInvoiceEquipmentResponseDTO> equipmentUsages;

    private BigDecimal itemsSubtotal;
    private BigDecimal equipmentSubtotal;

    // ✨ جديد — بيستخدمه AccountantRevenueServiceImpl
    private Integer itemsCount;
    private Integer equipmentCount;
}