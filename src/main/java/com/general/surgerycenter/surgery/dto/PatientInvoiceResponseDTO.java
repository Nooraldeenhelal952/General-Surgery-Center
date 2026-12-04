package com.general.surgerycenter.surgery.dto;

import com.general.surgerycenter.surgery.entity.PatientInvoiceStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PatientInvoiceResponseDTO {
    private Integer invoiceId;
    private Integer surgeryId;
    private Integer patientId;
    private String patientFullName;
    private BigDecimal operationRoomFee;
    private BigDecimal recoveryRoomFee;
    private BigDecimal totalAmount;
    private BigDecimal paidAmount;
    private BigDecimal remainingAmount;
    private PatientInvoiceStatus status;
    private Boolean deleted;
    private LocalDateTime createdAt;
}