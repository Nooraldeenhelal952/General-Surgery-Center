package com.general.surgerycenter.accountant.service;

import com.general.surgerycenter.accountant.dto.AccountantDashboardDTO;
import com.general.surgerycenter.accountant.dto.AccountantExpenseSummaryDTO;
import com.general.surgerycenter.accountant.dto.AccountantRevenueSummaryDTO;
import com.general.surgerycenter.inventory.service.InventoryReportService;
import com.general.surgerycenter.item.repository.ExportInvoiceRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;

@Slf4j
@Service
@RequiredArgsConstructor
public class AccountantDashboardServiceImpl implements AccountantDashboardService {

    private final AccountantRevenueService revenueService;
    private final AccountantExpenseService expenseService;
    private final InventoryReportService inventoryReportService;
    private final ExportInvoiceRepository exportInvoiceRepository;

    private static final BigDecimal ZERO = BigDecimal.ZERO;
    private static final BigDecimal HUNDRED = BigDecimal.valueOf(100);

    private static BigDecimal nz(BigDecimal v) { return v == null ? ZERO : v; }

    @Override
    @Transactional(readOnly = true)
    public AccountantDashboardDTO getDashboard(LocalDate from, LocalDate to) {

        if (from == null) from = LocalDate.now().withDayOfMonth(1);
        if (to == null)   to   = LocalDate.now();

        // ═══ الإيرادات
        AccountantRevenueSummaryDTO rev = revenueService.getSummary(from, to);

        BigDecimal warehouseRevenue = nz(rev.getWarehouseRevenue());
        BigDecimal warehouseProfit  = nz(rev.getWarehouseProfit());
        BigDecimal surgeryRevenue   = nz(rev.getSurgeryRevenue());
        BigDecimal surgeryProfit    = nz(rev.getSurgeryProfit());
        BigDecimal freeSaleRevenue  = nz(rev.getFreeSaleRevenue());
        BigDecimal freeSaleProfit   = nz(rev.getFreeSaleProfit());
        BigDecimal receptionRevenue = nz(rev.getReceptionTotal());
        BigDecimal totalRevenue     = warehouseRevenue.add(receptionRevenue);

        // ═══ ربح الأجهزة (منفصل للعرض)
        BigDecimal equipmentProfit = nz(inventoryReportService.getTotalEquipmentProfit(from, to));

        // ═══════════════════════════════════════════════════════════
        // ✅ FIX: COGS = sumCogs مباشرة من الـ DB (أصناف فقط)
        //
        //    السابق (مضلل): cogs = warehouseRevenue − warehouseProfit
        //    → كان شامل إيراد الأجهزة بالغلط، لأن totalAmount شاملهم.
        //
        //    الآن: sumCogs يجمع capital_used من الـ ACTIVE deductions فقط،
        //    وهو المصدر الرسمي لتكلفة الأصناف المباعة.
        // ═══════════════════════════════════════════════════════════
        BigDecimal cogs = nz(exportInvoiceRepository.sumCogs(from, to));

        // ═══════════════════════════════════════════════════════════
        // ✅ FIX: Gross Profit = warehouseProfit + equipmentProfit + receptionRevenue
        //
        //    دلالياً = totalRevenue − cogs، لكن بنستخدم المصدر المباشر
        //    (warehouseProfit من deductions) للتوافق مع Profitability
        //    والاتساق مع التغيرات المستقبلية.
        // ═══════════════════════════════════════════════════════════
        BigDecimal grossProfit = warehouseProfit
                .add(equipmentProfit)
                .add(receptionRevenue);

        BigDecimal grossMarginPct = ZERO;
        if (totalRevenue.compareTo(ZERO) > 0) {
            grossMarginPct = grossProfit
                    .divide(totalRevenue, 4, RoundingMode.HALF_UP)
                    .multiply(HUNDRED)
                    .setScale(2, RoundingMode.HALF_UP);
        }

        // ═══ المصروفات
        AccountantExpenseSummaryDTO exp = expenseService.getSummary(from, to);

        BigDecimal salaries    = exp.getSalaries()    != null ? nz(exp.getSalaries().getTotalSalaries())       : ZERO;
        BigDecimal purchases   = exp.getPurchases()   != null ? nz(exp.getPurchases().getTotalPurchases())     : ZERO;
        BigDecimal maintenance = exp.getMaintenance() != null ? nz(exp.getMaintenance().getTotalMaintenance()) : ZERO;
        BigDecimal loansNet    = exp.getLoans()       != null ? nz(exp.getLoans().getTotalLoans())             : ZERO;
        BigDecimal writeOff    = exp.getWriteOff()    != null ? nz(exp.getWriteOff().getTotalWriteOffLoss())   : ZERO;

        // ═══ المصروفات التشغيلية (Cash Out)
        BigDecimal operationalExpenses = salaries
                .add(purchases)
                .add(maintenance);

        // ═══ إجمالي الكاش الخارج (Cash Only) — لا يشمل الهالك
        BigDecimal cashOutTotal = operationalExpenses.add(loansNet);

        // ═══ الإجمالي الاقتصادي (للعرض فقط) = cash + inventory loss
        BigDecimal totalExpenses = cashOutTotal.add(writeOff);

        // ═══ Cash Flow Net — كاش فقط
        BigDecimal cashFlowNet = totalRevenue.subtract(cashOutTotal);

        // ═══ Real Net Profit — accrual basis
        BigDecimal realNetProfit = warehouseProfit
                .add(equipmentProfit)
                .add(receptionRevenue)
                .subtract(operationalExpenses);

        // ═══ Profit Margin
        BigDecimal profitMargin = ZERO;
        if (totalRevenue.compareTo(ZERO) > 0) {
            profitMargin = realNetProfit
                    .divide(totalRevenue, 4, RoundingMode.HALF_UP)
                    .multiply(HUNDRED)
                    .setScale(2, RoundingMode.HALF_UP);
        }

        // ═══ رأس المال والخسائر الحالية
        BigDecimal currentInventoryCapital = nz(
                inventoryReportService.getCurrentCapitalValue(null));
        BigDecimal currentExpiredStockValue = nz(
                inventoryReportService.getCurrentExpiredStockValue());

        return AccountantDashboardDTO.builder()
                .from(from)
                .to(to)

                .totalRevenue(totalRevenue)
                .warehouseRevenue(warehouseRevenue)
                .surgeryRevenue(surgeryRevenue)
                .freeSaleRevenue(freeSaleRevenue)
                .receptionRevenue(receptionRevenue)

                .warehouseProfit(warehouseProfit)
                .surgeryProfit(surgeryProfit)
                .freeSaleProfit(freeSaleProfit)
                .equipmentProfit(equipmentProfit)

                .cogs(cogs)
                .grossProfit(grossProfit)
                .grossMarginPct(grossMarginPct)

                .operationalExpenses(operationalExpenses)
                .cashOutTotal(cashOutTotal)
                .totalExpenses(totalExpenses)
                .salaries(salaries)
                .purchases(purchases)
                .maintenance(maintenance)

                .writeOffLoss(writeOff)
                .loansNet(loansNet)

                .cashFlowNet(cashFlowNet)
                .realNetProfit(realNetProfit)
                .profitMargin(profitMargin)

                .currentInventoryCapital(currentInventoryCapital)
                .currentExpiredStockValue(currentExpiredStockValue)

                .build();
    }
}