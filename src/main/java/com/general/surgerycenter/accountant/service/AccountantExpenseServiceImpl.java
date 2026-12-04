package com.general.surgerycenter.accountant.service;

import com.general.surgerycenter.accountant.dto.*;
import com.general.surgerycenter.inventory.entity.Inventory;
import com.general.surgerycenter.inventory.repository.InventoryRepository;
import com.general.surgerycenter.item.entity.ItemBatch;
import com.general.surgerycenter.item.repository.ItemBatchRepository;
import com.general.surgerycenter.item.response_dto.PurchaseInvoiceResponseDTO;
import com.general.surgerycenter.item.service.purchase_invoice_service.PurchaseInvoiceService;
import com.general.surgerycenter.item.repository.PurchaseInvoiceRepository;
import com.general.surgerycenter.loans.dto.StaffLoanResponseDTO;
import com.general.surgerycenter.loans.repository.LoanRepaymentRepository;
import com.general.surgerycenter.loans.repository.StaffLoanRepository;
import com.general.surgerycenter.loans.service.StaffLoanService;
import com.general.surgerycenter.maintenance.dto.MaintenanceResponseDTO;
import com.general.surgerycenter.maintenance.repository.MaintenanceRecordRepository;
import com.general.surgerycenter.maintenance.service.MaintenanceService;
import com.general.surgerycenter.staff.entity.ShiftType;
import com.general.surgerycenter.staff.entity.Staff;
import com.general.surgerycenter.staff.entity.StaffAttendance;
import com.general.surgerycenter.staff.repository.StaffAttendanceRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class AccountantExpenseServiceImpl implements AccountantExpenseService {

    private final StaffAttendanceRepository attendanceRepository;
    private final PurchaseInvoiceRepository purchaseInvoiceRepository;
    private final PurchaseInvoiceService purchaseInvoiceService;
    private final StaffLoanRepository loanRepository;
    private final LoanRepaymentRepository repaymentRepository;
    private final StaffLoanService loanService;
    private final MaintenanceRecordRepository maintenanceRepository;
    private final MaintenanceService maintenanceService;

    private final InventoryRepository inventoryRepository;
    private final ItemBatchRepository itemBatchRepository;

    // ✨ جديد: نستخدم Clock عشان نحصل على "today" متسق مع باقي الخدمات
    private final Clock clock;

    private static final BigDecimal ZERO = BigDecimal.ZERO;
    private static BigDecimal nz(BigDecimal v) { return v == null ? ZERO : v; }

    // ═══════════════════════════════════════════════════════════
    //  1. Summary
    // ═══════════════════════════════════════════════════════════
    @Override
    @Transactional(readOnly = true)
    public AccountantExpenseSummaryDTO getSummary(LocalDate from, LocalDate to) {

        if (from == null) from = LocalDate.now().withDayOfMonth(1);
        if (to == null)   to   = LocalDate.now();

        // ── الرواتب
        BigDecimal totalSalaries = nz(attendanceRepository.sumAllEarnings(from, to));
        long salariesCount = attendanceRepository.countAllShifts(from, to);

        // ── المشتريات
        BigDecimal totalPurchases = nz(purchaseInvoiceRepository.sumTotalBetween(from, to));
        long purchasesCount = purchaseInvoiceRepository.countBetween(from, to);

        // ── السلف
        BigDecimal totalLoanAmount = nz(loanRepository.sumBetween(from, to));
        BigDecimal totalRepayments = nz(repaymentRepository.sumBetween(from, to));
        BigDecimal totalLoans = totalLoanAmount.subtract(totalRepayments);
        long loansCount = loanRepository.countBetween(from, to);

        // ── الصيانات
        BigDecimal totalMaintenance = nz(maintenanceRepository.sumPriceBetween(from, to));
        long maintenanceCount = maintenanceRepository.countBetween(from, to);

        // ── الهالك
        LocalDate today = LocalDate.now(clock);   // ✨ جديد
        BigDecimal totalWriteOffLoss = nz(inventoryRepository.sumWriteOffLossByCriteria(from, to));
        long writeOffCount = inventoryRepository.countWriteOffsByCriteria(from, to);

        // ✨ التعديل: تمرير today
        BigDecimal currentExpiredStockValue = nz(itemBatchRepository.calculateCurrentExpiredStockValue(today));
        long currentExpiredBatchCount = itemBatchRepository.countExpiredBatchesWithStock(today);

        // ═══ المصروفات التشغيلية (Cash Out)
        BigDecimal operationalTotal = totalSalaries
                .add(totalPurchases)
                .add(totalMaintenance);

        // ═══ إجمالي الكاش الخارج (operational + loans) — Cash Only
        BigDecimal cashOutTotal = operationalTotal.add(totalLoans);

        // ═══ خسائر المخزون (Non-Cash) — الهالك
        BigDecimal inventoryLossTotal = totalWriteOffLoss;

        // ═══ الإجمالي الاقتصادي (للعرض فقط) = Cash + Inventory Loss
        BigDecimal grandTotal = cashOutTotal.add(inventoryLossTotal);

        // ═══ backward compat
        BigDecimal grandTotalWithoutWriteOff = cashOutTotal;

        // ── التفصيل الشهري
        List<MonthlyExpenseDTO> monthly = buildMonthly(from, to);

        return AccountantExpenseSummaryDTO.builder()
                .salaries(SalariesSummaryDTO.builder()
                        .totalSalaries(totalSalaries)
                        .salariesCount(salariesCount)
                        .build())
                .purchases(PurchasesSummaryDTO.builder()
                        .totalPurchases(totalPurchases)
                        .purchasesCount(purchasesCount)
                        .build())
                .loans(LoansSummaryDTO.builder()
                        .totalLoans(totalLoans)
                        .totalLoanAmount(totalLoanAmount)
                        .totalRepayments(totalRepayments)
                        .loansCount(loansCount)
                        .build())
                .maintenance(MaintenanceSummaryDTO.builder()
                        .totalMaintenance(totalMaintenance)
                        .maintenanceCount(maintenanceCount)
                        .build())
                .writeOff(WriteOffSummaryDTO.builder()
                        .totalWriteOffLoss(totalWriteOffLoss)
                        .writeOffCount(writeOffCount)
                        .currentExpiredStockValue(currentExpiredStockValue)
                        .currentExpiredBatchCount(currentExpiredBatchCount)
                        .build())
                .operationalTotal(operationalTotal)
                .cashOutTotal(cashOutTotal)
                .inventoryLossTotal(inventoryLossTotal)
                .grandTotal(grandTotal)
                .grandTotalWithoutWriteOff(grandTotalWithoutWriteOff)
                .monthly(monthly)
                .build();
    }

    private List<MonthlyExpenseDTO> buildMonthly(LocalDate from, LocalDate to) {

        // array: [salaries, purchases, loansGross, repayments, maintenance, writeOff]
        Map<String, BigDecimal[]> map = new TreeMap<>();

        for (Object[] row : attendanceRepository.sumByMonth(from, to)) {
            String ym = ymKey(row[0], row[1]);
            BigDecimal amt = toBD(row[2]);
            map.computeIfAbsent(ym, k -> new BigDecimal[]{ZERO, ZERO, ZERO, ZERO, ZERO, ZERO})[0] = amt;
        }

        for (Object[] row : purchaseInvoiceRepository.sumByMonth(from, to)) {
            String ym = ymKey(row[0], row[1]);
            BigDecimal amt = toBD(row[2]);
            map.computeIfAbsent(ym, k -> new BigDecimal[]{ZERO, ZERO, ZERO, ZERO, ZERO, ZERO})[1] = amt;
        }

        for (Object[] row : loanRepository.sumLoansByMonth(from, to)) {
            String ym = ymKey(row[0], row[1]);
            BigDecimal amt = toBD(row[2]);
            map.computeIfAbsent(ym, k -> new BigDecimal[]{ZERO, ZERO, ZERO, ZERO, ZERO, ZERO})[2] = amt;
        }

        for (Object[] row : repaymentRepository.sumByMonth(from, to)) {
            String ym = ymKey(row[0], row[1]);
            BigDecimal amt = toBD(row[2]);
            map.computeIfAbsent(ym, k -> new BigDecimal[]{ZERO, ZERO, ZERO, ZERO, ZERO, ZERO})[3] = amt;
        }

        for (Object[] row : maintenanceRepository.sumByMonth(from, to)) {
            String ym = ymKey(row[0], row[1]);
            BigDecimal amt = toBD(row[2]);
            map.computeIfAbsent(ym, k -> new BigDecimal[]{ZERO, ZERO, ZERO, ZERO, ZERO, ZERO})[4] = amt;
        }

        // ✨ التعديل: sumWriteOffByMonth اتشالت → sumWriteOffStatsByMonth
        //    row[0]=YYYY-MM, row[1]=total_loss, row[2]=count
        //    الكود بيستخدم [0] و [1] بس — متوافق
        for (Object[] row : inventoryRepository.sumWriteOffStatsByMonth(from, to)) {
            String ym = String.valueOf(row[0]);
            BigDecimal amt = toBD(row[1]);
            map.computeIfAbsent(ym, k -> new BigDecimal[]{ZERO, ZERO, ZERO, ZERO, ZERO, ZERO})[5] = amt;
        }

        DateTimeFormatter fmt = DateTimeFormatter.ofPattern("MMMM yyyy", new Locale("ar"));

        return map.entrySet().stream()
                .map(e -> {
                    YearMonth ym = YearMonth.parse(e.getKey());
                    BigDecimal salaries    = e.getValue()[0];
                    BigDecimal purchases   = e.getValue()[1];
                    BigDecimal loansGross  = e.getValue()[2];
                    BigDecimal repayments  = e.getValue()[3];
                    BigDecimal maintenance = e.getValue()[4];
                    BigDecimal writeOff    = e.getValue()[5];
                    BigDecimal loansNet    = loansGross.subtract(repayments);

                    BigDecimal total = salaries
                            .add(purchases)
                            .add(loansNet)
                            .add(maintenance)
                            .add(writeOff);

                    return MonthlyExpenseDTO.builder()
                            .month(e.getKey())
                            .monthLabel(ym.atDay(1).format(fmt))
                            .salaries(salaries)
                            .purchases(purchases)
                            .loans(loansNet)
                            .maintenance(maintenance)
                            .writeOffLoss(writeOff)
                            .total(total)
                            .build();
                })
                .toList();
    }

    private String ymKey(Object year, Object month) {
        int y = ((Number) year).intValue();
        int m = ((Number) month).intValue();
        return String.format(Locale.US, "%04d-%02d", y, m);
    }

    private BigDecimal toBD(Object v) {
        return v == null ? ZERO : new BigDecimal(v.toString());
    }

    // ═══════════════════════════════════════════════════════════
    //  2. Salaries
    // ═══════════════════════════════════════════════════════════
    @Override
    @Transactional(readOnly = true)
    public Page<SalaryExpenseRowDTO> getSalaries(LocalDate from, LocalDate to, Pageable pageable) {
        if (from == null) from = LocalDate.now().withDayOfMonth(1);
        if (to == null)   to   = LocalDate.now();
        return attendanceRepository.findAllBetween(from, to, pageable).map(this::mapSalaryRow);
    }

    private SalaryExpenseRowDTO mapSalaryRow(StaffAttendance a) {
        Staff staff = a.getStaff();
        String typeName = (staff != null && staff.getStaffType() != null)
                ? staff.getStaffType().name() : null;

        return SalaryExpenseRowDTO.builder()
                .attendanceId(a.getAttendanceId())
                .staffId(staff != null ? staff.getStaffId() : null)
                .staffName(staff != null ? staff.getStaffFullName() : null)
                .staffType(typeName)
                .staffTypeLabel(staffTypeLabel(typeName))
                .attendanceDate(a.getAttendanceDate())
                .shiftType(a.getShiftType())
                .shiftTypeLabel(shiftTypeLabel(a.getShiftType()))
                .shiftPrice(a.getShiftPrice())
                .notes(a.getNotes())
                .build();
    }

    // ═══════════════════════════════════════════════════════════
    //  3. Purchases
    // ═══════════════════════════════════════════════════════════
    @Override
    @Transactional(readOnly = true)
    public Page<PurchaseInvoiceResponseDTO> getPurchases(LocalDate from, LocalDate to, Pageable pageable) {
        if (from == null) from = LocalDate.now().withDayOfMonth(1);
        if (to == null)   to   = LocalDate.now();
        return purchaseInvoiceService.searchInvoices(
                null, null, from, to,
                null, null, null,
                false, null,
                pageable);
    }

    // ═══════════════════════════════════════════════════════════
    //  4. Loans
    // ═══════════════════════════════════════════════════════════
    @Override
    @Transactional(readOnly = true)
    public Page<StaffLoanResponseDTO> getLoans(LocalDate from, LocalDate to, Pageable pageable) {
        if (from == null) from = LocalDate.now().withDayOfMonth(1);
        if (to == null)   to   = LocalDate.now();
        return loanService.listLoans(null, null, from, to, pageable);
    }

    // ═══════════════════════════════════════════════════════════
    //  5. Maintenance
    // ═══════════════════════════════════════════════════════════
    @Override
    @Transactional(readOnly = true)
    public Page<MaintenanceResponseDTO> getMaintenance(LocalDate from, LocalDate to, Pageable pageable) {
        if (from == null) from = LocalDate.now().withDayOfMonth(1);
        if (to == null)   to   = LocalDate.now();
        return maintenanceService.list(from, to, null, null, pageable);
    }

    // ═══════════════════════════════════════════════════════════
    //  6. Write-offs (الهالك)
    // ═══════════════════════════════════════════════════════════
    @Override
    @Transactional(readOnly = true)
    public Page<WriteOffExpenseRowDTO> getWriteOffs(LocalDate from, LocalDate to, Pageable pageable) {
        if (from == null) from = LocalDate.now().withDayOfMonth(1);
        if (to == null)   to   = LocalDate.now();

        return inventoryRepository.findWriteOffMovements(from, to, pageable)
                .map(this::mapWriteOff);
    }

    private WriteOffExpenseRowDTO mapWriteOff(Inventory inv) {
        BigDecimal qty = inv.getQuantity() != null ? inv.getQuantity() : ZERO;
        BigDecimal unitCost = inv.getUnitCostSnapshot() != null ? inv.getUnitCostSnapshot() : ZERO;
        BigDecimal totalValue = qty.multiply(unitCost);

        String batchNumber = null;
        String itemName = null;
        Integer batchId = null;

        if (inv.getBatch() != null) {
            batchId = inv.getBatch().getBatchId();
            batchNumber = inv.getBatch().getBatchNumber();
            if (inv.getBatch().getItem() != null) {
                itemName = inv.getBatch().getItem().getItemName();
            }
        }

        String username = null;
        try {
            if (inv.getCreatedBy() != null) username = inv.getCreatedBy().getUsername();
        } catch (Exception ignored) { }

        return WriteOffExpenseRowDTO.builder()
                .transactionId(inv.getTransactionId())
                .transactionDate(inv.getTransactionDate())
                .batchId(batchId)
                .batchNumber(batchNumber)
                .itemName(itemName)
                .quantity(qty)
                .unitCostSnapshot(unitCost)
                .totalValue(totalValue)
                .createdByUsername(username)
                .notes(inv.getNotes())
                .build();
    }

    @Override
    @Transactional(readOnly = true)
    public List<ExpiredBatchRowDTO> getCurrentExpiredBatches() {
        // ✨ التعديل: تمرير today
        LocalDate today = LocalDate.now(clock);
        return itemBatchRepository.findExpiredBatchesWithStock(today)
                .stream()
                .map(this::mapExpiredBatch)
                .collect(Collectors.toList());
    }

    private ExpiredBatchRowDTO mapExpiredBatch(ItemBatch b) {
        BigDecimal qty = b.getQuantity() != null ? b.getQuantity() : ZERO;
        BigDecimal price = b.getPurchasePrice() != null ? b.getPurchasePrice() : ZERO;
        BigDecimal totalValue = qty.multiply(price);

        return ExpiredBatchRowDTO.builder()
                .batchId(b.getBatchId())
                .batchNumber(b.getBatchNumber())
                .itemName(b.getItem() != null ? b.getItem().getItemName() : null)
                .expiryDate(b.getExpiryDate())
                .quantity(qty)
                .purchasePrice(price)
                .totalValue(totalValue)
                .supplier(b.getSupplier())
                .build();
    }

    @Override
    @Transactional(readOnly = true)
    public BigDecimal getCurrentExpiredStockValue() {
        // ✨ التعديل: تمرير today
        LocalDate today = LocalDate.now(clock);
        BigDecimal v = itemBatchRepository.calculateCurrentExpiredStockValue(today);
        return v != null ? v : ZERO;
    }

    // ═══════════════════════════════════════════════════════════
    //  Labels
    // ═══════════════════════════════════════════════════════════
    private String shiftTypeLabel(ShiftType t) {
        if (t == null) return "—";
        return switch (t) {
            case MORNING -> "صباحي";
            case MID     -> "وضي";
            case NIGHT   -> "مسائي";
        };
    }

    private String staffTypeLabel(String t) {
        if (t == null) return "—";
        return switch (t) {
            case "ADMIN" -> "إداري";
            case "ACCOUNTANT" -> "محاسب";
            case "RECEPTIONIST" -> "استقبال";
            case "STOREKEEPER" -> "أمين مخزن";
            case "OPERATIONS_NURSE" -> "ممرض عمليات";
            case "OPERATIONS_CLEANER" -> "عامل عمليات";
            case "WARD_NURSE" -> "ممرض داخلي";
            case "WARD_CLEANER" -> "عامل داخلي";
            default -> t;
        };
    }
}