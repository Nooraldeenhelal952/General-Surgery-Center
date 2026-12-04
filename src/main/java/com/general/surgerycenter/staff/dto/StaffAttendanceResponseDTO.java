package com.general.surgerycenter.staff.dto;

import com.fasterxml.jackson.annotation.JsonFormat;
import com.general.surgerycenter.staff.entity.ShiftType;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class StaffAttendanceResponseDTO {

    private Integer attendanceId;

    @JsonFormat(pattern = "yyyy-MM-dd")
    private LocalDate attendanceDate;

    private ShiftType shiftType;
    private String shiftTypeLabel;   // "صباحي" / "وضي" / "مسائي"

    private BigDecimal shiftPrice;

    private String status;
    private Boolean flagged;
    private String notes;

    @JsonFormat(pattern = "yyyy-MM-dd'T'HH:mm:ss")
    private LocalDateTime createdAt;

    private String createdByUsername;
}