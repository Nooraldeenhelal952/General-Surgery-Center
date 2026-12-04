package com.general.surgerycenter.accountant.dto;

import lombok.*;

import java.math.BigDecimal;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class WriteOffSummaryDTO {

    // ═══ خسائر الفترة (Period-based) ═══

    /** إجمالي قيمة البضاعة التالفة في الفترة */
    private BigDecimal totalWriteOffLoss;

    /** عدد حركات التخلص من الهالك في الفترة */
    private Long writeOffCount;

    // ═══ الحالة الحالية (As-of-now — لا تتأثر بفلتر التاريخ) ═══

    /** قيمة الدفعات المنتهية الحالية برصيد (as-of-now) */
    private BigDecimal currentExpiredStockValue;

    /** عدد الدفعات المنتهية الحالية برصيد (as-of-now) */
    private Long currentExpiredBatchCount;
}