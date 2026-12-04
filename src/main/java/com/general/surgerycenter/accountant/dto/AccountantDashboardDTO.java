package com.general.surgerycenter.accountant.dto;

import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AccountantDashboardDTO {

    // ── الفترة
    private LocalDate from;
    private LocalDate to;

    // ═══ الإيرادات ═══
    private BigDecimal totalRevenue;
    private BigDecimal warehouseRevenue;
    private BigDecimal surgeryRevenue;
    private BigDecimal freeSaleRevenue;
    private BigDecimal receptionRevenue;

    // ═══ الأرباح الحقيقية (Real Profit — من batch deductions) ═══
    private BigDecimal warehouseProfit;
    private BigDecimal surgeryProfit;
    private BigDecimal freeSaleProfit;
    private BigDecimal equipmentProfit;

    // ═══ تكلفة البضاعة المباعة (COGS) ═══
    private BigDecimal cogs;
    private BigDecimal grossProfit;
    private BigDecimal grossMarginPct;

    // ═══ المصروفات التشغيلية (Operational — Cash Out) ═══
    private BigDecimal operationalExpenses;

    /**
     * إجمالي الكاش الخارج = operationalExpenses + loansNet.
     * <p>لا يشمل الهالك لأنه inventory loss مش cash out.</p>
     */
    private BigDecimal cashOutTotal;

    /**
     * إجمالي "اقتصادي" للعرض فقط = cashOutTotal + writeOffLoss.
     * <p><b>ليس</b> Cash Flow.</p>
     */
    private BigDecimal totalExpenses;

    // ═══ المصروفات (تفصيل) ═══
    private BigDecimal salaries;
    private BigDecimal purchases;
    private BigDecimal maintenance;

    // ═══ الخسائر والتدفقات (منفصلة) ═══
    private BigDecimal writeOffLoss;
    private BigDecimal loansNet;

    // ═══ الصافي ═══
    /**
     * Cash Flow Net — التدفق النقدي الصافي.
     * = الإيرادات المحصلة − الكاش الخارج (operationalExpenses + loansNet).
     * <p><b>لا يشمل الهالك</b> — الهالك مش cash out.</p>
     */
    private BigDecimal cashFlowNet;

    /**
     * Real Net Profit — الربح الحقيقي (accrual basis).
     * = (warehouseProfit + equipmentProfit + receptionRevenue) − operationalExpenses.
     */
    private BigDecimal realNetProfit;

    private BigDecimal profitMargin;

    // ═══ رأس المال والخسائر الحالية ═══
    private BigDecimal currentInventoryCapital;
    private BigDecimal currentExpiredStockValue;
}