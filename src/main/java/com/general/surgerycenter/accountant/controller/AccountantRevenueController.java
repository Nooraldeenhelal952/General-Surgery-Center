package com.general.surgerycenter.accountant.controller;

import com.general.surgerycenter.accountant.dto.AccountantRevenueSummaryDTO;
import com.general.surgerycenter.accountant.service.AccountantRevenueService;
import com.general.surgerycenter.item.response_dto.ExportInvoiceResponseDTO;
import com.general.surgerycenter.surgery.dto.PatientInvoiceResponseDTO;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;

@Tag(name = "Accountant - Revenues", description = "إيرادات المحاسب (مخازن + استقبال)")
@RestController
@RequestMapping("/api/accountant/revenues")
@PreAuthorize("hasAnyRole('ADMIN', 'ACCOUNTANT')")
@RequiredArgsConstructor
public class AccountantRevenueController {

    private final AccountantRevenueService accountantRevenueService;

    @Operation(summary = "ملخص الإيرادات (مخازن + استقبال + شهري + تفصيل بيع حر)")
    @GetMapping("/summary")
    public ResponseEntity<AccountantRevenueSummaryDTO> getSummary(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {

        if (from == null) from = LocalDate.now().withDayOfMonth(1);
        if (to == null) to = LocalDate.now();
        return ResponseEntity.ok(accountantRevenueService.getSummary(from, to));
    }

    @Operation(summary = "فواتير صرف المخازن في فترة")
    @GetMapping("/warehouse")
    public ResponseEntity<Page<ExportInvoiceResponseDTO>> getWarehouseInvoices(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {

        if (from == null) from = LocalDate.now().withDayOfMonth(1);
        if (to == null) to = LocalDate.now();
        Pageable pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100));
        return ResponseEntity.ok(accountantRevenueService.getWarehouseInvoices(from, to, pageable));
    }

    @Operation(summary = "فواتير المرضى في فترة")
    @GetMapping("/reception")
    public ResponseEntity<Page<PatientInvoiceResponseDTO>> getReceptionInvoices(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {

        if (from == null) from = LocalDate.now().withDayOfMonth(1);
        if (to == null) to = LocalDate.now();
        Pageable pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100));
        return ResponseEntity.ok(accountantRevenueService.getReceptionInvoices(from, to, pageable));
    }
}