package com.general.surgerycenter.accountant.dto;

import lombok.*;

import java.math.BigDecimal;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SalariesSummaryDTO {

    /** إجمالي الرواتب في الفترة */
    private BigDecimal totalSalaries;

    /** عدد الشيفتات المسجلة */
    private Long salariesCount;
}