package com.general.surgerycenter.accountant.dto;

import com.general.surgerycenter.staff.entity.ShiftType;
import lombok.*;
import java.math.BigDecimal;
import java.time.LocalDate;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SalaryExpenseRowDTO {

    private Integer attendanceId;
    private Integer staffId;
    private String staffName;
    private String staffType;
    private String staffTypeLabel;

    private LocalDate attendanceDate;
    private ShiftType shiftType;
    private String shiftTypeLabel;

    private BigDecimal shiftPrice;
    private String notes;
}