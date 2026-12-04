package com.general.surgerycenter.surgery.dto;

import com.general.surgerycenter.surgery.entity.SurgeryPhase;
import com.general.surgerycenter.surgery.entity.SurgeryStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SurgerySummaryDTO {

    private Integer surgeryId;
    private String patientFullName;
    private String doctorFullName;
    private String surgeryTypeName;
    private String operationRoomNumber;
    private String recoveryRoomNumber;
    private LocalDate surgeryDate;
    private SurgeryStatus surgeryStatus;
    private SurgeryPhase phase;
    private String cancelReason;
    private String notes;
    private Boolean deleted;
    private String createdByUsername;
    private String anesthesiaTypeName;
}