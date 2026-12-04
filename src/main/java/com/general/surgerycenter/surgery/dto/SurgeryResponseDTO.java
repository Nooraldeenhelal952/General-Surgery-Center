package com.general.surgerycenter.surgery.dto;

import com.general.surgerycenter.surgery.entity.SurgeryPhase;
import com.general.surgerycenter.surgery.entity.SurgeryStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SurgeryResponseDTO {
    private Integer surgeryId;
    private Integer doctorId;
    private String doctorFullName;
    private Integer patientId;
    private String patientFullName;
    private Integer operationRoomId;
    private String operationRoomNumber;
    private Integer recoveryRoomId;
    private String recoveryRoomNumber;
    private Integer surgeryTypeId;
    private String surgeryTypeName;
    private Integer anesthesiaTypeId;
    private String anesthesiaTypeName;
    private LocalDate surgeryDate;
    private SurgeryStatus surgeryStatus;
    private SurgeryPhase phase;
    private String cancelReason;
    private String notes;
    private Boolean deleted;
    private String createdByUsername;
}