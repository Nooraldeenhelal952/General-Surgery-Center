package com.general.surgerycenter.surgery.dto;

import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SurgeryRequestDTO {

    @NotNull(message = "معرف الطبيب مطلوب")
    private Integer doctorId;

    @NotNull(message = "معرف المريض مطلوب")
    private Integer patientId;

    @NotNull(message = "معرف غرفة العمليات مطلوب")
    private Integer operationRoomId;

    private Integer recoveryRoomId;

    @NotNull(message = "معرف نوع العملية مطلوب")
    private Integer surgeryTypeId;

    @NotNull(message = "تاريخ العملية مطلوب")
    private LocalDate surgeryDate;


    private String notes;
}