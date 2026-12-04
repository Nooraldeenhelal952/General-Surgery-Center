package com.general.surgerycenter.accountant.controller;

import com.general.surgerycenter.accountant.dto.AccountantProfitabilityDTO;
import com.general.surgerycenter.accountant.service.AccountantProfitabilityService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;

@Tag(name = "Accountant - Profitability", description = "تحليل الربحية (Revenue − COGS − OpEx)")
@RestController
@RequestMapping("/api/accountant/profitability")
@PreAuthorize("hasAnyRole('ADMIN', 'ACCOUNTANT')")
@RequiredArgsConstructor
public class AccountantProfitabilityController {

    private final AccountantProfitabilityService profitabilityService;

    @Operation(summary = "تحليل الربحية الحقيقي (Accrual Basis)")
    @GetMapping
    public ResponseEntity<AccountantProfitabilityDTO> profitability(
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {

        if (from == null) from = LocalDate.now().withDayOfMonth(1);
        if (to == null)   to   = LocalDate.now();

        return ResponseEntity.ok(profitabilityService.getProfitability(from, to));
    }
}