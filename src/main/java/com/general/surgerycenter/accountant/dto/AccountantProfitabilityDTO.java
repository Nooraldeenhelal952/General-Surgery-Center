package com.general.surgerycenter.accountant.dto;

import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AccountantProfitabilityDTO {

    private LocalDate from;
    private LocalDate to;

    // ═══ الإيراد (سعر البيع)
    private BigDecimal totalRevenue;
    private BigDecimal warehouseRevenue;
    private BigDecimal surgeryRevenue;
    private BigDecimal freeSaleRevenue;
    private BigDecimal receptionRevenue;

    // ═══ تكلفة البضاعة المباعة (COGS)
    private BigDecimal cogs;

    // ═══ الربح الإجمالي (Gross Profit)
    private BigDecimal grossProfit;
    private BigDecimal grossMarginPct;

    // ═══ المصروفات التشغيلية
    private BigDecimal operationalExpenses;
    private BigDecimal salaries;
    private BigDecimal purchases;
    private BigDecimal maintenance;

    // ═══ الربح الحقيقي (Real Net Profit)
    private BigDecimal realNetProfit;
    private BigDecimal realMarginPct;

    // ═══ رأس المال والخسائر
    private BigDecimal currentInventoryCapital;
    private BigDecimal currentExpiredStockValue;
    private BigDecimal writeOffLoss;

    // ═══ ربح الأجهزة (منفصل)
    private BigDecimal equipmentProfit;
}