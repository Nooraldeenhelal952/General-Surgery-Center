package com.general.surgerycenter.surgery.dto;

import com.general.surgerycenter.surgery.entity.PatientInvoice;
import org.springframework.stereotype.Component;

@Component
public class PatientInvoiceMapper {

    public PatientInvoiceResponseDTO toResponseDTO(PatientInvoice entity) {
        if (entity == null) return null;
        return PatientInvoiceResponseDTO.builder()
                .invoiceId(entity.getInvoiceId())
                .surgeryId(entity.getSurgery() != null ? entity.getSurgery().getSurgeryId() : null)
                .patientId(entity.getPatient() != null ? entity.getPatient().getPatientID() : null)
                .patientFullName(entity.getPatient() != null ? entity.getPatient().getPatientFullName() : null)
                .operationRoomFee(entity.getOperationRoomFee())
                .recoveryRoomFee(entity.getRecoveryRoomFee())
                .totalAmount(entity.getTotalAmount())
                .paidAmount(entity.getPaidAmount())
                .remainingAmount(entity.getRemainingAmount())
                .status(entity.getStatus())
                .deleted(entity.getDeleted())
                .createdAt(entity.getCreatedAt())
                .build();
    }
}