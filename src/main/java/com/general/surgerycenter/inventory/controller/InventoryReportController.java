package com.general.surgerycenter.inventory.controller;

import com.general.surgerycenter.inventory.response_dto.BatchBreakdownResponseDTO;
import com.general.surgerycenter.inventory.response_dto.MonthlyLossDTO;
import com.general.surgerycenter.inventory.response_dto.WriteOffMovementDTO;
import com.general.surgerycenter.inventory.service.InventoryReportService;
import com.general.surgerycenter.item.response_dto.ItemBatchResponseDTO;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/inventory/reports")
@RequiredArgsConstructor
@PreAuthorize("hasAnyRole('ADMIN', 'STOREKEEPER', 'ACCOUNTANT')")
public class InventoryReportController {

    private final InventoryReportService inventoryReportService;

    @GetMapping("/capital-value")
    public ResponseEntity<BigDecimal> getCurrentCapitalValue(
            @RequestParam(required = false) Integer itemId) {
        return ResponseEntity.ok(inventoryReportService.getCurrentCapitalValue(itemId));
    }

    @GetMapping("/profit")
    public ResponseEntity<BigDecimal> getTotalProfit(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) Integer itemId) {
        return ResponseEntity.ok(inventoryReportService.getTotalProfit(from, to, itemId));
    }

    @GetMapping("/revenue")
    public ResponseEntity<BigDecimal> getTotalRevenue(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) Integer itemId) {
        return ResponseEntity.ok(inventoryReportService.getTotalRevenue(from, to, itemId));
    }

    @GetMapping("/equipment-profit")
    public ResponseEntity<BigDecimal> getEquipmentProfit(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return ResponseEntity.ok(inventoryReportService.getTotalEquipmentProfit(from, to));
    }

    @GetMapping("/batch-breakdown/{batchId}")
    public ResponseEntity<BatchBreakdownResponseDTO> getBatchBreakdown(
            @PathVariable Integer batchId) {
        return ResponseEntity.ok(inventoryReportService.getBatchBreakdown(batchId));
    }

    /* ═══════════ الهالك ═══════════ */

    @GetMapping("/expired-stock-value")
    public ResponseEntity<BigDecimal> getExpiredStockValue() {
        return ResponseEntity.ok(inventoryReportService.getCurrentExpiredStockValue());
    }

    @GetMapping("/write-off-loss")
    public ResponseEntity<BigDecimal> getWriteOffLoss(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return ResponseEntity.ok(inventoryReportService.getWriteOffLoss(from, to));
    }

    @GetMapping("/expired-batches")
    public ResponseEntity<List<ItemBatchResponseDTO>> getExpiredBatches() {
        return ResponseEntity.ok(inventoryReportService.getExpiredBatchesWithStock());
    }

    /* ═══════════ ✨ جديد: صفحة الهالك ═══════════ */

    /**
     * ✨ خسائر الهالك مُجمَّعة شهرياً.
     * للاستخدام في صفحة الهالك — breakdown month-by-month.
     */
    @GetMapping("/write-off-loss-by-month")
    public ResponseEntity<List<MonthlyLossDTO>> getWriteOffLossByMonth(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return ResponseEntity.ok(inventoryReportService.getWriteOffLossByMonth(from, to));
    }

    /**
     * ✨ تفاصيل حركات التخلص (paged) — لعرض السجل الكامل.
     */
    @GetMapping("/write-off-movements")
    public ResponseEntity<Page<WriteOffMovementDTO>> getWriteOffMovements(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @PageableDefault(size = 20, sort = "transactionDate", direction = Sort.Direction.DESC)
            Pageable pageable) {
        return ResponseEntity.ok(inventoryReportService.getWriteOffMovements(from, to, pageable));
    }

    /**
     * ✨ عدد حركات التخلص خلال فترة.
     */
    @GetMapping("/write-off-count")
    public ResponseEntity<Long> getWriteOffCount(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return ResponseEntity.ok(inventoryReportService.getWriteOffCount(from, to));
    }
}