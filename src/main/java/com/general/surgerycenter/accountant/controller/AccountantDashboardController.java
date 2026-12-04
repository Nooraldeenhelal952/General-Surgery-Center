package com.general.surgerycenter.accountant.controller;

import com.general.surgerycenter.accountant.dto.AccountantDashboardDTO;
import com.general.surgerycenter.accountant.service.AccountantDashboardService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;

@Tag(name = "Accountant - Dashboard", description = "لوحة محاسب شاملة (إيرادات − مصروفات = صافي)")
@RestController
@RequestMapping("/api/accountant/dashboard")
@PreAuthorize("hasAnyRole('ADMIN', 'ACCOUNTANT')")
@RequiredArgsConstructor
public class AccountantDashboardController {

    private final AccountantDashboardService dashboardService;

    @Operation(summary = "ملخص صافي الربح (Revenue − Expenses − Write-offs)")
    @GetMapping
    public ResponseEntity<AccountantDashboardDTO> dashboard(
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {

        if (from == null) from = LocalDate.now().withDayOfMonth(1);
        if (to == null)   to   = LocalDate.now();

        return ResponseEntity.ok(dashboardService.getDashboard(from, to));
    }
}