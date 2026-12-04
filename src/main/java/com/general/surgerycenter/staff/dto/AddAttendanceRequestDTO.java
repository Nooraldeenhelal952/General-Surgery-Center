package com.general.surgerycenter.staff.dto;

import com.fasterxml.jackson.annotation.JsonFormat;
import com.general.surgerycenter.staff.entity.ShiftType;
import jakarta.validation.constraints.NotNull;
import lombok.*;

import java.time.LocalDate;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AddAttendanceRequestDTO {

    @NotNull(message = "التاريخ مطلوب")
    @JsonFormat(pattern = "yyyy-MM-dd")
    private LocalDate attendanceDate;

    @NotNull(message = "نوع الشيفت مطلوب")
    private ShiftType shiftType;

    private String notes;
}