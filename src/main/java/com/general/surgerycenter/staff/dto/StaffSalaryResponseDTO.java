package com.general.surgerycenter.staff.dto;

import com.fasterxml.jackson.annotation.JsonFormat;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class StaffSalaryResponseDTO {

    private Integer staffSalaryId;
    private Integer staffId;
    private String staffFullName; // لتسهيل العرض
    private BigDecimal shiftMorningSalary;
    private BigDecimal shiftMidSalary;
    private BigDecimal shiftNightSalary;

    @JsonFormat(pattern = "yyyy-MM-dd")
    private LocalDate effectiveDate;

    private Boolean isCurrent;
}