package com.general.surgerycenter.staff.dto;

import lombok.*;

import java.math.BigDecimal;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class StaffAttendanceSummaryDTO {

    private long totalDays;              // عدد أيام العمل الفعلية
    private long totalShifts;            // عدد الشيفتات الكلي
    private BigDecimal totalEarnings;    // إجمالي المستحقات
    private long flaggedCount;           // عدد الشيفتات المعلّمة

    // helper للـ frontend
    public BigDecimal getAveragePerDay() {
        if (totalDays == 0 || totalEarnings == null) return BigDecimal.ZERO;
        return totalEarnings.divide(
                BigDecimal.valueOf(totalDays), 2, java.math.RoundingMode.HALF_UP);
    }
}