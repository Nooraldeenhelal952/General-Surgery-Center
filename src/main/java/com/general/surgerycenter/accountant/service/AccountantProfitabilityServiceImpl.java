package com.general.surgerycenter.accountant.service;

import com.general.surgerycenter.accountant.dto.AccountantExpenseSummaryDTO;
import com.general.surgerycenter.accountant.dto.AccountantProfitabilityDTO;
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
public class AccountantProfitabilityServiceImpl implements AccountantProfitabilityService {

    private final AccountantRevenueService revenueService;
    private final AccountantExpenseService expenseService;
    private final InventoryReportService inventoryReportService;
    private final ExportInvoiceRepository exportInvoiceRepository;

    private static final BigDecimal ZERO = BigDecimal.ZERO;
    private static final BigDecimal HUNDRED = BigDecimal.valueOf(100);
    private static BigDecimal nz(BigDecimal v) { return v == null ? ZERO : v; }

    @Override
    @Transactional(readOnly = true)
    public AccountantProfitabilityDTO getProfitability(LocalDate from, LocalDate to) {

        if (from == null) from = LocalDate.now().withDayOfMonth(1);
        if (to == null)   to   = LocalDate.now();

        // ── الإيرادات
        AccountantRevenueSummaryDTO rev = revenueService.getSummary(from, to);
        BigDecimal warehouseRevenue = nz(rev.getWarehouseRevenue());
        BigDecimal surgeryRevenue   = nz(rev.getSurgeryRevenue());
        BigDecimal freeSaleRevenue  = nz(rev.getFreeSaleRevenue());
        BigDecimal receptionRevenue = nz(rev.getReceptionTotal());
        BigDecimal totalRevenue     = warehouseRevenue.add(receptionRevenue);

        // ── COGS (مباشر من الـ DB — أصناف فقط، من الـ ACTIVE deductions)
        BigDecimal cogs = nz(exportInvoiceRepository.sumCogs(from, to));

        // ── ربح الأجهزة (منفصل للعرض)
        BigDecimal equipmentProfit = nz(inventoryReportService.getTotalEquipmentProfit(from, to));

        // ═══════════════════════════════════════════════════════════
        // ✅ FIX: Gross Profit = totalRevenue − cogs  (بدون إضافة equipmentProfit ثانية)
        //
        //    السبب: warehouseRevenue (اللي جاي من sumWarehouseRevenue = SUM(totalAmount))
        //    أصلاً شامل إيراد الأجهزة، لأن:
        //      export_invoice.totalAmount = Σ(item.subtotal) + Σ(equipment.totalFee)
        //
        //    إذاً:  totalRevenue − cogs
        //        = (items + equipment + reception) − items_cost
        //        = items_profit + equipment + reception
        //
        //    وهو مطابق تماماً لـ Dashboard:
        //      warehouseProfit + equipmentProfit + receptionRevenue
        // ═══════════════════════════════════════════════════════════
        BigDecimal grossProfit = totalRevenue.subtract(cogs);

        BigDecimal grossMarginPct = ZERO;
        if (totalRevenue.compareTo(ZERO) > 0) {
            grossMarginPct = grossProfit
                    .divide(totalRevenue, 4, RoundingMode.HALF_UP)
                    .multiply(HUNDRED)
                    .setScale(2, RoundingMode.HALF_UP);
        }

        // ── المصروفات التشغيلية
        AccountantExpenseSummaryDTO exp = expenseService.getSummary(from, to);

        BigDecimal salaries    = exp.getSalaries()    != null ? nz(exp.getSalaries().getTotalSalaries())       : ZERO;
        BigDecimal purchases   = exp.getPurchases()   != null ? nz(exp.getPurchases().getTotalPurchases())     : ZERO;
        BigDecimal maintenance = exp.getMaintenance() != null ? nz(exp.getMaintenance().getTotalMaintenance()) : ZERO;

        BigDecimal operationalExpenses = salaries.add(purchases).add(maintenance);

        // ── Real Net Profit
        BigDecimal realNetProfit = grossProfit.subtract(operationalExpenses);

        BigDecimal realMarginPct = ZERO;
        if (totalRevenue.compareTo(ZERO) > 0) {
            realMarginPct = realNetProfit
                    .divide(totalRevenue, 4, RoundingMode.HALF_UP)
                    .multiply(HUNDRED)
                    .setScale(2, RoundingMode.HALF_UP);
        }

        // ── رأس المال والخسائر
        BigDecimal currentInventoryCapital  = nz(inventoryReportService.getCurrentCapitalValue(null));
        BigDecimal currentExpiredStockValue = nz(inventoryReportService.getCurrentExpiredStockValue());
        BigDecimal writeOffLoss = exp.getWriteOff() != null ? nz(exp.getWriteOff().getTotalWriteOffLoss()) : ZERO;

        return AccountantProfitabilityDTO.builder()
                .from(from)
                .to(to)
                .totalRevenue(totalRevenue)
                .warehouseRevenue(warehouseRevenue)
                .surgeryRevenue(surgeryRevenue)
                .freeSaleRevenue(freeSaleRevenue)
                .receptionRevenue(receptionRevenue)
                .cogs(cogs)
                .grossProfit(grossProfit)
                .grossMarginPct(grossMarginPct)
                .operationalExpenses(operationalExpenses)
                .salaries(salaries)
                .purchases(purchases)
                .maintenance(maintenance)
                .realNetProfit(realNetProfit)
                .realMarginPct(realMarginPct)
                .currentInventoryCapital(currentInventoryCapital)
                .currentExpiredStockValue(currentExpiredStockValue)
                .writeOffLoss(writeOffLoss)
                .equipmentProfit(equipmentProfit)
                .build();
    }
}