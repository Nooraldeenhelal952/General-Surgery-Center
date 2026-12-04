package com.general.surgerycenter.surgery.dto;

import com.general.surgerycenter.surgery.entity.Surgery;
import org.springframework.stereotype.Component;

@Component
public class SurgeryMapper {

    public SurgeryResponseDTO toResponseDTO(Surgery entity) {
        if (entity == null) return null;

        return SurgeryResponseDTO.builder()
                .surgeryId(entity.getSurgeryId())
                .doctorId(entity.getDoctor() != null ? entity.getDoctor().getDoctorId() : null)
                .doctorFullName(entity.getDoctor() != null ? entity.getDoctor().getDoctorFullName() : null)
                .patientId(entity.getPatient() != null ? entity.getPatient().getPatientID() : null)
                .patientFullName(entity.getPatient() != null ? entity.getPatient().getPatientFullName() : null)
                .operationRoomId(entity.getOperationRoom() != null ? entity.getOperationRoom().getRoomId() : null)
                .operationRoomNumber(entity.getOperationRoom() != null ? entity.getOperationRoom().getRoomNumber() : null)
                .recoveryRoomId(entity.getRecoveryRoom() != null ? entity.getRecoveryRoom().getRoomId() : null)
                .recoveryRoomNumber(entity.getRecoveryRoom() != null ? entity.getRecoveryRoom().getRoomNumber() : null)
                .surgeryTypeId(entity.getSurgeryType() != null ? entity.getSurgeryType().getSurgeryTypeId() : null)
                .surgeryTypeName(entity.getSurgeryType() != null ? entity.getSurgeryType().getSurgeryTypeName() : null)
                // ✨ جديد
                .anesthesiaTypeId(entity.getAnesthesiaType() != null ? entity.getAnesthesiaType().getSurgeryTypeId() : null)
                .anesthesiaTypeName(entity.getAnesthesiaType() != null ? entity.getAnesthesiaType().getSurgeryTypeName() : null)
                .surgeryDate(entity.getSurgeryDate())
                .surgeryStatus(entity.getSurgeryStatus())
                .phase(entity.getPhase())
                .cancelReason(entity.getCancelReason())
                .notes(entity.getNotes())
                .deleted(entity.getDeleted())
                .createdByUsername(entity.getCreatedBy() != null ? entity.getCreatedBy().getUsername() : null)
                .build();
    }
}