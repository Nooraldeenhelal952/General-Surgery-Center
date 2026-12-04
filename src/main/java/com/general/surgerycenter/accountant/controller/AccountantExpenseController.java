package com.general.surgerycenter.accountant.controller;

import com.general.surgerycenter.accountant.dto.AccountantExpenseSummaryDTO;
import com.general.surgerycenter.accountant.dto.ExpiredBatchRowDTO;
import com.general.surgerycenter.accountant.dto.SalaryExpenseRowDTO;
import com.general.surgerycenter.accountant.dto.WriteOffExpenseRowDTO;
import com.general.surgerycenter.accountant.service.AccountantExpenseService;
import com.general.surgerycenter.item.response_dto.PurchaseInvoiceResponseDTO;
import com.general.surgerycenter.loans.dto.StaffLoanResponseDTO;
import com.general.surgerycenter.maintenance.dto.MaintenanceResponseDTO;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

@Tag(name = "Accountant - Expenses", description = "مصروفات المحاسب (رواتب + مشتريات + سلف + صيانات + هالك)")
@RestController
@RequestMapping("/api/accountant/expenses")
@PreAuthorize("hasAnyRole('ADMIN', 'ACCOUNTANT')")
@RequiredArgsConstructor
public class AccountantExpenseController {

    private final AccountantExpenseService expenseService;

    private LocalDate defFrom(LocalDate from) {
        return from != null ? from : LocalDate.now().withDayOfMonth(1);
    }
    private LocalDate defTo(LocalDate to) {
        return to != null ? to : LocalDate.now();
    }

    // ═══════════════════════════════════════════════════════════
    //  Summary
    // ═══════════════════════════════════════════════════════════
    @Operation(summary = "ملخص المصروفات (شامل الهالك)")
    @GetMapping("/summary")
    public ResponseEntity<AccountantExpenseSummaryDTO> summary(
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return ResponseEntity.ok(expenseService.getSummary(defFrom(from), defTo(to)));
    }

    // ═══════════════════════════════════════════════════════════
    //  Salaries
    // ═══════════════════════════════════════════════════════════
    @Operation(summary = "مصروف الرواتب (كل الشيفتات في الفترة)")
    @GetMapping("/salaries")
    public ResponseEntity<Page<SalaryExpenseRowDTO>> salaries(
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {

        Pageable pageable = PageRequest.of(
                Math.max(page, 0),
                Math.min(Math.max(size, 1), 100),
                Sort.by(Sort.Direction.DESC, "attendanceDate")
                        .and(Sort.by(Sort.Direction.DESC, "attendanceId")));

        return ResponseEntity.ok(expenseService.getSalaries(defFrom(from), defTo(to), pageable));
    }

    // ═══════════════════════════════════════════════════════════
    //  Purchases
    // ═══════════════════════════════════════════════════════════
    @Operation(summary = "مصروف المشتريات (فواتير الشراء النشطة)")
    @GetMapping("/purchases")
    public ResponseEntity<Page<PurchaseInvoiceResponseDTO>> purchases(
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {

        Pageable pageable = PageRequest.of(
                Math.max(page, 0),
                Math.min(Math.max(size, 1), 100),
                Sort.by(Sort.Direction.DESC, "purchaseDate")
                        .and(Sort.by(Sort.Direction.DESC, "purchaseId")));

        return ResponseEntity.ok(expenseService.getPurchases(defFrom(from), defTo(to), pageable));
    }

    // ═══════════════════════════════════════════════════════════
    //  Loans
    // ═══════════════════════════════════════════════════════════
    @Operation(summary = "مصروف السلف (سلف + سدادات)")
    @GetMapping("/loans")
    public ResponseEntity<Page<StaffLoanResponseDTO>> loans(
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {

        Pageable pageable = PageRequest.of(
                Math.max(page, 0),
                Math.min(Math.max(size, 1), 100),
                Sort.by(Sort.Direction.DESC, "loanDate")
                        .and(Sort.by(Sort.Direction.DESC, "loanId")));

        return ResponseEntity.ok(expenseService.getLoans(defFrom(from), defTo(to), pageable));
    }

    // ═══════════════════════════════════════════════════════════
    //  Maintenance
    // ═══════════════════════════════════════════════════════════
    @Operation(summary = "مصروف الصيانات")
    @GetMapping("/maintenance")
    public ResponseEntity<Page<MaintenanceResponseDTO>> maintenance(
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {

        Pageable pageable = PageRequest.of(
                Math.max(page, 0),
                Math.min(Math.max(size, 1), 100),
                Sort.by(Sort.Direction.DESC, "maintenanceDate")
                        .and(Sort.by(Sort.Direction.DESC, "id")));

        return ResponseEntity.ok(expenseService.getMaintenance(defFrom(from), defTo(to), pageable));
    }

    // ═══════════════════════════════════════════════════════════
    //  ✨ Write-offs (الهالك)
    // ═══════════════════════════════════════════════════════════
    @Operation(summary = "حركات التخلص من الهالك في فترة")
    @GetMapping("/write-offs")
    public ResponseEntity<Page<WriteOffExpenseRowDTO>> writeOffs(
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {

        Pageable pageable = PageRequest.of(
                Math.max(page, 0),
                Math.min(Math.max(size, 1), 100),
                Sort.by(Sort.Direction.DESC, "transactionDate")
                        .and(Sort.by(Sort.Direction.DESC, "transactionId")));

        return ResponseEntity.ok(expenseService.getWriteOffs(defFrom(from), defTo(to), pageable));
    }

    @Operation(summary = "الدفعات المنتهية الحالية برصيد")
    @GetMapping("/expired-batches")
    public ResponseEntity<List<ExpiredBatchRowDTO>> expiredBatches() {
        return ResponseEntity.ok(expenseService.getCurrentExpiredBatches());
    }

    @Operation(summary = "قيمة الهالك الحالي")
    @GetMapping("/expired-stock-value")
    public ResponseEntity<BigDecimal> expiredStockValue() {
        return ResponseEntity.ok(expenseService.getCurrentExpiredStockValue());
    }
}