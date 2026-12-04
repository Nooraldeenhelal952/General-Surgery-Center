package com.general.surgerycenter.inventory.response_dto;

import lombok.*;

import java.math.BigDecimal;

/**
 * ✨ DTO لعرض خسارة شهر واحد (الهالك)
 * يُستخدم في صفحة الهالك — monthly breakdown
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class MonthlyLossDTO {

    /** الشهر بصيغة "YYYY-MM" مثل "2026-11" */
    private String yearMonth;

    /** إجمالي الخسارة في الشهر ده */
    private BigDecimal totalLoss;

    /** عدد عمليات التخلص في الشهر ده */
    private Long writeOffCount;
}