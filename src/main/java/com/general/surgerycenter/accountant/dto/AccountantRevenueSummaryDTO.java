package com.general.surgerycenter.accountant.dto;

import lombok.*;
import java.math.BigDecimal;
import java.util.List;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AccountantRevenueSummaryDTO {

    // ── المخازن (إجمالي)
    private BigDecimal warehouseRevenue;
    private BigDecimal warehouseProfit;
    private Long warehouseInvoiceCount;

    // ── تفصيل المخازن
    private BigDecimal surgeryRevenue;
    private Long surgeryInvoiceCount;
    private BigDecimal surgeryProfit;

    private BigDecimal freeSaleRevenue;
    private Long freeSaleInvoiceCount;
    private BigDecimal freeSaleProfit;

    // ── الاستقبال
    private BigDecimal receptionTotal;
    private Long receptionInvoiceCount;

    // ── المجموع
    private BigDecimal grandTotal;

    // ── شهري
    private List<MonthlyRevenueDTO> monthly;
}