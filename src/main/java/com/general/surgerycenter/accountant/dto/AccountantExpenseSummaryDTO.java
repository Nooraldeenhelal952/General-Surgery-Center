package com.general.surgerycenter.accountant.dto;

import com.fasterxml.jackson.annotation.JsonUnwrapped;
import lombok.*;

import java.math.BigDecimal;
import java.util.List;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AccountantExpenseSummaryDTO {

    // ═══ مجموعات (sub-DTOs) — @JsonUnwrapped يحفظ شكل JSON المسطّح
    @JsonUnwrapped private SalariesSummaryDTO salaries;
    @JsonUnwrapped private PurchasesSummaryDTO purchases;
    @JsonUnwrapped private LoansSummaryDTO loans;
    @JsonUnwrapped private MaintenanceSummaryDTO maintenance;
    @JsonUnwrapped private WriteOffSummaryDTO writeOff;

    // ═══ الإجماليات — مفصولة بوضوح ⬇️

    /** مصروفات تشغيلية = salaries + purchases + maintenance (Cash Out) */
    private BigDecimal operationalTotal;

    /**
     * إجمالي الكاش الخارج = operationalTotal + loansNet (Cash Only).
     * <p>لا يشمل الهالك — لأنه inventory loss مش cash out.</p>
     */
    private BigDecimal cashOutTotal;

    /**
     * خسائر المخزون (Non-Cash) = إجمالي قيمة البضاعة التالفة في الفترة.
     * <p>تخفض الربح (P&L) لكنها لا تمس التدفق النقدي.</p>
     */
    private BigDecimal inventoryLossTotal;

    /**
     * الإجمالي "الاقتصادي" للعرض فقط = cashOutTotal + inventoryLossTotal.
     * <p><b>ليس</b> Cash Flow — للعرض التجميعي فقط.</p>
     */
    private BigDecimal grandTotal;

    /**
     * @deprecated استخدم {@link #cashOutTotal}. kept for backward compat.
     */
    @Deprecated
    private BigDecimal grandTotalWithoutWriteOff;

    // ═══ التفصيل الشهري
    private List<MonthlyExpenseDTO> monthly;
}