package com.general.surgerycenter.staff.dto;

import com.fasterxml.jackson.annotation.JsonFormat;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class StaffSalaryRequestDTO {

    @NotNull(message = "معرف الموظف مطلوب")
    private Integer staffId;

    @NotNull(message = "راتب الفترة الصباحية مطلوب")
    @Positive(message = "راتب الفترة الصباحية يجب أن يكون أكبر من صفر")
    private BigDecimal shiftMorningSalary;

    @NotNull(message = "راتب الفترة المتوسطة مطلوب")
    @Positive(message = "راتب الفترة المتوسطة يجب أن يكون أكبر من صفر")
    private BigDecimal shiftMidSalary;

    @NotNull(message = "راتب الفترة الليلية مطلوب")
    @Positive(message = "راتب الفترة الليلية يجب أن يكون أكبر من صفر")
    private BigDecimal shiftNightSalary;

    @JsonFormat(pattern = "yyyy-MM-dd")
    private LocalDate effectiveDate; // اختياري، لو مش موجود هناخد تاريخ اليوم

    private Boolean isCurrent; // اختياري، لو مش موجود هنحدده بناءً على وجود راتب حالي
}